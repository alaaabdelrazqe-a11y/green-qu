import React, { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Calculator, RotateCcw, Sliders } from 'lucide-react';
import {
  DEFAULT_POLE_CALCULATOR,
  DEFAULT_WEIGHTS,
  LIGHTING_PROJECT_TOTALS,
  SCENARIO_PRESETS,
} from '../data/qenaGraduationData';
import { CriteriaWeights, PoleCalculatorParams, ScoredCampusSite } from '../types/gis';
import { calculatePoleEnergyOutput, normalizeWeights } from '../utils/suitability';

interface ScenarioSimulatorPanelProps {
  weights: CriteriaWeights;
  onChangeWeights: (weights: CriteriaWeights) => void;
  calculator: PoleCalculatorParams;
  onChangeCalculator: (params: PoleCalculatorParams) => void;
  sites: ScoredCampusSite[];
  onSelectSite: (siteId: string) => void;
}

const CRITERIA_LABELS: {
  key: keyof CriteriaWeights;
  title: string;
  hint: string;
}[] = [
  {
    key: 'solarRadiation',
    title: 'الإشعاع الشمسي (Solar Radiation)',
    hint: 'كثافة الإشعاع الساقط (GHI 2200–2350 kWh/m²)',
  },
  {
    key: 'slope',
    title: 'درجة الانحدار (Slope)',
    hint: 'استواء النطاق العمراني وتفادي المنحدرات الحرجة',
  },
  {
    key: 'aspect',
    title: 'اتجاه الانحدار (Aspect)',
    hint: 'أفضلية التوجيه الجنوبي وزاوية الميل 25°–27°',
  },
  {
    key: 'roadProximity',
    title: 'القرب من شبكة الطرق والممرات',
    hint: 'خدمة محاور الحركة والمشاة لتوزيع أعمدة الإنارة',
  },
  {
    key: 'shadowAnalysis',
    title: 'تحليل الظلال (Shadow Analysis)',
    hint: 'خلو الموقع من تظليل المباني والأشجار المحيطة',
  },
  {
    key: 'gridProximity',
    title: 'القرب من شبكة الكهرباء والمحولات',
    hint: 'تخفيض تكلفة الكوابل والربط بمحولات 11/0.4 kV',
  },
];

