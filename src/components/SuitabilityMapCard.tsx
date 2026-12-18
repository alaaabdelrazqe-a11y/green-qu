import React, { useEffect, useState } from 'react';
import { Map as MapIcon, Maximize2, X } from 'lucide-react';
import suitabilityMapImg from '../assets/images/suitability_map_qena.jpg';

const FALLBACK_SUITABILITY_MAP_URL = '/assets/aistudio/photo_2026-12-15_00-18-47_db06fd42.jpg';

export const SuitabilityMapCard: React.FC = () => {
  const [imgSrc, setImgSrc] = useState<string>(suitabilityMapImg);
  const [lightboxOpen, setLightboxOpen] = useState(false);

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

  const handleImageError = () => {
    if (imgSrc !== FALLBACK_SUITABILITY_MAP_URL) {
      setImgSrc(FALLBACK_SUITABILITY_MAP_URL);
    }
  };

  return (
    <>
      <div
        id="suitability-map-card"
        className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
      >
        <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-slate-100">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <MapIcon className="w-4 h-4 text-emerald-700 shrink-0" />
              <h3 className="text-base font-bold text-slate-900">خريطة الملائمة المكانية</h3>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              خريطة الملائمة المكانية للطاقة الشمسية بحرم جامعة قنا المصنفة إلى خمس درجات (عالية جداً، عالية الملاءمة، متوسطة، منخفضة، منخفضة جداً)؛ اضغط على الخريطة للتكبير.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setLightboxOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            <span>تكبير الخريطة</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => setLightboxOpen(true)}
          className="group relative block w-full rounded-lg border border-slate-200 bg-white overflow-hidden cursor-zoom-in focus:outline-none focus:ring-2 focus:ring-amber-500"
          aria-label="تكبير خريطة الملائمة المكانية للطاقة الشمسية"
        >
          <img
            src={imgSrc}
            alt="خريطة الملائمة المكانية للطاقة الشمسية — حرم جامعة قنا"
            onError={handleImageError}
            className="w-full h-auto block bg-white transition-transform duration-300 group-hover:scale-[1.01]"
          />
          <span className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-900/80 text-white text-xs font-medium shadow">
            <Maximize2 className="w-3.5 h-3.5" />
            <span>اضغط للتكبير</span>
          </span>
        </button>
      </div>

      {lightboxOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="معاينة خريطة الملائمة المكانية لحرم جامعة قنا"
          onClick={() => setLightboxOpen(false)}
          className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-xl border border-slate-200 max-w-4xl w-full max-h-[92vh] flex flex-col overflow-hidden shadow-2xl"
          >
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  خريطة الملائمة المكانية — حرم جامعة قنا
                </h3>
                <p className="text-xs text-slate-500">
                  التصنيف المكاني للملاءمة الشمسية (32°44&apos;E – 32°45&apos;E · 26°11&apos;N – 26°12&apos;40&quot;N)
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
                src={imgSrc}
                alt="خريطة الملائمة المكانية للطاقة الشمسية بحجم مكبر"
                onError={handleImageError}
                className="max-h-[80vh] w-auto max-w-full object-contain rounded-lg bg-white"
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
};
