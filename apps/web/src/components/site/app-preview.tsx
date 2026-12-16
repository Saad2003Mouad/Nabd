import Image from 'next/image';
import { ArrowLeft, ArrowRight, BatteryFull, SignalHigh, Wifi } from 'lucide-react';
import type { Locale } from '@/lib/i18n';
import { cn } from '@nabd/ui-web';

/**
 * A pure-CSS phone that mirrors the approved app mockup:
 * full logo, tagline, red sign-in pill, outlined create-account pill,
 * and a Sana'a city ribbon at the bottom.
 */
export function AppPreview({ locale, className }: { locale: Locale; className?: string }) {
  const ar = locale === 'ar';
  const Arrow = ar ? ArrowLeft : ArrowRight;

  return (
    <div
      className={cn(
        'relative mx-auto w-full max-w-[236px] select-none rounded-[2.4rem] border border-slate-900/90 bg-[#0d1824] p-[5px] shadow-[0_50px_100px_-34px_rgba(4,18,31,0.65),0_18px_36px_-24px_rgba(4,18,31,0.5)] ring-1 ring-white/50',
        className,
      )}
      dir={ar ? 'rtl' : 'ltr'}
      aria-hidden
    >
      {/* side buttons */}
      <span className="absolute -start-[2px] top-[18%] h-8 w-[2px] rounded-full bg-slate-700" />
      <span className="absolute -start-[2px] top-[28%] h-12 w-[2px] rounded-full bg-slate-700" />
      <span className="absolute -end-[2px] top-[24%] h-14 w-[2px] rounded-full bg-slate-700" />

      <div className="relative aspect-[9/19.2] overflow-hidden rounded-[2.05rem] bg-white">
        {/* dynamic island */}
        <div className="absolute left-1/2 top-[7px] z-20 h-[13px] w-[62px] -translate-x-1/2 rounded-full bg-[#0b1119]">
          <span className="absolute right-[9px] top-1/2 h-[5px] w-[5px] -translate-y-1/2 rounded-full bg-[#16222f] ring-1 ring-[#24313f]" />
        </div>

        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between px-3.5 pb-1 pt-2 font-latin text-[7px] font-semibold text-slate-800">
            <span>9:41</span>
            <span className="flex items-center gap-[3px]">
              <SignalHigh className="h-[8px] w-[8px]" strokeWidth={2.6} />
              <Wifi className="h-[8px] w-[8px]" strokeWidth={2.6} />
              <BatteryFull className="h-[9px] w-[9px]" strokeWidth={2.4} />
            </span>
          </div>

          <div className="flex flex-1 flex-col items-center px-4 pt-[7%]">
            <div className="relative h-auto w-[58%]">
              <Image
                src="/brand/nabd-logo.png"
                alt=""
                width={1098}
                height={381}
                priority
                sizes="140px"
                className="h-auto w-full object-contain"
              />
            </div>
            <p className="mt-[7%] text-center text-[10px] font-extrabold tracking-tight text-navy-900">
              {ar ? 'صحتك… أونلاين' : 'Your health… online'}
            </p>

            <span className="mt-[7%] flex h-[26px] w-full items-center justify-center gap-1.5 rounded-full bg-gradient-to-b from-red-500 to-red-600 text-[8px] font-bold text-white shadow-[0_8px_18px_-8px_rgba(217,31,53,0.9)]">
              {ar ? 'تسجيل الدخول' : 'Sign in'}
              <Arrow className="h-2.5 w-2.5" />
            </span>
            <span className="mt-1.5 flex h-[26px] w-full items-center justify-center rounded-full border border-navy-900/20 bg-white text-[8px] font-bold text-navy-900">
              {ar ? 'إنشاء حساب جديد' : 'Create a new account'}
            </span>

            <div className="relative mt-auto h-[38%] w-full overflow-hidden rounded-t-[14px]">
              <Image
                src="/images/hero/sanaa-city.jpg"
                alt=""
                fill
                sizes="240px"
                className="object-cover object-center"
              />
              <span className="absolute inset-x-0 top-0 h-8 bg-gradient-to-b from-white via-white/70 to-transparent" />
              <svg
                className="absolute inset-0 h-full w-full"
                viewBox="0 0 240 150"
                preserveAspectRatio="none"
                fill="none"
              >
                <path d="M-20 132C40 104 78 128 128 112c44-14 78-4 132 22v32H-20z" fill="#0b4a6d" fillOpacity="0.92" />
                <path d="M-20 146C36 118 82 142 134 126c44-13 76-1 126 24v16H-20z" fill="#0b84d8" />
                <path d="M-16 150c64-30 104-6 152-20 35-10 69-2 120 20z" fill="#d91f35" />
              </svg>
              <span className="absolute bottom-2 start-3 flex items-center gap-1 rounded-full bg-white/90 px-2 py-[3px] text-[6px] font-bold text-navy-900 shadow-sm backdrop-blur">
                <span className="h-1 w-1 rounded-full bg-red-500" />
                {ar ? 'صُنع في اليمن' : 'Made in Yemen'}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
