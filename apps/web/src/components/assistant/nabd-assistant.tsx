'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  Bot,
  CalendarDays,
  CheckCircle2,
  ExternalLink,
  HeartPulse,
  LockKeyhole,
  RefreshCcw,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  X,
} from 'lucide-react';
import { cn } from '@nabd/ui-web';
import type { Locale } from '@/lib/i18n';

export type AssistantSurface = 'public' | 'patient' | 'doctor' | 'org' | 'admin';

type Source = { name: string; summary: string; ok: boolean };
type Action = { label: string; href: string; kind?: 'primary' | 'secondary' };
type ToolTrace = { name: string; ok: boolean; summary: string };

type Message = {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  sources?: Source[];
  actions?: Action[];
  mode?: 'external-ai' | 'grounded';
  tools?: ToolTrace[];
  error?: boolean;
};

const surfaces: Record<AssistantSurface, {
  ar: { title: string; subtitle: string; welcome: string; badge: string };
  en: { title: string; subtitle: string; welcome: string; badge: string };
  icon: typeof HeartPulse;
  accent: string;
}> = {
  public: {
    ar: {
      title: 'مساعد نبض',
      subtitle: 'دليل ذكي للتخصصات والأطباء والحجز',
      welcome: 'أهلًا بك في **نبض** 👋\nأنا هنا لأساعدك في اختيار التخصص أو الطبيب، وفهم طريقة الحجز، والتنقل في المنصة. اكتب سؤالك أو اختر واحدة من الاقتراحات.',
      badge: 'استفسارات عامة',
    },
    en: {
      title: 'NABD Assistant',
      subtitle: 'A smart guide to specialties, doctors, and booking',
      welcome: 'Welcome to **NABD** 👋\nI can help you choose a specialty or doctor, understand booking, and navigate the platform. Ask anything or pick a suggestion.',
      badge: 'General guidance',
    },
    icon: HeartPulse,
    accent: 'from-coral-400/25',
  },
  patient: {
    ar: {
      title: 'مساعدك الصحي',
      subtitle: 'ملخص آمن من مواعيدك وسجلاتك وموافقاتك',
      welcome: 'أهلًا بك 👋\nأستطيع تلخيص مواعيدك القادمة، وأحدث سجلاتك، وحالة موافقاتك — من بيانات حسابك فقط. اسألني أو اختر اقتراحًا.',
      badge: 'بياناتك فقط',
    },
    en: {
      title: 'Your health assistant',
      subtitle: 'A safe summary of your appointments, records, and consents',
      welcome: 'Hello 👋\nI can summarize your upcoming appointments, latest records, and consent status — from your account only. Ask me or pick a suggestion.',
      badge: 'Your data only',
    },
    icon: HeartPulse,
    accent: 'from-emerald-400/20',
  },
  doctor: {
    ar: {
      title: 'المساعد السريري',
      subtitle: 'جدولك وطابورك والمهام المعلقة',
      welcome: 'صباح الخير، دكتور 👋\nأستطيع تلخيص جدول اليوم والطابور والمهام المعلقة، والبحث عن ملف مريض ضمن منشآتك. لن أوقّع ملاحظة أو أعدّل موعدًا.',
      badge: 'نطاق سريري',
    },
    en: {
      title: 'Clinical assistant',
      subtitle: 'Your schedule, queue, and pending work',
      welcome: 'Good morning, Doctor 👋\nI can summarize today’s schedule, queue, and pending work, and look up a patient within your organizations. I never sign notes or change appointments.',
      badge: 'Clinical scope',
    },
    icon: Stethoscope,
    accent: 'from-sky-400/20',
  },
  org: {
    ar: {
      title: 'مساعد المنشأة',
      subtitle: 'تشغيل اليوم والفريق والخدمات والمستحقات',
      welcome: 'أهلًا بك 👋\nأستطيع تلخيص مواعيد اليوم والفريق والخدمات والمستحقات المسجلة. المدفوعات الإلكترونية معطّلة، وكل الأرقام المالية مسجلة يدويًا.',
      badge: 'نطاق المنشأة',
    },
    en: {
      title: 'Organization assistant',
      subtitle: 'Today’s operations, team, services, and recorded balances',
      welcome: 'Welcome 👋\nI can summarize today’s appointments, team, services, and recorded outstanding balances. Online payments are disabled and financial figures are manually recorded.',
      badge: 'Organization scope',
    },
    icon: CalendarDays,
    accent: 'from-amber-400/20',
  },
  admin: {
    ar: {
      title: 'مساعد المنصة',
      subtitle: 'صحة المنصة وطلبات التوثيق والدعم',
      welcome: 'أهلًا بك 👋\nأعرض إحصاءات المنصة وطلبات التوثيق المعلقة وحالة الاشتراكات والدعم. لا أوافق أو أرفض أي طلب؛ القرار لفريق الامتثال.',
      badge: 'إدارة المنصة',
    },
    en: {
      title: 'Platform assistant',
      subtitle: 'Platform health, verification queues, and support',
      welcome: 'Welcome 👋\nI surface platform statistics, pending verifications, subscriptions, and support status. I never approve or reject requests; compliance decides.',
      badge: 'Platform scope',
    },
    icon: ShieldCheck,
    accent: 'from-violet-400/20',
  },
};