export const ScenarioSimulatorPanel: React.FC<ScenarioSimulatorPanelProps> = ({
  weights,
  onChangeWeights,
  calculator,
  onChangeCalculator,
  sites,
  onSelectSite,
}) => {
  const [activePresetLabel, setActivePresetLabel] = useState<string>(
    'التوازن القياسي لمشروع التخرج'
  );
  const [aiExplanation, setAiExplanation] = useState<string | null>(null);
  const [isExplaining, setIsExplaining] = useState(false);
  const [explainError, setExplainError] = useState<string | null>(null);

  const normalized = normalizeWeights(weights);
  const calcOutput = useMemo(
    () => calculatePoleEnergyOutput(calculator),
    [calculator]
  );

  const maxClassEnergyForChart = useMemo(() => {
    const vals = calcOutput.classBreakdown.flatMap((c) => [
      c.totalEnergyKwh,
      c.adjustedTotalKwh,
    ]);
    return Math.max(100, ...vals);
  }, [calcOutput]);

  const handleSliderChange = (key: keyof CriteriaWeights, val: number) => {
    setActivePresetLabel('سيناريو أوزان مخصص');
    onChangeWeights({
      ...weights,
      [key]: val,
    });
  };

  const handleSelectPreset = (presetId: string) => {
    const preset = SCENARIO_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setActivePresetLabel(preset.label);
    onChangeWeights({ ...preset.weights });
    setAiExplanation(null);
  };

  const handleResetWeights = () => {
    setActivePresetLabel('التوازن القياسي لمشروع التخرج');
    onChangeWeights({ ...DEFAULT_WEIGHTS });
    setAiExplanation(null);
    setExplainError(null);
  };

  const handleExplainScenario = async () => {
    setIsExplaining(true);
    setExplainError(null);
    try {
      const response = await fetch('/api/gis/explain-scenario', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          weights: {
            solarRadiation: Math.round(normalized.solarRadiation),
            slope: Math.round(normalized.slope),
            aspect: Math.round(normalized.aspect),
            roadProximity: Math.round(normalized.roadProximity),
            shadowAnalysis: Math.round(normalized.shadowAnalysis),
            gridProximity: Math.round(normalized.gridProximity),
          },
          baselineWeights: DEFAULT_WEIGHTS,
          rankedSites: sites,
          scenarioLabel: activePresetLabel,
          calculatorSummary: {
            poleCount: calculator.poleCount,
            panelAreaSqm: calculator.panelAreaSqm,
            efficiencyPct: Math.round(calculator.efficiency * 100),
            performanceRatioPct: Math.round(calculator.performanceRatio * 100),
            totalEnergyKwh: calcOutput.totalEnergyKwh,
          },
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'تعذر تفسير السيناريو.');
      }
      setAiExplanation(data.explanation);
    } catch (err) {
      setExplainError(err instanceof Error ? err.message : 'حدث خطأ غير متوقع.');
    } finally {
      setIsExplaining(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left/Start Column: 6-Criteria AHP What-If Simulator */}
      <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-5 space-y-5">
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <div>
            <h2 className="text-base font-bold text-slate-900 inline-flex items-center gap-2">
              <Sliders className="w-4 h-4 text-amber-600" />
              <span>محاكي أوزان المعايير المكانية الستة</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              عدّل أوزان المعايير لإعادة ترتيب المواقع المرشحة ومراقبة تغير المراتب فوراً
            </p>
          </div>
          <button
            type="button"
            onClick={handleResetWeights}
            className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-900 whitespace-nowrap cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>استعادة القياسي</span>
          </button>
        </div>

        {/* Preset Scenarios */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {SCENARIO_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => handleSelectPreset(preset.id)}
              className={`px-3 py-2 rounded-lg text-xs font-medium text-right border transition-colors cursor-pointer ${
                activePresetLabel === preset.label
                  ? 'bg-amber-50 border-amber-300 text-amber-900'
                  : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
              }`}
            >
              <div className="font-semibold truncate">{preset.label}</div>
              <div className="text-[11px] text-slate-500 truncate mt-0.5">
                {preset.description}
              </div>
            </button>
          ))}
        </div>

        {/* 6 Sliders */}
        <div className="space-y-3.5 pt-2 border-t border-slate-100">
          {CRITERIA_LABELS.map((item) => {
            const pct = Math.round(normalized[item.key]);
            return (
              <div key={item.key} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-800">{item.title}</span>
                  <span className="font-mono-tabular font-semibold text-amber-700">
                    {pct}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={60}
                  step={5}
                  value={weights[item.key]}
                  onChange={(e) => handleSliderChange(item.key, Number(e.target.value))}
                  className="w-full accent-amber-600 cursor-pointer h-1.5 bg-slate-200 rounded-lg"
                />
                <p className="text-[11px] text-slate-500">{item.hint}</p>
              </div>
            );
          })}
        </div>

        {/* Live Re-ranked Sites + AI Explanation */}
        <div className="pt-3 border-t border-slate-100 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-800">
              الترتيب الفوري لمواقع الأسطح والمواقف
            </span>
            <button
              type="button"
              disabled={isExplaining}
              onClick={() => void handleExplainScenario()}
              className="px-3 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:bg-slate-400 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isExplaining ? 'جارٍ التفسير...' : 'تفسير التغيير بالذكاء الاصطناعي'}
            </button>
          </div>

          <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
            {sites.map((site) => (
              <button
                key={site.id}
                type="button"
                onClick={() => onSelectSite(site.id)}
                className="w-full px-3 py-2 flex items-center justify-between gap-2 text-xs hover:bg-slate-50 text-right transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-mono-tabular font-bold text-slate-900 w-5 shrink-0">
                    #{site.rank}
                  </span>
                  <span className="truncate font-medium text-slate-800">{site.name}</span>
                </div>
                <div className="flex items-center gap-2 shrink-0 font-mono-tabular">
                  {site.rankDelta > 0 && (
                    <span className="inline-flex items-center text-emerald-700 font-semibold">
                      <ArrowUp className="w-3 h-3" />
                      {site.rankDelta}
                    </span>
                  )}
                  {site.rankDelta < 0 && (
                    <span className="inline-flex items-center text-red-600 font-semibold">
                      <ArrowDown className="w-3 h-3" />
                      {Math.abs(site.rankDelta)}
                    </span>
                  )}
                  <span className="font-semibold text-slate-900">{site.suitabilityScore}</span>
                </div>
              </button>
            ))}
          </div>

          {explainError && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {explainError}
            </div>
          )}

          {aiExplanation && (
            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-800 leading-relaxed whitespace-pre-wrap">
              {aiExplanation}
            </div>
          )}
        </div>
      </div>

      {/* Right/End Column: Interactive Solar Lighting Pole Calculator */}
      <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-5 space-y-5">
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <div>
            <h2 className="text-base font-bold text-slate-900 inline-flex items-center gap-2">
              <Calculator className="w-4 h-4 text-emerald-600" />
              <span>حاسبة أعمدة الإنارة الشمسية (2,034 عموداً)</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              اختبر تغيير عدد الأعمدة، مساحة اللوح، الكفاءة، ومعامل الأداء PR لحساب الطاقة فوراً
            </p>
          </div>
          <button
            type="button"
            onClick={() => onChangeCalculator({ ...DEFAULT_POLE_CALCULATOR })}
            className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-900 whitespace-nowrap cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>قيم المشروع</span>
          </button>
        </div>

        {/* Equation & Live Result Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="p-3.5 rounded-lg bg-emerald-50/60 border border-emerald-200">
            <div className="text-[11px] text-emerald-800">الإنتاج السنوي المحسوب</div>
            <div className="text-lg font-bold font-mono-tabular text-emerald-900 mt-0.5">
              {calcOutput.totalEnergyKwh.toLocaleString('en-US')} kWh
            </div>
            <div className="text-[11px] font-mono-tabular text-emerald-700">
              {calcOutput.totalEnergyMwh.toFixed(2)} MWh · القياسي 155.11 MWh
            </div>
          </div>

          <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200">
            <div className="text-[11px] text-slate-500">متوسط العمود الواحد</div>
            <div className="text-lg font-bold font-mono-tabular text-slate-900 mt-0.5">
              {calcOutput.perPoleEnergyKwh.toFixed(2)} kWh
            </div>
            <div className="text-[11px] font-mono-tabular text-slate-500">
              معامل الضرب: {calcOutput.factor}
            </div>
          </div>

          <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200">
            <div className="text-[11px] text-slate-500">الوفر الكربوني السنوي</div>
            <div className="text-lg font-bold font-mono-tabular text-slate-900 mt-0.5">
              {calcOutput.annualCo2SavingsTons.toLocaleString('en-US')} طن CO₂
            </div>
            <div className="text-[11px] text-slate-500">
              مقابل {LIGHTING_PROJECT_TOTALS.validPoints.toLocaleString('en-US')} عموداً قياسياً
            </div>
          </div>
        </div>

        {/* Interactive Calculator Controls */}
        <div className="space-y-4 pt-1">
          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-800">عدد أعمدة الإنارة الصالحة</span>
              <span className="font-mono-tabular font-semibold text-slate-900">
                {calculator.poleCount.toLocaleString('en-US')} عمود (الارتفاع {calculator.poleHeightM} م)
              </span>
            </div>
            <input
              type="range"
              min={200}
              max={3000}
              step={10}
              value={calculator.poleCount}
              onChange={(e) =>
                onChangeCalculator({ ...calculator, poleCount: Number(e.target.value) })
              }
              className="w-full accent-emerald-600 cursor-pointer h-1.5 bg-slate-200 rounded-lg"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-800">مساحة اللوح الشمسي (م²)</span>
                <span className="font-mono-tabular font-semibold text-slate-900">
                  {calculator.panelAreaSqm.toFixed(1)} م²
                </span>
              </div>
              <input
                type="range"
                min={1}
                max={4}
                step={0.2}
                value={calculator.panelAreaSqm}
                onChange={(e) =>
                  onChangeCalculator({
                    ...calculator,
                    panelAreaSqm: Number(e.target.value),
                  })
                }
                className="w-full accent-emerald-600 cursor-pointer h-1.5 bg-slate-200 rounded-lg"
              />
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-800">كفاءة الألواح (Efficiency)</span>
                <span className="font-mono-tabular font-semibold text-slate-900">
                  {Math.round(calculator.efficiency * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={14}
                max={26}
                step={1}
                value={Math.round(calculator.efficiency * 100)}
                onChange={(e) =>
                  onChangeCalculator({
                    ...calculator,
                    efficiency: Number(e.target.value) / 100,
                  })
                }
                className="w-full accent-emerald-600 cursor-pointer h-1.5 bg-slate-200 rounded-lg"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-800">معامل الأداء (PR)</span>
                <span className="font-mono-tabular font-semibold text-slate-900">
                  {Math.round(calculator.performanceRatio * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={60}
                max={90}
                step={1}
                value={Math.round(calculator.performanceRatio * 100)}
                onChange={(e) =>
                  onChangeCalculator({
                    ...calculator,
                    performanceRatio: Number(e.target.value) / 100,
                  })
                }
                className="w-full accent-emerald-600 cursor-pointer h-1.5 bg-slate-200 rounded-lg"
              />
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-800">متوسط الإشعاع (kWh/m²)</span>
                <span className="font-mono-tabular font-semibold text-slate-900">
                  {calculator.avgSolarRadiation.toFixed(1)}
                </span>
              </div>
              <input
                type="range"
                min={140}
                max={450}
                step={5}
                value={calculator.avgSolarRadiation}
                onChange={(e) =>
                  onChangeCalculator({
                    ...calculator,
                    avgSolarRadiation: Number(e.target.value),
                  })
                }
                className="w-full accent-emerald-600 cursor-pointer h-1.5 bg-slate-200 rounded-lg"
              />
            </div>
          </div>
        </div>

        {/* Comparison Bar Chart across Weighte_va Classes (Baseline vs Simulated) */}
        <div className="pt-3 border-t border-slate-100 space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-800">
              مقارنة الإنتاجية عبر فئات الملاءمة (القياسي مقابل المحاكاة)
            </span>
            <div className="flex items-center gap-3 text-[11px] text-slate-500">
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 bg-slate-300 rounded-sm inline-block" />
                <span>القياسي</span>
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 bg-emerald-600 rounded-sm inline-block" />
                <span>المحاكاة</span>
              </span>
            </div>
          </div>

          <div className="space-y-3">
            {calcOutput.classBreakdown.map((item) => {
              const baseW = Math.max(3, (item.totalEnergyKwh / maxClassEnergyForChart) * 100);
              const simW = Math.max(3, (item.adjustedTotalKwh / maxClassEnergyForChart) * 100);
              return (
                <div key={item.weighteClass} className="space-y-1 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-slate-700">
                      فئة {item.weighteClass} ({item.adjustedPoles.toLocaleString('en-US')} عمود)
                    </span>
                    <span className="font-mono-tabular text-slate-800">
                      {item.adjustedTotalKwh.toLocaleString('en-US')} kWh
                      {item.deltaPct !== 0 && (
                        <span
                          className={`mr-1.5 text-[11px] ${
                            item.deltaPct > 0 ? 'text-emerald-700' : 'text-red-600'
                          }`}
                        >
                          ({item.deltaPct > 0 ? `+${item.deltaPct}%` : `${item.deltaPct}%`})
                        </span>
                      )}
                    </span>
                  </div>
                  <div className="space-y-1">
                    <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-slate-300 rounded-full"
                        style={{ width: `${baseW}%` }}
                      />
                    </div>
                    <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-emerald-600 rounded-full transition-all duration-300"
                        style={{ width: `${simW}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
