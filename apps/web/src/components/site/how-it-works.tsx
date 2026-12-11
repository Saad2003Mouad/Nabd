'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';
import { ArrowLeft, ArrowRight, CalendarCheck2, CheckCircle2, ShieldCheck } from 'lucide-react';
import { cn } from '@nabd/ui-web';
import type { Locale } from '@/lib/i18n';

export function HowItWorks({ locale }: { locale: Locale }) {
  const [active, setActive] = useState(0);
  const Arrow = locale === 'ar' ? ArrowLeft : ArrowRight;

  const steps = [
    {
      ar: {
        kicker: 'ابحث وقارن',
        title: 'اعثر على الطبيب المناسب، لا على أي طبيب',
        body: 'تصفح الأطباء حسب التخصص والمدينة والتقييمات. شاهد الخبرة والخدمات وأقرب موعد قبل أن تحجز.',
        note: 'ملفات موثقة ومراجعات من زيارات مؤكدة فقط',
        cta: 'تصفح الأطباء',
      },
      en: {
        kicker: 'Search & compare',
        title: 'Find the right doctor, not just any doctor',
        body: 'Browse by specialty, city, and rating. See experience, services, and the next available slot before you book.',
        note: 'Verified profiles and reviews from confirmed visits only',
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

  return (
    <div className="grid gap-10 lg:grid-cols-[0.95fr_1.05fr] lg:items-center lg:gap-16">
      <div className="relative">
        <div className="relative aspect-[16/11] overflow-hidden rounded-[28px] ring-1 ring-white/15">
          <Image
            key={current.image}
            src={current.image}
            alt={current.imageAlt}
            fill
            sizes="(max-width: 1024px) 100vw, 45vw"
            className="animate-fade-in object-cover"
          />
          <span className="absolute inset-0 bg-gradient-to-t from-navy-900/70 via-transparent to-transparent" aria-hidden />
        </div>

        <div className="absolute -bottom-5 start-4 end-4 flex items-center gap-3 rounded-2xl border border-white/15 bg-white/95 p-3.5 shadow-2xl backdrop-blur sm:start-6 sm:end-auto sm:max-w-[320px]">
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

        <div className="absolute -top-4 end-5 hidden items-center gap-1.5 rounded-full border border-white/15 bg-navy-900/80 px-3 py-1.5 text-[10px] font-bold text-blue-100 backdrop-blur sm:flex">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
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
                  'group w-full rounded-2xl border p-4 text-start transition-all duration-300 sm:p-5',
                  isActive
                    ? 'border-white/15 bg-white/[0.07] shadow-lg'
                    : 'border-transparent hover:border-white/10 hover:bg-white/[0.04]',
                )}
              >
                <div className="flex items-start gap-3.5">
                  <span
                    className={cn(
                      'tabular mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold transition',
                      isActive ? 'bg-white text-navy-900' : 'bg-white/10 text-blue-100',
                    )}
                  >
                    0{index + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-3">
                      <p className={cn('text-[11px] font-bold tracking-wide', isActive ? 'text-blue-200' : 'text-blue-200/60')}>
                        {stepCopy.kicker}
                      </p>
                      <Arrow
                        className={cn(
                          'h-4 w-4 shrink-0 transition-all duration-300',
                          isActive ? 'text-white' : 'text-white/30 group-hover:text-white/60',
                        )}
                      />
                    </div>
                    <h3 className={cn('mt-1 text-lg font-semibold leading-7 transition-colors sm:text-xl', isActive ? 'text-white' : 'text-white/70')}>
                      {stepCopy.title}
                    </h3>
                    <div
                      className={cn(
                        'grid transition-all duration-300',
                        isActive ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0',
                      )}
                    >
                      <div className="overflow-hidden">
                        <p className="mt-2 text-[13px] leading-7 text-blue-100/80">{stepCopy.body}</p>
                        <p className="mt-3 inline-flex items-center gap-1.5 text-[10px] font-semibold text-emerald-300/90">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          {stepCopy.note}
                        </p>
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
          className="mt-6 inline-flex h-11 items-center gap-2 rounded-xl bg-white px-5 text-sm font-bold text-navy-900 transition hover:bg-blue-50"
        >
          {copy.cta}
          <Arrow className="h-4 w-4" />
        </Link>
      </div>
    </div>
  );
}
