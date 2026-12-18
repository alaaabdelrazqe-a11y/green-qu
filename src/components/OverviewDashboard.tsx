import React from 'react';
import { ArrowLeft, Award, Compass, MapPin, Sun, Zap } from 'lucide-react';
import {
  LIGHTING_PROJECT_TOTALS,
  QENA_CLIMATE_SPECS,
  QENA_PROJECTION_INFO,
  SUITABILITY_CLASSES_STATS,
} from '../data/qenaGraduationData';
import { ScoredCampusSite, WeighteClass } from '../types/gis';

interface OverviewDashboardProps {
  sites: ScoredCampusSite[];
  onNavigateTab: (tab: 'map' | 'climate' | 'scenarios' | 'data' | 'report') => void;
  onSelectClassOnMap: (cls: WeighteClass) => void;
  onSelectSiteOnMap?: (siteId: string) => void;
}

export const OverviewDashboard: React.FC<OverviewDashboardProps> = ({
  sites,
  onNavigateTab,
  onSelectClassOnMap,
  onSelectSiteOnMap,
}) => {
  const topSite = sites[0] ?? null;
  const maxClassEnergy = Math.max(
    ...SUITABILITY_CLASSES_STATS.map((c) => c.totalEnergyKwh)
  );
  const totalSiteKw = sites.reduce((acc, s) => acc + s.capacityKw, 0);
  const totalSiteMwh = sites.reduce((acc, s) => acc + s.annualOutputMwh, 0);

  return (
    <div className="space-y-6">
      {/* Top Choice Highlight Banner (#1 Recommended Station Site) */}
      {topSite && (
        <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5 max-w-4xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-emerald-700 text-white text-[11px] font-bold">
                <Award className="w-3.5 h-3.5" />
                <span>الأفضل للمحطة · الاختيار الأول (#{topSite.rank})</span>
              </span>
              <span className="text-[11px] font-semibold text-emerald-900 bg-white/80 border border-emerald-200 px-2 py-0.5 rounded">
                فئة {topSite.weighteClass} · مقترحة جداً ({topSite.suitabilityScore}/100)
              </span>
              <span className="text-[11px] font-mono-tabular text-emerald-800">
                {topSite.lat.toFixed(6)}°N, {topSite.lng.toFixed(6)}°E
              </span>
            </div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              {topSite.name}
            </h2>
            <p className="text-xs text-slate-700 leading-relaxed">
              {topSite.recommendationReason ?? topSite.notes}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <div className="grid grid-cols-3 gap-2 text-center bg-white border border-emerald-200/80 rounded-lg px-3 py-2 text-[11px]">
              <div>
                <div className="text-slate-500">المساحة</div>
                <div className="font-bold font-mono-tabular text-slate-900">
                  {topSite.usableAreaSqm.toLocaleString('en-US')} م²
                </div>
              </div>
              <div className="border-r border-slate-100 pr-2">
                <div className="text-slate-500">القدرة</div>
                <div className="font-bold font-mono-tabular text-emerald-700">
                  {topSite.capacityKw} kWp
                </div>
              </div>
              <div className="border-r border-slate-100 pr-2">
                <div className="text-slate-500">المحول</div>
                <div className="font-bold font-mono-tabular text-slate-900">
                  {topSite.gridDistanceM} م
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                onSelectSiteOnMap ? onSelectSiteOnMap(topSite.id) : onNavigateTab('map')
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <MapPin className="w-3.5 h-3.5" />
              <span>عرض على الخريطة</span>
            </button>
          </div>
        </div>
      )}

      {/* Top Analytical Split: Suitability Classes Bar Distribution + Engineering Spec Sheet */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Suitability Distribution Chart & Class Breakdown */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  توزيع أعمدة الإنارة الصالحة حسب فئات الملاءمة (Weighte_va)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  توزيع {LIGHTING_PROJECT_TOTALS.validPoints.toLocaleString('en-US')} عمود إنارة صالح عبر 4 فئات ملاءمة مكانية داخل حرم جامعة قنا
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab('map')}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 hover:text-amber-800 whitespace-nowrap cursor-pointer"
              >
                <span>عرض الطبقات على الخريطة</span>
                <ArrowLeft className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="mt-5 space-y-4">
              {SUITABILITY_CLASSES_STATS.map((cls) => {
                const barWidthPct = Math.max(
                  4,
                  (cls.totalEnergyKwh / maxClassEnergy) * 100
                );
                return (
                  <button
                    key={cls.weighteClass}
                    type="button"
                    onClick={() => onSelectClassOnMap(cls.weighteClass)}
                    className="w-full text-right group p-3 rounded-lg border border-slate-100 hover:border-slate-300 hover:bg-slate-50/70 transition-colors cursor-pointer"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs mb-2">
                      <div className="flex items-center gap-2">
                        <span
                          className="w-2.5 h-2.5 rounded-sm shrink-0"
                          style={{ backgroundColor: cls.colorHex }}
                        />
                        <span className="font-semibold text-slate-900 group-hover:text-amber-800">
                          {cls.label}
                        </span>
                      </div>
                      <div className="font-mono-tabular text-slate-600 flex items-center gap-2">
                        <span className="font-semibold text-slate-900">
                          {cls.poleCount.toLocaleString('en-US')} عمود ({cls.sharePct}%)
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{cls.totalEnergyKwh.toLocaleString('en-US')} kWh/سنة</span>
                      </div>
                    </div>

                    <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden mb-2">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${barWidthPct}%`,
                          backgroundColor: cls.colorHex,
                        }}
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                      <span>{cls.description}</span>
                      <span className="font-mono-tabular whitespace-nowrap">
                        متوسط {cls.avgEnergyPerPoleKwh.toFixed(2)} kWh/عمود · إشعاع {cls.avgSolarRadiationKwhM2.toFixed(2)} kWh/m²
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Standard Unit Engineering & GIS Metadata */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div className="pb-3 border-b border-slate-100">
              <h2 className="text-base font-bold text-slate-900">
                المعادلة الهندسية ونطاق التحليل المكاني
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                حساب الطاقة المنتجة لأعمدة الإنارة من نموذج الإشعاع الشمسي في ArcGIS Pro
              </p>
            </div>

            {/* Equation Block */}
            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200">
              <div className="text-[11px] font-medium text-slate-500 mb-1">
                معادلة القدرة الإنتاجية للعمود الواحد
              </div>
              <div
                dir="ltr"
                className="font-mono-tabular text-xs sm:text-sm font-semibold text-slate-900 text-left"
              >
                Energy_KWh = Solar_Radiation × 2 m² × 0.20 × 0.75
              </div>
              <div className="mt-2 pt-2 border-t border-slate-200 grid grid-cols-2 gap-2 text-xs text-slate-600">
                <span>ارتفاع العمود: <strong className="font-mono-tabular text-slate-900">2.5 م</strong></span>
                <span>مساحة اللوح: <strong className="font-mono-tabular text-slate-900">2 م²</strong></span>
                <span>كفاءة الألواح: <strong className="font-mono-tabular text-slate-900">20% (0.20)</strong></span>
                <span>معامل الأداء PR: <strong className="font-mono-tabular text-slate-900">75% (0.75)</strong></span>
              </div>
            </div>

            {/* Points Audit */}
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="p-3 rounded-lg border border-slate-200">
                <div className="text-[11px] text-slate-500">إجمالي النقاط</div>
                <div className="text-base font-bold font-mono-tabular text-slate-900 mt-0.5">
                  {LIGHTING_PROJECT_TOTALS.totalAnalyzedPoints.toLocaleString('en-US')}
                </div>
              </div>
              <div className="p-3 rounded-lg border border-emerald-200 bg-emerald-50/40">
                <div className="text-[11px] text-emerald-800">نقاط صالحة</div>
                <div className="text-base font-bold font-mono-tabular text-emerald-700 mt-0.5">
                  {LIGHTING_PROJECT_TOTALS.validPoints.toLocaleString('en-US')}
                </div>
              </div>
              <div className="p-3 rounded-lg border border-slate-200">
                <div className="text-[11px] text-slate-500">مستبعدة NoData</div>
                <div className="text-base font-bold font-mono-tabular text-slate-700 mt-0.5">
                  {LIGHTING_PROJECT_TOTALS.excludedNoDataPoints}
                </div>
              </div>
            </div>

            {/* Extremes & Projection */}
            <div className="space-y-2 pt-2 border-t border-slate-100 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-500">أعلى إنتاجية لعمود واحد</span>
                <span className="font-mono-tabular font-semibold text-emerald-700">
                  178.18 kWh/سنة (593.93 kWh/m²)
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">متوسط إنتاجية العمود الواحد</span>
                <span className="font-mono-tabular font-semibold text-slate-900">
                  76.26 kWh/سنة (254.19 kWh/m²)
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">أدنى إنتاجية مسجلة</span>
                <span className="font-mono-tabular text-slate-700">0.21 kWh/سنة</span>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                <span className="text-slate-500">نظام الإحداثيات</span>
                <span className="font-mono-tabular text-slate-800">
                  {QENA_PROJECTION_INFO.utmZone}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">نطاق X / Y المتري</span>
                <span className="font-mono-tabular text-slate-700">
                  473,988.90–474,856.44 · 2,896,976.13–2,897,637.06
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigateTab('scenarios')}
            className="w-full py-2.5 px-4 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
          >
            فتح محاكي السيناريوهات وحاسبة الأعمدة
          </button>
        </div>
      </div>

      {/* Campus Integration Cards: Lighting + Rooftop PV + Climate */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-amber-700">
              <Sun className="w-4 h-4 shrink-0" />
              <h3 className="text-sm font-bold text-slate-900">
                الخصائص الإشعاعية والمناخية بقنا
              </h3>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              إشعاع أفقي كلي GHI بين {QENA_CLIMATE_SPECS.ghiRange} وإشعاع مباشر DNI حتى 2,600 kWh/m²، مع متوسط حرارة سنوي {QENA_CLIMATE_SPECS.annualAvgTemp} ورياح شمالية غربية تدعم التبريد الطبيعي.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('climate')}
            className="text-xs font-medium text-slate-800 hover:text-amber-700 inline-flex items-center gap-1 cursor-pointer"
          >
            <span>استعراض المنحنيات المناخية والطبوغرافيا</span>
            <ArrowLeft className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-emerald-700">
              <Zap className="w-4 h-4 shrink-0" />
              <h3 className="text-sm font-bold text-slate-900">
                تكامل مواقع SW Maps والتحليل المكاني (GIS)
              </h3>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              تتكامل شبكة الإنارة (155.11 MWh/سنة) مع {sites.length} مواقع داخل حدود الحرم ({sites.filter((s) => s.sourceType === 'sw_maps').length} رصد ميداني SW Maps و{sites.filter((s) => s.sourceType !== 'sw_maps').length} مواقع مقترحة GIS) بقدرة {totalSiteKw.toLocaleString('en-US')} kWp وإنتاج {totalSiteMwh.toLocaleString('en-US')} MWh.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('data')}
            className="text-xs font-medium text-slate-800 hover:text-emerald-700 inline-flex items-center gap-1 cursor-pointer"
          >
            <span>جدول المواقع المرصودة ورفع ملفات GIS</span>
            <ArrowLeft className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-sky-700">
              <Compass className="w-4 h-4 shrink-0" />
              <h3 className="text-sm font-bold text-slate-900">
                الضوابط الطبوغرافية ومسارات السيول
              </h3>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              تتراوح مناسيب الحرم بين أقل من 81 م إلى 107 م، مع استواء عمراني يخفض تكلفة التسوية، واستبعاد نطاقات الصرف المنخفضة (&lt;81 م) والمناطق المظللة.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('report')}
            className="text-xs font-medium text-slate-800 hover:text-sky-700 inline-flex items-center gap-1 cursor-pointer"
          >
            <MapPin className="w-3.5 h-3.5" />
            <span>توليد التقرير التنفيذي لمشروع التخرج</span>
          </button>
        </div>
      </div>
    </div>
  );
};
