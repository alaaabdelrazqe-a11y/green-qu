import React from 'react';
import { Compass, Droplets, Mountain, Sun, Thermometer, Wind } from 'lucide-react';
import {
  CLIMATE_MONTHLY_DATA,
  QENA_CLIMATE_SPECS,
  QENA_PROJECTION_INFO,
} from '../data/qenaGraduationData';
import { ScientificCriteriaCard } from './ScientificCriteriaCard';

export const ClimateTopographyPanel: React.FC = () => {
  const maxTempScale = 45;

  return (
    <div className="space-y-6">
      {/* Top 4 Climate & Irradiance Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <Sun className="w-3.5 h-3.5 text-amber-600" />
            <span>الإشعاع الأفقي الكلي (GHI)</span>
          </div>
          <div className="text-lg font-bold font-mono-tabular text-slate-900">
            2,200 – 2,350
          </div>
          <div className="text-xs text-slate-500">
            kWh/m²/سنة · DNI: 2,400–2,600
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <Compass className="w-3.5 h-3.5 text-emerald-600" />
            <span>ساعات الذروة وزاوية الميل</span>
          </div>
          <div className="text-lg font-bold font-mono-tabular text-slate-900">
            6.2 – 6.8 ساعة/يوم
          </div>
          <div className="text-xs text-slate-500">
            زاوية الميل المثالية: {QENA_CLIMATE_SPECS.optimalTilt}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <Thermometer className="w-3.5 h-3.5 text-red-600" />
            <span>النطاق الحراري السنوي</span>
          </div>
          <div className="text-lg font-bold font-mono-tabular text-slate-900">
            15°C – 42°C
          </div>
          <div className="text-xs text-slate-500">
            متوسط سنوي: 24.30°C (فبراير 13.88°C · يونيو 35.07°C)
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <Wind className="w-3.5 h-3.5 text-sky-600" />
            <span>الرياح والغبار والرطوبة</span>
          </div>
          <div className="text-lg font-bold font-mono-tabular text-slate-900">
            3.5 – 5.5 م/ث
          </div>
          <div className="text-xs text-slate-500">
            شمالي غربي · رطوبة 20%–40% · أقصى تصميم 30 م/ث
          </div>
        </div>
      </div>

      {/* Monthly Temperature & Peak Sun Hours Visualization + Thermal/Soiling Matrix */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                المناخ الشهري في قنا وأثره على كفاءة الألواح الشمسية
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                متوسط درجات الحرارة الشهرية (°C) وساعات الذروة الشمسية (PSH) — عتبة الكفاءة الاسمية 25°C
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-slate-600">
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-sm bg-amber-500 inline-block" />
                <span>المتوسط الشهري °C</span>
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-sm bg-red-300 inline-block" />
                <span>الذروة الصيفية °C</span>
              </span>
            </div>
          </div>

          {/* 12-Month Bar Chart */}
          <div className="pt-2">
            <div className="grid grid-cols-12 gap-2 items-end h-52 border-b border-slate-200 pb-2">
              {CLIMATE_MONTHLY_DATA.map((pt) => {
                const avgH = Math.round((pt.avgTempC / maxTempScale) * 100);
                const maxH = Math.round((pt.maxTempC / maxTempScale) * 100);
                const isHot = pt.avgTempC > 25;
                return (
                  <div
                    key={pt.month}
                    className="flex flex-col items-center justify-end h-full gap-1 group"
                  >
                    <div className="text-[10px] font-mono-tabular text-slate-600 font-semibold">
                      {pt.avgTempC}°
                    </div>
                    <div className="w-full max-w-[26px] h-full flex items-end justify-center gap-0.5">
                      <div
                        className={`w-1/2 rounded-t transition-all ${
                          isHot ? 'bg-amber-500' : 'bg-sky-500'
                        }`}
                        style={{ height: `${avgH}%` }}
                        title={`${pt.month}: متوسط ${pt.avgTempC}°C`}
                      />
                      <div
                        className="w-1/2 rounded-t bg-red-200"
                        style={{ height: `${maxH}%` }}
                        title={`${pt.month}: أقصى حرارة ${pt.maxTempC}°C`}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="grid grid-cols-12 gap-2 pt-2 text-center text-[11px] text-slate-600">
              {CLIMATE_MONTHLY_DATA.map((pt) => (
                <div key={pt.month} className="truncate">
                  {pt.month}
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 text-xs">
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
              <div className="font-semibold text-slate-900 mb-1">
                تأثير الحرارة فوق 25°C
              </div>
              <p className="text-slate-600 leading-relaxed">
                من أبريل إلى أكتوبر يتجاوز المتوسط الشهري 25°C (يبلغ 35.07°C في يونيو و32.96°C في أغسطس)، لذا تساعد الرياح الشمالية الغربية (3.5–5.5 م/ث) على تبريد الألواح وتقليل الفاقد الحراري.
              </p>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
              <div className="font-semibold text-slate-900 mb-1">
                الندرة المطرية وتراكم الغبار (Soiling Effect)
              </div>
              <p className="text-slate-600 leading-relaxed">
                انخفاض الرطوبة (20%–40%) وندرة الأمطار في قنا يرفعان تراكم الأتربة بنسبة فاقد 3%–5.8%، مما يستوجب برنامج تنظيف دوري نصف شهري للألواح.
              </p>
            </div>
          </div>
        </div>

        {/* Topography, DEM Elevation & Land Use Rules */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <Mountain className="w-4 h-4 text-slate-700" />
              <h2 className="text-base font-bold text-slate-900">
                التضاريس واستخدامات الأراضي بجامعة قنا
              </h2>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              نطاق الارتفاعات {QENA_PROJECTION_INFO.elevationRange} فوق سطح البحر (نموذج DEM)
            </p>
          </div>

          <div className="space-y-3 text-xs">
            <div className="p-3.5 rounded-lg border border-red-200 bg-red-50/40 space-y-1">
              <div className="flex items-center justify-between font-semibold text-red-900">
                <span className="inline-flex items-center gap-1.5">
                  <Droplets className="w-3.5 h-3.5" />
                  <span>نطاقات الاستبعاد الهيدرولوجي (&lt; 81 م)</span>
                </span>
                <span className="font-mono-tabular">مستبعد / حرج</span>
              </div>
              <p className="text-slate-700 leading-relaxed">
                تستبعد مسارات تصريف وتجمع السيول المنخفضة دون 81 متراً والمنحدرات الشديدة حفاظاً على سلامة قواعد الأعمدة والكابلات.
              </p>
            </div>

            <div className="p-3.5 rounded-lg border border-emerald-200 bg-emerald-50/40 space-y-1">
              <div className="flex items-center justify-between font-semibold text-emerald-900">
                <span>النطاق العمراني المستوي (81 – 94 م)</span>
                <span className="font-mono-tabular">ملاءمة مثالية</span>
              </div>
              <p className="text-slate-700 leading-relaxed">
                يمتاز النطاق المبني وشبكة الطرق الداخلية في حرم جامعة قنا باستواء شبه تام، مما يخفض تكلفة أعمال التسوية ويدعم توجيه الألواح 25°–27° جنوباً.
              </p>
            </div>

            <div className="p-3.5 rounded-lg border border-slate-200 bg-slate-50 space-y-1">
              <div className="flex items-center justify-between font-semibold text-slate-900">
                <span>الجيوب المرتفعة بالشمال الشرقي (95 – 107 م)</span>
                <span className="font-mono-tabular">توسع مستقبلي</span>
              </div>
              <p className="text-slate-600 leading-relaxed">
                تصل الارتفاعات إلى 107 م في الأطراف الشمالية الشرقية؛ تُقيّم حسب درجة الانحدار المحلية والقرب من شبكة الطرق والمحولات.
              </p>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 space-y-2 text-xs">
            <h3 className="font-semibold text-slate-900">
              تكامل استخدامات الأراضي داخل الحرم
            </h3>
            <ul className="space-y-1.5 text-slate-600 list-disc pr-4 leading-relaxed">
              <li>محاور الطرق والممرات الداخلية: 2,034 عمود إنارة شمسية بارتفاع 2.5 م.</li>
              <li>الأسطح الخرسانية للكليات والمكتبة: تثبيت مائل 25°–27° جنوباً بدون تسوية أرضية.</li>
              <li>مواقف السيارات والأراضي الفضاء: مظلات شمسية مزدوجة الوظيفة لحماية المركبات وتوليد الكهرباء.</li>
            </ul>
          </div>
        </div>
      </div>

      <ScientificCriteriaCard />
    </div>
  );
};
