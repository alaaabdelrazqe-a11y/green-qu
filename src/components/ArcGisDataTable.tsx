import React, { useMemo, useRef, useState } from 'react';
import { Download, FileSpreadsheet, RotateCcw, Search, Upload } from 'lucide-react';
import { LightingCorridor, ScoredCampusSite } from '../types/gis';
import { exportRankedSitesToCsv, generateArcGisCsvTemplate } from '../utils/arcgisParser';

interface ArcGisDataTableProps {
  sites: ScoredCampusSite[];
  corridors: LightingCorridor[];
  selectedSiteId: string | null;
  onSelectSite: (siteId: string) => void;
  selectedCorridorId: string | null;
  onSelectCorridor: (corridorId: string) => void;
  onGenerateReport: (site: ScoredCampusSite) => void;
  onImportFile: (file: File) => void;
  onResetDefaultData: () => void;
  isCustomDataset: boolean;
  importError: string | null;
}

type DatasetViewMode = 'corridors' | 'rooftops';
type SourceFilter = 'all' | 'sw_maps' | 'gis_proposed';

export const ArcGisDataTable: React.FC<ArcGisDataTableProps> = ({
  sites,
  corridors,
  selectedSiteId,
  onSelectSite,
  selectedCorridorId,
  onSelectCorridor,
  onGenerateReport,
  onImportFile,
  onResetDefaultData,
  isCustomDataset,
  importError,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [viewMode, setViewMode] = useState<DatasetViewMode>('rooftops');
  const [searchQuery, setSearchQuery] = useState('');
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>('all');

  const filteredSites = useMemo(() => {
    return sites.filter((site) => {
      const siteSource = site.sourceType === 'sw_maps' ? 'sw_maps' : 'gis_proposed';
      const matchesFilter = sourceFilter === 'all' || siteSource === sourceFilter;
      const q = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !q ||
        site.name.toLowerCase().includes(q) ||
        site.code.toLowerCase().includes(q) ||
        site.nearestTransformer.toLowerCase().includes(q);
      return matchesFilter && matchesSearch;
    });
  }, [sites, sourceFilter, searchQuery]);

  const filteredCorridors = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return corridors.filter(
      (c) =>
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        c.nearestTransformer.toLowerCase().includes(q)
    );
  }, [corridors, searchQuery]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    onImportFile(file);
    e.target.value = '';
  };

  const triggerDownload = (filename: string, content: string) => {
    const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const filterTabs: { id: SourceFilter; label: string }[] = [
    { id: 'all', label: `الكل (${sites.length})` },
    {
      id: 'sw_maps',
      label: `رصد ميداني SW Maps (${sites.filter((s) => s.sourceType === 'sw_maps').length})`,
    },
    {
      id: 'gis_proposed',
      label: `مقترح GIS (${sites.filter((s) => s.sourceType !== 'sw_maps').length})`,
    },
  ];

  return (
    <section
      id="arcgis-data"
      className="bg-white border border-slate-200 rounded-xl overflow-hidden"
    >
      {/* Header & ArcGIS Pro Import/Export Actions */}
      <div className="px-5 py-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            إدارة بيانات SW Maps و ArcGIS Pro — جامعة قنا (CSV / Excel / GeoJSON)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            استعرض المواقع المرصودة ميدانياً ببرنامج SW Maps والمواقع المقترحة من التحليل المكاني (GIS) وإنتاجية محاور الإنارة (2,034 عموداً).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>رفع CSV / Excel / GeoJSON</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,.xlsx,.xls,.json,.geojson"
            onChange={handleFileChange}
            className="hidden"
          />

          <button
            type="button"
            onClick={() =>
              triggerDownload('نموذج_بيانات_جامعة_قنا_ArcGIS.csv', generateArcGisCsvTemplate())
            }
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-slate-500" />
            <span>تحميل نموذج CSV</span>
          </button>

          <button
            type="button"
            onClick={() =>
              triggerDownload('نتائج_ملاءمة_جامعة_قنا.csv', exportRankedSitesToCsv(sites))
            }
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-slate-500" />
            <span>تصدير النتائج</span>
          </button>

          {isCustomDataset && (
            <button
              type="button"
              onClick={onResetDefaultData}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 hover:bg-amber-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>استعادة بيانات جامعة قنا</span>
            </button>
          )}
        </div>
      </div>

      {importError && (
        <div className="mx-5 mt-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
          {importError}
        </div>
      )}

      {/* Dataset Switcher + Search Toolbar */}
      <div className="px-5 py-3 border-b border-slate-100 bg-slate-50/70 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
            <button
              type="button"
              onClick={() => setViewMode('rooftops')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                viewMode === 'rooftops'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              المواقع المرصودة والمباني ({sites.length})
            </button>
            <button
              type="button"
              onClick={() => setViewMode('corridors')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                viewMode === 'corridors'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              محاور الطرق والإنارة (2,034 نقطة)
            </button>
          </div>

          {viewMode === 'rooftops' && (
            <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
              {filterTabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSourceFilter(tab.id)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    sourceFilter === tab.id
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="relative w-full md:w-64">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="بحث بالاسم أو الرمز أو المحول..."
            className="w-full bg-white border border-slate-200 rounded-lg pr-8 pl-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-amber-500"
          />
        </div>
      </div>

      {/* Table Content */}
      <div className="overflow-x-auto">
        {viewMode === 'corridors' ? (
          filteredCorridors.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              لا توجد محاور مطابقة لبحثك.
            </div>
          ) : (
            <table className="w-full text-right border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500">
                  <th className="py-3 px-4 whitespace-nowrap">الفئة Weighte_va</th>
                  <th className="py-3 px-4 whitespace-nowrap">محور الطريق / الممر</th>
                  <th className="py-3 px-4 whitespace-nowrap text-left">عدد الأعمدة</th>
                  <th className="py-3 px-4 whitespace-nowrap text-left">متوسط الإشعاع</th>
                  <th className="py-3 px-4 whitespace-nowrap text-left">متوسط العمود</th>
                  <th className="py-3 px-4 whitespace-nowrap text-left">الإنتاج السنوي</th>
                  <th className="py-3 px-4 whitespace-nowrap text-left">المنسوب (DEM)</th>
                  <th className="py-3 px-4 whitespace-nowrap text-left">إحداثيات UTM 36N</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredCorridors.map((corridor) => {
                  const isSelected = corridor.id === selectedCorridorId;
                  return (
                    <tr
                      key={corridor.id}
                      onClick={() => onSelectCorridor(corridor.id)}
                      className={`transition-colors cursor-pointer ${
                        isSelected ? 'bg-amber-50/70' : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="py-3 px-4 whitespace-nowrap font-mono-tabular font-semibold">
                        <span
                          className={
                            corridor.weighteClass === 4
                              ? 'text-emerald-700'
                              : corridor.weighteClass === 3
                              ? 'text-sky-700'
                              : corridor.weighteClass === 2
                              ? 'text-amber-700'
                              : 'text-red-700'
                          }
                        >
                          فئة {corridor.weighteClass}
                        </span>
                      </td>
                      <td className="py-3 px-4 min-w-[220px]">
                        <div className="font-semibold text-slate-900">{corridor.name}</div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          <span className="font-mono-tabular">{corridor.code}</span>
                          <span className="mx-1" aria-hidden="true">·</span>
                          <span>{corridor.nearestTransformer}</span>
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono-tabular font-bold text-slate-900 text-left whitespace-nowrap">
                        {corridor.poleCount.toLocaleString('en-US')}
                      </td>
                      <td className="py-3 px-4 font-mono-tabular text-slate-700 text-left whitespace-nowrap">
                        {corridor.avgSolarRadiation.toFixed(2)} kWh/m²
                      </td>
                      <td className="py-3 px-4 font-mono-tabular text-slate-700 text-left whitespace-nowrap">
                        {corridor.avgEnergyPerPoleKwh.toFixed(2)} kWh
                      </td>
                      <td className="py-3 px-4 font-mono-tabular font-semibold text-emerald-700 text-left whitespace-nowrap">
                        {corridor.totalEnergyKwh.toLocaleString('en-US')} kWh
                      </td>
                      <td className="py-3 px-4 font-mono-tabular text-slate-700 text-left whitespace-nowrap">
                        {corridor.elevationM} م
                      </td>
                      <td className="py-3 px-4 font-mono-tabular text-slate-500 text-left whitespace-nowrap">
                        {corridor.utmX}E · {corridor.utmY}N
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )
        ) : filteredSites.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            لا توجد مواقع مطابقة لمعايير البحث أو التصفية الحالية.
          </div>
        ) : (
          <table className="w-full text-right border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500">
                <th className="py-3 px-4 whitespace-nowrap">الترتيب</th>
                <th className="py-3 px-4 whitespace-nowrap">الموقع ومصدر الرصد</th>
                <th className="py-3 px-4 whitespace-nowrap text-left">الإحداثيات (WGS84 / UTM 36N)</th>
                <th className="py-3 px-4 whitespace-nowrap">درجة الملاءمة</th>
                <th className="py-3 px-4 whitespace-nowrap text-left">المساحة الصافية</th>
                <th className="py-3 px-4 whitespace-nowrap text-left">الإشعاع الشمسي</th>
                <th className="py-3 px-4 whitespace-nowrap text-left">الانحدار</th>
                <th className="py-3 px-4 whitespace-nowrap text-left">البعد للطرق</th>
                <th className="py-3 px-4 whitespace-nowrap text-left">البعد للمحول</th>
                <th className="py-3 px-4 whitespace-nowrap text-left">القدرة</th>
                <th className="py-3 px-4 whitespace-nowrap text-center">تقرير</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filteredSites.map((site) => {
                const isSelected = site.id === selectedSiteId;
                const isTopRank = site.rank === 1;
                return (
                  <tr
                    key={site.id}
                    onClick={() => onSelectSite(site.id)}
                    className={`transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-amber-50/70'
                        : isTopRank
                        ? 'bg-emerald-50/45 hover:bg-emerald-50/75'
                        : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="py-3 px-4 font-mono-tabular font-bold text-slate-900 whitespace-nowrap">
                      #{site.rank}
                      {site.rankDelta !== 0 && (
                        <span
                          className={`mr-1.5 text-[11px] font-medium ${
                            site.rankDelta > 0 ? 'text-emerald-700' : 'text-red-600'
                          }`}
                        >
                          ({site.rankDelta > 0 ? `+${site.rankDelta}` : site.rankDelta})
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 min-w-[260px]">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-semibold text-slate-900">{site.name}</span>
                        {isTopRank && (
                          <span className="px-1.5 py-0.5 rounded bg-emerald-700 text-white text-[10px] font-bold">
                            الأفضل للمحطة
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-1 flex flex-wrap items-center gap-1.5">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border ${
                            site.sourceType === 'sw_maps'
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              : 'bg-sky-50 text-sky-800 border-sky-200'
                          }`}
                        >
                          {site.sourceType === 'sw_maps'
                            ? 'رصد ميداني (SW Maps)'
                            : 'موقع مقترح من التحليل المكاني (GIS)'}
                        </span>
                        <span className="font-mono-tabular">{site.code}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono-tabular text-[11px] text-slate-700 text-left whitespace-nowrap">
                      <div>
                        {site.lat.toFixed(6)}° N, {site.lng.toFixed(6)}° E
                      </div>
                      <div className="text-slate-500">
                        {site.utmX.toFixed(2)} E, {site.utmY.toFixed(2)} N
                      </div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className="font-mono-tabular font-bold text-slate-900">
                        {site.suitabilityScore}
                      </span>
                      <span
                        className={`mr-1.5 text-[11px] font-medium ${
                          site.weighteClass === 4
                            ? 'text-emerald-700'
                            : site.weighteClass === 3
                            ? 'text-sky-700'
                            : site.weighteClass === 2
                            ? 'text-amber-700'
                            : 'text-red-700'
                        }`}
                      >
                        · فئة {site.weighteClass}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono-tabular text-slate-700 text-left whitespace-nowrap">
                      {site.usableAreaSqm.toLocaleString('en-US')} م²
                    </td>
                    <td className="py-3 px-4 font-mono-tabular text-slate-700 text-left whitespace-nowrap">
                      {site.solarRadiation.toLocaleString('en-US')} kWh/m²
                    </td>
                    <td className="py-3 px-4 font-mono-tabular text-slate-700 text-left whitespace-nowrap">
                      {site.slopeDeg}°
                    </td>
                    <td className="py-3 px-4 font-mono-tabular text-slate-700 text-left whitespace-nowrap">
                      {site.roadDistanceM} م
                    </td>
                    <td className="py-3 px-4 font-mono-tabular text-slate-700 text-left whitespace-nowrap">
                      {site.gridDistanceM} م
                    </td>
                    <td className="py-3 px-4 font-mono-tabular font-semibold text-slate-900 text-left whitespace-nowrap">
                      {site.capacityKw.toLocaleString('en-US')} kWp
                    </td>
                    <td
                      className="py-3 px-4 text-center whitespace-nowrap"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => onGenerateReport(site)}
                        className="px-2.5 py-1 text-[11px] font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors cursor-pointer"
                      >
                        تقرير فني
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
};
