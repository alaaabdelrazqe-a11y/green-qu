import React, { useEffect, useRef, useState } from 'react';
import { Image as ImageIcon, Maximize2, Upload, X } from 'lucide-react';
import suitabilityMapImg from '../assets/images/suitability_map_qena.jpg';
import { CriteriaWeights } from '../types/gis';

interface MultimodalMapAnalyzerProps {
  weights: CriteriaWeights;
  onAnalysisComplete: (summary: string) => void;
}

const AERIAL_PHOTO_URL = '/assets/aistudio/photo_____-__-_____-__-___039fd4bc.jpg';

const SAMPLE_MAPS = [
  {
    id: 'suitability-sample',
    label: 'خريطة الملاءمة المكانية',
    url: suitabilityMapImg,
    mimeType: 'image/jpeg',
    defaultFocus: 'فسّر التدرج اللوني لفئات الملاءمة (عالية جداً حتى منخفضة جداً) وحدد القطاعات الأعلى أولوية بحرم جامعة قنا.',
  },
  {
    id: 'aerial-sample',
    label: 'صورة فضائية لحرم جامعة قنا',
    url: '/src/assets/images/sample_campus_aerial_1795899274375.jpg',
    mimeType: 'image/jpeg',
    defaultFocus: 'حلّل هندسة الأسطح الظاهرة، واتجاه الظلال، ونطاقات الطرق المناسبة لتثبيت أعمدة الإنارة الشمسية.',
  },
];

