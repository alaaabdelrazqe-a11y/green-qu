import { useEffect, useMemo, useState } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import { FileText, Image as ImageIcon, MessageSquare } from 'lucide-react';
import { ArcGisDataTable } from './components/ArcGisDataTable';
import { CampusGoogleMap } from './components/CampusGoogleMap';
import { ClimateTopographyPanel } from './components/ClimateTopographyPanel';
import { GisAssistantPanel } from './components/GisAssistantPanel';
import { MultimodalMapAnalyzer } from './components/MultimodalMapAnalyzer';
import { OverviewDashboard } from './components/OverviewDashboard';
import { ScenarioSimulatorPanel } from './components/ScenarioSimulatorPanel';
import { SiteInspector } from './components/SiteInspector';
import { SmartReportView } from './components/SmartReportView';
import { ScientificCriteriaCard } from './components/ScientificCriteriaCard';
import { SuitabilityMapCard } from './components/SuitabilityMapCard';
import { TopBuildingsComparisonCard } from './components/TopBuildingsComparisonCard';
import {
  CAMPUS_LIGHTING_CORRIDORS,
  DEFAULT_POLE_CALCULATOR,
  DEFAULT_WEIGHTS,
  INITIAL_CAMPUS_SITES,
  INITIAL_GRID_LINES,
  INITIAL_TRANSFORMERS,
  LIGHTING_PROJECT_TOTALS,
  QENA_CLIMATE_SPECS,
  QENA_PROJECTION_INFO,
} from './data/qenaGraduationData';
import {
  CampusSiteRaw,
  CriteriaWeights,
  GoogleMapTypeMode,
  MapLayerMode,
  PoleCalculatorParams,
  ScoredCampusSite,
  TechnicalReportData,
  WeighteClass,
} from './types/gis';
import { parseArcGisUploadFile } from './utils/arcgisParser';
import {
  calculatePoleEnergyOutput,
  normalizeWeights,
  scoreAndRankSites,
} from './utils/suitability';

type WorkspaceTab = 'overview' | 'map' | 'climate' | 'scenarios' | 'data' | 'report';
type MapSidebarTab = 'assistant' | 'multimodal';
type MapSubTab = 'all' | 'suitability' | 'interactive';

const NAV_TABS: { id: WorkspaceTab; label: string }[] = [
  { id: 'overview', label: 'نظرة عامة' },
  { id: 'map', label: 'الخرائط المكانية' },
  { id: 'climate', label: 'المعايير والمناخ' },
  { id: 'scenarios', label: 'السيناريوهات والحاسبة' },
  { id: 'data', label: 'المباني والنتائج' },
  { id: 'report', label: 'التقرير الذكي' },
];

const BUILD_MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';

