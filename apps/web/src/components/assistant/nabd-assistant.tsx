'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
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
      title: 'نبض',
      subtitle: 'رفيقك الصحي — تخصصات، أطباء، وحجز',
      welcome: 'أهلًا، أنا **نبض** 👋\nرفيقك الصحي داخل المنصة. أساعدك في اختيار التخصص أو الطبيب المناسب، وفهم خطوات الحجز، والوصول إلى الخدمات والمقالات. اسألني بأي لغة، أو ابدأ من الاقتراحات.',
      badge: 'استفسارات عامة',
    },
    en: {
      title: 'NABD',
      subtitle: 'Your health companion — specialties, doctors, and booking',
      welcome: 'Hi, I’m **NABD** 👋\nYour health companion across the platform. I can help you find the right specialty or doctor, understand booking, and reach services and articles. Ask in Arabic or English, or start with a suggestion.',
      badge: 'General guidance',
    },
    icon: HeartPulse,
    accent: 'from-red-400/20',
  },
  patient: {
    ar: {
      title: 'نبض',
      subtitle: 'مساعدك الخاص لمواعيدك وسجلاتك وموافقاتك',
      welcome: 'أهلًا بك 👋\nأستطيع تلخيص مواعيدك القادمة، وأحدث سجلاتك، وحالة موافقاتك — من بيانات حسابك فقط. اسألني أو اختر اقتراحًا.',
      badge: 'بياناتك فقط',
    },
    en: {
      title: 'NABD',
      subtitle: 'A safe summary of your appointments, records, and consents',
      welcome: 'Hello 👋\nI can summarize your upcoming appointments, latest records, and consent status — from your account only. Ask me or pick a suggestion.',
      badge: 'Your data only',
    },
    icon: HeartPulse,
    accent: 'from-emerald-400/20',
  },
  doctor: {
    ar: {
      title: 'نبض',
      subtitle: 'مساعدك السريري ليومك في العيادة',
      welcome: 'صباح الخير، دكتور 👋\nأستطيع تلخيص جدول اليوم والطابور والمهام المعلقة، والبحث عن ملف مريض ضمن منشآتك. لن أوقّع ملاحظة أو أعدّل موعدًا.',
      badge: 'نطاق سريري',
    },
    en: {
      title: 'NABD',
      subtitle: 'Your schedule, queue, and pending work',
      welcome: 'Good morning, Doctor 👋\nI can summarize today’s schedule, queue, and pending work, and look up a patient within your organizations. I never sign notes or change appointments.',
      badge: 'Clinical scope',
    },
    icon: Stethoscope,
    accent: 'from-sky-400/20',
  },
  org: {
    ar: {
      title: 'نبض',
      subtitle: 'مساعدك لتشغيل المنشأة والفريق والخدمات',
      welcome: 'أهلًا بك 👋\nأستطيع تلخيص مواعيد اليوم والفريق والخدمات والمستحقات المسجلة. المدفوعات الإلكترونية معطّلة، وكل الأرقام المالية مسجلة يدويًا.',
      badge: 'نطاق المنشأة',
    },
    en: {
      title: 'NABD',
      subtitle: 'Today’s operations, team, services, and recorded balances',
      welcome: 'Welcome 👋\nI can summarize today’s appointments, team, services, and recorded outstanding balances. Online payments are disabled and financial figures are manually recorded.',
      badge: 'Organization scope',
    },
    icon: CalendarDays,
    accent: 'from-amber-400/20',
  },
  admin: {
    ar: {
      title: 'نبض',
      subtitle: 'مساعدك لصحة المنصة وطلبات التوثيق والدعم',
      welcome: 'أهلًا بك 👋\nأعرض إحصاءات المنصة وطلبات التوثيق المعلقة وحالة الاشتراكات والدعم. لا أوافق أو أرفض أي طلب؛ القرار لفريق الامتثال.',
      badge: 'إدارة المنصة',
    },
    en: {
      title: 'NABD',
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

const starterIcons = [Stethoscope, CalendarDays, HeartPulse, ShieldCheck] as const;

function inline(text: string): React.ReactNode[] {
  const tokens = text.split(/(\*\*[^*]+\*\*|\*[^*\n]+\*|\[[^\]]+\]\([^)]+\))/g).filter(Boolean);
  return tokens.map((token, index) => {
    const bold = token.match(/^\*\*([^*]+)\*\*$/);
    if (bold) return <strong key={index} className="font-bold">{bold[1]}</strong>;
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
  const [phiConsentGranted, setPhiConsentGranted] = useState(false);
  const [phiConsentBusy, setPhiConsentBusy] = useState(false);
  const [phiAllowed, setPhiAllowed] = useState(false);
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

  useEffect(() => {
    if (!open || !signedIn || effectiveSurface === 'public') return;
    let cancelled = false;
    void (async () => {
      try {
        const response = await fetch('/api/v1/ai/consent?scope=CHAT', { cache: 'no-store' });
        const payload = (await response.json().catch(() => null)) as
          | { ok?: boolean; data?: { granted?: boolean; phiAllowed?: boolean } }
          | null;
        if (cancelled || !response.ok || !payload?.ok) return;
        setPhiConsentGranted(Boolean(payload.data?.granted));
        setPhiAllowed(Boolean(payload.data?.phiAllowed));
      } catch {
        if (!cancelled) setPhiConsentGranted(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open, signedIn, effectiveSurface]);

  async function togglePhiConsent(next: boolean) {
    if (phiConsentBusy) return;
    setPhiConsentBusy(true);
    setError(null);
    try {
      const response = await fetch(next ? '/api/v1/ai/consent' : '/api/v1/ai/consent?scope=CHAT', {
        method: next ? 'POST' : 'DELETE',
        headers: next ? { 'content-type': 'application/json' } : undefined,
        body: next ? JSON.stringify({ scope: 'CHAT', accepted: true }) : undefined,
      });
      const payload = (await response.json().catch(() => null)) as
        | { ok?: boolean; error?: { message?: string } }
        | null;
      if (!response.ok || !payload?.ok) {
        throw new Error(payload?.error?.message || (locale === 'ar' ? 'تعذر تحديث موافقة الذكاء الاصطناعي.' : 'Could not update AI consent.'));
      }
      setPhiConsentGranted(next);
    } catch (consentError) {
      const message = consentError instanceof Error ? consentError.message : '';
      setError(message || (locale === 'ar' ? 'تعذر تحديث موافقة الذكاء الاصطناعي.' : 'Could not update AI consent.'));
    } finally {
      setPhiConsentBusy(false);
    }
  }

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
          className="nabd-assistant-in flex h-[min(40rem,calc(100dvh-7.75rem))] w-[calc(100vw-1.5rem)] flex-col overflow-hidden rounded-[1.75rem] border border-white/70 bg-white/95 shadow-[0_32px_90px_-24px_rgba(4,22,35,0.5)] ring-1 ring-navy-950/5 sm:w-[26.5rem]"
        >
          <header className="relative overflow-hidden border-b border-line/70 bg-[linear-gradient(135deg,#F1FAFF_0%,#FFFFFF_58%,#FFF4F6_100%)] px-4 pb-3.5 pt-4">
            <div className="pointer-events-none absolute -end-12 -top-16 h-40 w-40 rounded-full bg-red-200/40 blur-3xl" aria-hidden />
            <div className="pointer-events-none absolute -start-10 -bottom-16 h-36 w-36 rounded-full bg-blue-200/50 blur-3xl" aria-hidden />
            <div className="relative flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <span className="relative h-12 w-12 shrink-0 overflow-hidden rounded-full bg-white shadow-[0_8px_22px_-10px_rgba(10,42,67,0.5)] ring-2 ring-white">
                  <Image src="/brand/nabd-mascot.png" alt="" fill sizes="48px" className="object-cover" />
                  <span className="absolute bottom-0 end-0 h-3 w-3 rounded-full border-2 border-white bg-emerald-500" />
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <h2 className="text-[17px] font-extrabold leading-tight tracking-tight text-navy-950">
                      {effectiveMeta[locale].title}
                    </h2>
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white/80 px-1.5 py-0.5 text-[8px] font-bold text-blue-700 ring-1 ring-blue-100">
                      <Sparkles className="h-2 w-2 text-red-500" />
                      {effectiveMeta[locale].badge}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-[10px] text-slate-500">{effectiveMeta[locale].subtitle}</p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                {messages.length > 0 && (
                  <button
                    type="button"
                    onClick={reset}
                    className="grid h-8 w-8 place-items-center rounded-full border border-line/70 bg-white/70 text-slate-400 transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-600"
                    aria-label={locale === 'ar' ? 'محادثة جديدة' : 'New conversation'}
                  >
                    <RefreshCcw className="h-3.5 w-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="grid h-8 w-8 place-items-center rounded-full border border-line/70 bg-white/70 text-slate-400 transition hover:border-red-200 hover:bg-red-50 hover:text-red-500"
                  aria-label={locale === 'ar' ? 'إغلاق المساعد' : 'Close assistant'}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div className="relative mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200/80 bg-emerald-50/80 px-2 py-0.5 text-[8.5px] font-bold text-emerald-700">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                {locale === 'ar' ? 'نبض جاهز للمساعدة' : 'NABD is ready to help'}
              </span>
              <span className="inline-flex items-center gap-1 text-[8.5px] font-semibold text-slate-400">
                <LockKeyhole className="h-2.5 w-2.5" />
                {locale === 'ar' ? 'بحث وتلخيص ضمن صلاحياتك · لا تغيير للبيانات' : 'Search and summaries within your role · no data changes'}
              </span>
            </div>
          </header>

          <div className="nabd-assistant-scroll relative flex-1 overflow-y-auto bg-[linear-gradient(180deg,#F7FBFE_0%,#FFFFFF_46%,#FFFBFC_100%)] p-3.5">
            <div className="relative space-y-3.5">
              {thread.map((message) => (
                <div
                  key={message.id}
                  className={cn('flex', message.role === 'user' ? 'justify-start' : 'justify-end')}
                >
                  <div
                    className={cn(
                      'max-w-[92%] rounded-2xl px-3.5 py-2.5 text-[12px] leading-6',
                      message.role === 'user'
                        ? 'rounded-tr-md bg-[linear-gradient(135deg,#0B3350_0%,#082235_100%)] text-white shadow-[0_10px_22px_-14px_rgba(4,22,35,0.65)]'
                        : message.error
                          ? 'rounded-tl-md border border-red-200 bg-red-50 text-red-800'
                          : 'rounded-tl-md border border-slate-200/80 bg-white text-slate-700 shadow-[0_8px_22px_-18px_rgba(7,26,43,0.35)]',
                    )}
                  >
                    {message.role === 'assistant' && message.mode === 'grounded' && !message.error && (
                      <p className="mb-1.5 inline-flex items-center gap-1 rounded-full bg-blue-50 px-1.5 py-0.5 text-[8px] font-bold text-blue-600 ring-1 ring-blue-100">
                        <CheckCircle2 className="h-2.5 w-2.5" />
                        {locale === 'ar' ? 'إجابة من مصادر نبض' : 'Grounded in NABD sources'}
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
                                ? 'bg-[linear-gradient(135deg,#E5233E_0%,#BE1028_100%)] text-white shadow-sm hover:brightness-110'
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
                <div className="pt-1">
                  <p className="mb-1.5 px-1 text-[9px] font-extrabold uppercase tracking-[0.14em] text-slate-400 rtl:tracking-normal">
                    {locale === 'ar' ? 'جرّب أن تسألني' : 'Try asking me'}
                  </p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {starterPrompts[effectiveSurface][locale].map((prompt, index) => {
                      const PromptIcon = starterIcons[index % starterIcons.length];
                      return (
                        <button
                          key={prompt}
                          type="button"
                          onClick={() => void send(prompt)}
                          className="group flex items-center gap-2 rounded-xl border border-slate-200/80 bg-white/90 p-2 text-start text-[9.5px] font-semibold leading-4 text-slate-600 shadow-[0_2px_10px_-8px_rgba(7,26,43,0.3)] transition duration-300 hover:-translate-y-0.5 hover:border-blue-200 hover:text-navy-900 hover:shadow-card"
                        >
                          <span className="grid h-6 w-6 shrink-0 place-items-center rounded-lg bg-blue-50 text-blue-600 transition group-hover:bg-red-50 group-hover:text-red-500">
                            <PromptIcon className="h-3 w-3" />
                          </span>
                          <span>{prompt}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {signedOut && (
                <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-3.5 text-[11px] leading-5 text-amber-900">
                  <p className="flex items-start gap-2">
                    <LockKeyhole className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                    {locale === 'ar'
                      ? 'المساعد الخاص يقرأ بيانات حسابك فقط بعد تسجيل الدخول. لا تعرض هذه الصفحة بيانات حقيقية قبل المصادقة.'
                      : 'The private assistant reads your account data only after sign-in. This page does not expose real data before authentication.'}
                  </p>
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    <Link
                      href={`/login?role=${surface}`}
                      className="inline-flex items-center gap-1 rounded-lg bg-[linear-gradient(135deg,#0B3350_0%,#082235_100%)] px-2.5 py-1.5 text-[9px] font-bold text-white"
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
                  <div className="rounded-2xl rounded-tl-md border border-slate-200/80 bg-white px-3.5 py-2.5 shadow-sm">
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

          <footer className="border-t border-line/70 bg-white/95 p-2.5">
            {effectiveSurface !== 'public' && !signedOut && (
              <label className="mb-2.5 flex cursor-pointer items-start gap-2 rounded-xl border border-slate-200 bg-slate-50/80 px-2.5 py-2 text-[8.5px] leading-[1.6] text-slate-600">
                <input
                  type="checkbox"
                  checked={phiConsentGranted}
                  disabled={phiConsentBusy}
                  onChange={(event) => void togglePhiConsent(event.target.checked)}
                  className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-[#d51d38] disabled:opacity-50"
                />
                <span>
                  {locale === 'ar'
                    ? phiConsentBusy
                      ? 'جارٍ تحديث الموافقة المحفوظة على الخادم…'
                      : phiAllowed
                        ? 'أوافق على إرسال سياق حسابي المصرح به إلى مزود ذكاء اصطناعي خارجي؛ تُسجَّل الموافقة على الخادم ويمكن سحبها في أي وقت. عند إيقاف الخيار تبقى الإجابات مبنية على مصادر نبض الداخلية فقط.'
                        : 'المزود الخارجي معطّل من إعدادات المنصة حاليًا، لذا تبقى الإجابات مبنية على مصادر نبض الداخلية. يمكنك تسجيل موافقتك على الخادم لاستخدامها عند تفعيل المزود.'
                    : phiConsentBusy
                      ? 'Updating your server-recorded consent…'
                      : phiAllowed
                        ? 'I consent to sending my authorized account context to an external AI provider. Consent is recorded on the server and can be withdrawn at any time. When off, answers stay grounded in NABD sources only.'
                        : 'The external provider is currently disabled by the platform. Answers stay grounded in NABD sources. You may record server-side consent for use if the provider is enabled.'}
                </span>
              </label>
            )}
            <div className="flex items-end gap-2 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-[0_2px_10px_-8px_rgba(7,26,43,0.35)] transition focus-within:border-blue-300 focus-within:ring-4 focus-within:ring-blue-100/70">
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
                  : (locale === 'ar' ? 'اسأل نبض…' : 'Ask NABD…')}
                className="h-9 min-w-0 flex-1 bg-transparent px-2 text-[11.5px] text-navy-900 outline-none placeholder:text-slate-400 disabled:cursor-not-allowed"
                aria-label={locale === 'ar' ? 'سؤال للمساعد نبض' : 'Ask NABD'}
              />
              <button
                type="button"
                onClick={() => void send(input)}
                disabled={!input.trim() || loading || signedOut}
                className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-[linear-gradient(135deg,#E5233E_0%,#BE1028_100%)] text-white shadow-sm transition hover:brightness-110 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400"
                aria-label={locale === 'ar' ? 'إرسال' : 'Send'}
              >
                <ArrowUp className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1.5 px-1 text-center text-[8px] leading-4 text-slate-400">
              {locale === 'ar'
                ? 'إرشادي فقط — ليس تشخيصًا أو وصفة طبية. لا يغيّر نبض أي بيانات.'
                : 'Guidance only — not a diagnosis or prescription. NABD never changes your data.'}
            </p>
          </footer>
        </section>
      )}

      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-label={open
          ? (locale === 'ar' ? 'إغلاق محادثة نبض' : 'Close NABD chat')
          : undefined}
        className={cn(
          'group relative h-16 w-16 rounded-full outline-none transition duration-300 hover:scale-[1.04] focus-visible:ring-4 focus-visible:ring-blue-300/60 active:scale-95',
          !open && 'nabd-mascot-bob',
          open && 'scale-95',
        )}
      >
        <span className="absolute inset-0 overflow-hidden rounded-full border-2 border-white bg-white shadow-[0_18px_44px_-14px_rgba(4,22,35,0.55)] ring-1 ring-navy-950/10">
          <Image src="/brand/nabd-mascot.png" alt="" fill sizes="64px" className="object-cover" />
        </span>
        {!open && (
          <span className="nabd-assistant-ring pointer-events-none absolute -inset-1 rounded-full border-2 border-red-300/50" aria-hidden />
        )}
        <span className="absolute -end-0.5 -top-0.5 h-4 w-4 rounded-full border-2 border-white bg-emerald-500 shadow-sm" aria-hidden />
        {open ? (
          <span className="absolute inset-0 grid place-items-center rounded-full bg-navy-950/60 text-white backdrop-blur-[2px]">
            <X className="h-5 w-5" />
          </span>
        ) : (
          <>
            <span className="pointer-events-none absolute end-[4.7rem] top-1/2 hidden w-max -translate-y-1/2 rounded-2xl border border-white/80 bg-white/95 px-3.5 py-2 text-start shadow-card sm:block">
              <span className="block text-[11px] font-extrabold text-navy-950">
                {locale === 'ar' ? 'تحدث مع نبض' : 'Talk to NABD'}
              </span>
              <span className="mt-0.5 flex items-center gap-1.5 text-[9px] font-medium text-slate-600">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                {locale === 'ar' ? 'مساعدك الصحي' : 'Your health companion'}
              </span>
            </span>
            <span className="pointer-events-none absolute -bottom-1.5 left-1/2 -translate-x-1/2 rounded-full border border-white bg-white px-2 py-0.5 text-[8px] font-extrabold text-navy-950 shadow-sm sm:hidden">
              {locale === 'ar' ? 'نبض' : 'NABD'}
            </span>
          </>
        )}
      </button>
      <p className="sr-only" role="status" aria-live="polite">{announcement}</p>
    </div>
  );
}
