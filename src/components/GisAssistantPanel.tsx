import React, { useEffect, useRef, useState } from 'react';
import { RotateCcw, Send } from 'lucide-react';
import {
  ChatMessage,
  CriteriaWeights,
  LightingCorridor,
  PoleCalculatorParams,
  ScoredCampusSite,
} from '../types/gis';

interface GisAssistantPanelProps {
  sites: ScoredCampusSite[];
  corridors: LightingCorridor[];
  weights: CriteriaWeights;
  calculator: PoleCalculatorParams;
  selectedSite: ScoredCampusSite | null;
  selectedCorridor: LightingCorridor | null;
  mapAnalysisSummary: string | null;
  queuedPrompt: string | null;
  onConsumeQueuedPrompt: () => void;
}

export const GisAssistantPanel: React.FC<GisAssistantPanelProps> = ({
  sites,
  corridors,
  weights,
  calculator,
  selectedSite,
  selectedCorridor,
  mapAnalysisSummary,
  queuedPrompt,
  onConsumeQueuedPrompt,
}) => {
  const topSite = sites[0];
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content: `مرحباً بك في المستشار الذكي لمشروع الطاقة الشمسية بجامعة قنا. المنظومة تغطي 2,034 نقطة صالحة (بإنتاج 155,107.18 kWh/سنة) إلى جانب ${sites.length} مواقع داخل الحرم (3 مواقع رصد ميداني SW Maps و4 مواقع مقترحة من التحليل المكاني GIS)، ويتصدرها "${
        topSite?.name ?? 'موقع خلف كلية الصيدلة — جامعة قنا'
      }" بدرجة ${topSite?.suitabilityScore ?? 97.9}/100. يمكنك طرح أي سؤال عن فئات Weighte_va أو أثر المناخ والتضاريس.`,
      timestamp: 'الآن',
    },
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = scrollContainerRef.current.scrollHeight;
    }
  }, [messages, isLoading]);

  const sendMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || isLoading) return;

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: trimmed,
      timestamp: new Date().toLocaleTimeString('ar-EG', {
        hour: '2-digit',
        minute: '2-digit',
      }),
    };

    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setInput('');
    setIsLoading(true);
    setErrorMsg(null);

    try {
      const response = await fetch('/api/gis/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: nextMessages.map((m) => ({
            role: m.role,
            content: m.content,
          })),
          sites,
          corridors,
          weights,
          calculator,
          selectedSiteId: selectedCorridor?.id ?? selectedSite?.id ?? null,
          mapSummary: mapAnalysisSummary,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'تعذر الحصول على رد من المساعد الذكي.');
      }

      const assistantMsg: ChatMessage = {
        id: `ast-${Date.now()}`,
        role: 'assistant',
        content: data.reply,
        timestamp: new Date().toLocaleTimeString('ar-EG', {
          hour: '2-digit',
          minute: '2-digit',
        }),
      };

      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'حدث خطأ غير متوقع.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (queuedPrompt && !isLoading) {
      onConsumeQueuedPrompt();
      void sendMessage(queuedPrompt);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queuedPrompt]);

  const quickPrompts = [
    'حلل توزيع الـ 2,034 عموداً على فئات Weighte_va ولماذا تتركز الفئة 3 بنسبة 50.1%؟',
    topSite
      ? `لماذا تم اختيار ${topSite.name} كأفضل موقع للأسطح الكهروضوئية؟`
      : 'لماذا تم اختيار موقع خلف كلية الصيدلة كأفضل موقع؟',
    selectedCorridor
      ? `قيّم محور "${selectedCorridor.name}" من حيث الإشعاع ومنسوب الـ DEM.`
      : 'كيف يؤثر مناخ قنا (الحرارة 42°C والغبار) ومنسوب السيول <81 م على التصميم؟',
  ];

  const handleReset = () => {
    setMessages([
      {
        id: 'welcome-reset',
        role: 'assistant',
        content: `تم بدء جلسة استشارية جديدة لحرم جامعة قنا (2,034 عمود إنارة · 155,107.18 kWh/سنة). الموقع الأعلى ملاءمة حالياً هو "${
          topSite?.name ?? ''
        }" بدرجة ${topSite?.suitabilityScore ?? ''}/100. كيف يمكنني مساعدتك؟`,
        timestamp: 'الآن',
      },
    ]);
    setErrorMsg(null);
  };

  const activeLabel = selectedCorridor
    ? `المحور: ${selectedCorridor.code}`
    : selectedSite
    ? `الموقع: ${selectedSite.code}`
    : 'حرم جامعة قنا';

  return (
    <div className="flex flex-col h-[460px] bg-white">
      {/* Assistant Sub-header */}
      <div className="px-4 py-2.5 border-b border-slate-100 flex items-center justify-between gap-2">
        <div className="text-xs text-slate-500 truncate">
          مرتبط بـ <span className="font-medium text-slate-800">2,034 عموداً</span>
          <span className="mx-1.5" aria-hidden="true">·</span>
          <span>{sites.length} مواقع</span>
          <span className="mx-1.5" aria-hidden="true">·</span>
          <span className="font-mono-tabular text-slate-700">{activeLabel}</span>
        </div>
        <button
          type="button"
          onClick={handleReset}
          className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
          title="محادثة جديدة"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>مسح</span>
        </button>
      </div>

      {/* Messages Area */}
      <div
        ref={scrollContainerRef}
        className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50/50"
      >
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex flex-col ${
              msg.role === 'user' ? 'items-start' : 'items-end'
            }`}
          >
            <div
              className={`max-w-[92%] rounded-xl px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-wrap ${
                msg.role === 'user'
                  ? 'bg-slate-900 text-white'
                  : 'bg-white border border-slate-200 text-slate-800'
              }`}
            >
              {msg.content}
            </div>
            <span className="text-[11px] text-slate-400 mt-1 px-1">
              {msg.role === 'user' ? 'أنت' : 'مستشار GIS'} · {msg.timestamp}
            </span>
          </div>
        ))}

        {isLoading && (
          <div className="flex flex-col items-end">
            <div className="w-4/5 bg-white border border-slate-200 rounded-xl px-3.5 py-3 space-y-2">
              <div className="h-3 bg-slate-200 rounded w-3/4 animate-pulse" />
              <div className="h-3 bg-slate-200 rounded w-1/2 animate-pulse" />
            </div>
          </div>
        )}

        {errorMsg && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
            {errorMsg}
          </div>
        )}
      </div>

      {/* Quick Prompts */}
      <div className="px-3 py-2 border-t border-slate-100 bg-white flex flex-wrap gap-1.5">
        {quickPrompts.map((q) => (
          <button
            key={q}
            type="button"
            disabled={isLoading}
            onClick={() => void sendMessage(q)}
            className="text-[11px] text-slate-700 bg-slate-100 hover:bg-slate-200 px-2.5 py-1 rounded-md transition-colors text-right truncate max-w-full cursor-pointer disabled:opacity-50"
          >
            {q}
          </button>
        ))}
      </div>

      {/* Input Form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendMessage(input);
        }}
        className="p-3 border-t border-slate-200 bg-white flex items-center gap-2"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="اسأل عن فئات Weighte_va، الظلال، أو مناخ قنا..."
          className="flex-1 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-amber-500"
        />
        <button
          type="submit"
          disabled={isLoading || !input.trim()}
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-amber-600 hover:bg-amber-700 disabled:bg-slate-300 text-white text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Send className="w-3.5 h-3.5" />
          <span>إرسال</span>
        </button>
      </form>
    </div>
  );
};
