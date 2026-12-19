import React, { useState } from 'react';
import { Check, Copy, FileText, Printer } from 'lucide-react';
import {
  CriteriaWeights,
  LightingCorridor,
  PoleCalculatorParams,
  ScoredCampusSite,
  TechnicalReportData,
} from '../types/gis';
import { calculatePoleEnergyOutput, normalizeWeights } from '../utils/suitability';

interface SmartReportViewProps {
  sites: ScoredCampusSite[];
  corridors: LightingCorridor[];
  weights: CriteriaWeights;
  calculator: PoleCalculatorParams;
  selectedSite: ScoredCampusSite | null;
  report: TechnicalReportData | null;
  isLoading: boolean;
  error: string | null;
  onGenerateReport: (scope: 'campus' | 'site', site?: ScoredCampusSite) => void;
}

export const SmartReportView: React.FC<SmartReportViewProps> = ({
  sites,
  weights,
  calculator,
  selectedSite,
  report,
  isLoading,
  error,
  onGenerateReport,
}) => {
  const [scope, setScope] = useState<'campus' | 'site'>('campus');
  const [targetSiteId, setTargetSiteId] = useState<string>(
    selectedSite?.id ?? sites[0]?.id ?? ''
  );
  const [copied, setCopied] = useState(false);

  const chosenSite = sites.find((s) => s.id === targetSiteId) ?? selectedSite ?? sites[0];
  const norm = normalizeWeights(weights);
  const calc = calculatePoleEnergyOutput(calculator);

  const handleTriggerGenerate = () => {
    onGenerateReport(scope, scope === 'site' ? chosenSite : undefined);
  };

  const handleCopyMarkdown = () => {
    if (!report) return;
    const text = `# ${report.siteName} (${report.siteCode})
التاريخ: ${report.generatedAt}
مؤشر الملاءمة: ${report.suitabilityScore}/100

## 01. الملخص التنفيذي
${report.executiveSummary}

## 02. التقييم المكاني وفئات الملاءمة (Weighte_va)
${report.spatialEvaluation}

## 03. الظروف المناخية والطبوغرافية لجامعة قنا
${report.climateAndTopographyNotes}

## 04. نقاط القوة الهندسية
${report.engineeringStrengths.map((s) => `- ${s}`).join('\n')}

## 05. التحديات البيئية والتشغيلية
${report.environmentalChallenges.map((c) => `- ${c}`).join('\n')}

## 06. خطة الربط والتكامل داخل الحرم
${report.gridIntegrationPlan}

## 07. الجدوى الإنتاجية والأثر البيئي
${report.financialAndCarbonImpact}

## 08. التوصيات التنفيذية لجامعة قنا
${report.recommendations.map((r, i) => `${i + 1}. ${r}`).join('\n')}
`;
    void navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-6">
      {/* Report Configuration Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 no-print">
        <div className="space-y-1">
          <h2 className="text-base font-bold text-slate-900">
            مولد التقرير الذكي لمشروع التخرج وإدارة جامعة قنا
          </h2>
          <p className="text-xs text-slate-500">
            يُنشئ تقريراً هندسياً ومناخياً خاصاً بحرم جامعة قنا والمواقع الـ {sites.length}، موثقاً بأرقام الـ 2,034 نقطة (155,107.18 kWh/سنة) والمنظومات الكهروضوئية وفق الأوزان الحالية.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setScope('campus')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                scope === 'campus'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              تقرير الحرم الشامل
            </button>
            <button
              type="button"
              onClick={() => setScope('site')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                scope === 'site'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              تقرير موقع محدد
            </button>
          </div>

          {scope === 'site' && (
            <select
              value={chosenSite?.id ?? ''}
              onChange={(e) => setTargetSiteId(e.target.value)}
              className="bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-amber-500"
            >
              {sites.map((s) => (
                <option key={s.id} value={s.id}>
                  #{s.rank} {s.name}
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            disabled={isLoading}
            onClick={handleTriggerGenerate}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:bg-slate-400 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>{isLoading ? 'جارٍ صياغة التقرير...' : 'توليد التقرير الآن'}</span>
          </button>

          {report && !isLoading && (
            <>
              <button
                type="button"
                onClick={handleCopyMarkdown}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'تم النسخ' : 'نسخ النص'}</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>طباعة / PDF</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Report Body */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 print-only-report">
        {isLoading && (
          <div className="space-y-4 py-8">
            <div className="h-6 bg-slate-200 rounded w-1/2 animate-pulse" />
            <div className="h-3.5 bg-slate-200 rounded w-full animate-pulse" />
            <div className="h-3.5 bg-slate-200 rounded w-5/6 animate-pulse" />
            <div className="grid grid-cols-4 gap-4 py-4">
              <div className="h-16 bg-slate-100 rounded-lg animate-pulse" />
              <div className="h-16 bg-slate-100 rounded-lg animate-pulse" />
              <div className="h-16 bg-slate-100 rounded-lg animate-pulse" />
              <div className="h-16 bg-slate-100 rounded-lg animate-pulse" />
            </div>
            <div className="h-32 bg-slate-100 rounded-lg animate-pulse" />
          </div>
        )}

        {error && !isLoading && (
          <div className="p-5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800 space-y-3">
            <p>{error}</p>
            <button
              type="button"
              onClick={handleTriggerGenerate}
              className="px-4 py-2 bg-red-700 hover:bg-red-800 text-white text-xs font-medium rounded-lg cursor-pointer"
            >
              إعادة المحاولة
            </button>
          </div>
        )}

        {!report && !isLoading && !error && (
          <div className="py-12 text-center space-y-3 max-w-lg mx-auto">
            <h3 className="text-base font-bold text-slate-900">
              تقرير فني جاهز للتوليد الفوري
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              اضغط على «توليد التقرير الآن» لإصدار تقرير هندسي ومناخي مفصل خاص بحرم جامعة قنا والمواقع الـ {sites.length}، يوثق نتائج الـ {calculator.poleCount.toLocaleString('en-US')} نقطة ({calc.totalEnergyMwh.toFixed(2)} MWh/سنة) ومعايير الملاءمة المكانية الستة الحالية.
            </p>
            <button
              type="button"
              onClick={handleTriggerGenerate}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium text-white bg-amber-600 hover:bg-amber-700 rounded-lg transition-colors cursor-pointer"
            >
              <FileText className="w-4 h-4" />
              <span>إنشاء التقرير الهندسي الشامل</span>
            </button>
          </div>
        )}

        {report && !isLoading && (
          <article className="space-y-6 text-slate-800">
            <div className="pb-4 border-b border-slate-200 flex flex-wrap items-end justify-between gap-4">
              <div>
                <div className="text-xs text-slate-500 mb-1">
                  {report.siteCode} · جامعة قنا (محافظة قنا) · {report.generatedAt}
                </div>
                <h1 className="text-xl font-bold text-slate-900">{report.siteName}</h1>
              </div>
              <div className="text-left font-mono-tabular">
                <div className="text-xs text-slate-500">مؤشر الملاءمة العام</div>
                <div className="text-2xl font-bold text-emerald-700">
                  {report.suitabilityScore} / 100
                </div>
              </div>
            </div>

            {/* Active Model Parameters Snapshot */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 rounded-lg bg-slate-50 border border-slate-200 text-xs">
              <div>
                <div className="text-slate-500">النقاط المكانية بالحاسبة</div>
                <div className="text-sm font-bold font-mono-tabular text-slate-900 mt-0.5">
                  {calculator.poleCount.toLocaleString('en-US')} نقطة
                </div>
              </div>
              <div>
                <div className="text-slate-500">الإنتاج السنوي والوفر الكربوني</div>
                <div className="text-sm font-bold font-mono-tabular text-slate-900 mt-0.5">
                  {calc.totalEnergyKwh.toLocaleString('en-US')} kWh · ~{calc.annualCo2SavingsTons.toFixed(1)} طن CO₂
                </div>
              </div>
              <div>
                <div className="text-slate-500">وزن الإشعاع / الظلال</div>
                <div className="text-sm font-bold font-mono-tabular text-slate-900 mt-0.5">
                  {Math.round(norm.solarRadiation)}% / {Math.round(norm.shadowAnalysis)}%
                </div>
              </div>
              <div>
                <div className="text-slate-500">وزن الطرق / المحولات</div>
                <div className="text-sm font-bold font-mono-tabular text-slate-900 mt-0.5">
                  {Math.round(norm.roadProximity)}% / {Math.round(norm.gridProximity)}%
                </div>
              </div>
            </div>

            <section className="space-y-1.5">
              <h3 className="text-sm font-bold text-slate-900">01. الملخص التنفيذي</h3>
              <p className="text-sm leading-relaxed text-slate-700 whitespace-pre-line">
                {report.executiveSummary}
              </p>
            </section>

            <section className="space-y-1.5">
              <h3 className="text-sm font-bold text-slate-900">
                02. التقييم المكاني وتوزيع فئات الملاءمة (Weighte_va)
              </h3>
              <p className="text-sm leading-relaxed text-slate-700">{report.spatialEvaluation}</p>
            </section>

            <section className="space-y-1.5">
              <h3 className="text-sm font-bold text-slate-900">
                03. التقييم المناخي والطبوغرافي لمحافظة قنا
              </h3>
              <p className="text-sm leading-relaxed text-slate-700">
                {report.climateAndTopographyNotes}
              </p>
            </section>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
              <section className="space-y-2">
                <h3 className="text-sm font-bold text-emerald-800">04. المميزات الهندسية والمكانية</h3>
                <ul className="space-y-1.5 text-sm text-slate-700 list-disc pr-5">
                  {report.engineeringStrengths.map((item, i) => (
                    <li key={i} className="leading-relaxed">
                      {item}
                    </li>
                  ))}
                </ul>
              </section>

              <section className="space-y-2">
                <h3 className="text-sm font-bold text-amber-800">05. التحديات البيئية والتشغيلية</h3>
                <ul className="space-y-1.5 text-sm text-slate-700 list-disc pr-5">
                  {report.environmentalChallenges.map((item, i) => (
                    <li key={i} className="leading-relaxed">
                      {item}
                    </li>
                  ))}
                </ul>
              </section>
            </div>

            <section className="space-y-1.5 pt-2 border-t border-slate-100">
              <h3 className="text-sm font-bold text-slate-900">
                06. التكامل مع الشبكة الكهربائية والمنظومات الكهروضوئية
              </h3>
              <p className="text-sm leading-relaxed text-slate-700">
                {report.gridIntegrationPlan}
              </p>
            </section>

            <section className="space-y-1.5">
              <h3 className="text-sm font-bold text-slate-900">
                07. الجدوى الإنتاجية والأثر البيئي
              </h3>
              <p className="text-sm leading-relaxed text-slate-700">
                {report.financialAndCarbonImpact}
              </p>
            </section>

            <section className="space-y-2 p-4 rounded-lg bg-slate-50 border border-slate-200">
              <h3 className="text-sm font-bold text-slate-900">
                08. التوصيات الهندسية والتنفيذية لإدارة جامعة قنا
              </h3>
              <ol className="space-y-1.5 text-sm text-slate-700 list-decimal pr-5">
                {report.recommendations.map((rec, i) => (
                  <li key={i} className="leading-relaxed">
                    {rec}
                  </li>
                ))}
              </ol>
            </section>
          </article>
        )}
      </div>
    </div>
  );
};
