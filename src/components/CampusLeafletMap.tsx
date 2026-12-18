import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  Box,
  ExternalLink,
  Layers,
  Map as MapIcon,
  Maximize2,
  Minimize2,
  Navigation,
  Tag,
  X,
  Zap,
} from 'lucide-react';
import {
  QENA_CAMPUS_CENTER,
  SUITABILITY_CLASSES_STATS,
} from '../data/qenaGraduationData';
import {
  GoogleMapTypeMode,
  GridLine,
  GridTransformer,
  LightingCorridor,
  MapLayerMode,
  ScoredCampusSite,
  WeighteClass,
} from '../types/gis';
import { getWeighteColorHex } from '../utils/suitability';

interface CampusLeafletMapProps {
  sites: ScoredCampusSite[];
  corridors: LightingCorridor[];
  transformers: GridTransformer[];
  gridLines: GridLine[];
  selectedSiteId: string | null;
  onSelectSite: (siteId: string) => void;
  selectedCorridorId: string | null;
  onSelectCorridor: (corridorId: string | null) => void;
  classFilter: WeighteClass | 'all';
  onChangeClassFilter: (cls: WeighteClass | 'all') => void;
  layerMode: MapLayerMode;
  onChangeLayerMode: (mode: MapLayerMode) => void;
  mapType: GoogleMapTypeMode;
  onChangeMapType: (mode: GoogleMapTypeMode) => void;
  showPowerGrid: boolean;
  onTogglePowerGrid: () => void;
  open3DSignal?: number;
}

const LABELS_AUTO_ZOOM = 16;
const CORRIDOR_LABELS_ZOOM = 16.5;
const STATION_3D_ZOOM = 18;
const STATION_3D_SITE_ID = 'QNA-SWM-01';
const STATION_3D_URL = 'https://lime-emma-50.tiiny.site/';
const MAP_MIN_ZOOM = 12;
const MAP_MAX_ZOOM = 20;

const ESRI_IMAGERY_URL =
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
const ESRI_REFERENCE_URL =
  'https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}';
const OSM_STREETS_URL = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
const OPEN_TOPO_URL = 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png';

// Subtle dark slate SVG data URI used if a reference overlay tile fails (prevents broken image icon)
const TRANSPARENT_TILE =
  'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

const CLASS_META: Record<
  WeighteClass,
  {
    shortLabel: string;
    labelTag: string;
    legendLabel: string;
    colorHex: string;
    dotClass: string;
    darkBg: string;
    darkBorder: string;
    lightBg: string;
    lightBorder: string;
    lightText: string;
  }
> = {
  4: {
    shortLabel: 'فئة 4: مقترحة جداً',
    labelTag: 'مقترح جداً',
    legendLabel: 'فئة 4: عالية الملاءمة جداً (مقترحة جداً)',
    colorHex: '#059669',
    dotClass: 'bg-emerald-600',
    darkBg: 'rgba(6, 78, 59, 0.86)',
    darkBorder: '#34d399',
    lightBg: 'rgba(236, 253, 245, 0.92)',
    lightBorder: '#059669',
    lightText: '#064e3b',
  },
  3: {
    shortLabel: 'فئة 3: عالية',
    labelTag: 'مقترح',
    legendLabel: 'فئة 3: عالية الملاءمة',
    colorHex: '#0284c7',
    dotClass: 'bg-sky-600',
    darkBg: 'rgba(12, 74, 110, 0.86)',
    darkBorder: '#38bdf8',
    lightBg: 'rgba(240, 249, 255, 0.92)',
    lightBorder: '#0284c7',
    lightText: '#0c4a6e',
  },
  2: {
    shortLabel: 'فئة 2: متوسطة',
    labelTag: 'متوسط',
    legendLabel: 'فئة 2: متوسطة الملاءمة',
    colorHex: '#d97706',
    dotClass: 'bg-amber-600',
    darkBg: 'rgba(120, 53, 15, 0.86)',
    darkBorder: '#fbbf24',
    lightBg: 'rgba(255, 251, 235, 0.92)',
    lightBorder: '#d97706',
    lightText: '#78350f',
  },
  1: {
    shortLabel: 'فئة 1: منخفضة / غير مقترحة',
    labelTag: 'غير مقترح',
    legendLabel: 'فئة 1: منخفضة الملاءمة (غير مقترحة)',
    colorHex: '#dc2626',
    dotClass: 'bg-red-600',
    darkBg: 'rgba(127, 29, 29, 0.86)',
    darkBorder: '#f87171',
    lightBg: 'rgba(254, 242, 242, 0.92)',
    lightBorder: '#dc2626',
    lightText: '#7f1d1d',
  },
};

interface DeclutterLabelItem {
  id: string;
  lat: number;
  lng: number;
  priority: number;
  estWidth: number;
  estHeight: number;
  offsetY: number;
  marker: L.Marker;
  minZoom: number;
}

interface Box2D {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

function boxesOverlap(a: Box2D, b: Box2D, pad = 4): boolean {
  return !(
    a.right + pad < b.left ||
    a.left - pad > b.right ||
    a.bottom + pad < b.top ||
    a.top - pad > b.bottom
  );
}

function getSiteFillColor(site: ScoredCampusSite, mode: MapLayerMode): string {
  if (mode === 'solar') {
    if (site.solarRadiation >= 2320) return '#d97706';
    if (site.solarRadiation >= 2280) return '#f59e0b';
    return '#fbbf24';
  }
  if (mode === 'grid') {
    if (site.gridDistanceM <= 75) return '#059669';
    if (site.gridDistanceM <= 150) return '#0284c7';
    return '#dc2626';
  }
  return getWeighteColorHex(site.weighteClass);
}

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  textContent?: string
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (textContent !== undefined) node.textContent = textContent;
  return node;
}

function buildStatCell(label: string, value: string): HTMLElement {
  const wrap = el('div', 'bg-slate-50 border border-slate-100 rounded px-2 py-1');
  const lbl = el('div', 'text-[10px] text-slate-500', label);
  const val = el('div', 'text-[11px] font-bold font-mono-tabular text-slate-900', value);
  wrap.append(lbl, val);
  return wrap;
}