export const MultimodalMapAnalyzer: React.FC<MultimodalMapAnalyzerProps> = ({
  weights,
  onAnalysisComplete,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>(SAMPLE_MAPS[0].url);
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [mimeType, setMimeType] = useState<string>('image/jpeg');
  const [imageLoadFailed, setImageLoadFailed] = useState<boolean>(false);
  const [focusPrompt, setFocusPrompt] = useState<string>(SAMPLE_MAPS[0].defaultFocus);
  const [analysisText, setAnalysisText] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lightboxOpen, setLightboxOpen] = useState<boolean>(false);

  useEffect(() => {
    if (!lightboxOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightboxOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxOpen]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setImageLoadFailed(false);
    setErrorMsg(null);
    setAnalysisText(null);
    setMimeType(file.type || 'image/jpeg');

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : null;
      if (result) {
        setPreviewUrl(result);
        setImageBase64(result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSelectSample = (sample: (typeof SAMPLE_MAPS)[number]) => {
    setImageLoadFailed(false);
    setPreviewUrl(sample.url);
    setImageBase64(null);
    setMimeType(sample.mimeType);
    setFocusPrompt(sample.defaultFocus);
    setAnalysisText(null);
    setErrorMsg(null);
  };

  const handleUseAerialForAnalysis = () => {
    setImageLoadFailed(false);
    setPreviewUrl(AERIAL_PHOTO_URL);
    setImageBase64(null);
    setMimeType('image/jpeg');
    setFocusPrompt('حلّل الصورة الجوية المرجعية لحرم جامعة قنا وحدد شبكة الطرق والأسطح والمناطق الفضاء الأفضل للطاقة الشمسية.');
    setAnalysisText(null);
    setErrorMsg(null);
  };

  const resolveBase64FromUrl = async (url: string): Promise<string> => {
    if (url.startsWith('data:')) return url;
    const res = await fetch(url);
    if (!res.ok) {
      throw new Error('تعذر تحميل ملف الصورة للتحليل.');
    }
    const blob = await res.blob();
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        if (typeof reader.result === 'string') {
          resolve(reader.result);
        } else {
          reject(new Error('تعذر قراءة بيانات الصورة.'));
        }
      };
      reader.onerror = () => reject(new Error('تعذر قراءة بيانات الصورة.'));
      reader.readAsDataURL(blob);
    });
  };

  const handleAnalyze = async () => {
    setIsAnalyzing(true);
    setErrorMsg(null);

    try {
      const payloadBase64 = imageBase64 ?? (await resolveBase64FromUrl(previewUrl));

      const response = await fetch('/api/gis/analyze-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: payloadBase64,
          mimeType,
          userFocusPrompt: focusPrompt,
          weights,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'تعذر تحليل الصورة.');
      }

      setAnalysisText(data.analysis);
      onAnalysisComplete(data.analysis);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'حدث خطأ أثناء التحليل البصري.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  return (
    <>
      <div className="flex flex-col h-[585px] overflow-y-auto bg-white p-4 space-y-4">
        {/* Dedicated Aerial Photo Card */}
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2.5 shrink-0">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-xs font-bold text-slate-900">الصورة الجوية</h3>
              <p className="text-[11px] text-slate-600 leading-relaxed mt-0.5">
                لقطة جوية مرجعية لحرم جامعة قنا والطرق والكتل العمرانية المحيطة؛ اضغط على الصورة للتكبير.
              </p>
            </div>
            <button
              type="button"
              onClick={handleUseAerialForAnalysis}
              className="text-[11px] font-medium text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 px-2 py-1 rounded-md whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              إدراج للتحليل
            </button>
          </div>

          <button
            type="button"
            onClick={() => setLightboxOpen(true)}
            className="group relative w-full h-36 rounded-lg border border-slate-200 overflow-hidden bg-slate-100 block cursor-zoom-in focus:outline-none focus:ring-2 focus:ring-amber-500"
            aria-label="تكبير الصورة الجوية لحرم جامعة قنا"
          >
            <img
              src={AERIAL_PHOTO_URL}
              alt="الصورة الجوية لحرم جامعة قنا"
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            />
            <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 px-2 py-1 rounded-md bg-slate-900/80 text-white text-[11px] font-medium">
              <Maximize2 className="w-3 h-3" />
              <span>تكبير</span>
            </span>
          </button>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-800">
              رفع خريطة ملاءمة أو صورة فضائية
            </span>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>اختيار ملف</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleFileUpload}
              className="hidden"
            />
          </div>

          {/* Sample Switcher */}
          <div className="grid grid-cols-2 gap-1.5">
            {SAMPLE_MAPS.map((sample) => (
              <button
                key={sample.id}
                type="button"
                onClick={() => handleSelectSample(sample)}
                className={`px-2.5 py-1.5 text-[11px] font-medium rounded-lg border text-right truncate transition-colors cursor-pointer ${
                  previewUrl === sample.url
                    ? 'bg-amber-50 border-amber-300 text-amber-900'
                    : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {sample.label}
              </button>
            ))}
          </div>
        </div>

        {/* Image Preview with Resilient Fallback */}
        <div className="relative rounded-lg border border-slate-200 overflow-hidden bg-slate-100 aspect-video shrink-0">
          {!imageLoadFailed ? (
            <img
              src={previewUrl}
              alt="خريطة ملاءمة الطاقة الشمسية أو لقطة الأقمار الصناعية للحرم"
              referrerPolicy="no-referrer"
              onError={() => setImageLoadFailed(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center bg-slate-100 text-slate-500">
              <ImageIcon className="w-8 h-8 mb-2 text-slate-400" />
              <span className="text-xs font-medium">معاينة الخريطة المرفوعة جاهزة للتحليل</span>
            </div>
          )}
        </div>

        {/* Focus Prompt */}
        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-slate-700">
            سؤال أو محور التحليل البصري (اختياري)
          </label>
          <input
            type="text"
            value={focusPrompt}
            onChange={(e) => setFocusPrompt(e.target.value)}
            placeholder="مثال: حدد المباني الأكثر تعرضاً للظل أو الأقرب للمحولات..."
            className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-amber-500"
          />
        </div>

        <button
          type="button"
          disabled={isAnalyzing}
          onClick={() => void handleAnalyze()}
          className="w-full py-2.5 px-4 bg-slate-900 hover:bg-slate-800 disabled:bg-slate-400 text-white text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {isAnalyzing ? 'جارٍ قراءة الخريطة وتحليل الطبقات...' : 'تحليل الخريطة بالذكاء الاصطناعي'}
        </button>

        {errorMsg && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
            {errorMsg}
          </div>
        )}

        {isAnalyzing && (
          <div className="p-3 rounded-lg border border-slate-200 space-y-2 bg-slate-50">
            <div className="h-3 bg-slate-200 rounded w-5/6 animate-pulse" />
            <div className="h-3 bg-slate-200 rounded w-2/3 animate-pulse" />
            <div className="h-3 bg-slate-200 rounded w-3/4 animate-pulse" />
          </div>
        )}

        {analysisText && !isAnalyzing && (
          <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-800 leading-relaxed whitespace-pre-wrap">
            {analysisText}
          </div>
        )}
      </div>

      {/* Lightbox Modal for Aerial Photo */}
      {lightboxOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="معاينة الصورة الجوية لحرم جامعة قنا"
          onClick={() => setLightboxOpen(false)}
          className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-xl border border-slate-200 max-w-4xl w-full max-h-[92vh] flex flex-col overflow-hidden shadow-2xl"
          >
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">الصورة الجوية — حرم جامعة قنا</h3>
                <p className="text-xs text-slate-500">
                  لقطة جوية مرجعية لنطاق الحرم الجامعي وشبكة الطرق والمباني
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLightboxOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
                aria-label="إغلاق المعاينة"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 bg-slate-900 flex-1 overflow-auto flex items-center justify-center">
              <img
                src={AERIAL_PHOTO_URL}
                alt="الصورة الجوية لحرم جامعة قنا بحجم مكبر"
                className="max-h-[75vh] w-auto object-contain rounded-lg"
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
};
