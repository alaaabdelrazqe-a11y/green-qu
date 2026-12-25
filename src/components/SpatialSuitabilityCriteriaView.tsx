import React from 'react';
import { Info, Layers, ShieldAlert, Table2 } from 'lucide-react';

type SuitabilityGrade =
  | 'ممتاز'
  | 'مرتفع جدًا'
  | 'مرتفع'
  | 'متوسط'
  | 'منخفض'
  | 'منخفض جدًا'
  | 'منخفض جدًا (مستبعد)';

interface CriterionRow {
  classification: string;
  grade: SuitabilityGrade;
}

interface SpatialCriterionGroup {
  id: number;
  name: string;
  weightPct: number;
  barColor: string;
  rows: CriterionRow[];
}

const SPATIAL_SUITABILITY_CRITERIA: SpatialCriterionGroup[] = [
  {
    id: 1,
    name: 'الإشعاع الشمسي',
    weightPct: 20,
    barColor: 'bg-amber-500',
    rows: [
      { classification: 'مرتفع جدًا', grade: 'ممتاز' },
      { classification: 'مرتفع', grade: 'مرتفع جدًا' },
      { classification: 'متوسط', grade: 'متوسط' },
      { classification: 'منخفض', grade: 'منخفض' },
      { classification: 'منخفض جدًا', grade: 'منخفض جدًا' },
    ],
  },
  {
    id: 2,
    name: 'درجات الانحدار',
    weightPct: 12,
    barColor: 'bg-emerald-600',
    rows: [
      { classification: 'منبسط أو شبه مستوٍ', grade: 'ممتاز' },
      { classification: 'انحدار بسيط', grade: 'مرتفع جدًا' },
      { classification: 'انحدار متوسط', grade: 'متوسط' },
      { classification: 'انحدار شديد', grade: 'منخفض' },
    ],
  },
  {
    id: 3,
    name: 'اتجاهات الانحدار',
    weightPct: 5,
    barColor: 'bg-teal-600',
    rows: [
      { classification: 'جنوبي', grade: 'ممتاز' },
      { classification: 'جنوب شرقي وجنوب غربي', grade: 'مرتفع جدًا' },
      { classification: 'شرقي وغربي', grade: 'متوسط' },
      { classification: 'شمالي', grade: 'منخفض' },
    ],
  },
  {
    id: 4,
    name: 'الارتفاعات',
    weightPct: 3,
    barColor: 'bg-lime-600',
    rows: [
      { classification: 'نطاقات الارتفاع الأكثر ملاءمة واستواءً', grade: 'ممتاز' },
      { classification: 'اختلافات ارتفاع بسيطة', grade: 'مرتفع' },
      { classification: 'اختلافات ارتفاع واضحة', grade: 'متوسط' },
      { classification: 'اختلافات ارتفاع كبيرة', grade: 'منخفض' },
    ],
  },
  {
    id: 5,
    name: 'الظل',
    weightPct: 15,
    barColor: 'bg-cyan-600',
    rows: [
      { classification: 'خالٍ من الظلال', grade: 'ممتاز' },
      { classification: 'ظل محدود', grade: 'مرتفع جدًا' },
      { classification: 'ظل متوسط', grade: 'متوسط' },
      { classification: 'ظل كثيف', grade: 'منخفض جدًا' },
    ],
  },
  {
    id: 6,
    name: 'استخدامات الأرض والغطاء الأرضي',
    weightPct: 10,
    barColor: 'bg-sky-600',
    rows: [
      { classification: 'أراضٍ فضاء غير مستغلة', grade: 'ممتاز' },
      { classification: 'مساحات مفتوحة قابلة للاستغلال', grade: 'مرتفع جدًا' },
      { classification: 'استخدامات محدودة التعارض', grade: 'متوسط' },
      {
        classification: 'مناطق تعليمية وخدمية ومناطق غير قابلة للتغيير',
        grade: 'منخفض جدًا',
      },
    ],
  },
  {
    id: 7,
    name: 'المساحات المتاحة',
    weightPct: 10,
    barColor: 'bg-indigo-600',
    rows: [
      { classification: 'مساحات واسعة ومتصلة', grade: 'ممتاز' },
      { classification: 'مساحات متوسطة', grade: 'مرتفع جدًا' },
      { classification: 'مساحات صغيرة', grade: 'متوسط' },
      { classification: 'مساحات غير كافية', grade: 'منخفض جدًا' },
    ],
  },
  {
    id: 8,
    name: 'نطاقات حماية المباني',
    weightPct: 8,
    barColor: 'bg-rose-600',
    rows: [
      { classification: 'خارج نطاقات الحماية', grade: 'ممتاز' },
      { classification: 'قريب من نطاق الحماية دون تداخل', grade: 'متوسط' },
      { classification: 'داخل نطاق الحماية', grade: 'منخفض جدًا (مستبعد)' },
    ],
  },
  {
    id: 9,
    name: 'القرب من شبكة الكهرباء',
    weightPct: 7,
    barColor: 'bg-blue-600',
    rows: [
      { classification: 'قريب جدًا', grade: 'ممتاز' },
      { classification: 'قريب', grade: 'مرتفع جدًا' },
      { classification: 'متوسط المسافة', grade: 'متوسط' },
      { classification: 'بعيد', grade: 'منخفض' },
    ],
  },
  {
    id: 10,
    name: 'القرب من شبكة الطرق',
    weightPct: 5,
    barColor: 'bg-violet-600',
    rows: [
      { classification: 'قريب جدًا وسهل الوصول', grade: 'ممتاز' },
      { classification: 'قريب', grade: 'مرتفع جدًا' },
      { classification: 'متوسط', grade: 'متوسط' },
      { classification: 'بعيد وصعب الوصول', grade: 'منخفض' },
    ],
  },
  {
    id: 11,
    name: 'أنواع التربة',
    weightPct: 5,
    barColor: 'bg-stone-600',
    rows: [
      { classification: 'تربة مستقرة وملائمة للإنشاء', grade: 'ممتاز' },
      { classification: 'تربة ملائمة نسبيًا', grade: 'مرتفع' },
      { classification: 'تربة تحتاج إلى تجهيز', grade: 'متوسط' },
      { classification: 'تربة غير ملائمة إنشائيًا', grade: 'منخفض' },
    ],
  },
];