function buildSitePopupContent(
  site: ScoredCampusSite,
  onOpen3D?: () => void
): HTMLElement {
  const isSwMaps = site.sourceType === 'sw_maps';
  const meta = CLASS_META[site.weighteClass];

  const root = el('div', 'text-right space-y-2 text-xs text-slate-800 p-0.5');
  root.dir = 'rtl';

  const title = el(
    'div',
    'font-bold text-sm text-slate-900 leading-snug',
    `#${site.rank} ${site.name}`
  );
  root.appendChild(title);

  const badges = el('div', 'flex flex-wrap items-center gap-1.5');
  if (site.rank === 1) {
    const topBadge = el(
      'span',
      'px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-700 text-white',
      '★ الأفضل للمحطة · الاختيار الأول'
    );
    badges.appendChild(topBadge);
  }
  const sourceBadge = el(
    'span',
    `px-1.5 py-0.5 rounded text-[10px] font-semibold border ${
      isSwMaps
        ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
        : 'bg-sky-50 text-sky-800 border-sky-200'
    }`,
    isSwMaps ? 'رصد ميداني (SW Maps)' : 'موقع مقترح من التحليل المكاني (GIS)'
  );
  const classBadge = el(
    'span',
    'px-1.5 py-0.5 rounded text-[10px] font-semibold text-white',
    meta.shortLabel
  );
  classBadge.style.backgroundColor = meta.colorHex;
  badges.append(sourceBadge, classBadge);
  root.appendChild(badges);

  const coords = el('div', 'space-y-0.5 text-[10px] font-mono-tabular text-slate-600');
  coords.append(
    el('div', undefined, `WGS84: ${site.lat.toFixed(6)}° N, ${site.lng.toFixed(6)}° E`),
    el('div', 'text-slate-500', `UTM 36N: ${site.utmX.toFixed(2)} E, ${site.utmY.toFixed(2)} N`)
  );
  root.appendChild(coords);

  const grid = el('div', 'grid grid-cols-2 gap-1.5 pt-1 border-t border-slate-100');
  grid.append(
    buildStatCell('درجة الملاءمة', `${site.suitabilityScore}/100`),
    buildStatCell('القدرة المركبة', `${site.capacityKw} kWp`),
    buildStatCell('الإنتاج السنوي', `${site.annualOutputMwh} MWh`),
    buildStatCell('الإشعاع الشمسي', `${site.solarRadiation} kWh/m²`),
    buildStatCell('المساحة المتاحة', `${site.usableAreaSqm.toLocaleString('en-US')} م²`),
    buildStatCell('البعد عن المحول', `${site.gridDistanceM} م`)
  );
  root.appendChild(grid);

  if (site.rank === 1 && site.recommendationReason) {
    root.appendChild(
      el(
        'p',
        'text-[10px] text-emerald-900 bg-emerald-50 border border-emerald-200 rounded px-2 py-1 leading-relaxed',
        site.recommendationReason
      )
    );
  } else if (site.notes) {
    root.appendChild(el('p', 'text-[10px] text-slate-600 leading-relaxed pt-0.5', site.notes));
  }

  if (site.id === STATION_3D_SITE_ID && onOpen3D) {
    const btn = el(
      'button',
      'w-full mt-1 py-1.5 px-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-semibold transition-colors cursor-pointer text-center',
      'معاينة مجسم المحطة ثلاثي الأبعاد (3D)'
    );
    btn.type = 'button';
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      onOpen3D();
    });
    root.appendChild(btn);
  }

  return root;
}

function buildCorridorPopupContent(corridor: LightingCorridor): HTMLElement {
  const meta = CLASS_META[corridor.weighteClass];
  const root = el('div', 'text-right space-y-2 text-xs text-slate-800 p-0.5');
  root.dir = 'rtl';

  root.appendChild(el('div', 'font-bold text-sm text-slate-900 leading-snug', corridor.name));

  const sub = el('div', 'flex flex-wrap items-center gap-1.5');
  const classBadge = el(
    'span',
    'px-1.5 py-0.5 rounded text-[10px] font-semibold text-white',
    meta.legendLabel
  );
  classBadge.style.backgroundColor = meta.colorHex;
  const codeSpan = el('span', 'text-[10px] font-mono-tabular text-slate-500', corridor.code);
  sub.append(classBadge, codeSpan);
  root.appendChild(sub);

  const grid = el('div', 'grid grid-cols-2 gap-1.5 pt-1 border-t border-slate-100');
  grid.append(
    buildStatCell('عدد النقاط', `${corridor.poleCount.toLocaleString('en-US')} نقطة`),
    buildStatCell('الإنتاج السنوي', `${corridor.totalEnergyKwh.toLocaleString('en-US')} kWh`),
    buildStatCell('متوسط النقطة', `${corridor.avgEnergyPerPoleKwh} kWh`),
    buildStatCell('متوسط الإشعاع', `${corridor.avgSolarRadiation} kWh/m²`),
    buildStatCell('المنسوب', `${corridor.elevationM} م`),
    buildStatCell('UTM 36N', `${corridor.utmX}E, ${corridor.utmY}N`)
  );
  root.appendChild(grid);

  if (corridor.notes) {
    root.appendChild(el('p', 'text-[10px] text-slate-600 leading-relaxed pt-0.5', corridor.notes));
  }

  return root;
}

function buildTransformerPopupContent(transformer: GridTransformer): HTMLElement {
  const root = el('div', 'text-right space-y-1.5 text-xs text-slate-800 p-0.5');
  root.dir = 'rtl';
  root.appendChild(el('div', 'font-bold text-slate-900', transformer.name));
  const grid = el('div', 'grid grid-cols-2 gap-1.5 pt-1 border-t border-slate-100');
  grid.append(
    buildStatCell('الجهد التشغيلي', transformer.voltageKv),
    buildStatCell('السعة التصميمية', `${transformer.capacityMva} MVA`)
  );
  root.appendChild(grid);
  root.appendChild(
    el(
      'div',
      'text-[10px] font-mono-tabular text-slate-500',
      `${transformer.lat.toFixed(6)}° N, ${transformer.lng.toFixed(6)}° E`
    )
  );
  return root;
}

function createSitePinElement(
  site: ScoredCampusSite,
  isSelected: boolean,
  layerMode: MapLayerMode
): HTMLElement {
  const isSwMaps = site.sourceType === 'sw_maps';
  const color = getSiteFillColor(site, layerMode);

  const wrap = el('div', 'flex flex-col items-center cursor-pointer -translate-x-1/2 -translate-y-full select-none');

  const circle = el(
    'div',
    `flex items-center justify-center rounded-full font-mono-tabular font-bold text-white shadow-md transition-transform ${
      isSelected ? 'w-8 h-8 text-xs ring-2 ring-amber-400 scale-110' : 'w-7 h-7 text-[11px]'
    }`
  );
  circle.style.backgroundColor = isSelected ? '#0f172a' : color;
  circle.style.border = `2.5px solid ${isSwMaps ? '#fef3c7' : '#ffffff'}`;
  circle.textContent = String(site.rank);

  // Small crisp source dot right below pin so SW Maps vs GIS is clear even when labels are hidden
  const dotRow = el('div', 'mt-0.5 flex items-center gap-0.5');
  const dot = el(
    'span',
    `w-2 h-2 rounded-full border border-white shadow-sm ${
      isSwMaps ? 'bg-emerald-500' : 'bg-sky-500'
    }`
  );
  dotRow.appendChild(dot);

  wrap.append(circle, dotRow);
  return wrap;
}

