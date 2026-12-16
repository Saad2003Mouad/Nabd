'use client';

import { useRef } from 'react';
import {
  BadgeCheck,
  CalendarCheck2,
  FileHeart,
  HeartPulse,
  LockKeyhole,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type { Locale } from '@/lib/i18n';
import { LogoMark } from '@/components/brand/logo';

/**
 * The hero centrepiece: the approved NABD mark floating in a care orbit.
 * Everything is CSS 3D, so it stays light and works without a 3D runtime.
 */
export function CareOrbit({ locale }: { locale: Locale }) {
  const ar = locale === 'ar';
  const ref = useRef<HTMLDivElement>(null);

  function onPointerMove(event: React.PointerEvent<HTMLDivElement>) {
    const node = ref.current;
    if (!node || event.pointerType === 'touch') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const rect = node.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width - 0.5;
    const y = (event.clientY - rect.top) / rect.height - 0.5;
    node.style.setProperty('--rx', `${(y * -7).toFixed(2)}deg`);
    node.style.setProperty('--ry', `${(x * 10).toFixed(2)}deg`);
    node.style.setProperty('--mx', `${(x + 0.5) * 100}%`);
    node.style.setProperty('--my', `${(y + 0.5) * 100}%`);
  }

  function onPointerLeave() {
    const node = ref.current;
    if (!node) return;
    node.style.setProperty('--rx', '0deg');
    node.style.setProperty('--ry', '0deg');
  }

  return (
    <div
      ref={ref}
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
      className="hero-spotlight relative mx-auto w-full max-w-[600px] select-none px-3 py-4 sm:px-6"
      style={{ perspective: '1400px' }}
    >
      <div className="pointer-events-none absolute left-1/2 top-1/2 h-[86%] w-[86%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle_at_38%_32%,rgba(53,183,244,0.24),rgba(53,183,244,0.05)_46%,transparent_70%)] blur-2xl" aria-hidden />
      <div className="pointer-events-none absolute left-[58%] top-[58%] h-[52%] w-[52%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(217,31,53,0.14),transparent_68%)] blur-2xl" aria-hidden />

      <div
        className="preserve-3d relative z-10 aspect-square w-full"
        style={{
          transform: 'rotateX(var(--rx, 0deg)) rotateY(var(--ry, 0deg))',
          transition: 'transform 260ms cubic-bezier(0.22,1,0.36,1)',
        }}
      >
        {/* Orbit rings */}
        <div className="pointer-events-none absolute inset-[7%] rounded-full border border-blue-200/60" aria-hidden />
        <div className="pointer-events-none absolute inset-[16%] rounded-full border border-dashed border-navy-200/70" aria-hidden />
        <div className="pointer-events-none absolute inset-[25%] rounded-full border border-blue-100" aria-hidden />
        <div className="pointer-events-none absolute inset-[11%] rounded-full border border-red-200/30 [mask-image:linear-gradient(to_bottom,transparent,black_30%,black_70%,transparent)]" aria-hidden />

        {/* Orbiting dots */}
        <div className="orbit-slow pointer-events-none absolute inset-[7%]" aria-hidden>
          <span className="absolute left-1/2 top-0 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-blue-500 shadow-[0_0_0_5px_rgba(53,183,244,0.16)]" />
          <span className="absolute bottom-[14%] right-[9%] h-2 w-2 rounded-full bg-red-500/80 shadow-[0_0_0_5px_rgba(217,31,53,0.12)]" />
        </div>
        <div className="orbit-slow-reverse pointer-events-none absolute inset-[16%]" aria-hidden>
          <span className="absolute right-0 top-1/2 h-1.5 w-1.5 -translate-y-1/2 rounded-full bg-navy-400" />
          <span className="absolute bottom-0 left-[30%] h-1.5 w-1.5 rounded-full bg-blue-300" />
        </div>

        {/* ECG trace behind the mark */}
        <svg className="pointer-events-none absolute inset-x-0 top-[46%] h-20 w-full text-blue-400/50" viewBox="0 0 600 80" fill="none" aria-hidden>
          <defs>
            <linearGradient id="orbit-ecg" x1="0" x2="600" y1="0" y2="0" gradientUnits="userSpaceOnUse">
              <stop stopColor="#35b7f4" stopOpacity="0" />
              <stop offset="0.18" stopColor="#35b7f4" />
              <stop offset="0.52" stopColor="#0b84d8" />
              <stop offset="0.72" stopColor="#d91f35" />
              <stop offset="1" stopColor="#d91f35" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path
            className="ecg-line"
            d="M0 44h150l10-1 7-16 9 34 10-40 12 30 9-8h50l8-10 8 20 9-11h50l10 2 7-18 9 34 10-18h130"
            stroke="url(#orbit-ecg)"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>

        {/* Core brand monolith */}
        <div className="absolute left-1/2 top-1/2 w-[46%] -translate-x-1/2 -translate-y-1/2" style={{ transform: 'translate(-50%, -50%) translateZ(70px)' }}>
          <div className="relative">
            <div className="absolute -inset-5 rounded-[42px] bg-gradient-to-br from-blue-300/30 via-white/60 to-red-300/20 blur-2xl" aria-hidden />
            <div className="relative overflow-hidden rounded-[36px] border border-white/90 bg-white/80 p-1.5 shadow-[0_46px_110px_-38px_rgba(7,31,51,0.55),inset_0_1px_0_rgba(255,255,255,0.9)] backdrop-blur-xl">
              <div className="relative overflow-hidden rounded-[30px] bg-[radial-gradient(120%_100%_at_20%_0%,#0b3a5e_0%,#061a2b_58%,#04121f_100%)] px-5 py-7 text-center">
                <div className="pointer-events-none absolute -left-10 -top-10 h-32 w-32 rounded-full bg-blue-400/30 blur-2xl" aria-hidden />
                <div className="pointer-events-none absolute -bottom-12 -right-8 h-32 w-32 rounded-full bg-red-500/20 blur-2xl" aria-hidden />
                <div className="relative mx-auto h-[74px] w-[92px] sm:h-[88px] sm:w-[112px]">
                  <LogoMark priority />
                </div>
                <p className="relative mt-3 font-latin text-[11px] font-semibold tracking-[0.4em] text-white/90">NABD</p>
                <p className="relative mt-1 text-[9px] font-semibold tracking-[0.24em] text-blue-200/60">نَبْض · ONE PULSE</p>
                <div className="relative mx-auto mt-4 flex items-center justify-center gap-1.5 rounded-full border border-white/10 bg-white/[0.06] px-3 py-1.5 text-[8.5px] font-semibold text-emerald-200/90">
                  <span className="relative flex h-1.5 w-1.5">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-300 opacity-70" />
                    <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-300" />
                  </span>
                  {ar ? 'المنصة تعمل' : 'Platform live'}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Appointment card */}
        <div
          className="animate-float absolute start-0 top-[8%] w-[47%] max-w-[238px]"
          style={{ transform: 'translateZ(105px)' }}
        >
          <div className="rounded-[20px] border border-white/90 bg-white/90 p-3 shadow-[0_26px_60px_-28px_rgba(7,31,51,0.38)] backdrop-blur-xl">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                <CalendarCheck2 className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p className="text-[8px] font-bold text-slate-400">{ar ? 'موعدك القادم' : 'Your next visit'}</p>
                <p className="truncate text-[10.5px] font-bold text-navy-900">{ar ? 'د. نور الحكيمي' : 'Dr. Noor Al-Hakimi'}</p>
              </div>
            </div>
            <div className="mt-2.5 flex items-center justify-between rounded-lg bg-sand-100/80 px-2 py-1.5">
              <span className="text-[8.5px] font-semibold text-slate-500">{ar ? 'اليوم · ٤:٣٠ م' : 'Today · 4:30 PM'}</span>
              <span className="inline-flex items-center gap-1 text-[8.5px] font-bold text-emerald-600">
                <BadgeCheck className="h-3 w-3" />
                {ar ? 'مؤكد' : 'Confirmed'}
              </span>
            </div>
          </div>
        </div>

        {/* Record card */}
        <div
          className="animate-float-slow absolute end-0 top-[20%] w-[44%] max-w-[218px]"
          style={{ transform: 'translateZ(130px)' }}
        >
          <div className="rounded-[20px] border border-white/90 bg-white/90 p-3 shadow-[0_26px_60px_-28px_rgba(7,31,51,0.38)] backdrop-blur-xl">
            <div className="flex items-center justify-between">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-red-50 text-red-500">
                <FileHeart className="h-3.5 w-3.5" />
              </span>
              <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[7.5px] font-bold text-emerald-600">
                {ar ? 'محدّث' : 'Updated'}
              </span>
            </div>
            <p className="mt-2 text-[9.5px] font-bold text-navy-900">{ar ? 'سجل طبي موحّد' : 'One health record'}</p>
            <div className="mt-2 grid gap-1.5">
              <span className="h-1.5 w-full rounded-full bg-slate-100" />
              <span className="h-1.5 w-[78%] rounded-full bg-slate-100" />
              <span className="h-1.5 w-[54%] rounded-full bg-blue-100" />
            </div>
            <div className="mt-2.5 flex items-center justify-between border-t border-line pt-2 text-[8px] font-semibold text-slate-400">
              <span>{ar ? 'زيارات · وصفات · نتائج' : 'Visits · Rx · results'}</span>
              <Sparkles className="h-3 w-3 text-blue-400" />
            </div>
          </div>
        </div>

        {/* Consent card */}
        <div
          className="animate-float absolute bottom-[6%] start-[6%] w-[50%] max-w-[244px]"
          style={{ transform: 'translateZ(90px)', animationDelay: '1.2s' }}
        >
          <div className="rounded-[20px] border border-white/90 bg-white/90 p-3 shadow-[0_26px_60px_-28px_rgba(7,31,51,0.38)] backdrop-blur-xl">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-100">
                <ShieldCheck className="h-4 w-4" />
              </span>
              <div>
                <p className="text-[10px] font-bold text-navy-900">{ar ? 'خصوصية بيدك' : 'Privacy in your hands'}</p>
                <p className="text-[8px] text-slate-400">{ar ? 'موافقة نشطة · قابلة للسحب' : 'Active · revocable'}</p>
              </div>
            </div>
            <div className="mt-2.5 flex items-center justify-between rounded-lg bg-emerald-50/70 px-2 py-1.5">
              <span className="inline-flex items-center gap-1 text-[8.5px] font-semibold text-emerald-700">
                <LockKeyhole className="h-3 w-3" />
                {ar ? 'وصول محدود النطاق' : 'Scoped access'}
              </span>
              <span className="h-4 w-7 rounded-full bg-emerald-500 p-0.5">
                <span className="block h-3 w-3 translate-x-3 rounded-full bg-white rtl:-translate-x-3" />
              </span>
            </div>
          </div>
        </div>

        {/* Pulse chip */}
        <div
          className="absolute bottom-[24%] end-[2%] flex items-center gap-1.5 rounded-full border border-white/90 bg-white/85 px-2.5 py-1.5 text-[8.5px] font-bold text-navy-800 shadow-lg backdrop-blur"
          style={{ transform: 'translateZ(150px)' }}
        >
          <HeartPulse className="h-3.5 w-3.5 text-red-500" />
          {ar ? 'نبض حي' : 'Live pulse'}
        </div>
      </div>

      <p className="relative mt-1 text-center text-[9px] font-medium text-slate-400">
        {ar ? 'معاينة توضيحية من تجربة نبض' : 'An illustrative preview of the NABD experience'}
      </p>
    </div>
  );
}