const starterPrompts: Record<AssistantSurface, { ar: string[]; en: string[] }> = {
  public: {
    ar: ['من الطبيب المناسب لصداع متكرر؟', 'ما التخصصات المتاحة؟', 'كيف أحجز موعدًا؟', 'هل الدفع الإلكتروني متاح؟'],
    en: ['Which doctor for recurring headaches?', 'What specialties are available?', 'How do I book?', 'Is online payment available?'],
  },
  patient: {
    ar: ['لخّص مواعيدي القادمة', 'ما أحدث سجلاتي؟', 'ما حالة موافقاتي؟', 'أريد حجز موعد جديد'],
    en: ['Summarize my appointments', 'What are my latest records?', 'What is my consent status?', 'I want to book'],
  },
  doctor: {
    ar: ['لخّص جدول اليوم', 'من في الطابور الآن؟', 'ما المهام المعلقة؟', 'ابحث عن ملف مريض'],
    en: ["Summarize today's schedule", 'Who is in the queue?', 'What is pending?', 'Find a patient chart'],
  },
  org: {
    ar: ['ملخص تشغيل اليوم', 'ما المستحقات المالية؟', 'اعرض الخدمات والأسعار', 'كم عدد الأطباء والمرضى؟'],
    en: ["Today's operations summary", 'What is outstanding?', 'Show services and prices', 'How many doctors and patients?'],
  },
  admin: {
    ar: ['ملخص صحة المنصة', 'ما طلبات التوثيق المعلقة؟', 'كم عدد المؤسسات والأطباء؟', 'ما حالة الاشتراكات والدعم؟'],
    en: ['Platform health summary', 'What verifications are pending?', 'How many organizations and doctors?', 'Subscription and support status?'],
  },
};

function inline(text: string): React.ReactNode[] {
  const tokens = text.split(/(\*\*[^*]+\*\*|\*[^*\n]+\*|\[[^\]]+\]\([^)]+\))/g).filter(Boolean);
  return tokens.map((token, index) => {
    const bold = token.match(/^\*\*([^*]+)\*\*$/);
    if (bold) return <strong key={index} className="font-bold text-navy-900">{bold[1]}</strong>;
    const italic = token.match(/^\*([^*\n]+)\*$/);
    if (italic) return <em key={index} className="italic">{italic[1]}</em>;
    const link = token.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (link) {
      const [, label, href] = link;
      const safe = href.startsWith('/') || href.startsWith('https://');
      if (!safe) return <span key={index}>{label}</span>;
      return href.startsWith('/') ? (
        <Link key={index} href={href} className="font-bold text-blue-600 underline decoration-blue-300/60 underline-offset-2 hover:text-blue-700">
          {label}
        </Link>
      ) : (
        <a key={index} href={href} target="_blank" rel="noreferrer" className="font-bold text-blue-600 underline underline-offset-2">
          {label}
        </a>
      );
    }
    return <span key={index}>{token}</span>;
  });
}

