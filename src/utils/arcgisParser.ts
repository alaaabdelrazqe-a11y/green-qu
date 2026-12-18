import * as XLSX from 'xlsx';
import { CampusSiteRaw, LandUseCategory, ScoredCampusSite } from '../types/gis';
import { createSquarePolygonAround } from './suitability';

function splitCsvRow(row: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < row.length; i++) {
    const ch = row[i];
    if (ch === '"') {
      if (inQuotes && row[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function normalizeLandUse(val?: string): LandUseCategory {
  if (!val) return 'سطح مبنى خرساني';
  const lower = val.toLowerCase();
  if (lower.includes('طريق') || lower.includes('ممر') || lower.includes('عمود') || lower.includes('road')) {
    return 'محور طريق وممر جامعي';
  }
  if (lower.includes('موقف') || lower.includes('parking')) return 'موقف سيارات مظلل';
  if (lower.includes('معدني') || lower.includes('metal') || lower.includes('sport')) return 'سقف معدني واسع';
  if (lower.includes('فضاء') || lower.includes('open') || lower.includes('land')) return 'أرض فضاء داخل الحرم';
  return 'سطح مبنى خرساني';
}

function inferAspectScore(aspectStr: string): number {
  const s = aspectStr.toLowerCase();
  if (s.includes('مستو') || s.includes('flat')) return 96;
  if (s.includes('جنوب شرق') || s.includes('جنوب غرب') || s.includes('southeast') || s.includes('southwest')) return 89;
  if (s.includes('جنوب') || s.includes('south')) return 95;
  if (s.includes('شرق') || s.includes('غرب') || s.includes('east') || s.includes('west')) return 75;
  return 65;
}

function parseNumber(val: unknown, fallback: number): number {
  if (typeof val === 'number' && !Number.isNaN(val)) return val;
  if (typeof val === 'string') {
    const cleaned = val.replace(/[^\d.-]/g, '');
    const parsed = Number(cleaned);
    if (!Number.isNaN(parsed) && cleaned.length > 0) return parsed;
  }
  return fallback;
}

export async function parseArcGisUploadFile(file: File): Promise<CampusSiteRaw[]> {
  const lowerName = file.name.toLowerCase();

  if (lowerName.endsWith('.xlsx') || lowerName.endsWith('.xls')) {
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, { type: 'array' });
    const firstSheetName = workbook.SheetNames[0];
    if (!firstSheetName) {
      throw new Error('ملف Excel المرفوع لا يحتوي على أي أوراق عمل.');
    }
    const sheet = workbook.Sheets[firstSheetName];
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
    if (!rows.length) {
      throw new Error('ورقة العمل في ملف Excel فارغة.');
    }
    return rows.map((row, idx) => mapGenericRecordToSite(row, idx));
  }

  const content = await file.text();
  return parseArcGisTextContent(file.name, content);
}

export function parseArcGisTextContent(fileName: string, content: string): CampusSiteRaw[] {
  const trimmed = content.trim();
  if (!trimmed) {
    throw new Error('الملف المرفوع فارغ.');
  }

  if (
    fileName.toLowerCase().endsWith('.json') ||
    fileName.toLowerCase().endsWith('.geojson') ||
    trimmed.startsWith('{') ||
    trimmed.startsWith('[')
  ) {
    const parsed = JSON.parse(trimmed);
    const rows: Record<string, unknown>[] = Array.isArray(parsed)
      ? parsed
      : Array.isArray(parsed?.features)
      ? parsed.features.map(
          (f: {
            properties?: Record<string, unknown>;
            geometry?: { coordinates?: unknown; type?: string };
          }) => ({
            ...(f.properties ?? {}),
            geometry: f.geometry,
          })
        )
      : [];

    if (!rows.length) {
      throw new Error('لم يتم العثور على صفوف مواقع صالحة داخل ملف JSON / GeoJSON.');
    }

    return rows.map((row, idx) => mapGenericRecordToSite(row, idx));
  }

  const lines = trimmed.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) {
    throw new Error('يجب أن يحتوي ملف CSV على صف عناوين وصف بيانات واحد على الأقل.');
  }

  const headers = splitCsvRow(lines[0]).map((h) => h.replace(/^\uFEFF/, '').trim().toLowerCase());
  const records: CampusSiteRaw[] = [];

  for (let i = 1; i < lines.length; i++) {
    const cells = splitCsvRow(lines[i]);
    const record: Record<string, string> = {};
    headers.forEach((header, colIdx) => {
      record[header] = cells[colIdx] ?? '';
    });
    records.push(mapGenericRecordToSite(record, i - 1));
  }

  return records;
}

function pickField(record: Record<string, unknown>, keys: string[]): unknown {
  const lowerLookup: Record<string, unknown> = {};
  Object.entries(record).forEach(([k, v]) => {
    lowerLookup[k.toLowerCase().trim()] = v;
  });
  for (const key of keys) {
    const found = lowerLookup[key.toLowerCase()];
    if (found !== undefined && found !== null && String(found).trim() !== '') {
      return found;
    }
  }
  return undefined;
}

function mapGenericRecordToSite(record: Record<string, unknown>, index: number): CampusSiteRaw {
  const name = String(
    pickField(record, ['name', 'site_name', 'building', 'corridor', 'الاسم', 'اسم_الموقع', 'الموقع']) ??
      `موقع مرشح ${index + 1}`
  );
  const code = String(
    pickField(record, ['code', 'id', 'objectid', 'fid', 'site_id', 'الرمز']) ??
      `QNA-${String(index + 1).padStart(2, '0')}`
  );
  const landUseRaw = String(
    pickField(record, ['landuse', 'land_use', 'type', 'استخدام_الأرض', 'النوع']) ?? ''
  );
  const landUse = normalizeLandUse(landUseRaw);

  const areaSqm = parseNumber(
    pickField(record, ['area_sqm', 'area', 'shape_area', 'المساحة', 'المساحة_م2']),
    3200
  );
  const usableAreaSqm = parseNumber(
    pickField(record, ['usable_area_sqm', 'usable_area', 'المساحة_المتاحة']),
    Math.round(areaSqm * 0.8)
  );
  const solarRadiation = parseNumber(
    pickField(record, ['solar_radiation', 'solar_rad', 'solar', 'ghi', 'الإشعاع_الشمسي']),
    2280
  );
  const slopeDeg = parseNumber(
    pickField(record, ['slope_deg', 'slope', 'الانحدار']),
    2.0
  );
  const aspect = String(
    pickField(record, ['aspect', 'orientation', 'اتجاه_الميل']) ?? 'جنوب'
  );
  const aspectScore = parseNumber(
    pickField(record, ['aspect_score']),
    inferAspectScore(aspect)
  );
  const roadDistanceM = parseNumber(
    pickField(record, ['road_distance_m', 'road_dist', 'القرب_من_الطرق']),
    40
  );
  const gridDistanceM = parseNumber(
    pickField(record, ['grid_distance_m', 'grid_distance', 'dist_transformer', 'البعد_عن_المحول']),
    95
  );
  const nearestTransformer = String(
    pickField(record, ['nearest_transformer', 'transformer', 'أقرب_محول']) ?? 'محول جامعة قنا الرئيسي T1'
  );
  const shadowFreePct = parseNumber(
    pickField(record, ['shadow_free_pct', 'shadow_free', 'sky_view', 'خلو_الظل']),
    88
  );
  const elevationM = parseNumber(
    pickField(record, ['elevation_m', 'dem', 'elevation', 'الارتفاع']),
    86
  );
  const utmX = parseNumber(pickField(record, ['utm_x', 'x_utm', 'easting']), 474500);
  const utmY = parseNumber(pickField(record, ['utm_y', 'y_utm', 'northing']), 2896800);

  const capacityKw = parseNumber(
    pickField(record, ['capacity_kw', 'kwp', 'capacity', 'القدرة_كيلوواط']),
    Math.round(usableAreaSqm * 0.175)
  );
  const annualOutputMwh = parseNumber(
    pickField(record, ['annual_output_mwh', 'output_mwh', 'energy_kwh', 'الإنتاج_السنوي']),
    Math.round(capacityKw * 1.9)
  );

  let lat = parseNumber(
    pickField(record, ['lat', 'latitude', 'y', 'خط_العرض']),
    26.196 + ((index % 4) - 1.5) * 0.0012
  );
  let lng = parseNumber(
    pickField(record, ['lng', 'lon', 'longitude', 'x', 'خط_الطول']),
    32.743 + (Math.floor(index / 4) - 0.5) * 0.0015
  );

  let polygon: { lat: number; lng: number }[] | undefined;
  const geom = record.geometry as { type?: string; coordinates?: unknown } | undefined;
  if (geom?.type === 'Polygon' && Array.isArray(geom.coordinates)) {
    const ring = geom.coordinates[0] as [number, number][] | undefined;
    if (Array.isArray(ring) && ring.length >= 3) {
      polygon = ring.map(([lonVal, latVal]) => ({ lat: latVal, lng: lonVal }));
      lat = polygon.reduce((s, p) => s + p.lat, 0) / polygon.length;
      lng = polygon.reduce((s, p) => s + p.lng, 0) / polygon.length;
    }
  } else if (geom?.type === 'Point' && Array.isArray(geom.coordinates)) {
    const [lonVal, latVal] = geom.coordinates as [number, number];
    if (typeof latVal === 'number' && typeof lonVal === 'number') {
      lat = latVal;
      lng = lonVal;
    }
  }

  if (!polygon) {
    polygon = createSquarePolygonAround(lat, lng, areaSqm);
  }

  const notes = String(
    pickField(record, ['notes', 'description', 'ملاحظات']) ??
      'بيانات مستوردة من ArcGIS Pro لتحليل الملاءمة المكانية بحرم جامعة قنا.'
  );

  return {
    id: `${code}-${index}`,
    code,
    name,
    landUse,
    areaSqm,
    usableAreaSqm,
    solarRadiation,
    slopeDeg,
    aspect,
    aspectScore,
    roadDistanceM,
    gridDistanceM,
    nearestTransformer,
    shadowFreePct,
    elevationM,
    utmX,
    utmY,
    capacityKw,
    annualOutputMwh,
    lat,
    lng,
    polygon,
    notes,
  };
}

export function generateArcGisCsvTemplate(): string {
  const headers = [
    'code',
    'name',
    'land_use',
    'area_sqm',
    'usable_area_sqm',
    'solar_radiation',
    'slope_deg',
    'aspect',
    'road_distance_m',
    'grid_distance_m',
    'nearest_transformer',
    'shadow_free_pct',
    'elevation_m',
    'utm_x',
    'utm_y',
    'capacity_kw',
    'annual_output_mwh',
    'lat',
    'lng',
    'notes',
  ];

  const rows = [
    [
      'SW-PHM-01',
      'موقع خلف كلية الصيدلة — جامعة قنا',
      'سطح مبنى خرساني',
      '4100',
      '3420',
      '2358',
      '1.0',
      'جنوب',
      '22',
      '77',
      'محول كلية الصيدلة والقطاع المركزي T1',
      '99',
      '89',
      '474528.80',
      '2897291.55',
      '600',
      '1150',
      '26.194885',
      '32.745065',
      'الاختيار الأول لإقامة المحطة — مرصود ميدانياً عبر SW Maps خلف كلية الصيدلة',
    ],
    [
      'SW-MED-02',
      'موقع خلف كلية الطب البشري — جامعة قنا',
      'سطح مبنى خرساني',
      '4950',
      '4150',
      '2334',
      '1.5',
      'جنوب',
      '28',
      '55',
      'محطة التوزيع بالطب البشري T2',
      '94',
      '90',
      '474856.44',
      '2897637.06',
      '725',
      '1390',
      '26.198012',
      '32.748337',
      'مرصود ميدانياً عبر SW Maps خلف كلية الطب البشري',
    ],
  ];

  return '\uFEFF' + [headers.join(','), ...rows.map((r) => r.map((c) => `"${c}"`).join(','))].join('\n');
}

export function exportRankedSitesToCsv(sites: ScoredCampusSite[]): string {
  const headers = [
    'الترتيب',
    'الرمز',
    'الموقع',
    'استخدام الأرض',
    'الفئة_Weighte_va',
    'درجة الملاءمة',
    'التصنيف',
    'المساحة الصافية (م2)',
    'الإشعاع الشمسي (kWh/m2)',
    'الانحدار (درجة)',
    'البعد عن الطرق (م)',
    'البعد عن المحول (م)',
    'خلو الظل (%)',
    'القدرة (kWp)',
    'الإنتاج السنوي (MWh)',
    'توفير CO2 (طن/سنة)',
  ];

  const rows = sites.map((s) => [
    s.rank,
    s.code,
    s.name,
    s.landUse,
    s.weighteClass,
    s.suitabilityScore,
    s.tier,
    s.usableAreaSqm,
    s.solarRadiation,
    s.slopeDeg,
    s.roadDistanceM,
    s.gridDistanceM,
    s.shadowFreePct,
    s.capacityKw,
    s.annualOutputMwh,
    s.annualCo2SavingsTons,
  ]);

  return '\uFEFF' + [headers.join(','), ...rows.map((r) => r.map((c) => `"${c}"`).join(','))].join('\n');
}