function createBuildingLabelElement(
  text: string,
  subTag: string | null,
  weighteClass: WeighteClass,
  isSelected: boolean,
  isDarkBasemap: boolean,
  isCompact: boolean,
  kind: 'site' | 'corridor' | 'transformer'
): HTMLElement {
  const meta = CLASS_META[weighteClass];
  const node = el(
    'div',
    `greenqu-zoom-label -translate-x-1/2 whitespace-nowrap cursor-pointer select-none inline-flex items-center gap-1 rounded-md shadow-sm transition-opacity duration-150 ${
      isCompact ? 'px-1.5 py-0.5 text-[9.5px]' : 'px-2 py-0.5 text-[10.5px]'
    } ${isSelected ? 'ring-2 ring-amber-400 font-bold' : 'font-semibold'}`
  );
  node.dir = 'rtl';

  if (kind === 'transformer') {
    node.style.backgroundColor = isDarkBasemap
      ? 'rgba(12, 74, 110, 0.85)'
      : 'rgba(224, 242, 254, 0.94)';
    node.style.border = `1px solid ${isDarkBasemap ? '#38bdf8' : '#0284c7'}`;
    node.style.color = isDarkBasemap ? '#f0f9ff' : '#0c4a6e';
  } else if (isDarkBasemap) {
    node.style.backgroundColor = isSelected ? 'rgba(15, 23, 42, 0.92)' : meta.darkBg;
    node.style.border = `1px solid ${isSelected ? '#fbbf24' : meta.darkBorder}`;
    node.style.color = '#ffffff';
  } else {
    node.style.backgroundColor = isSelected ? 'rgba(254, 243, 199, 0.95)' : meta.lightBg;
    node.style.border = `1px solid ${isSelected ? '#d97706' : meta.lightBorder}`;
    node.style.color = isSelected ? '#0f172a' : meta.lightText;
  }

  const dot = el('span', 'w-1.5 h-1.5 rounded-full shrink-0');
  dot.style.backgroundColor =
    kind === 'transformer' ? '#38bdf8' : isDarkBasemap ? meta.darkBorder : meta.colorHex;

  const titleSpan = el('span', undefined, text);
  node.append(dot, titleSpan);

  if (subTag) {
    const tag = el(
      'span',
      'px-1 rounded text-[8.5px] font-medium opacity-90',
      subTag
    );
    tag.style.backgroundColor = isDarkBasemap
      ? 'rgba(255,255,255,0.16)'
      : 'rgba(15,23,42,0.08)';
    node.appendChild(tag);
  }

  return node;
}

function createCorridorBadgeElement(
  corridor: LightingCorridor,
  isSelected: boolean
): HTMLElement {
  const color = getWeighteColorHex(corridor.weighteClass);
  const badge = el(
    'div',
    `px-1.5 py-0.5 rounded text-[10px] font-mono-tabular font-bold text-white border shadow-sm whitespace-nowrap cursor-pointer -translate-x-1/2 -translate-y-1/2 ${
      isSelected ? 'border-slate-900 scale-110 ring-2 ring-white' : 'border-white'
    }`,
    `W${corridor.weighteClass} · ${corridor.poleCount}`
  );
  badge.style.backgroundColor = color;
  return badge;
}

function createTransformerIconElement(): HTMLElement {
  return el(
    'div',
    'w-6 h-6 rounded bg-sky-600 border-2 border-white text-white flex items-center justify-center text-[11px] font-bold shadow cursor-pointer -translate-x-1/2 -translate-y-1/2',
    '⚡'
  );
}

function shortSiteLabel(name: string): string {
  return name
    .replace(' — جامعة قنا', '')
    .replace(/^موقع\s+عند\s+/, '')
    .replace(/^موقع\s+خلف\s+/, 'خلف ')
    .replace(/^موقع\s+داخل\s+/, '')
    .replace(/^مبنى\s+/, '');
}

function shortCorridorLabel(name: string): string {
  return name.replace(/\s*\(الفئة\s*[^)]+\)\s*/, '').trim();
}