const GRADE_STYLE: Record<SuitabilityGrade, string> = {
  ممتاز: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  'مرتفع جدًا': 'bg-teal-50 text-teal-800 border-teal-200',
  مرتفع: 'bg-sky-50 text-sky-800 border-sky-200',
  متوسط: 'bg-amber-50 text-amber-800 border-amber-200',
  منخفض: 'bg-orange-50 text-orange-800 border-orange-200',
  'منخفض جدًا': 'bg-rose-50 text-rose-800 border-rose-200',
  'منخفض جدًا (مستبعد)': 'bg-rose-100 text-rose-900 border-rose-300 font-bold',
};

export const SpatialSuitabilityCriteriaView: React.FC = () => {
  const totalWeight = SPATIAL_SUITABILITY_CRITERIA.reduce(
    (sum, item) => sum + item.weightPct,
    0
  );
  const totalClasses = SPATIAL_SUITABILITY_CRITERIA.reduce(
    (sum, item) => sum + item.rows.length,
    0
  );

  return (
    <section className="space-y-5" dir="rtl">
      {/* Section Header */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="space-y-1.5 max-w-3xl">
            <div className="flex items-center gap-2">
              <Table2 className="w-5 h-5 text-amber-700 shrink-0" />
              <h2 className="text-lg sm:text-xl font-bold text-slate-900">
                معايير الملاءمة المكانية للطاقة الشمسية
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              جدول التصنيف والأوزان النسبية المقترحة لإعداد نموذج التقييم متعدد المعايير (GIS / MCDA) داخل منصة «حرم جامعة قنا الأخضر | Green QU».
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2 shrink-0">
            <div className="px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-center">
              <div className="text-[11px] text-slate-500">المعايير</div>
              <div className="text-base font-bold font-mono-tabular text-slate-900">
                {SPATIAL_SUITABILITY_CRITERIA.length}
              </div>
            </div>
            <div className="px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-center">
              <div className="text-[11px] text-slate-500">الفئات</div>
              <div className="text-base font-bold font-mono-tabular text-slate-900">
                {totalClasses}
              </div>
            </div>
            <div className="px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-center">
              <div className="text-[11px] text-emerald-700">الإجمالي</div>
              <div className="text-base font-bold font-mono-tabular text-emerald-900">
                {totalWeight}%
              </div>
            </div>
          </div>
        </div>

        {/* Relative Weight Distribution Bar */}
        <div className="space-y-1.5 pt-2 border-t border-slate-100">
          <div className="flex items-center justify-between text-[11px] text-slate-500">
            <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
              <Layers className="w-3.5 h-3.5 text-slate-500" />
              التوزيع النسبي للأوزان عبر المعايير الـ 11
            </span>
            <span className="font-mono-tabular font-semibold text-slate-800">
              {totalWeight}%
            </span>
          </div>
          <div className="flex h-2.5 w-full rounded-full overflow-hidden bg-slate-100 border border-slate-200">
            {SPATIAL_SUITABILITY_CRITERIA.map((item) => (
              <div
                key={item.id}
                className={`${item.barColor} h-full border-l border-white/60 first:border-l-0`}
                style={{ width: `${item.weightPct}%` }}
                title={`${item.name}: ${item.weightPct}%`}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Exact Criteria Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="bg-slate-900 text-white border-b border-slate-800">
                <th className="py-3 px-3 sm:px-4 font-bold text-center w-12 border-l border-slate-700/70">
                  م
                </th>
                <th className="py-3 px-3 sm:px-4 font-bold min-w-[200px] border-l border-slate-700/70">
                  معيار الاختيار (الخريطة)
                </th>
                <th className="py-3 px-3 sm:px-4 font-bold min-w-[240px] border-l border-slate-700/70">
                  التصنيف والفئات
                </th>
                <th className="py-3 px-3 sm:px-4 font-bold text-center min-w-[155px] border-l border-slate-700/70">
                  درجة الملاءمة
                </th>
                <th className="py-3 px-3 sm:px-4 font-bold text-center w-28">
                  الوزن النسبي %
                </th>
              </tr>
            </thead>
            <tbody>
              {SPATIAL_SUITABILITY_CRITERIA.map((criterion, groupIdx) => {
                const isEvenGroup = groupIdx % 2 === 1;
                const rowBg = isEvenGroup ? 'bg-slate-50/60' : 'bg-white';
                return criterion.rows.map((row, rowIdx) => {
                  const isFirstRow = rowIdx === 0;
                  const isLastRow = rowIdx === criterion.rows.length - 1;
                  return (
                    <tr
                      key={`${criterion.id}-${rowIdx}`}
                      className={`${rowBg} hover:bg-amber-50/40 transition-colors ${
                        isLastRow
                          ? 'border-b-2 border-slate-200'
                          : 'border-b border-slate-100'
                      }`}
                    >
                      {isFirstRow && (
                        <>
                          <td
                            rowSpan={criterion.rows.length}
                            className="py-2.5 px-3 sm:px-4 text-center align-middle font-bold font-mono-tabular text-slate-800 border-l border-slate-200"
                          >
                            {criterion.id}
                          </td>
                          <td
                            rowSpan={criterion.rows.length}
                            className="py-2.5 px-3 sm:px-4 align-middle font-bold text-slate-900 border-l border-slate-200"
                          >
                            <div className="flex items-center gap-2">
                              <span
                                className={`w-2 h-2 rounded-full shrink-0 ${criterion.barColor}`}
                                aria-hidden="true"
                              />
                              <span>{criterion.name}</span>
                            </div>
                          </td>
                        </>
                      )}

                      <td className="py-2.5 px-3 sm:px-4 text-slate-700 border-l border-slate-200">
                        {row.classification}
                      </td>

                      <td className="py-2.5 px-3 sm:px-4 text-center border-l border-slate-200">
                        <span
                          className={`inline-flex items-center justify-center px-2.5 py-0.5 rounded border text-xs font-semibold whitespace-nowrap ${GRADE_STYLE[row.grade]}`}
                        >
                          {row.grade}
                        </span>
                      </td>

                      {isFirstRow && (
                        <td
                          rowSpan={criterion.rows.length}
                          className="py-2.5 px-3 sm:px-4 text-center align-middle font-bold font-mono-tabular text-slate-900"
                        >
                          {criterion.weightPct}%
                        </td>
                      )}
                    </tr>
                  );
                });
              })}
            </tbody>
            <tfoot>
              <tr className="bg-slate-100 border-t-2 border-slate-300 font-bold text-slate-900">
                <td className="py-3 px-3 sm:px-4 text-center border-l border-slate-200">
                  —
                </td>
                <td className="py-3 px-3 sm:px-4 border-l border-slate-200">
                  إجمالي الأوزان النسبية
                </td>
                <td className="py-3 px-3 sm:px-4 text-center text-slate-500 border-l border-slate-200">
                  —
                </td>
                <td className="py-3 px-3 sm:px-4 text-center text-slate-500 border-l border-slate-200">
                  —
                </td>
                <td className="py-3 px-3 sm:px-4 text-center font-mono-tabular text-emerald-800 text-sm">
                  {totalWeight}%
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Required Notes Below the Table */}
      <div className="space-y-3">
        <div className="p-4 rounded-xl border border-amber-200 bg-amber-50/70 flex items-start gap-3">
          <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
          <p className="text-xs sm:text-sm text-amber-950 leading-relaxed font-medium">
            ملاحظة: الأوزان النسبية والتصنيفات الواردة مقترحة لإعداد نموذج تقييم متعدد المعايير، ويجب مراجعتها واعتمادها من المشرف وفق بيانات الخرائط الفعلية.
          </p>
        </div>

        <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 flex items-start gap-3">
          <Info className="w-4 h-4 text-slate-600 shrink-0 mt-0.5" />
          <p className="text-xs sm:text-sm text-slate-800 leading-relaxed font-medium">
            ملاحظة منهجية: خريطة القدرة الإنتاجية لأعمدة الإنارة وخريطة الملاءمة النهائية خرائط نتائج، وليستا معيارين مستقلين ضمن حساب الأوزان.
          </p>
        </div>
      </div>
    </section>
  );
};
