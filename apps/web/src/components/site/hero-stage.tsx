'use client';

import { useRef } from 'react';
import {
  BadgeCheck,
  CalendarCheck2,
  HeartPulse,
  LockKeyhole,
  ShieldCheck,
  Star,
} from 'lucide-react';
import type { DemoDoctor } from '@/lib/demo-data';
import { localizeDoctor } from '@/lib/demo-i18n';
import type { Locale } from '@/lib/i18n';
import { DoctorPhoto } from './doctor-photo';

export function HeroStage({
  doctor,
  nextDoctor,
  locale,
}: {
  doctor: DemoDoctor;
  nextDoctor: DemoDoctor;
  locale: Locale;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const view = localizeDoctor(doctor, locale);
  const nextView = localizeDoctor(nextDoctor, locale);

  function onPointerMove(event: React.PointerEvent<HTMLDivElement>) {
    const node = ref.current;
    if (!node || event.pointerType === 'touch') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const rect = node.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width;
    const y = (event.clientY - rect.top) / rect.height;

    node.style.setProperty('--px', `${x - 0.5}`);
    node.style.setProperty('--py', `${y - 0.5}`);
    node.style.setProperty('--mx', `${x * 100}%`);
    node.style.setProperty('--my', `${y * 100}%`);
  }

  function onPointerLeave() {
    const node = ref.current;
    if (!node) return;
    node.style.setProperty('--px', '0');
    node.style.setProperty('--py', '0');
  }

  return (
    <div
      ref={ref}
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
      className="hero-spotlight relative mx-auto w-full max-w-[570px] px-2 py-6 sm:px-6 lg:py-2"
    >
      <div className="pointer-events-none absolute inset-8 rounded-full bg-blue-500/10 blur-3xl" aria-hidden />
      <div className="pointer-events-none absolute -inset-x-6 bottom-2 top-16 rounded-[48px] border border-white/[0.06]" aria-hidden />
        <div className="pointer-events-none absolute inset-0 [perspective:1200px]" aria-hidden>
        <div className="absolute left-1/2 top-1/2 h-[320px] w-[320px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/10 sm:h-[420px] sm:w-[420px] xl:h-[500px] xl:w-[500px]" />
        <div className="pulse-ring absolute left-1/2 top-1/2 h-[280px] w-[280px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-blue-300/25 sm:h-[360px] sm:w-[360px]" />
        <div className="pulse-ring pulse-ring-delayed absolute left-1/2 top-1/2 h-[340px] w-[340px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-coral-300/15 sm:h-[460px] sm:w-[460px]" />
      </div>

      <div
        className="preserve-3d relative z-10 mx-auto w-full"
        style={{
          transform:
            'rotateX(calc(var(--py, 0) * -6deg)) rotateY(calc(var(--px, 0) * 9deg))',
          transition: 'transform 180ms ease-out',
        }}
      >
        <div
          className="pointer-events-none absolute inset-x-10 top-8 h-72 rounded-full bg-blue-400/20 blur-3xl sm:inset-x-20"
          style={{ transform: 'translateZ(-60px)' }}
          aria-hidden
        />

        <div className="relative mx-auto w-[76%] max-w-[345px]" style={{ transform: 'translateZ(30px)' }}>
          <div className="absolute -inset-2 rounded-[38px] bg-gradient-to-b from-blue-300/25 via-white/5 to-transparent blur-xl" aria-hidden />
          <div className="relative overflow-hidden rounded-[34px] border border-white/15 bg-white/[0.06] p-2 shadow-[0_50px_120px_-30px_rgba(0,0,0,0.85)] backdrop-blur">
            <div className="relative aspect-[4/5] overflow-hidden rounded-[27px] bg-sand-100">
              <DoctorPhoto
                doctor={doctor}
                locale={locale}
                priority
                sizes="(max-width: 768px) 300px, 345px"
                className="absolute inset-0 h-full w-full"
                imageClassName="object-cover transition-transform duration-[1200ms] ease-out hover:scale-[1.035]"
              />
              <span className="absolute inset-0 bg-gradient-to-t from-[#04121b]/95 via-[#04121b]/15 to-transparent" aria-hidden />

              <div className="absolute inset-x-4 top-4 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#061923]/60 px-2.5 py-1 text-[9px] font-bold text-white backdrop-blur-md">
                  <span className="relative flex h-1.5 w-1.5">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-300 opacity-70" />
                    <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  </span>
                  {locale === 'ar' ? 'متاحة اليوم' : 'Available today'}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-[#061923]/60 px-2 py-1 text-[9px] font-bold text-blue-100 backdrop-blur-md">
                  <BadgeCheck className="h-3 w-3 text-emerald-300" />
                  {locale === 'ar' ? 'معتمدة' : 'Verified'}
                </span>
              </div>

              <div className="absolute inset-x-0 bottom-0 p-4 text-white">
                <p className="text-[9px] font-bold tracking-[0.18em] text-blue-200/80 rtl:tracking-normal">
                  {view.specialty}
                </p>
                <p className="mt-1 text-xl font-semibold leading-7">{view.name}</p>
                <p className="mt-0.5 text-[10px] text-white/60">{view.organization}</p>
                <div className="mt-3 flex items-center justify-between border-t border-white/15 pt-2.5">
                  <span className="flex items-center gap-1 text-[10px] font-bold text-amber-300">
                    <Star className="h-3 w-3 fill-amber-300 text-amber-300" />
                    {doctor.rating.toFixed(1)}
                    <span className="font-normal text-white/50">({doctor.reviews})</span>
                  </span>
                  <span className="flex items-center gap-1 text-[9px] text-emerald-300">
                    <CalendarCheck2 className="h-3 w-3" />
                    {view.nextSlot}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div
          className="absolute left-0 top-20 hidden w-[205px] rounded-2xl border border-white/15 bg-[#071b27]/75 p-3 shadow-2xl backdrop-blur-xl xl:-left-6 xl:block xl:w-[215px]"
          style={{ transform: 'translateZ(80px)' }}
        >
          <div className="flex items-center gap-2.5">
            <DoctorPhoto doctor={nextDoctor} locale={locale} className="h-9 w-9 rounded-xl" sizes="36px" />
            <div className="min-w-0">
              <p className="text-[8px] text-white/45">{locale === 'ar' ? 'موعدك القادم' : 'Your next visit'}</p>
              <p className="truncate text-[11px] font-bold text-white">{nextView.name}</p>
            </div>
            <CalendarCheck2 className="ms-auto h-3.5 w-3.5 shrink-0 text-emerald-300" />
          </div>
          <div className="mt-2.5 flex items-center justify-between rounded-lg bg-white/[0.06] px-2.5 py-1.5 text-[8px] font-semibold text-white/60">
            <span>{locale === 'ar' ? 'اليوم · ٤:٣٠ م' : 'Today · 4:30 PM'}</span>
            <span className="text-emerald-300">{locale === 'ar' ? 'مؤكد' : 'Confirmed'}</span>
          </div>
        </div>

        <div
          className="relative mx-auto mt-3 w-full max-w-[230px] rounded-2xl border border-white/15 bg-[#071b27]/85 p-3.5 shadow-2xl backdrop-blur-xl xl:absolute xl:-end-4 xl:bottom-14 xl:mt-0"
          style={{ transform: 'translateZ(95px)' }}
        >
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-400/10 text-emerald-300 ring-1 ring-emerald-300/20">
              <ShieldCheck className="h-4 w-4" />
            </span>
            <div>
              <p className="text-[10px] font-bold text-white">{locale === 'ar' ? 'سجل واحد محمي' : 'One protected record'}</p>
              <p className="mt-0.5 text-[8px] text-white/45">{locale === 'ar' ? 'الوصول بموافقتك وحدها' : 'Access only with consent'}</p>
            </div>
          </div>
          <div className="mt-2.5 flex items-center gap-1.5 rounded-lg bg-emerald-400/[0.07] px-2 py-1.5 text-[8px] text-emerald-200/80">
            <LockKeyhole className="h-3 w-3" />
            {locale === 'ar' ? 'موافقة نشطة · قابلة للسحب' : 'Active consent · revocable'}
            <span className="ms-auto h-4 w-7 rounded-full bg-emerald-400/80 p-0.5">
              <span className="block h-3 w-3 translate-x-3 rounded-full bg-[#071b27]" />
            </span>
          </div>
        </div>

        <div
          className="absolute -top-2 end-2 flex items-center gap-1.5 rounded-full border border-white/15 bg-[#071b27]/70 px-3 py-1.5 text-[9px] font-bold text-blue-100 backdrop-blur sm:end-4"
          style={{ transform: 'translateZ(65px)' }}
        >
          <HeartPulse className="h-3.5 w-3.5 text-coral-300" />
          {locale === 'ar' ? 'نبض حي' : 'Live pulse'}
        </div>
      </div>

      <svg
        className="pointer-events-none absolute inset-x-0 bottom-4 hidden h-14 w-full text-blue-300/40 xl:block"
        viewBox="0 0 560 56"
        fill="none"
        aria-hidden
      >
        <defs>
          <linearGradient id="hero-ecg" x1="0" x2="560" y1="0" y2="0" gradientUnits="userSpaceOnUse">
            <stop stopColor="#3F9BD3" stopOpacity="0" />
            <stop offset="0.2" stopColor="#6CC7F2" />
            <stop offset="0.7" stopColor="#FF8B7B" />
            <stop offset="1" stopColor="#FF8B7B" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path
          className="ecg-line"
          d="M0 34h82l12-1 8-16 10 32 12-34 14 26 10-7h44l9-12 9 25 11-13h40l12 2 9-22 11 40 12-20 9 1h44l10-10 10 20 10-10h80l10-5 10 10h84"
          stroke="url(#hero-ecg)"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}