function MarkdownLite({ text }: { text: string }) {
  const blocks = text
    .replace(/^\s*\|?[\s:|-]{6,}\|?\s*$/gm, '')
    .split(/\n{2,}/)
    .filter((block) => block.trim());

  return (
    <div className="space-y-2">
      {blocks.map((block, index) => {
        const rows = block.split('\n').map((row) => row.trim()).filter(Boolean);
        const bulletRows = rows.filter((row) => /^[-•]\s+/.test(row));
        if (bulletRows.length === rows.length && rows.length > 0) {
          return (
            <ul key={index} className="space-y-1">
              {rows.map((row, rowIndex) => (
                <li key={rowIndex} className="flex gap-1.5">
                  <span className="mt-[0.52em] h-1 w-1 shrink-0 rounded-full bg-coral-400" aria-hidden />
                  <span>{inline(row.replace(/^[-•]\s+/, ''))}</span>
                </li>
              ))}
            </ul>
          );
        }
        const numbered = rows.every((row) => /^\d+[.)]\s+/.test(row));
        if (numbered) {
          return (
            <ol key={index} className="space-y-1">
              {rows.map((row, rowIndex) => (
                <li key={rowIndex} className="flex gap-1.5">
                  <span className="text-[10px] font-bold text-blue-600">{rowIndex + 1}.</span>
                  <span>{inline(row.replace(/^\d+[.)]\s+/, ''))}</span>
                </li>
              ))}
            </ol>
          );
        }
        return (
          <p key={index} className="whitespace-pre-wrap">
            {inline(block)}
          </p>
        );
      })}
    </div>
  );
}

function TypingDots() {
  return (
    <span className="flex items-center gap-1 py-1" aria-label="جارٍ الكتابة">
      {[0, 1, 2].map((index) => (
        <span
          key={index}
          className="nabd-assistant-dot h-1.5 w-1.5 rounded-full bg-blue-500"
          style={{ animationDelay: `${index * 140}ms` }}
        />
      ))}
    </span>
  );
}