export const CampusLeafletMap: React.FC<CampusLeafletMapProps> = ({
  sites,
  corridors,
  transformers,
  gridLines,
  selectedSiteId,
  onSelectSite,
  selectedCorridorId,
  onSelectCorridor,
  classFilter,
  onChangeClassFilter,
  layerMode,
  onChangeLayerMode,
  mapType,
  onChangeMapType,
  showPowerGrid,
  onTogglePowerGrid,
  open3DSignal,
}) => {
  const [currentZoom, setCurrentZoom] = useState<number>(16);
  const [showBuildingLabels, setShowBuildingLabels] = useState<boolean>(true);
  const [usingTileFallback, setUsingTileFallback] = useState<boolean>(false);
  const [isPharmacyInView, setIsPharmacyInView] = useState<boolean>(false);
  const [manual3DOpen, setManual3DOpen] = useState<boolean>(false);
  const [dismissed3D, setDismissed3D] = useState<boolean>(false);
  const [panel3DExpanded, setPanel3DExpanded] = useState<boolean>(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const baseLayerGroupRef = useRef<L.LayerGroup | null>(null);
  const overlayLayerGroupRef = useRef<L.LayerGroup | null>(null);
  const labelsLayerGroupRef = useRef<L.LayerGroup | null>(null);
  const labelItemsRef = useRef<DeclutterLabelItem[]>([]);
  const esriErrorCountRef = useRef<number>(0);

  const pharmacySite = useMemo(
    () => sites.find((s) => s.id === STATION_3D_SITE_ID) ?? null,
    [sites]
  );
  const pharmacySiteRef = useRef(pharmacySite);
  pharmacySiteRef.current = pharmacySite;

  const onSelectSiteRef = useRef(onSelectSite);
  const onSelectCorridorRef = useRef(onSelectCorridor);
  onSelectSiteRef.current = onSelectSite;
  onSelectCorridorRef.current = onSelectCorridor;

  const open3DPanelManually = useCallback(() => {
    setDismissed3D(false);
    setManual3DOpen(true);
    const map = mapRef.current;
    const target = pharmacySiteRef.current;
    if (map && target) {
      map.flyTo([target.lat, target.lng], Math.max(map.getZoom(), STATION_3D_ZOOM + 0.5), {
        animate: true,
        duration: 0.65,
      });
    }
  }, []);

  const open3DPanelRef = useRef(open3DPanelManually);
  open3DPanelRef.current = open3DPanelManually;

  const checkPharmacyInView = useCallback(() => {
    const map = mapRef.current;
    const target = pharmacySiteRef.current;
    if (!map || !target) {
      setIsPharmacyInView(false);
      return;
    }
    setIsPharmacyInView(map.getBounds().pad(0.08).contains([target.lat, target.lng]));
  }, []);

  const checkPharmacyInViewRef = useRef(checkPharmacyInView);
  checkPharmacyInViewRef.current = checkPharmacyInView;

  // Reset dismissal when zooming out or panning away from Behind Faculty of Pharmacy
  useEffect(() => {
    if (currentZoom < STATION_3D_ZOOM || !isPharmacyInView) {
      setDismissed3D(false);
    }
  }, [currentZoom, isPharmacyInView]);

  // Triggered when user clicks manual "مجسم المحطة 3D" button inside SiteInspector card
  useEffect(() => {
    if (!open3DSignal) return;
    open3DPanelManually();
  }, [open3DSignal, open3DPanelManually]);

  const show3DPanel =
    manual3DOpen || (currentZoom >= STATION_3D_ZOOM && isPharmacyInView && !dismissed3D);

  const isDarkBasemap =
    (mapType === 'hybrid' || mapType === 'satellite') && !usingTileFallback;

  const classSummary = useMemo(() => {
    const order: WeighteClass[] = [4, 3, 2, 1];
    return order.map((cls) => {
      const stat = SUITABILITY_CLASSES_STATS.find((s) => s.weighteClass === cls);
      const siteCount = sites.filter((s) => s.weighteClass === cls).length;
      return {
        weighteClass: cls,
        meta: CLASS_META[cls],
        pointCount: stat?.poleCount ?? 0,
        siteCount,
      };
    });
  }, [sites]);

  const totalPointsCount = useMemo(
    () => SUITABILITY_CLASSES_STATS.reduce((sum, s) => sum + s.poleCount, 0),
    []
  );

  /**
   * Deterministic screen-space collision avoidance for zoom labels.
   * Keeps highest-priority labels visible and reveals lower-priority ones as the user zooms in.
   */
  const runLabelDeclutter = useCallback(() => {
    const map = mapRef.current;
    const items = labelItemsRef.current;
    if (!map || items.length === 0) return;

    const zoom = map.getZoom();
    const placed: Box2D[] = [];

    const sorted = [...items].sort((a, b) => b.priority - a.priority);

    sorted.forEach((item) => {
      const elNode = item.marker.getElement();
      if (!elNode) return;

      if (!showBuildingLabels || zoom < item.minZoom) {
        elNode.style.display = 'none';
        return;
      }

      const pt = map.latLngToContainerPoint([item.lat, item.lng]);
      const box: Box2D = {
        left: pt.x - item.estWidth / 2,
        right: pt.x + item.estWidth / 2,
        top: pt.y + item.offsetY,
        bottom: pt.y + item.offsetY + item.estHeight,
      };

      // Always keep top-priority selected item visible; otherwise check collisions
      const isMandatory = item.priority >= 900;
      const collides = !isMandatory && placed.some((p) => boxesOverlap(box, p, 4));

      if (collides) {
        elNode.style.display = 'none';
      } else {
        elNode.style.display = '';
        placed.push(box);
      }
    });
  }, [showBuildingLabels]);

  const runLabelDeclutterRef = useRef(runLabelDeclutter);
  runLabelDeclutterRef.current = runLabelDeclutter;

  // 1. Initialize Leaflet Map once with safe overzoom & canvas vector rendering
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [QENA_CAMPUS_CENTER.lat, QENA_CAMPUS_CENTER.lng],
      zoom: 16,
      minZoom: MAP_MIN_ZOOM,
      maxZoom: MAP_MAX_ZOOM,
      zoomSnap: 0.5,
      zoomDelta: 0.5,
      wheelPxPerZoomLevel: 90,
      preferCanvas: true,
      fadeAnimation: false,
      zoomAnimation: true,
      zoomAnimationThreshold: 4,
      zoomControl: true,
    });

    const baseGroup = L.layerGroup().addTo(map);
    const overlayGroup = L.layerGroup().addTo(map);
    const labelsGroup = L.layerGroup().addTo(map);

    mapRef.current = map;
    baseLayerGroupRef.current = baseGroup;
    overlayLayerGroupRef.current = overlayGroup;
    labelsLayerGroupRef.current = labelsGroup;

    const handleZoomChange = () => {
      setCurrentZoom(map.getZoom());
      checkPharmacyInViewRef.current();
      runLabelDeclutterRef.current();
    };
    const handleMoveEnd = () => {
      checkPharmacyInViewRef.current();
      runLabelDeclutterRef.current();
    };

    map.on('zoomend', handleZoomChange);
    map.on('moveend', handleMoveEnd);

    const resizeObserver = new ResizeObserver(() => {
      if (!mapRef.current) return;
      map.invalidateSize({ animate: false });
      checkPharmacyInViewRef.current();
      runLabelDeclutterRef.current();
    });
    resizeObserver.observe(containerRef.current);

    const timer = window.setTimeout(() => {
      map.invalidateSize({ animate: false });
      checkPharmacyInViewRef.current();
      runLabelDeclutterRef.current();
    }, 180);

    return () => {
      window.clearTimeout(timer);
      resizeObserver.disconnect();
      map.off('zoomend', handleZoomChange);
      map.off('moveend', handleMoveEnd);
      map.remove();
      mapRef.current = null;
      baseLayerGroupRef.current = null;
      overlayLayerGroupRef.current = null;
      labelsLayerGroupRef.current = null;
      labelItemsRef.current = [];
    };
  }, []);

  // 2. Configure free basemap tiles with strict maxNativeZoom (smooth overzoom) + error fallback
  useEffect(() => {
    const baseGroup = baseLayerGroupRef.current;
    if (!baseGroup) return;

    baseGroup.clearLayers();
    esriErrorCountRef.current = 0;
    setUsingTileFallback(false);

    if (mapType === 'roadmap') {
      const osm = L.tileLayer(OSM_STREETS_URL, {
        attribution: '&copy; OpenStreetMap contributors',
        minZoom: MAP_MIN_ZOOM,
        maxNativeZoom: 18,
        maxZoom: MAP_MAX_ZOOM,
        keepBuffer: 6,
        updateWhenIdle: false,
        updateWhenZooming: true,
        errorTileUrl: TRANSPARENT_TILE,
      });
      osm.addTo(baseGroup);
      return;
    }

    if (mapType === 'terrain') {
      const topo = L.tileLayer(OPEN_TOPO_URL, {
        attribution: '&copy; OpenTopoMap &amp; OpenStreetMap',
        minZoom: MAP_MIN_ZOOM,
        maxNativeZoom: 15,
        maxZoom: MAP_MAX_ZOOM,
        keepBuffer: 6,
        updateWhenIdle: false,
        updateWhenZooming: true,
        errorTileUrl: TRANSPARENT_TILE,
      });
      topo.on('tileerror', (e) => {
        const img = e.tile as HTMLImageElement | undefined;
        if (!img || img.dataset.fallback) return;
        img.dataset.fallback = '1';
        const { x, y, z } = e.coords;
        if (z <= 18) {
          img.src = `https://tile.openstreetmap.org/${z}/${x}/${y}.png`;
        }
      });
      topo.addTo(baseGroup);
      return;
    }

    // Satellite / Hybrid: Esri World Imagery with maxNativeZoom: 17 so zoom 17.5–20 overzooms cleanly
    // (avoids blank/white "Map data not yet available" tiles returned by Esri at high zoom in Upper Egypt).
    const osmFallbackUnderlay = L.tileLayer(OSM_STREETS_URL, {
      attribution: '&copy; OpenStreetMap contributors',
      minZoom: MAP_MIN_ZOOM,
      maxNativeZoom: 18,
      maxZoom: MAP_MAX_ZOOM,
      keepBuffer: 6,
      opacity: 0,
      zIndex: 1,
      errorTileUrl: TRANSPARENT_TILE,
    }).addTo(baseGroup);

    const imagery = L.tileLayer(ESRI_IMAGERY_URL, {
      attribution: 'Imagery &copy; Esri, Maxar, Earthstar Geographics',
      minZoom: MAP_MIN_ZOOM,
      maxNativeZoom: 17,
      maxZoom: MAP_MAX_ZOOM,
      keepBuffer: 6,
      updateWhenIdle: false,
      updateWhenZooming: true,
      zIndex: 2,
      errorTileUrl: TRANSPARENT_TILE,
    });

    imagery.on('tileerror', (e) => {
      esriErrorCountRef.current += 1;
      const img = e.tile as HTMLImageElement | undefined;
      if (img && !img.dataset.fallback) {
        img.dataset.fallback = '1';
        const { x, y, z } = e.coords;
        if (z <= 18) {
          img.src = `https://tile.openstreetmap.org/${z}/${x}/${y}.png`;
        }
      }
      if (esriErrorCountRef.current >= 4) {
        osmFallbackUnderlay.setOpacity(1);
        setUsingTileFallback(true);
      }
    });

    imagery.addTo(baseGroup);

    if (mapType === 'hybrid') {
      const refOverlay = L.tileLayer(ESRI_REFERENCE_URL, {
        minZoom: MAP_MIN_ZOOM,
        maxNativeZoom: 15,
        maxZoom: MAP_MAX_ZOOM,
        opacity: 0.85,
        zIndex: 3,
        errorTileUrl: TRANSPARENT_TILE,
      });
      refOverlay.on('tileerror', (e) => {
        const img = e.tile as HTMLImageElement | undefined;
        if (img) img.style.visibility = 'hidden';
      });
      refOverlay.addTo(baseGroup);
    }
  }, [mapType]);

  const is3DZoomReached = currentZoom >= STATION_3D_ZOOM;

  // 3. Draw vector overlays (grid lines, site polygons, corridors, markers, transformers)
  useEffect(() => {
    const overlayGroup = overlayLayerGroupRef.current;
    if (!overlayGroup) return;

    overlayGroup.clearLayers();

    const filteredSites =
      classFilter === 'all'
        ? sites
        : sites.filter((s) => s.weighteClass === classFilter);
    const filteredCorridors =
      classFilter === 'all'
        ? corridors
        : corridors.filter((c) => c.weighteClass === classFilter);

    // 3a. Medium-voltage power grid lines
    if (showPowerGrid) {
      gridLines.forEach((line) => {
        const coords: L.LatLngExpression[] = line.coordinates.map((pt) => [pt.lat, pt.lng]);
        const polyLine = L.polyline(coords, {
          color: '#0ea5e9',
          weight: 2.5,
          opacity: 0.88,
        });
        polyLine.bindTooltip(line.name, { direction: 'top', sticky: true });
        polyLine.addTo(overlayGroup);
      });
    }

    // 3b. Site footprints (polygons)
    filteredSites.forEach((site) => {
      const isSelected = site.id === selectedSiteId;
      const fillColor = getSiteFillColor(site, layerMode);
      const rawPath = site.polygon ?? [
        { lat: site.lat + 0.00035, lng: site.lng - 0.00045 },
        { lat: site.lat + 0.00035, lng: site.lng + 0.00045 },
        { lat: site.lat - 0.00035, lng: site.lng + 0.00045 },
        { lat: site.lat - 0.00035, lng: site.lng - 0.00045 },
      ];
      const latLngs: L.LatLngExpression[] = rawPath.map((pt) => [pt.lat, pt.lng]);

      const poly = L.polygon(latLngs, {
        color: isSelected ? '#0f172a' : '#ffffff',
        weight: isSelected ? 3 : 1.5,
        opacity: 0.95,
        fillColor,
        fillOpacity: layerMode === 'lighting' ? 0.22 : isSelected ? 0.62 : 0.4,
      });
      poly.bindTooltip(
        `#${site.rank} ${site.name.replace(' — جامعة قنا', '')} (${site.suitabilityScore}/100)`,
        { direction: 'top', sticky: true }
      );
      poly.bindPopup(
        buildSitePopupContent(site, () => open3DPanelRef.current()),
        { maxWidth: 300 }
      );
      poly.on('click', () => {
        onSelectSiteRef.current(site.id);
        onSelectCorridorRef.current(null);
      });
      poly.addTo(overlayGroup);
    });

    // 3c. Street lighting corridors (Classes 1..4)
    filteredCorridors.forEach((corridor) => {
      const isSelected = corridor.id === selectedCorridorId;
      const strokeColor = getWeighteColorHex(corridor.weighteClass);
      const latLngs: L.LatLngExpression[] = corridor.path.map((pt) => [pt.lat, pt.lng]);

      const line = L.polyline(latLngs, {
        color: strokeColor,
        weight:
          isSelected
            ? 8
            : layerMode === 'lighting'
            ? corridor.weighteClass === 4
              ? 7
              : 6
            : corridor.weighteClass === 4
            ? 6
            : 4.5,
        opacity: isSelected ? 1 : layerMode === 'lighting' ? 0.96 : 0.88,
      });
      line.bindTooltip(
        `${corridor.name} — ${CLASS_META[corridor.weighteClass].shortLabel} (${corridor.poleCount} نقطة)`,
        { direction: 'top', sticky: true }
      );
      line.bindPopup(buildCorridorPopupContent(corridor), { maxWidth: 300 });
      line.on('click', () => {
        onSelectCorridorRef.current(corridor.id);
      });
      line.addTo(overlayGroup);

      // Midpoint badge marker
      const mid = corridor.path[Math.floor(corridor.path.length / 2)];
      if (mid) {
        const badgeIcon = L.divIcon({
          html: createCorridorBadgeElement(corridor, isSelected),
          className: 'greenqu-div-icon',
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        });
        const badgeMarker = L.marker([mid.lat, mid.lng], {
          icon: badgeIcon,
          zIndexOffset: isSelected ? 500 : 200,
        });
        badgeMarker.bindTooltip(
          `${corridor.name} (${corridor.poleCount} نقطة · ${corridor.totalEnergyKwh.toLocaleString('en-US')} kWh)`,
          { direction: 'top', offset: [0, -14] }
        );
        badgeMarker.bindPopup(buildCorridorPopupContent(corridor), { maxWidth: 300 });
        badgeMarker.on('click', () => {
          onSelectCorridorRef.current(corridor.id);
        });
        badgeMarker.addTo(overlayGroup);
      }
    });

    // 3d. Dashed connector from selected site to nearest transformer
    if (showPowerGrid && selectedSiteId) {
      const sel = sites.find((s) => s.id === selectedSiteId);
      if (sel && transformers.length > 0) {
        let closest = transformers[0];
        let minD = Infinity;
        transformers.forEach((t) => {
          const d = Math.hypot(t.lat - sel.lat, t.lng - sel.lng);
          if (d < minD) {
            minD = d;
            closest = t;
          }
        });

        const connector = L.polyline(
          [
            [sel.lat, sel.lng],
            [closest.lat, closest.lng],
          ],
          {
            color: '#f59e0b',
            weight: 3,
            dashArray: '7, 7',
            opacity: 0.95,
          }
        );
        connector.bindTooltip(
          `مسار الربط الأقرب إلى ${closest.name} (${sel.gridDistanceM} م)`,
          { direction: 'top', sticky: true }
        );
        connector.addTo(overlayGroup);
      }
    }

    // 3e. Transformers markers
    if (showPowerGrid) {
      transformers.forEach((t) => {
        const icon = L.divIcon({
          html: createTransformerIconElement(),
          className: 'greenqu-div-icon',
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        });
        const marker = L.marker([t.lat, t.lng], {
          icon,
          zIndexOffset: 300,
        });
        marker.bindTooltip(`${t.name} (${t.voltageKv})`, {
          direction: 'top',
          offset: [0, -14],
        });
        marker.bindPopup(buildTransformerPopupContent(t), { maxWidth: 260 });
        marker.addTo(overlayGroup);
      });
    }

    // 3f. Campus sites pin markers (SW Maps & GIS-proposed)
    filteredSites.forEach((site) => {
      const isSelected = site.id === selectedSiteId;
      const isSwMaps = site.sourceType === 'sw_maps';
      const icon = L.divIcon({
        html: createSitePinElement(site, isSelected, layerMode),
        className: 'greenqu-div-icon',
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      });
      const marker = L.marker([site.lat, site.lng], {
        icon,
        zIndexOffset: isSelected ? 800 : isSwMaps ? 650 : 550,
      });
      marker.bindTooltip(
        `${site.name.replace(' — جامعة قنا', '')} · ${CLASS_META[site.weighteClass].shortLabel}`,
        { direction: 'top', offset: [0, -34] }
      );
      marker.bindPopup(
        buildSitePopupContent(site, () => open3DPanelRef.current()),
        {
          maxWidth: 300,
          offset: [0, -28],
        }
      );
      marker.on('click', () => {
        onSelectSiteRef.current(site.id);
        onSelectCorridorRef.current(null);
      });
      marker.addTo(overlayGroup);

      // Final zoom-stage 3D Station Badge Marker (only appears at zoom >= 18 at Behind Faculty of Pharmacy)
      if (site.id === STATION_3D_SITE_ID && is3DZoomReached) {
        const badge3D = el(
          'button',
          'px-2 py-1 rounded-md bg-slate-900/95 hover:bg-emerald-800 text-amber-300 border border-amber-400 shadow-lg text-[10px] font-bold whitespace-nowrap cursor-pointer -translate-x-1/2 -translate-y-full flex items-center gap-1',
          '📦 مجسم المحطة 3D'
        );
        badge3D.type = 'button';
        const marker3D = L.marker([site.lat + 0.00022, site.lng], {
          icon: L.divIcon({
            html: badge3D,
            className: 'greenqu-div-icon',
            iconSize: [0, 0],
            iconAnchor: [0, 12],
          }),
          zIndexOffset: 980,
        });
        marker3D.bindTooltip('اضغط لفتح مجسم المحطة ثلاثي الأبعاد (3D)', {
          direction: 'top',
          offset: [0, -26],
        });
        marker3D.on('click', () => {
          onSelectSiteRef.current(site.id);
          onSelectCorridorRef.current(null);
          open3DPanelRef.current();
        });
        marker3D.addTo(overlayGroup);
      }
    });
  }, [
    sites,
    corridors,
    gridLines,
    transformers,
    selectedSiteId,
    selectedCorridorId,
    classFilter,
    layerMode,
    showPowerGrid,
    is3DZoomReached,
  ]);

  const isCompactLabels = currentZoom >= 18.5;

  // 4. Zoom-triggered, collision-free Building & Zone Name Labels (all 4 classes)
  useEffect(() => {
    const labelsGroup = labelsLayerGroupRef.current;
    if (!labelsGroup) return;

    labelsGroup.clearLayers();
    labelItemsRef.current = [];

    if (!showBuildingLabels) return;

    const isCompact = isCompactLabels;
    const filteredSites =
      classFilter === 'all'
        ? sites
        : sites.filter((s) => s.weighteClass === classFilter);
    const filteredCorridors =
      classFilter === 'all'
        ? corridors
        : corridors.filter((c) => c.weighteClass === classFilter);

    const newItems: DeclutterLabelItem[] = [];

    // Site / Building Labels (Class 4..1, SW Maps & GIS-proposed)
    filteredSites.forEach((site) => {
      const isSelected = site.id === selectedSiteId;
      const isSwMaps = site.sourceType === 'sw_maps';
      const labelText =
        site.rank === 1
          ? `★ #1 ${shortSiteLabel(site.name)}`
          : `#${site.rank} ${shortSiteLabel(site.name)}`;
      const tag =
        site.rank === 1
          ? 'الأفضل للمحطة'
          : isSwMaps
          ? 'SW Maps'
          : CLASS_META[site.weighteClass].labelTag;

      const labelEl = createBuildingLabelElement(
        labelText,
        tag,
        site.weighteClass,
        isSelected,
        isDarkBasemap,
        isCompact,
        'site'
      );

      const marker = L.marker([site.lat, site.lng], {
        icon: L.divIcon({
          html: labelEl,
          className: 'greenqu-div-icon',
          iconSize: [0, 0],
          iconAnchor: [0, -6],
        }),
        zIndexOffset: isSelected ? 900 : 700,
      });

      marker.bindPopup(
        buildSitePopupContent(site, () => open3DPanelRef.current()),
        {
          maxWidth: 300,
          offset: [0, -10],
        }
      );
      marker.on('click', () => {
        onSelectSiteRef.current(site.id);
        onSelectCorridorRef.current(null);
      });
      marker.addTo(labelsGroup);

      const charPx = isCompact ? 5.2 : 6.0;
      const estWidth = Math.min(220, (labelText.length + tag.length) * charPx + 30);
      newItems.push({
        id: `lbl-site-${site.id}`,
        lat: site.lat,
        lng: site.lng,
        priority: (isSelected ? 1000 : 500) + site.weighteClass * 20 + (isSwMaps ? 15 : 0),
        estWidth,
        estHeight: isCompact ? 18 : 22,
        offsetY: 6,
        marker,
        minZoom: LABELS_AUTO_ZOOM,
      });
    });

    // Corridor / Zone Labels (including Class 1 unproposed/low-suitability areas!)
    filteredCorridors.forEach((corridor) => {
      const mid = corridor.path[Math.floor(corridor.path.length / 2)];
      if (!mid) return;
      const isSelected = corridor.id === selectedCorridorId;
      const labelText = shortCorridorLabel(corridor.name);
      const tag = CLASS_META[corridor.weighteClass].labelTag;

      const labelEl = createBuildingLabelElement(
        labelText,
        tag,
        corridor.weighteClass,
        isSelected,
        isDarkBasemap,
        true,
        'corridor'
      );

      const marker = L.marker([mid.lat, mid.lng], {
        icon: L.divIcon({
          html: labelEl,
          className: 'greenqu-div-icon',
          iconSize: [0, 0],
          iconAnchor: [0, -14],
        }),
        zIndexOffset: isSelected ? 880 : 350,
      });

      marker.bindPopup(buildCorridorPopupContent(corridor), {
        maxWidth: 300,
        offset: [0, -10],
      });
      marker.on('click', () => {
        onSelectCorridorRef.current(corridor.id);
      });
      marker.addTo(labelsGroup);

      const estWidth = Math.min(230, (labelText.length + tag.length) * 5.1 + 26);
      newItems.push({
        id: `lbl-cor-${corridor.id}`,
        lat: mid.lat,
        lng: mid.lng,
        priority: (isSelected ? 950 : 250) + corridor.weighteClass * 15,
        estWidth,
        estHeight: 18,
        offsetY: 14,
        marker,
        minZoom: CORRIDOR_LABELS_ZOOM,
      });
    });

    // Transformer Labels at higher zoom
    if (showPowerGrid) {
      transformers.forEach((t) => {
        const shortName = t.name.replace(' — جامعة قنا', '');
        const labelEl = createBuildingLabelElement(
          shortName,
          t.voltageKv,
          3,
          false,
          isDarkBasemap,
          true,
          'transformer'
        );
        const marker = L.marker([t.lat, t.lng], {
          icon: L.divIcon({
            html: labelEl,
            className: 'greenqu-div-icon',
            iconSize: [0, 0],
            iconAnchor: [0, -14],
          }),
          zIndexOffset: 260,
        });
        marker.bindPopup(buildTransformerPopupContent(t), { maxWidth: 260 });
        marker.addTo(labelsGroup);

        newItems.push({
          id: `lbl-tr-${t.id}`,
          lat: t.lat,
          lng: t.lng,
          priority: 180,
          estWidth: Math.min(200, shortName.length * 5.0 + 48),
          estHeight: 18,
          offsetY: 14,
          marker,
          minZoom: 17,
        });
      });
    }

    labelItemsRef.current = newItems;
    // Run declutter right after Leaflet finishes placing marker DOM elements
    requestAnimationFrame(() => runLabelDeclutterRef.current());
  }, [
    sites,
    corridors,
    transformers,
    selectedSiteId,
    selectedCorridorId,
    classFilter,
    showPowerGrid,
    showBuildingLabels,
    isDarkBasemap,
    isCompactLabels,
  ]);

  // 5. Smooth pan when user selects a site from sidebar/table
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedSiteId || selectedCorridorId) return;
    const target = sites.find((s) => s.id === selectedSiteId);
    if (!target) return;
    map.panTo([target.lat, target.lng], { animate: true, duration: 0.45 });
  }, [selectedSiteId, selectedCorridorId, sites]);

  const layerOptions: { id: MapLayerMode; label: string }[] = [
    { id: 'suitability', label: 'الملاءمة الكلية' },
    { id: 'lighting', label: 'محاور الإنارة' },
    { id: 'solar', label: 'الإشعاع الشمسي' },
    { id: 'grid', label: 'القرب من الشبكة' },
  ];

  const handleRecenter = () => {
    if (mapRef.current) {
      mapRef.current.setView([QENA_CAMPUS_CENTER.lat, QENA_CAMPUS_CENTER.lng], 16, {
        animate: true,
      });
    }
  };

  const labelsActive = showBuildingLabels && currentZoom >= LABELS_AUTO_ZOOM;

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
      {/* Primary Toolbar */}
      <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-white">
        <div className="flex items-center gap-2 min-w-0">
          <Layers className="w-4 h-4 text-slate-600 shrink-0" />
          <h2 className="text-sm font-semibold text-slate-900">
            خريطة الملاءمة المكانية — حرم جامعة قنا (26.1948°N, 32.7442°E)
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {layerOptions.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangeLayerMode(opt.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  layerMode === opt.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() =>
              onChangeMapType(
                mapType === 'hybrid' || mapType === 'satellite' ? 'roadmap' : 'hybrid'
              )
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <MapIcon className="w-3.5 h-3.5 text-slate-500" />
            <span>
              {mapType === 'hybrid' || mapType === 'satellite'
                ? 'خريطة طرق (OSM)'
                : 'قمر صناعي (Esri)'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setShowBuildingLabels((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              showBuildingLabels
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Tag className="w-3.5 h-3.5" />
            <span>أسماء المباني</span>
          </button>

          <button
            type="button"
            onClick={onTogglePowerGrid}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              showPowerGrid
                ? 'bg-sky-50 border-sky-200 text-sky-800'
                : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
            <span>محولات 11/0.4 kV</span>
          </button>
        </div>
      </div>

      {/* Weighte_va 4-Class Filter Bar */}
      <div className="px-4 py-2.5 border-b border-slate-100 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-medium text-slate-500 ml-1">
            تصفية الفئات (Weighte_va):
          </span>
          <button
            type="button"
            onClick={() => onChangeClassFilter('all')}
            className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              classFilter === 'all'
                ? 'bg-slate-900 text-white'
                : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
            }`}
          >
            الكل ({totalPointsCount.toLocaleString('en-US')} نقطة · {sites.length} مواقع)
          </button>

          {classSummary.map((item) => {
            const isActive = classFilter === item.weighteClass;
            return (
              <button
                key={item.weighteClass}
                type="button"
                onClick={() => onChangeClassFilter(item.weighteClass)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
                  isActive
                    ? 'text-white border-transparent shadow-sm'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
                style={isActive ? { backgroundColor: item.meta.colorHex } : undefined}
              >
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    isActive ? 'bg-white' : item.meta.dotClass
                  }`}
                />
                <span>
                  {item.meta.shortLabel} ({item.pointCount.toLocaleString('en-US')}
                  {item.siteCount > 0 ? ` · ${item.siteCount} موقع` : ''})
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={handleRecenter}
          className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-700 hover:text-amber-800 whitespace-nowrap cursor-pointer"
        >
          <Navigation className="w-3 h-3" />
          <span>توسيط على جامعة قنا</span>
        </button>
      </div>

      {/* Interactive Leaflet Map Canvas */}
      <div
        className={`relative h-[490px] w-full ${
          isDarkBasemap ? 'bg-slate-800' : 'bg-slate-200'
        }`}
      >
        <div
          ref={containerRef}
          className={`h-full w-full z-0 ${
            isDarkBasemap ? 'greenqu-leaflet-dark' : 'greenqu-leaflet-light'
          }`}
          aria-label="الخريطة التفاعلية لحرم جامعة قنا"
        />

        {/* Compact Zoom, Auto-Label & 3D Stage Indicator */}
        <div className="absolute top-3 right-3 z-[400] bg-white/92 backdrop-blur-sm border border-slate-200 rounded-lg px-2.5 py-1 text-[10.5px] font-medium text-slate-700 shadow-sm flex flex-wrap items-center gap-2 pointer-events-none">
          <span className="font-mono-tabular font-semibold text-slate-900">
            Z{currentZoom.toFixed(1)}
          </span>
          <span aria-hidden="true" className="text-slate-300">|</span>
          <span className={labelsActive ? 'text-emerald-700' : 'text-slate-500'}>
            {!showBuildingLabels
              ? 'أسماء المباني مخفية'
              : currentZoom >= LABELS_AUTO_ZOOM
              ? 'أسماء المباني ظاهرة'
              : `قرّب إلى ${LABELS_AUTO_ZOOM}+ لعرض الأسماء`}
          </span>
          {currentZoom >= LABELS_AUTO_ZOOM && currentZoom < STATION_3D_ZOOM && (
            <>
              <span aria-hidden="true" className="text-slate-300">|</span>
              <span className="text-amber-700">
                قرّب إلى {STATION_3D_ZOOM}+ لمجسم 3D
              </span>
            </>
          )}
          {currentZoom >= STATION_3D_ZOOM && (
            <>
              <span aria-hidden="true" className="text-slate-300">|</span>
              <span className="text-emerald-700 font-semibold">مجسم 3D مُفعّل</span>
            </>
          )}
          {currentZoom > 17 && (mapType === 'hybrid' || mapType === 'satellite') && (
            <>
              <span aria-hidden="true" className="text-slate-300">|</span>
              <span className="text-sky-700">تكبير رقمي</span>
            </>
          )}
        </div>

        {/* Zoom-Triggered / Manual Embedded 3D Station Preview Panel */}
        {show3DPanel && (
          <div
            className={`absolute z-[500] bg-white border border-slate-300 rounded-xl shadow-2xl overflow-hidden flex flex-col ${
              panel3DExpanded
                ? 'inset-3'
                : 'bottom-3 left-3 w-[calc(100%-1.5rem)] sm:w-[370px] h-[270px]'
            }`}
          >
            <div className="px-3 py-2 bg-slate-900 text-white flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <Box className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span className="text-[11px] font-bold truncate">
                  مجسم المحطة 3D — خلف كلية الصيدلة
                </span>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <a
                  href={STATION_3D_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-semibold transition-colors whitespace-nowrap"
                >
                  <ExternalLink className="w-3 h-3" />
                  <span>فتح في نافذة جديدة</span>
                </a>
                <button
                  type="button"
                  onClick={() => setPanel3DExpanded((v) => !v)}
                  title={panel3DExpanded ? 'تصغير' : 'توسيع'}
                  className="p-1 rounded hover:bg-white/15 text-slate-200 hover:text-white cursor-pointer"
                  aria-label={panel3DExpanded ? 'تصغير نافذة 3D' : 'توسيع نافذة 3D'}
                >
                  {panel3DExpanded ? (
                    <Minimize2 className="w-3.5 h-3.5" />
                  ) : (
                    <Maximize2 className="w-3.5 h-3.5" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setManual3DOpen(false);
                    setDismissed3D(true);
                  }}
                  title="إغلاق"
                  className="p-1 rounded hover:bg-white/15 text-slate-200 hover:text-white cursor-pointer"
                  aria-label="إغلاق معاينة 3D"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="flex-1 bg-slate-950 relative">
              <iframe
                src={STATION_3D_URL}
                title="مجسم المحطة ثلاثي الأبعاد — خلف كلية الصيدلة"
                className="w-full h-full border-0"
                loading="lazy"
                allow="fullscreen; xr-spatial-tracking"
                referrerPolicy="no-referrer-when-downgrade"
              />
            </div>

            <div className="px-3 py-1.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2 text-[10px] text-slate-600 shrink-0">
              <span>إذا لم يظهر المجسم بسبب قيود التضمين:</span>
              <a
                href={STATION_3D_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="text-emerald-700 hover:text-emerald-800 font-semibold underline whitespace-nowrap"
              >
                فتح المجسم مباشرة
              </a>
            </div>
          </div>
        )}

        {/* Cartographic Legend Overlay */}
        <div className="absolute bottom-3 right-3 z-[400] max-w-[92%] sm:max-w-xs bg-white/95 backdrop-blur-sm border border-slate-200 rounded-lg px-3 py-2.5 text-xs text-slate-700 shadow-md">
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <span className="font-bold text-slate-900">
              دليل فئات الملاءمة (Weighte_va)
            </span>
            <span className="text-[10px] font-mono-tabular text-slate-500">
              {totalPointsCount.toLocaleString('en-US')} نقطة · {sites.length} مواقع
            </span>
          </div>

          <div className="space-y-1">
            {classSummary.map((item) => (
              <button
                key={item.weighteClass}
                type="button"
                onClick={() =>
                  onChangeClassFilter(
                    classFilter === item.weighteClass ? 'all' : item.weighteClass
                  )
                }
                className={`w-full flex items-center justify-between gap-3 px-1.5 py-0.5 rounded text-right transition-colors cursor-pointer ${
                  classFilter === item.weighteClass
                    ? 'bg-slate-100 font-semibold text-slate-900'
                    : 'hover:bg-slate-50'
                }`}
              >
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className={`w-2.5 h-2.5 rounded-sm shrink-0 ${item.meta.dotClass}`}
                  />
                  <span className="text-[11px]">{item.meta.legendLabel}</span>
                </span>
                <span className="text-[10px] font-mono-tabular text-slate-600 whitespace-nowrap shrink-0">
                  {item.pointCount.toLocaleString('en-US')} نقطة
                  {item.siteCount > 0 ? ` · ${item.siteCount} موقع` : ''}
                </span>
              </button>
            ))}
          </div>

          <div className="mt-2 pt-1.5 border-t border-slate-200/80 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px]">
            <span className="inline-flex items-center gap-1 font-medium text-emerald-800">
              <span className="w-2 h-2 rounded-full bg-emerald-600 inline-block" />
              <span>رصد ميداني (SW Maps)</span>
            </span>
            <span className="inline-flex items-center gap-1 font-medium text-sky-800">
              <span className="w-2 h-2 rounded-full bg-sky-600 inline-block" />
              <span>مقترح (GIS)</span>
            </span>
            <span className="inline-flex items-center gap-1 font-medium text-slate-600">
              <span className="w-3 h-0.5 bg-sky-500 inline-block" />
              <span>شبكة 11/0.4 kV</span>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