export default function App() {
  const [mapsApiKey, setMapsApiKey] = useState<string>(BUILD_MAPS_API_KEY);
  const [quotaExceeded, setQuotaExceeded] = useState(false);

  const [activeTab, setActiveTab] = useState<WorkspaceTab>('overview');
  const [mapSidebarTab, setMapSidebarTab] = useState<MapSidebarTab>('assistant');
  const [mapSubTab, setMapSubTab] = useState<MapSubTab>('all');

  const [rawSites, setRawSites] = useState<CampusSiteRaw[]>(INITIAL_CAMPUS_SITES);
  const [isCustomDataset, setIsCustomDataset] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);

  const [weights, setWeights] = useState<CriteriaWeights>(DEFAULT_WEIGHTS);
  const [calculator, setCalculator] = useState<PoleCalculatorParams>(
    DEFAULT_POLE_CALCULATOR
  );

  const [selectedSiteId, setSelectedSiteId] = useState<string | null>(
    INITIAL_CAMPUS_SITES[0].id
  );
  const [selectedCorridorId, setSelectedCorridorId] = useState<string | null>(
    CAMPUS_LIGHTING_CORRIDORS[0].id
  );

  const [classFilter, setClassFilter] = useState<WeighteClass | 'all'>('all');
  const [layerMode, setLayerMode] = useState<MapLayerMode>('suitability');
  const [mapType, setMapType] = useState<GoogleMapTypeMode>('hybrid');
  const [showPowerGrid, setShowPowerGrid] = useState(true);

  const [queuedPrompt, setQueuedPrompt] = useState<string | null>(null);
  const [mapAnalysisSummary, setMapAnalysisSummary] = useState<string | null>(null);

  const [reportLoading, setReportLoading] = useState(false);
  const [reportError, setReportError] = useState<string | null>(null);
  const [reportData, setReportData] = useState<TechnicalReportData | null>(null);

  useEffect(() => {
    const handleQuotaExceeded = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handleQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', handleQuotaExceeded);
  }, []);

  useEffect(() => {
    if (BUILD_MAPS_API_KEY) return;
    let active = true;
    fetch('/api/maps-config')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { apiKey?: string } | null) => {
        if (active && data?.apiKey) {
          setMapsApiKey(data.apiKey);
        }
      })
      .catch(() => {
        // Fallback handled gracefully by UI state
      });
    return () => {
      active = false;
    };
  }, []);

  const rankedSites = useMemo(
    () => scoreAndRankSites(rawSites, weights, DEFAULT_WEIGHTS),
    [rawSites, weights]
  );

  const selectedSite = useMemo(
    () => rankedSites.find((s) => s.id === selectedSiteId) ?? rankedSites[0] ?? null,
    [rankedSites, selectedSiteId]
  );

  const selectedCorridor = useMemo(
    () =>
      selectedCorridorId
        ? CAMPUS_LIGHTING_CORRIDORS.find((c) => c.id === selectedCorridorId) ?? null
        : null,
    [selectedCorridorId]
  );

  const handleImportArcGisFile = async (file: File) => {
    try {
      const parsedSites = await parseArcGisUploadFile(file);
      setRawSites(parsedSites);
      setIsCustomDataset(true);
      setImportError(null);
      if (parsedSites[0]) {
        setSelectedSiteId(parsedSites[0].id);
        setSelectedCorridorId(null);
      }
    } catch (err) {
      setImportError(
        err instanceof Error ? err.message : 'تعذر قراءة ملف البيانات الجغرافية.'
      );
    }
  };

  const handleResetDefaultData = () => {
    setRawSites(INITIAL_CAMPUS_SITES);
    setIsCustomDataset(false);
    setImportError(null);
    setSelectedSiteId(INITIAL_CAMPUS_SITES[0].id);
  };

  const handleAskAssistant = (prompt: string) => {
    setActiveTab('map');
    setMapSidebarTab('assistant');
    setQueuedPrompt(prompt);
  };

  const handleSelectClassOnMap = (cls: WeighteClass) => {
    setClassFilter(cls);
    const matchingCorridor = CAMPUS_LIGHTING_CORRIDORS.find(
      (c) => c.weighteClass === cls
    );
    if (matchingCorridor) {
      setSelectedCorridorId(matchingCorridor.id);
    }
    setActiveTab('map');
  };

  const handleGenerateReport = async (
    scope: 'campus' | 'site',
    site?: ScoredCampusSite
  ) => {
    setActiveTab('report');
    setReportLoading(true);
    setReportError(null);

    try {
      const norm = normalizeWeights(weights);
      const calcOut = calculatePoleEnergyOutput(calculator);
      const response = await fetch('/api/gis/report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scope,
          site: site ?? selectedSite,
          allSites: rankedSites,
          corridors: CAMPUS_LIGHTING_CORRIDORS,
          weights: {
            solarRadiation: Math.round(norm.solarRadiation),
            slope: Math.round(norm.slope),
            aspect: Math.round(norm.aspect),
            roadProximity: Math.round(norm.roadProximity),
            shadowAnalysis: Math.round(norm.shadowAnalysis),
            gridProximity: Math.round(norm.gridProximity),
          },
          calculatorSummary: {
            poleCount: calculator.poleCount,
            panelAreaSqm: calculator.panelAreaSqm,
            efficiencyPct: Math.round(calculator.efficiency * 100),
            performanceRatioPct: Math.round(calculator.performanceRatio * 100),
            totalEnergyKwh: calcOut.totalEnergyKwh,
            totalEnergyMwh: calcOut.totalEnergyMwh,
            annualCo2SavingsTons: calcOut.annualCo2SavingsTons,
          },
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'تعذر توليد التقرير الذكي.');
      }
      setReportData(data.report);
    } catch (err) {
      setReportError(err instanceof Error ? err.message : 'حدث خطأ غير متوقع.');
    } finally {
      setReportLoading(false);
    }
  };

  const appShell = (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Two-Tier Google Maps Quota Handling Banner (Case A) */}
      {quotaExceeded && (
        <div
          dir="ltr"
          className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm no-print"
        >
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {/* Strict 3-Zone Top Bar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200 no-print">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-4">
          {/* Zone 1: Brand Logo & Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('overview')}
            className="inline-flex items-center gap-2.5 text-base sm:text-lg font-bold font-display tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <img
              src="/assets/aistudio/photo_2026-12-15_00-18-39_d8fa77c2.jpg"
              alt="شعار حرم قنا الأخضر | Green QU"
              className="w-9 h-9 rounded-lg object-contain bg-white border border-slate-200 shrink-0"
            />
            <span>حرم قنا الأخضر | Green QU</span>
          </button>

          {/* Zone 2: Clean single-line navigation links */}
          <nav className="hidden lg:flex items-center gap-5 text-sm font-medium text-slate-600">
            {NAV_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === tab.id
                    ? 'text-slate-900 font-semibold underline underline-offset-8 decoration-amber-600 decoration-2'
                    : 'hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => void handleGenerateReport('campus')}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>توليد التقرير الذكي</span>
            </button>
          </div>
        </div>

        {/* Mobile/Tablet Sub-Navigation */}
        <div className="lg:hidden border-t border-slate-100 px-4 py-2 flex items-center gap-2 overflow-x-auto bg-white">
          {NAV_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-700'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </header>

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Graduation Project Identity & Permanent 4-Column KPI Strip */}
        <section className="space-y-4 no-print">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="space-y-1 max-w-3xl">
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900 leading-snug [text-wrap:balance]">
                حرم قنا الأخضر | Green QU
              </h1>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                منظومة دعم القرار الجغرافي لحرم جامعة قنا بمحافظة قنا: تحليل شبكة الطرق (2,178 نقطة) وأسطح الكليات وفق 6 معايير مكانية وبيانات ArcGIS Pro.
              </p>
            </div>
            <div className="text-xs text-slate-500 whitespace-nowrap shrink-0">
              <span>حرم جامعة قنا · طريق قنا - سفاجا</span>
              <span className="mx-2" aria-hidden="true">·</span>
              <span className="font-mono-tabular">{QENA_PROJECTION_INFO.geographicCenter}</span>
              <span className="mx-2" aria-hidden="true">·</span>
              <span className="font-mono-tabular">{QENA_PROJECTION_INFO.utmZone}</span>
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-xl divide-y sm:divide-y-0 sm:divide-x sm:divide-x-reverse divide-slate-200">
            <div className="p-4">
              <div className="text-xs text-slate-500">الأسطح والمواقع الصالحة (SW Maps & GIS)</div>
              <div className="text-xl font-bold font-mono-tabular text-slate-900 mt-1">
                {rankedSites.length} مواقع · {LIGHTING_PROJECT_TOTALS.validPoints.toLocaleString('en-US')} نقطة
              </div>
              <div className="text-xs text-slate-500 mt-0.5 font-mono-tabular">
                من أصل {LIGHTING_PROJECT_TOTALS.totalAnalyzedPoints.toLocaleString('en-US')} نقطة مكانية · استبعاد {LIGHTING_PROJECT_TOTALS.excludedNoDataPoints} NoData
              </div>
            </div>

            <div className="p-4">
              <div className="text-xs text-slate-500">إجمالي الطاقة المنتجة سنوياً</div>
              <div className="text-xl font-bold font-mono-tabular text-emerald-700 mt-1">
                {LIGHTING_PROJECT_TOTALS.totalEnergyKwh.toLocaleString('en-US')} kWh
              </div>
              <div className="text-xs text-slate-500 mt-0.5 font-mono-tabular">
                {LIGHTING_PROJECT_TOTALS.totalEnergyMwh} MWh/سنة · متوسط {LIGHTING_PROJECT_TOTALS.avgEnergyPerPoleKwh} kWh/عمود
              </div>
            </div>

            <div className="p-4">
              <div className="text-xs text-slate-500">زاوية الميل المثالية وحرارة قنا</div>
              <div className="text-xl font-bold font-mono-tabular text-slate-900 mt-1">
                {QENA_CLIMATE_SPECS.optimalTilt}
              </div>
              <div className="text-xs text-slate-500 mt-0.5 font-mono-tabular">
                متوسط {QENA_CLIMATE_SPECS.annualAvgTemp} · GHI {QENA_CLIMATE_SPECS.ghiRange}
              </div>
            </div>

            <div className="p-4">
              <div className="text-xs text-slate-500">ساعات الذروة الشمسية ونطاق DEM</div>
              <div className="text-xl font-bold font-mono-tabular text-slate-900 mt-1">
                {QENA_CLIMATE_SPECS.pshRange}
              </div>
              <div className="text-xs text-slate-500 mt-0.5">
                منسوب الحرم {QENA_PROJECTION_INFO.elevationRange}
              </div>
            </div>
          </div>
        </section>

        {/* Active Tab Workspace */}
        {activeTab === 'overview' && (
          <OverviewDashboard
            sites={rankedSites}
            onNavigateTab={(tab) => setActiveTab(tab)}
            onSelectClassOnMap={handleSelectClassOnMap}
          />
        )}

        {activeTab === 'map' && (
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7 xl:col-span-8 space-y-6">
              {/* Sub-tabs inside Spatial Maps */}
              <div className="bg-white border border-slate-200 rounded-xl p-2 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setMapSubTab('all')}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                      mapSubTab === 'all'
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    عرض متكامل
                  </button>
                  <button
                    type="button"
                    onClick={() => setMapSubTab('suitability')}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                      mapSubTab === 'suitability'
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    خريطة الملائمة
                  </button>
                  <button
                    type="button"
                    onClick={() => setMapSubTab('interactive')}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                      mapSubTab === 'interactive'
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    الخريطة التفاعلية
                  </button>
                </div>
                <span className="text-[11px] text-slate-500 px-2">
                  حرم جامعة قنا · 26.1948°N, 32.7442°E
                </span>
              </div>

              {(mapSubTab === 'all' || mapSubTab === 'suitability') && (
                <SuitabilityMapCard />
              )}

              {(mapSubTab === 'all' || mapSubTab === 'interactive') && (
                <>
                  {mapsApiKey ? (
                    <CampusGoogleMap
                      sites={rankedSites}
                      corridors={CAMPUS_LIGHTING_CORRIDORS}
                      transformers={INITIAL_TRANSFORMERS}
                      gridLines={INITIAL_GRID_LINES}
                      selectedSiteId={selectedSite?.id ?? null}
                      onSelectSite={(id) => {
                        setSelectedSiteId(id);
                        setSelectedCorridorId(null);
                      }}
                      selectedCorridorId={selectedCorridorId}
                      onSelectCorridor={setSelectedCorridorId}
                      classFilter={classFilter}
                      onChangeClassFilter={setClassFilter}
                      layerMode={layerMode}
                      onChangeLayerMode={setLayerMode}
                      mapType={mapType}
                      onChangeMapType={setMapType}
                      showPowerGrid={showPowerGrid}
                      onTogglePowerGrid={() => setShowPowerGrid((v) => !v)}
                    />
                  ) : (
                    <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-2">
                      <h2 className="text-sm font-bold text-slate-900">
                        خرائط Google Maps Platform جاهزة للربط
                      </h2>
                      <p className="text-xs text-slate-600">
                        لم يتم العثور على مفتاح VITE_GOOGLE_MAPS_API_KEY في بيئة التشغيل الحالية. أعد تشغيل الخادم أو تحقق من إعدادات مفتاح الخرائط لعرض الخريطة التفاعلية.
                      </p>
                    </div>
                  )}

                  <SiteInspector
                    site={selectedSite}
                    corridor={selectedCorridor}
                    onAskAssistant={handleAskAssistant}
                    onGenerateReport={(s) => void handleGenerateReport('site', s)}
                  />
                </>
              )}

              <ScientificCriteriaCard />
            </div>

            <aside className="lg:col-span-5 xl:col-span-4 space-y-4 lg:sticky lg:top-20">
              {/* Field-Surveyed SW Maps & GIS-Proposed Sites Sidebar Card */}
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-bold text-slate-900">
                      مواقع الحرم الجامعي (SW Maps و التحليل المكاني GIS)
                    </h3>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      اختر موقعاً لتحديد الدبوس وعرض إحداثياته الدقيقة داخل حدود الحرم
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 text-[10px] font-semibold shrink-0">
                    <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200">
                      {rankedSites.filter((s) => s.sourceType === 'sw_maps').length} SW Maps
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-sky-50 text-sky-800 border border-sky-200">
                      {rankedSites.filter((s) => s.sourceType !== 'sw_maps').length} GIS
                    </span>
                  </div>
                </div>
                <div className="divide-y divide-slate-100 max-h-[290px] overflow-y-auto">
                  {rankedSites.map((site) => {
                    const isSelected = site.id === selectedSite?.id && !selectedCorridor;
                    const isSwMaps = site.sourceType === 'sw_maps';
                    return (
                      <button
                        key={site.id}
                        type="button"
                        onClick={() => {
                          setSelectedSiteId(site.id);
                          setSelectedCorridorId(null);
                          setMapSubTab((prev) => (prev === 'suitability' ? 'all' : prev));
                        }}
                        className={`w-full px-4 py-2.5 text-right transition-colors cursor-pointer ${
                          isSelected ? 'bg-amber-50/80' : 'hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-slate-900 truncate">
                            #{site.rank} {site.name.replace(' — جامعة قنا', '')}
                          </span>
                          <span className="text-[11px] font-mono-tabular font-bold text-emerald-700 shrink-0">
                            {site.suitabilityScore}/100
                          </span>
                        </div>
                        <div className="mt-1 flex flex-wrap items-center justify-between gap-1 text-[10px]">
                          <span
                            className={`px-1.5 py-0.5 rounded font-semibold border ${
                              isSwMaps
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                : 'bg-sky-50 text-sky-800 border-sky-200'
                            }`}
                          >
                            {isSwMaps
                              ? 'رصد ميداني (SW Maps)'
                              : 'موقع مقترح من التحليل المكاني (GIS)'}
                          </span>
                          <span className="font-mono-tabular text-slate-500">
                            {site.lat.toFixed(6)}°N, {site.lng.toFixed(6)}°E
                          </span>
                        </div>
                        <div className="text-[10px] font-mono-tabular text-slate-400 mt-0.5">
                          UTM 36N: {site.utmX.toFixed(2)} E, {site.utmY.toFixed(2)} N
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="p-2 border-b border-slate-200 bg-slate-50 grid grid-cols-2 gap-1">
                  <button
                    type="button"
                    onClick={() => setMapSidebarTab('assistant')}
                    className={`flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                      mapSidebarTab === 'assistant'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <MessageSquare className="w-3.5 h-3.5 shrink-0" />
                    <span>المستشار الذكي (GIS)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMapSidebarTab('multimodal')}
                    className={`flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                      mapSidebarTab === 'multimodal'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <ImageIcon className="w-3.5 h-3.5 shrink-0" />
                    <span>تحليل الخرائط والصور</span>
                  </button>
                </div>

              {mapSidebarTab === 'assistant' ? (
                <GisAssistantPanel
                  sites={rankedSites}
                  corridors={CAMPUS_LIGHTING_CORRIDORS}
                  weights={normalizeWeights(weights)}
                  calculator={calculator}
                  selectedSite={selectedSite}
                  selectedCorridor={selectedCorridor}
                  mapAnalysisSummary={mapAnalysisSummary}
                  queuedPrompt={queuedPrompt}
                  onConsumeQueuedPrompt={() => setQueuedPrompt(null)}
                />
              ) : (
                <MultimodalMapAnalyzer
                  weights={normalizeWeights(weights)}
                  onAnalysisComplete={(summary) => setMapAnalysisSummary(summary)}
                />
              )}
              </div>
            </aside>
          </section>
        )}

        {activeTab === 'climate' && <ClimateTopographyPanel />}

        {activeTab === 'scenarios' && (
          <ScenarioSimulatorPanel
            weights={weights}
            onChangeWeights={setWeights}
            calculator={calculator}
            onChangeCalculator={setCalculator}
            sites={rankedSites}
            onSelectSite={(id) => {
              setSelectedSiteId(id);
              setSelectedCorridorId(null);
              setActiveTab('map');
            }}
          />
        )}

        {activeTab === 'data' && (
          <div className="space-y-6">
            <TopBuildingsComparisonCard
              sites={rankedSites}
              selectedSiteId={selectedSite?.id ?? null}
              onSelectSite={(id) => {
                setSelectedSiteId(id);
                setSelectedCorridorId(null);
                setActiveTab('map');
              }}
            />

            <ArcGisDataTable
              sites={rankedSites}
              corridors={CAMPUS_LIGHTING_CORRIDORS}
              selectedSiteId={selectedSite?.id ?? null}
              onSelectSite={(id) => {
                setSelectedSiteId(id);
                setSelectedCorridorId(null);
                setActiveTab('map');
              }}
              selectedCorridorId={selectedCorridorId}
              onSelectCorridor={(id) => {
                setSelectedCorridorId(id);
                setActiveTab('map');
              }}
              onGenerateReport={(s) => void handleGenerateReport('site', s)}
              onImportFile={(file) => void handleImportArcGisFile(file)}
              onResetDefaultData={handleResetDefaultData}
              isCustomDataset={isCustomDataset}
              importError={importError}
            />
          </div>
        )}

        {activeTab === 'report' && (
          <SmartReportView
            sites={rankedSites}
            corridors={CAMPUS_LIGHTING_CORRIDORS}
            weights={weights}
            calculator={calculator}
            selectedSite={selectedSite}
            report={reportData}
            isLoading={reportLoading}
            error={reportError}
            onGenerateReport={(scope, site) => void handleGenerateReport(scope, site)}
          />
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white mt-8 no-print">
        <div className="max-w-[1440px] mx-auto px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <span>
            حرم قنا الأخضر | Green QU — المنصة الذكية للطاقة الشمسية ونظم المعلومات الجغرافية
          </span>
          <span>
            الإحداثيات: UTM Zone 36N · 26.1948°N, 32.7442°E · محافظة قنا
          </span>
        </div>
      </footer>
    </div>
  );

  if (!mapsApiKey) {
    return appShell;
  }

  return (
    <APIProvider
      apiKey={mapsApiKey}
      language="ar"
      region="EG"
      libraries={['marker']}
    >
      {appShell}
    </APIProvider>
  );
}
