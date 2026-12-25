import { useMemo, useState } from 'react';
import { FileText, Image as ImageIcon, MessageSquare } from 'lucide-react';
import { ArcGisDataTable } from './components/ArcGisDataTable';
import { CampusLeafletMap } from './components/CampusLeafletMap';
import { ClimateTopographyPanel } from './components/ClimateTopographyPanel';
import { GisAssistantPanel } from './components/GisAssistantPanel';
import { MultimodalMapAnalyzer } from './components/MultimodalMapAnalyzer';
import { OverviewDashboard } from './components/OverviewDashboard';
import { ScenarioSimulatorPanel } from './components/ScenarioSimulatorPanel';
import { SiteInspector } from './components/SiteInspector';
import { SmartReportView } from './components/SmartReportView';
import { ScientificCriteriaCard } from './components/ScientificCriteriaCard';
import { SpatialSuitabilityCriteriaView } from './components/SpatialSuitabilityCriteriaView';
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

type WorkspaceTab =
  | 'overview'
  | 'map'
  | 'suitability-criteria'
  | 'climate'
  | 'scenarios'
  | 'data'
  | 'report';
type MapSidebarTab = 'assistant' | 'multimodal';
type MapSubTab = 'all' | 'suitability' | 'interactive';

const NAV_TABS: { id: WorkspaceTab; label: string }[] = [
  { id: 'overview', label: 'نظرة عامة' },
  { id: 'map', label: 'الخرائط المكانية' },
  { id: 'suitability-criteria', label: 'معايير الملاءمة' },
  { id: 'climate', label: 'المعايير والمناخ' },
  { id: 'scenarios', label: 'السيناريوهات والحاسبة' },
  { id: 'data', label: 'المباني والنتائج' },
  { id: 'report', label: 'التقرير الذكي' },
];

