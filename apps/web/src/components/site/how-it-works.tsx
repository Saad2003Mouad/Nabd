'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, CalendarCheck2, CheckCircle2, ShieldCheck } from 'lucide-react';
import { cn } from '@nabd/ui-web';
import type { Locale } from '@/lib/i18n';

const STEP_DURATION_MS = 6500;

export function HowItWorks({ locale }: { locale: Locale }) {
  const [active, setActive] = useState(0);
  const Arrow = locale === 'ar' ? ArrowLeft : ArrowRight;

  const steps = [
    {
      ar: {
        kicker: 'ابحث وقارن',
        title: 'اعثر على الطبيب المناسب، لا على أي طبيب',
        body: 'تصفح الأطباء حسب التخصص والمدينة. راجع الخبرة والخدمات وأقرب موعد قبل أن تحجز.',
        note: 'ملفات واضحة تعرض الخبرة والخدمات قبل الحجز',
        cta: 'تصفح الأطباء',
      },
      en: {
        kicker: 'Search & compare',
        title: 'Find the right doctor, not just any doctor',
        body: 'Browse by specialty, city, and services. Review experience, services, and the next available slot before you book.',
        note: 'Clear profiles showing experience and services before booking',
        cta: 'Browse doctors',
      },
      href: '/doctors',
      image: '/images/scenes/consultation.jpg',
      imageAlt:
        locale === 'ar' ? 'طبيبة تستمع إلى مريضة في عيادة مضيئة' : 'A doctor listening to a patient in a bright clinic',
    },
    {
      ar: {
        kicker: 'احجز بثقة',
        title: 'موعدك في دقيقة، دون مكالمات ولا انتظار',
        body: 'اختر اليوم والوقت ونوع الزيارة. يصلك التأكيد فورًا، وتذكير قبل الموعد، وإمكانية الإلغاء وفق سياسة المؤسسة.',
        note: 'حجز فوري · تذكيرات تلقائية · إلغاء واضح',
        cta: 'ابدأ الحجز',
      },
      en: {
        kicker: 'Book with confidence',
        title: 'Your appointment in a minute, no calls or waiting',
        body: 'Pick a day, time, and visit type. Get instant confirmation, a reminder before the visit, and clear cancellation terms.',
        note: 'Instant booking · automatic reminders · clear cancellation',
        cta: 'Start booking',
      },
      href: '/patient/book',
      image: '/images/scenes/scan-review.jpg',
      imageAlt:
        locale === 'ar' ? 'طبيبة تشرح نتائج الفحوصات لمريض' : 'A doctor explaining scan results to a patient',
    },
    {
      ar: {
        kicker: 'سجل يبقى معك',
        title: 'كل زيارة ووصفة وتحليل… في مكان واحد',
        body: 'سجل صحي موحد ينتقل معك بين المؤسسات. أنت من يمنح الوصول، ويحدد نطاقه ومدته، ويسحبه في أي لحظة.',
        note: 'موافقات بنطاق ومدة · سجل تدقيق لكل وصول',
        cta: 'مركز الخصوصية',
      },
      en: {
        kicker: 'A record that stays with you',
        title: 'Every visit, prescription, and lab — in one place',
        body: 'One health record that follows you across organizations. You grant access, set its scope and duration, and revoke it anytime.',
        note: 'Scoped, time-limited consent · audit trail for every access',
        cta: 'Privacy center',
      },
      href: '/patient/consent',
      image: '/images/scenes/clinic.jpg',
      imageAlt:
        locale === 'ar' ? 'استقبال حديث في مؤسسة صحية' : 'A modern healthcare organization reception',
    },
  ];

  const current = steps[active];
  const copy = locale === 'ar' ? current.ar : current.en;

  // Advance through the three steps automatically. Clicking a step changes
  // `active`, which restarts the timer and the progress bar for that step.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = window.setTimeout(() => {
      setActive((index) => (index + 1) % steps.length);
    }, STEP_DURATION_MS);
    return () => window.clearTimeout(timer);
  }, [active, steps.length]);

  return (
    <div className="grid gap-10 lg:grid-cols-[0.95fr_1.05fr] lg:items-center lg:gap-16">
      <div className="relative">
        <div className="relative aspect-[16/11] overflow-hidden rounded-[28px] border border-white/80 bg-white/60 shadow-[0_36px_90px_-48px_rgba(7,31,51,0.4)] ring-1 ring-blue-100/60">
          <Image
            key={current.image}
            src={current.image}
            alt={current.imageAlt}
            fill
            sizes="(max-width: 1024px) 100vw, 45vw"
            className="animate-fade-in object-cover"
          />
          <span className="absolute inset-0 bg-gradient-to-t from-navy-950/35 via-transparent to-transparent" aria-hidden />
        </div>

        <div className="absolute -bottom-5 start-4 end-4 flex items-center gap-3 rounded-2xl border border-white/80 bg-white/95 p-3.5 shadow-float backdrop-blur sm:start-6 sm:end-auto sm:max-w-[320px]">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
            <CalendarCheck2 className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-bold text-navy-900">
              {locale === 'ar' ? 'تم تأكيد الموعد' : 'Appointment confirmed'}
            </p>
            <p className="mt-0.5 truncate text-[10px] text-slate-500">
              {locale === 'ar' ? 'اليوم · ٤:٣٠ م · د. سارة العبسي' : 'Today · 4:30 PM · Dr. Sara Alabsi'}
            </p>
          </div>
          <CheckCircle2 className="ms-auto h-4 w-4 shrink-0 text-emerald-500" />
        </div>

        <div className="absolute -top-4 end-5 hidden items-center gap-1.5 rounded-full border border-white/85 bg-white/90 px-3 py-1.5 text-[10px] font-bold text-navy-800 shadow-card backdrop-blur sm:flex">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
          {locale === 'ar' ? 'بياناتك ملكك' : 'Your data, yours'}
        </div>
      </div>

      <div>
        <div className="space-y-2">
          {steps.map((step, index) => {
            const stepCopy = locale === 'ar' ? step.ar : step.en;
            const isActive = index === active;
            return (
              <button
                key={step.href}
                type="button"
                onClick={() => setActive(index)}
                aria-expanded={isActive}
                className={cn(
                  'group w-full rounded-2xl border p-4 text-start backdrop-blur-sm transition-all duration-300 sm:p-5',
                  isActive
                    ? 'border-white/90 bg-white/90 shadow-[0_26px_60px_-36px_rgba(7,31,51,0.45)]'
                    : 'border-transparent bg-white/35 hover:border-white/80 hover:bg-white/70',
                )}
              >
                <div className="flex items-start gap-3.5">
                  <span
                    className={cn(
                      'tabular mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold transition',
                      isActive ? 'bg-[linear-gradient(135deg,#0a2a43,#0b84d8)] text-white shadow-sm' : 'bg-white text-blue-700 ring-1 ring-blue-100',
                    )}
                  >
                    0{index + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-3">
                      <p className={cn('text-[11px] font-bold tracking-wide', isActive ? 'text-blue-700' : 'text-slate-400')}>
                        {stepCopy.kicker}
                      </p>
                      <Arrow
                        className={cn(
                          'h-4 w-4 shrink-0 transition-all duration-300',
                          isActive ? 'text-navy-900' : 'text-slate-300 group-hover:text-slate-500',
                        )}
                      />
                    </div>
                    <h3 className={cn('mt-1 text-lg font-semibold leading-7 transition-colors sm:text-xl', isActive ? 'text-navy-950' : 'text-slate-600')}>
                      {stepCopy.title}
                    </h3>
                    <div
                      className={cn(
                        'grid transition-all duration-300',
                        isActive ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0',
                      )}
                    >
                      <div className="overflow-hidden">
                        <p className="mt-2 text-[13px] leading-7 text-slate-600">{stepCopy.body}</p>
                        <p className="mt-3 inline-flex items-center gap-1.5 text-[10px] font-semibold text-emerald-700">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          {stepCopy.note}
                        </p>
                        <span className="mt-3 flex items-center gap-2" aria-hidden>
                          <span className="h-1 flex-1 overflow-hidden rounded-full bg-blue-100/80">
                            <span
                              key={`progress-${active}`}
                              className="nabd-step-progress block h-full origin-left rounded-full bg-[linear-gradient(90deg,#0b84d8,#d91f35)] rtl:origin-right"
                              style={{ animationDuration: `${STEP_DURATION_MS}ms` }}
                            />
                          </span>
                          <span className="tabular text-[9px] font-bold text-slate-400">
                            {index + 1} / {steps.length}
                          </span>
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        <Link
          href={current.href}
          className="mt-6 inline-flex h-11 items-center gap-2 rounded-full bg-navy-950 px-5 text-sm font-bold text-white shadow-sm transition hover:bg-blue-700"
        >
          {copy.cta}
          <Arrow className="h-4 w-4" />
        </Link>
      </div>
    </div>
  );
}
