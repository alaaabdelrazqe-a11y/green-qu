import React from 'react';
import { Award, Box, FileText, MessageSquare } from 'lucide-react';
import { LightingCorridor, ScoredCampusSite } from '../types/gis';

interface SiteInspectorProps {
  site: ScoredCampusSite | null;
  corridor: LightingCorridor | null;
  onAskAssistant: (prompt: string) => void;
  onGenerateReport: (site: ScoredCampusSite) => void;
  onOpen3DPreview?: (site: ScoredCampusSite) => void;
}

export const SiteInspector: React.FC<SiteInspectorProps> = ({
  site,
  corridor,
  onAskAssistant,
  onGenerateReport,
  onOpen3DPreview,
}) => {
  if (corridor) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4 pb-3 border-b border-slate-100">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-1">
              <span className="font-semibold text-slate-800">
                محور إنارة شمسية · الفئة {corridor.weighteClass} (Weighte_va)
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">{corridor.code}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">
                UTM {corridor.utmX}E, {corridor.utmY}N
              </span>
            </div>
            <h3 className="text-lg font-bold text-slate-900">{corridor.name}</h3>
          </div>
          <div className="text-left">
            <div className="text-xs text-slate-500">الطاقة المنتجة سنوياً</div>
            <div className="text-xl font-bold font-mono-tabular text-emerald-700">
              {corridor.totalEnergyKwh.toLocaleString('en-US')} kWh
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-2 border-b border-slate-100">
          <div>
            <div className="text-xs text-slate-500">عدد الأعمدة بالمحور</div>
            <div className="text-base font-semibold font-mono-tabular text-slate-900">
              {corridor.poleCount} عمود
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">متوسط العمود الواحد</div>
            <div className="text-base font-semibold font-mono-tabular text-slate-900">
              {corridor.avgEnergyPerPoleKwh} kWh/سنة
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">متوسط الإشعاع</div>
            <div className="text-base font-semibold font-mono-tabular text-slate-900">
              {corridor.avgSolarRadiation} kWh/m²
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">المنسوب والانحدار</div>
            <div className="text-base font-semibold font-mono-tabular text-slate-900">
              {corridor.elevationM} م · {corridor.slopeDeg}°
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs text-slate-600 leading-relaxed">{corridor.notes}</p>
          <button
            type="button"
            onClick={() =>
              onAskAssistant(
                `اشرح الجدوى الهندسية لمحور الإنارة "${corridor.name}" (${corridor.poleCount} عموداً من الفئة ${corridor.weighteClass}) وإنتاجيته السنوية البالغة ${corridor.totalEnergyKwh} kWh.`
              )
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>تحليل المحور بالمستشار</span>
          </button>
        </div>
      </div>
    );
  }

  if (!site) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-6 text-center text-sm text-slate-500">
        اختر أي محور إنارة أو موقع مبنى على الخريطة التفاعلية لعرض تفاصيله الهندسية والمكانية.
      </div>
    );
  }

  const criteriaBars = [
    {
      label: 'الإشعاع الشمسي',
      value: `${site.solarRadiation} kWh/m²`,
      score: site.subScores.solarScore,
      colorClass: 'bg-amber-500',
    },
    {
      label: 'درجة الانحدار (Slope)',
      value: `${site.slopeDeg}° · منسوب ${site.elevationM} م`,
      score: site.subScores.slopeScore,
      colorClass: 'bg-emerald-600',
    },
    {
      label: 'اتجاه الانحدار (Aspect)',
      value: site.aspect,
      score: site.subScores.aspectScore,
      colorClass: 'bg-teal-600',
    },
    {
      label: 'القرب من الطرق والممرات',
      value: `${site.roadDistanceM} م عن الطريق`,
      score: site.subScores.roadScore,
      colorClass: 'bg-indigo-600',
    },
    {
      label: 'تحليل الظلال',
      value: `${site.shadowFreePct}% بدون عوائق`,
      score: site.subScores.shadowScore,
      colorClass: 'bg-cyan-600',
    },
    {
      label: 'القرب من شبكة الكهرباء',
      value: `${site.gridDistanceM} م (${site.nearestTransformer})`,
      score: site.subScores.gridScore,
      colorClass: 'bg-sky-600',
    },
  ];

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5">
      <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-100">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-1">
            <span className="font-mono-tabular font-medium text-slate-800">
              الترتيب #{site.rank} · فئة {site.weighteClass}
            </span>
            <span aria-hidden="true">·</span>
            <span
              className={`px-2 py-0.5 rounded text-[11px] font-semibold border ${
                site.sourceType === 'sw_maps'
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  : 'bg-sky-50 text-sky-800 border-sky-200'
              }`}
            >
              {site.sourceType === 'sw_maps'
                ? 'رصد ميداني (SW Maps)'
                : 'موقع مقترح من التحليل المكاني (GIS)'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-tabular">{site.code}</span>
            <span aria-hidden="true">·</span>
            <span>{site.landUse}</span>
          </div>
          <h3 className="text-lg font-bold text-slate-900 leading-snug">{site.name}</h3>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] font-mono-tabular text-slate-500">
            <span>
              WGS84: {site.lat.toFixed(6)}° N, {site.lng.toFixed(6)}° E
            </span>
            <span aria-hidden="true">·</span>
            <span>
              UTM 36N: {site.utmX.toFixed(2)} E, {site.utmY.toFixed(2)} N
            </span>
          </div>
        </div>

        <div className="text-left shrink-0">
          <div className="text-xs text-slate-500">درجة الملاءمة</div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-2xl font-bold font-mono-tabular text-slate-900">
              {site.suitabilityScore}
            </span>
            <span className="text-xs text-slate-500">/ 100 · {site.tier}</span>
          </div>
        </div>
      </div>

      {site.rank === 1 && (
        <div className="mt-3 p-3 rounded-lg bg-emerald-50 border border-emerald-200 flex items-start gap-2.5">
          <Award className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
          <div className="text-xs text-emerald-950 leading-relaxed">
            <span className="font-bold text-emerald-800 ml-1.5">
              الأفضل للمحطة · الاختيار الأول:
            </span>
            <span>
              {site.recommendationReason ??
                'يتصدر جميع المواقع وفق أعلى درجة ملاءمة مكانية وفنية داخل حرم جامعة قنا.'}
            </span>
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-4 border-b border-slate-100">
        <div>
          <div className="text-xs text-slate-500">المساحة الصافية</div>
          <div className="text-base font-semibold font-mono-tabular text-slate-900 mt-0.5">
            {site.usableAreaSqm.toLocaleString('en-US')} م²
          </div>
        </div>
        <div>
          <div className="text-xs text-slate-500">القدرة المتوقعة</div>
          <div className="text-base font-semibold font-mono-tabular text-slate-900 mt-0.5">
            {site.capacityKw.toLocaleString('en-US')} kWp
          </div>
        </div>
        <div>
          <div className="text-xs text-slate-500">الإنتاج السنوي</div>
          <div className="text-base font-semibold font-mono-tabular text-slate-900 mt-0.5">
            {site.annualOutputMwh.toLocaleString('en-US')} MWh
          </div>
        </div>
        <div>
          <div className="text-xs text-slate-500">خفض انبعاثات CO₂</div>
          <div className="text-base font-semibold font-mono-tabular text-emerald-700 mt-0.5">
            {site.annualCo2SavingsTons.toLocaleString('en-US')} طن/سنة
          </div>
        </div>
      </div>

      <div className="py-4 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3">
        {criteriaBars.map((item) => (
          <div key={item.label} className="space-y-1">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-medium text-slate-800">{item.label}</span>
              <span className="text-slate-500 font-mono-tabular truncate">
                <strong className="text-slate-800">{item.score}</strong>/100
              </span>
            </div>
            <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${item.colorClass}`}
                style={{ width: `${Math.min(100, Math.max(5, item.score))}%` }}
              />
            </div>
            <div className="text-[11px] text-slate-500 truncate">{item.value}</div>
          </div>
        ))}
      </div>

      <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-xs text-slate-600 leading-relaxed max-w-xl">{site.notes}</p>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {site.id === 'QNA-SWM-01' && onOpen3DPreview && (
            <button
              type="button"
              onClick={() => onOpen3DPreview(site)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Box className="w-3.5 h-3.5" />
              <span>مجسم المحطة 3D</span>
            </button>
          )}
          <button
            type="button"
            onClick={() =>
              onAskAssistant(
                `لماذا حصل "${site.name}" على الترتيب #${site.rank} بدرجة ملاءمة ${site.suitabilityScore}/100؟ وما أبرز ميزاته وتحدياته الهندسية داخل حرم جامعة قنا؟`
              )
            }
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>سؤال المستشار</span>
          </button>
          <button
            type="button"
            onClick={() => onGenerateReport(site)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>تقرير فني للموقع</span>
          </button>
        </div>
      </div>
    </div>
  );
};