export function NabdAssistant({
  locale,
  surface,
  signedIn = true,
}: {
  locale: Locale;
  surface: AssistantSurface;
  signedIn?: boolean;
}) {
  const meta = surfaces[surface];
  const [open, setOpen] = useState(false);
  const [publicFallback, setPublicFallback] = useState(false);
  const effectiveSurface: AssistantSurface = !signedIn && surface !== 'public' && !publicFallback ? surface : publicFallback ? 'public' : surface;
  const effectiveMeta = surfaces[effectiveSurface];
  const signedOut = !signedIn && surface !== 'public' && !publicFallback;

  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const welcome: Message = {
    id: 'welcome',
    role: 'assistant',
    text: signedOut
      ? (locale === 'ar'
          ? 'هذا المساعد الخاص يعمل بعد تسجيل الدخول حتى يقرأ بياناتك المصرح بها فقط. سجّل الدخول للمتابعة، أو اسأل المساعد العام عن خدمات نبض.'
          : 'This assistant works after sign-in so it only reads your authorized data. Sign in to continue, or ask the public assistant about NABD.')
      : effectiveMeta[locale].welcome,
  };
  const thread = [welcome, ...messages];

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    const timer = window.setTimeout(() => inputRef.current?.focus(), 250);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.clearTimeout(timer);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, loading, open]);

  async function send(text: string) {
    const trimmed = text.trim();
    if (!trimmed || loading || signedOut) return;

    setError(null);
    setInput('');
    setLoading(true);
    setAnnouncement(locale === 'ar' ? 'جارٍ إرسال سؤالك' : 'Sending your question');

    const history = messages
      .filter((message) => !message.error)
      .slice(-8)
      .map((message) => ({ role: message.role, content: message.text }));

    const userMessage: Message = { id: `u-${Date.now()}`, role: 'user', text: trimmed };
    setMessages((current) => [...current, userMessage]);

    try {
      const response = await fetch('/api/v1/ai/chat', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          surface: effectiveSurface,
          locale,
          history,
        }),
      });
      const payload = (await response.json()) as {
        ok?: boolean;
        data?: {
          answer?: string;
          mode?: 'external-ai' | 'grounded';
          sources?: Source[];
          actions?: Action[];
          toolsUsed?: ToolTrace[];
        };
        error?: { message?: string };
      };

      if (!response.ok || !payload.ok || !payload.data?.answer) {
        throw new Error(payload.error?.message || (locale === 'ar' ? 'تعذر إكمال الطلب.' : 'Could not complete the request.'));
      }

      const data = payload.data;
      setMessages((current) => [
        ...current,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: data.answer ?? '',
          sources: data.sources,
          actions: data.actions,
          mode: data.mode,
          tools: data.toolsUsed,
        },
      ]);
      setAnnouncement(locale === 'ar' ? 'وصل رد المساعد' : 'Assistant reply received');
    } catch (requestError) {
      const message = requestError instanceof Error ? requestError.message : '';
      setError(message);
      setMessages((current) => [
        ...current,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          text: locale === 'ar'
            ? 'تعذر الوصول إلى المساعد الآن. تأكد من الاتصال وحاول مرة أخرى؛ بياناتك لم تتغير.'
            : 'The assistant is unreachable right now. Check your connection and try again; your data did not change.',
          error: true,
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  function reset() {
    setMessages([]);
    setError(null);
    setInput('');
    inputRef.current?.focus();
  }

  return (
    <div className="no-print fixed bottom-4 end-4 z-[80] flex flex-col items-end gap-3 sm:bottom-6 sm:end-6">
      {open && (
        <section
          aria-label={effectiveMeta[locale].title}
          className="nabd-assistant-in flex h-[min(38rem,calc(100dvh-7.25rem))] w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-[1.75rem] border border-white/20 bg-[#f8f7f2] shadow-[0_30px_90px_-24px_rgba(4,22,35,0.55)] sm:w-[25.5rem]"
        >
          <header className="relative overflow-hidden bg-[#071a27] px-4 pb-4 pt-4 text-white">
            <div className="pointer-events-none absolute -end-10 -top-14 h-40 w-40 rounded-full bg-coral-400/25 blur-3xl" aria-hidden />
            <div className="pointer-events-none absolute -start-8 bottom-0 h-28 w-28 rounded-full bg-blue-400/20 blur-3xl" aria-hidden />
            <div className="relative flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="relative grid h-11 w-11 place-items-center rounded-2xl bg-white/10 ring-1 ring-white/15">
                  <effectiveMeta.icon className="h-5 w-5 text-coral-300" />
                  <span className="absolute -bottom-0.5 -end-0.5 h-2.5 w-2.5 rounded-full bg-emerald-400 ring-2 ring-[#071a27]" />
                </span>
                <div>
                  <h2 className="text-[15px] font-bold leading-tight">{effectiveMeta[locale].title}</h2>
                  <p className="mt-0.5 text-[10px] text-blue-100/60">{effectiveMeta[locale].subtitle}</p>
                </div>
              </div>
              <div className="flex items-center gap-1">
                {messages.length > 0 && (
                  <button
                    type="button"
                    onClick={reset}
                    className="grid h-8 w-8 place-items-center rounded-full text-white/50 transition hover:bg-white/10 hover:text-white"
                    aria-label={locale === 'ar' ? 'محادثة جديدة' : 'New conversation'}
                  >
                    <RefreshCcw className="h-3.5 w-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="grid h-8 w-8 place-items-center rounded-full text-white/50 transition hover:bg-white/10 hover:text-white"
                  aria-label={locale === 'ar' ? 'إغلاق المساعد' : 'Close assistant'}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div className="relative mt-3 flex items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.06] px-2 py-0.5 text-[8px] font-bold text-blue-100/70">
                <Sparkles className="h-2.5 w-2.5 text-coral-300" /> {effectiveMeta[locale].badge}
              </span>
              <span className="inline-flex items-center gap-1 text-[8px] text-emerald-300/80">
                <span className="h-1 w-1 rounded-full bg-emerald-400" />
                {locale === 'ar' ? 'قراءة فقط · لا تغيير في البيانات' : 'Read-only · no data changes'}
              </span>
            </div>
          </header>

          <div className="nabd-assistant-scroll relative flex-1 overflow-y-auto bg-[#f8f7f2] p-3.5">
            <div className="pointer-events-none absolute inset-0 nabd-dots opacity-30" aria-hidden />
            <div className="relative space-y-3">
              {thread.map((message) => (
                <div
                  key={message.id}
                  className={cn('flex', message.role === 'user' ? 'justify-start' : 'justify-end')}
                >
                  <div
                    className={cn(
                      'max-w-[92%] rounded-2xl px-3.5 py-2.5 text-[11.5px] leading-6',
                      message.role === 'user'
                        ? 'rounded-tr-sm bg-[#0c2b3d] text-white shadow-sm'
                        : message.error
                          ? 'rounded-tl-sm border border-red-200 bg-red-50 text-red-800'
                          : 'rounded-tl-sm border border-slate-200/80 bg-white text-slate-700 shadow-[0_2px_12px_-6px_rgba(7,26,43,0.18)]',
                    )}
                  >
                    {message.role === 'assistant' && message.mode === 'grounded' && !message.error && (
                      <p className="mb-1.5 inline-flex items-center gap-1 rounded-full bg-slate-100 px-1.5 py-0.5 text-[8px] font-bold text-slate-500">
                        <CheckCircle2 className="h-2.5 w-2.5 text-slate-400" />
                        {locale === 'ar' ? 'وضع البيانات المباشرة' : 'Live data mode'}
                      </p>
                    )}
                    <MarkdownLite text={message.text} />

                    {message.sources && message.sources.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1 border-t border-slate-100 pt-2">
                        {message.sources.slice(0, 4).map((source) => (
                          <span
                            key={source.name}
                            className={cn(
                              'inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[8px] font-semibold',
                              source.ok ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500',
                            )}
                          >
                            {source.summary}
                          </span>
                        ))}
                      </div>
                    )}

                    {message.actions && message.actions.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {message.actions.map((action) => (
                          <Link
                            key={`${action.href}-${action.label}`}
                            href={action.href}
                            onClick={() => setOpen(false)}
                            className={cn(
                              'inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[9px] font-bold transition',
                              action.kind === 'primary'
                                ? 'bg-coral-500 text-white hover:bg-coral-600'
                                : 'border border-slate-200 bg-white text-navy-800 hover:border-blue-300 hover:text-blue-700',
                            )}
                          >
                            {action.label}
                            <ExternalLink className="h-2.5 w-2.5" />
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ))}

              {messages.length === 0 && !signedOut && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {starterPrompts[effectiveSurface][locale].map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => void send(prompt)}
                      className="rounded-full border border-slate-200 bg-white px-2.5 py-1.5 text-[9px] font-semibold text-slate-600 shadow-sm transition hover:border-coral-300 hover:text-navy-900"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              )}

              {signedOut && (
                <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-3.5 text-[10px] leading-5 text-amber-900">
                  <p className="flex items-start gap-2">
                    <LockKeyhole className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                    {locale === 'ar'
                      ? 'المساعد الخاص يقرأ بيانات حسابك فقط بعد تسجيل الدخول. لا تعرض هذه الصفحة بيانات حقيقية قبل المصادقة.'
                      : 'The private assistant reads your account data only after sign-in. This page does not expose real data before authentication.'}
                  </p>
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    <Link
                      href={`/login?role=${surface}`}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#0c2b3d] px-2.5 py-1.5 text-[9px] font-bold text-white"
                    >
                      {locale === 'ar' ? 'تسجيل الدخول' : 'Sign in'}
                    </Link>
                    <button
                      type="button"
                      onClick={() => setPublicFallback(true)}
                      className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 text-[9px] font-bold text-amber-900"
                    >
                      {locale === 'ar' ? 'المساعد العام' : 'Public assistant'}
                    </button>
                  </div>
                </div>
              )}

              {publicFallback && surface !== 'public' && !signedIn && (
                <button
                  type="button"
                  onClick={() => setPublicFallback(false)}
                  className="text-[9px] font-semibold text-blue-600 underline underline-offset-2"
                >
                  {locale === 'ar' ? 'العودة إلى المساعد الخاص' : 'Back to the private assistant'}
                </button>
              )}

              {loading && (
                <div className="flex justify-end">
                  <div className="rounded-2xl rounded-tl-sm border border-slate-200/80 bg-white px-3.5 py-2.5 shadow-sm">
                    <TypingDots />
                  </div>
                </div>
              )}
              {error && (
                <p className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-[9px] font-semibold text-red-700">
                  {error}
                </p>
              )}
              <div ref={endRef} />
            </div>
          </div>

          <footer className="border-t border-slate-200 bg-white/90 p-2.5 backdrop-blur">
            <div className="flex items-end gap-2 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm focus-within:border-coral-300 focus-within:ring-4 focus-within:ring-coral-100/60">
              <input
                ref={inputRef}
                value={input}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !event.shiftKey) {
                    event.preventDefault();
                    void send(input);
                  }
                }}
                disabled={signedOut || loading}
                placeholder={signedOut
                  ? (locale === 'ar' ? 'سجّل الدخول للمتابعة' : 'Sign in to continue')
                  : (locale === 'ar' ? 'اكتب سؤالك…' : 'Ask anything…')}
                className="h-9 min-w-0 flex-1 bg-transparent px-2 text-[11px] text-navy-900 outline-none placeholder:text-slate-400 disabled:cursor-not-allowed"
                aria-label={locale === 'ar' ? 'سؤال للمساعد' : 'Ask the assistant'}
              />
              <button
                type="button"
                onClick={() => void send(input)}
                disabled={!input.trim() || loading || signedOut}
                className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-coral-500 text-white transition hover:bg-coral-600 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400"
                aria-label={locale === 'ar' ? 'إرسال' : 'Send'}
              >
                <ArrowUp className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1.5 px-1 text-center text-[8px] leading-4 text-slate-400">
              {locale === 'ar'
                ? 'إرشادي فقط — ليس تشخيصًا أو وصفة. لا يُجري المساعد أي تغيير في السجل.'
                : 'Guidance only — not a diagnosis or prescription. The assistant makes no record changes.'}
            </p>
          </footer>
        </section>
      )}

      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-label={open
          ? (locale === 'ar' ? 'إغلاق مساعد نبض' : 'Close NABD assistant')
          : (locale === 'ar' ? 'فتح مساعد نبض' : 'Open NABD assistant')}
        className={cn(
          'group relative grid h-14 w-14 place-items-center rounded-full border border-white/20 bg-gradient-to-br from-[#123b4f] to-[#071a27] text-white shadow-[0_16px_40px_-12px_rgba(4,22,35,0.7)] transition hover:scale-105 hover:shadow-[0_20px_50px_-12px_rgba(4,22,35,0.8)]',
          open && 'scale-95',
        )}
      >
        <span className="nabd-assistant-ring pointer-events-none absolute inset-0 rounded-full border border-coral-300/40" aria-hidden />
        <span className="pointer-events-none absolute -inset-1 rounded-full bg-coral-400/10 blur-md" aria-hidden />
        {open ? <X className="h-5 w-5" /> : <Bot className="h-5.5 w-5.5" />}
        {!open && (
          <span className="absolute -end-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full border-2 border-[#071a27] bg-coral-500 px-1 text-[8px] font-extrabold text-white">
            AI
          </span>
        )}
      </button>
      <p className="sr-only" role="status" aria-live="polite">{announcement}</p>
    </div>
  );
}