export default function App() {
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
  const [open3DSignal, setOpen3DSignal] = useState(0);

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

  const buildLocalFallbackReport = (
    scope: 'campus' | 'site',
    targetSite: ScoredCampusSite | null | undefined,
    cleanedBodyText?: string
  ): TechnicalReportData => {
    const isCampus = scope === 'campus';
    const siteCount = rankedSites.length || 7;
    const calcOut = calculatePoleEnergyOutput(calculator);
    const pointCount = calculator.poleCount || LIGHTING_PROJECT_TOTALS.validPoints;
    const totalEnergyKwh =
      pointCount === LIGHTING_PROJECT_TOTALS.validPoints
        ? LIGHTING_PROJECT_TOTALS.totalEnergyKwh
        : calcOut.totalEnergyKwh;
    const totalEnergyMwh = totalEnergyKwh / 1000;
    const unifiedCo2 = (
      pointCount === LIGHTING_PROJECT_TOTALS.validPoints
        ? 99.3
        : calcOut.annualCo2SavingsTons
    ).toFixed(1);
    const topSite = rankedSites[0];
    const focusSite = targetSite ?? topSite;

    const defaultExecutive = isCampus
      ? `يمثل مشروع «حرم جامعة قنا الأخضر | Green QU» دراسة تطبيقية متكاملة لتوظيف نظم المعلومات الجغرافية (GIS) في تخطيط منظومات الطاقة الشمسية داخل حرم جامعة قنا، حيث شمل التحليل ${pointCount.toLocaleString('en-US')} نقطة مكانية صالحة من أصل 2,178 نقطة (بعد استبعاد 144 نقطة NoData)، بإنتاج سنوي إجمالي يبلغ ${totalEnergyKwh.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} kWh (${totalEnergyMwh.toFixed(2)} MWh/سنة) ووفر كربوني سنوي يبلغ ~${unifiedCo2} طن CO₂، بالتكامل مع ${siteCount} مواقع داخل حدود الحرم (3 مواقع رصد ميداني عبر SW Maps و4 مواقع مقترحة من التحليل المكاني GIS).`
      : `يقدّم هذا التقرير تقييماً فنياً ومكانياً لـ «${focusSite?.name ?? 'موقع خلف كلية الصيدلة — جامعة قنا'}» (${focusSite?.code ?? 'SW-PHM-01'}) بدرجة ملاءمة ${focusSite?.suitabilityScore ?? 97.9}/100 (${focusSite?.tier ?? 'عالية الملاءمة جداً'})، وبمساحة صافية متاحة تبلغ ${(focusSite?.usableAreaSqm ?? 3420).toLocaleString('en-US')} م² وقدرة مركبة متوقعة ${focusSite?.capacityKw ?? 600} kWp وإنتاج سنوي يقدّر بنحو ${(focusSite?.annualOutputMwh ?? 1150).toLocaleString('en-US')} MWh/سنة، وذلك ضمن منظومة حرم جامعة قنا الأخضر | Green QU (7 مواقع و2,034 نقطة بإنتاج 155,107.18 kWh/سنة).`;

    return {
      siteName: isCampus
        ? `مشروع «نحو حرم جامعي أخضر» — التقرير الشامل لحرم جامعة قنا والمواقع الـ ${siteCount} (${pointCount.toLocaleString('en-US')} نقطة مكانية)`
        : focusSite?.name ?? 'موقع خلف كلية الصيدلة — جامعة قنا',
      siteCode: isCampus ? 'QNA-GREEN-2034' : focusSite?.code ?? 'SW-PHM-01',
      generatedAt: new Date().toLocaleDateString('ar-EG', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      }),
      suitabilityScore: isCampus
        ? 92.9
        : focusSite?.suitabilityScore ?? 97.9,
      executiveSummary: cleanedBodyText || defaultExecutive,
      spatialEvaluation: `أظهر نموذج الملاءمة المكانية متعدد المعايير (Weighte_va) تركز الفئة الثالثة (عالية الملاءمة) بنسبة 50.1% بواقع 1,019 نقطة وإنتاج 100,657.01 kWh/سنة، تليها الفئة الثانية (متوسطة) بنسبة 31.1% (632 نقطة)، والفئة الأولى (منخفضة) بنسبة 17.8% (362 نقطة)، بينما حققت الفئة الرابعة (عالية الملاءمة جداً / مقترحة جداً) 21 نقطة بأعلى متوسط إنتاجي (131.90 kWh/نقطة). ويتصدر قائمة المواقع السبعة «${topSite?.name ?? 'موقع خلف كلية الصيدلة — جامعة قنا'}» كأفضل موقع ومُرشح أول لإقامة المحطة (${topSite?.suitabilityScore ?? 97.9}/100)، تليه مواقع الرصد الميداني عبر SW Maps (خلف كلية الطب البشري والمدينة الجامعية) ثم المواقع المقترحة عبر التحليل المكاني GIS (المكتبة المركزية، المستشفى الجامعي، كلية التربية النوعية، وكلية الحقوق).`,
      climateAndTopographyNotes: `يتمتع حرم جامعة قنا بإشعاع أفقي كلي (GHI) يتراوح بين ${QENA_CLIMATE_SPECS.ghiRange} وإشعاع مباشر (DNI) بين ${QENA_CLIMATE_SPECS.dniRange}، وساعات ذروة شمسية بين ${QENA_CLIMATE_SPECS.pshRange} مع زاوية ميل مثالية ${QENA_CLIMATE_SPECS.optimalTilt}. وتراوح الارتفاعات الطبوغرافية (DEM) من ${QENA_PROJECTION_INFO.elevationRange}، مع استبعاد مسارات التصريف والسيول دون منسوب 81 م لضمان سلامة المنشآت.`,
      engineeringStrengths: [
        `تصدر موقع «خلف كلية الصيدلة» (Rank #1، 97.9/100) بتوفر مساحة خلفية مفتوحة خالية من الظلال (99%) واستواء مثالي (1.0°) وتقليل التداخل مع حركة الطلاب.`,
        `وفرة الإشعاع الشمسي في قنا واستواء الأسطح الخرسانية في المواقع السبعة المرصودة عبر SW Maps والمقترحة عبر GIS.`,
        `تبريد هوائي طبيعي بفعل الرياح الشمالية الغربية السائدة (3.5–5.5 م/ث) يحد من الفواقد الحرارية صيفاً.`,
        `قرب المواقع ذات الأولوية من محولات التوزيع القائمة (T1–T3) بجهد 11/0.4 kV (77 م من خلف كلية الصيدلة إلى المحول T1).`,
      ],
      environmentalChallenges: [
        `ارتفاع درجات الحرارة صيفاً حتى 42°C (متوسط سنوي 24.30°C) وتأثيره على كفاءة الألواح الكهروضوئية.`,
        `ترسب الغبار والأتربة (Soiling Effect) نتيجة البيئة الصحراوية الجافة (رطوبة 20%–40%).`,
        `التظليل الجزئي في الممرات الضيقة واستبعاد النطاقات المنخفضة دون منسوب 81 م المعرضة لتجمع مياه السيول.`,
      ],
      gridIntegrationPlan: `يعتمد المخطط على تكامل النقاط المكانية الـ ${pointCount.toLocaleString('en-US')} مع المحطات الكهروضوئية في المواقع السبعة داخل حرم جامعة قنا، مع ربطها بمحولات التوزيع الرئيسية (محول كلية الصيدلة والقطاع المركزي T1، محطة الطب البشري T2، ومحول المدينة الجامعية T3) لتقليل مفاقيد الكابلات والجهد.`,
      financialAndCarbonImpact: `يحقق المشروع على مستوى النقاط المكانية إنتاجاً سنوياً قدره ${totalEnergyKwh.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} kWh (${totalEnergyMwh.toFixed(2)} MWh/سنة)، بما يعادل وفراً كربونياً سنوياً موحداً يبلغ ~${unifiedCo2} طن CO₂/سنة، إلى جانب القدرة المركبة لأسطح المواقع السبعة لتخفيف أحمال الذروة النهارية.`,
      recommendations: [
        `البدء بالمرحلة التنفيذية الأولى في موقع «خلف كلية الصيدلة» باعتباره الاختيار الأول والأفضل لإقامة المحطة، يليه موقع خلف كلية الطب البشري والمدينة الجامعية.`,
        `اعتماد زاوية تثبيت ثابتة بين 25° و27° باتجاه الجنوب لتعظيم الحصاد السنوي للإشعاع الشمسي في مناخ قنا.`,
        `تطبيق جدول دوري لتنظيف الألواح من الغبار (خصوصاً في مارس–أبريل) للحفاظ على معامل الأداء (PR = 75%).`,
        `استبعاد المسارات المنخفضة دون منسوب 81 م من أي تركيبات أرضية تفادياً لمخاطر السيول.`,
        `إدراج مباني المكتبة المركزية والمستشفى الجامعي وكلية التربية النوعية وكلية الحقوق في المرحلة الثانية بعد المراجعة الإنشائية النهائية.`,
      ],
    };
  };

  const extractCleanReadableText = (raw: string): string | null => {
    const trimmed = raw.trim();
    if (!trimmed) return null;

    // Detect HTML error pages or raw JSON parse / stack errors -> fall back to structured report
    const looksLikeHtml = /<!doctype\s+html|<html[\s>]|<head[\s>]|<body[\s>]/i.test(trimmed);
    if (looksLikeHtml) {
      return null;
    }

    const stripped = trimmed
      .replace(/```(?:json|markdown|md|text)?/gi, '')
      .replace(/```/g, '')
      .replace(/<style[\s\S]*?<\/style>/gi, '')
      .replace(/<script[\s\S]*?<\/script>/gi, '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/[ \t]+/g, ' ')
      .replace(/\n{3,}/g, '\n\n')
      .trim();

    if (
      !stripped ||
      stripped.length < 25 ||
      /JSON\.parse|Unexpected token|SyntaxError|Internal Server Error|Bad Gateway|Gateway Timeout/i.test(
        stripped
      )
    ) {
      return null;
    }

    return stripped;
  };

  const handleGenerateReport = async (
    scope: 'campus' | 'site',
    site?: ScoredCampusSite
  ) => {
    setActiveTab('report');
    setReportLoading(true);
    setReportError(null);

    const targetSite = site ?? selectedSite;
    let rawResponseText = '';
    let responseStatus = 0;

    try {
      const norm = normalizeWeights(weights);
      const calcOut = calculatePoleEnergyOutput(calculator);
      const response = await fetch('/api/gis/report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scope,
          site: targetSite,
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

      responseStatus = response.status;
      rawResponseText = await response.text();

      let parsedData: { report?: TechnicalReportData; error?: string } | null = null;
      try {
        const cleanedJson = rawResponseText
          .trim()
          .replace(/^```(?:json)?\s*/i, '')
          .replace(/\s*```$/, '');
        if (cleanedJson) {
          parsedData = JSON.parse(cleanedJson) as {
            report?: TechnicalReportData;
            error?: string;
          };
        }
      } catch (parseErr) {
        console.error('[SmartReport] Non-JSON response received:', {
          status: responseStatus,
          statusText: response.statusText,
          error: parseErr instanceof Error ? parseErr.message : String(parseErr),
          preview: rawResponseText.slice(0, 300),
        });
      }

      if (response.ok && parsedData?.report && parsedData.report.executiveSummary) {
        setReportData(parsedData.report);
        setReportError(null);
        return;
      }

      // Log HTTP errors or missing structured report payload for debugging
      console.error('[SmartReport] Fallback activated:', {
        status: responseStatus,
        statusText: response.statusText,
        preview: rawResponseText.slice(0, 300),
      });

      const readableText =
        parsedData && typeof parsedData.error === 'string'
          ? null
          : extractCleanReadableText(rawResponseText);

      setReportData(buildLocalFallbackReport(scope, targetSite, readableText ?? undefined));
      setReportError(null);
    } catch (err) {
      console.error('[SmartReport] Request error:', {
        status: responseStatus,
        error: err instanceof Error ? err.message : String(err),
        preview: rawResponseText.slice(0, 300),
      });
      setReportData(buildLocalFallbackReport(scope, targetSite));
      setReportError(null);
    } finally {
      setReportLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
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
              alt="شعار حرم جامعة قنا الأخضر | Green QU"
              className="w-9 h-9 rounded-lg object-contain bg-white border border-slate-200 shrink-0"
            />
            <span>حرم جامعة قنا الأخضر | Green QU</span>
          </button>

          {/* Zone 2: Clean single-line navigation links */}
          <nav className="hidden lg:flex items-center gap-3.5 xl:gap-5 text-xs xl:text-sm font-medium text-slate-600">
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
                حرم جامعة قنا الأخضر | Green QU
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
            onSelectSiteOnMap={(id) => {
              setSelectedSiteId(id);
              setSelectedCorridorId(null);
              setMapSubTab('interactive');
              setActiveTab('map');
            }}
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
                  <CampusLeafletMap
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
                    open3DSignal={open3DSignal}
                  />

                  <SiteInspector
                    site={selectedSite}
                    corridor={selectedCorridor}
                    onAskAssistant={handleAskAssistant}
                    onGenerateReport={(s) => void handleGenerateReport('site', s)}
                    onOpen3DPreview={(s) => {
                      setSelectedSiteId(s.id);
                      setSelectedCorridorId(null);
                      setMapSubTab((prev) => (prev === 'suitability' ? 'all' : prev));
                      setOpen3DSignal((n) => n + 1);
                    }}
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
                    const isTopRank = site.rank === 1;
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
                          isSelected
                            ? 'bg-amber-50/80'
                            : isTopRank
                            ? 'bg-emerald-50/50 hover:bg-emerald-50/80'
                            : 'hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-slate-900 truncate flex items-center gap-1.5">
                            <span className="truncate">
                              #{site.rank} {site.name.replace(' — جامعة قنا', '')}
                            </span>
                            {isTopRank && (
                              <span className="px-1.5 py-0.5 rounded bg-emerald-700 text-white text-[9.5px] font-bold shrink-0">
                                الأفضل
                              </span>
                            )}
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

        {activeTab === 'suitability-criteria' && <SpatialSuitabilityCriteriaView />}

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
            حرم جامعة قنا الأخضر | Green QU — المنصة الذكية للطاقة الشمسية ونظم المعلومات الجغرافية
          </span>
          <span>
            الإحداثيات: UTM Zone 36N · 26.1948°N, 32.7442°E · محافظة قنا
          </span>
        </div>
      </footer>
    </div>
  );
}
