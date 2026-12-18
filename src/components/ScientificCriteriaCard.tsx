import React from 'react';
import { BookOpen, Layers } from 'lucide-react';
import { DEFAULT_WEIGHTS } from '../data/qenaGraduationData';

interface CriterionExplanationItem {
  key: keyof typeof DEFAULT_WEIGHTS;
  title: string;
  weight: number;
  scientificBasis: string;
  mapLinkage: string;
  barColor: string;
}

const SCIENTIFIC_CRITERIA_ITEMS: CriterionExplanationItem[] = [
  {
    key: 'solarRadiation',
    title: 'الإشعاع الشمسي (Solar Radiation)',
    weight: DEFAULT_WEIGHTS.solarRadiation,
    scientificBasis:
      'يحدد الطاقة الكامنة الساقطة على أسطح المباني والممرات؛ يبلغ الإشعاع الأفقي الكلي بحرم جامعة قنا 2,200–2,350 kWh/m²/سنة (6.2–6.8 ساعة ذروة يومياً).',
    mapLinkage:
      'يمثل العامل الأعلى تأثيراً في تلوين نطاقات «عالية جداً» في خريطة الملائمة وطبقة الإشعاع الشمسي بالخريطة التفاعلية.',
    barColor: 'bg-amber-500',
  },
  {
    key: 'shadowAnalysis',
    title: 'تحليل الظلال (Shadow Analysis)',
    weight: DEFAULT_WEIGHTS.shadowAnalysis,
    scientificBasis:
      'يقيس نسبة الساعات الخالية من تظليل الكتل المعمارية المجاورة والأشجار، لأن الظل الجزئي يخفض إنتاجية سلاسل الخلايا ويرفع الفواقد.',
    mapLinkage:
      'يفسر تراجع الملاءمة في الممرات الضيقة والقطاعات المظللة بالقطاع الجنوبي (الفئة 1–2) مقابل تصدر الأسطح المفتوحة.',
    barColor: 'bg-cyan-600',
  },
  {
    key: 'slope',
    title: 'درجة الانحدار (Slope)',
    weight: DEFAULT_WEIGHTS.slope,
    scientificBasis:
      'تُفضّل الأسطح الخرسانية والممرات المستوية ذات الميل المنخفض (≤ 2°–3°) لتسهيل تثبيت قواعد الألواح وتفادي الانحدارات الحرجة ومسارات السيول (< 81 م).',
    mapLinkage:
      'تُستبعد نطاقات الصرف المنخفضة والانحدارات الحادة من نموذج الملاءمة المكاني لضمان الاستقرار الإنشائي.',
    barColor: 'bg-emerald-600',
  },
  {
    key: 'gridProximity',
    title: 'القرب من شبكة الكهرباء والمحولات',
    weight: DEFAULT_WEIGHTS.gridProximity,
    scientificBasis:
      'يقلل البعد القصير عن محولات التوزيع (11/0.4 kV) من طول الكابلات النحاسية ومفاقيد الجهد وتكلفة التوصيل بالشبكة الداخلية للحرم.',
    mapLinkage:
      'يظهر مباشرة عبر خطوط الربط المتقطعة بالمحول الأقرب (T1–T4) وطبقة «القرب من الشبكة» على الخريطة التفاعلية.',
    barColor: 'bg-sky-600',
  },
  {
    key: 'roadProximity',
    title: 'القرب من شبكة الطرق والممرات',
    weight: DEFAULT_WEIGHTS.roadProximity,
    scientificBasis:
      'يدعم سهولة الوصول اللوجستي للتركيب والتنظيف الدوري من الغبار (Soiling)، كما يحدد مسارات توزيع الـ 2,034 عمود إنارة شمسية.',
    mapLinkage:
      'ينعكس في تصنيف محاور الإنارة المكانية (Weighte_va 1–4) الممتدة على شبكة الطرق الداخلية بالحرم.',
    barColor: 'bg-indigo-600',
  },
  {
    key: 'aspect',
    title: 'اتجاه الانحدار (Aspect)',
    weight: DEFAULT_WEIGHTS.aspect,
    scientificBasis:
      'يمنح الأفضلية للتوجيه الجنوبي والأسطح المستوية المهيأة لزاوية الميل المثالية بمدينة قنا (25°–27° جنوباً) لالتقاط أقصى إشعاع مباشر.',
    mapLinkage:
      'يعزز درجات المواقع المرصودة عبر SW Maps (خلف كلية الصيدلة، خلف كلية الطب البشري، والمدينة الجامعية) والمقترحة عبر GIS (المكتبة المركزية، المستشفى الجامعي، التربية النوعية، والحقوق).',
    barColor: 'bg-teal-600',
  },
];

export const ScientificCriteriaCard: React.FC = () => {
  return (
    <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-slate-100">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-amber-700 shrink-0" />
            <h2 className="text-base font-bold text-slate-900">
              التفسير العلمي للمعايير والملاءمة المكانية
            </h2>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed max-w-3xl">
            يعتمد نموذج التحليل متعدد المعايير (Weighted Overlay / AHP) في ArcGIS Pro على دمج ست طبقات مكانية بأوزان نسبية لإنتاج خريطة الملائمة النهائية لأسطح المباني وممرات الحرم الجامعي بقنا.
          </p>
        </div>
        <div className="text-xs font-mono-tabular text-slate-600 whitespace-nowrap shrink-0">
          مجموع الأوزان القياسية: <strong className="text-slate-900">100%</strong>
        </div>
      </div>

      {/* 6 Criteria Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {SCIENTIFIC_CRITERIA_ITEMS.map((item) => (
          <div
            key={item.key}
            className="p-4 rounded-lg border border-slate-200 bg-slate-50/50 space-y-2.5 flex flex-col justify-between"
          >
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-bold text-slate-900">{item.title}</h3>
                <span className="text-xs font-bold font-mono-tabular text-slate-900 shrink-0">
                  {item.weight}%
                </span>
              </div>
              <div className="h-1.5 w-full bg-slate-200 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full ${item.barColor}`}
                  style={{ width: `${(item.weight / 30) * 100}%` }}
                />
              </div>
              <p className="text-xs text-slate-700 leading-relaxed">
                {item.scientificBasis}
              </p>
            </div>
            <p className="text-[11px] text-slate-500 pt-2 border-t border-slate-200/70 leading-relaxed">
              <strong className="text-slate-700">الارتباط بالخريطة:</strong> {item.mapLinkage}
            </p>
          </div>
        ))}
      </div>

      {/* Linkage to Displayed Maps */}
      <div className="p-4 rounded-lg border border-slate-200 bg-slate-50 flex flex-col sm:flex-row sm:items-start gap-3">
        <Layers className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
        <div className="space-y-1 text-xs text-slate-700 leading-relaxed">
          <div className="font-bold text-slate-900">
            آلية ربط المعايير بالخرائط المعروضة في المنصة
          </div>
          <p>
            تُترجم محصلة الأوزان الستة بصرياً في <strong>«خريطة الملائمة المكانية»</strong> إلى خمس درجات ملاءمة مكانية (من عالية جداً باللون الأحمر إلى منخفضة جداً بالأخضر الداكن)، بينما تعرض <strong>«الخريطة التفاعلية»</strong> ترجمة هذه النتائج هندسياً على مباني جامعة قنا ومحاور الإنارة المصنفة (Weighte_va 1–4) وخطوط الربط بمحولات 11/0.4 kV — مع إمكانية تعديل أي وزن في تبويب «السيناريوهات والحاسبة» لمراقبة إعادة ترتيب المواقع فورياً.
          </p>
        </div>
      </div>
    </section>
  );
};
