import Link from 'next/link';
import {
  ArrowDownToLine,
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  FileHeart,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import type { Locale } from '@/lib/i18n';

const APK_URL = 'https://github.com/Saad2003Mouad/Nabd/releases/download/nabd-android-preview/nabd-android-preview.apk';

export function AppDownloadSection({ locale, compact = false }: { locale: Locale; compact?: boolean }) {
  const ar = locale === 'ar';
  const Arrow = ar ? ArrowLeft : ArrowRight;

  return (
    <section id="download-app" className={`relative isolate overflow-hidden bg-[#071923] text-white ${compact ? 'rounded-[28px]' : 'border-y border-white/10'}`}>
      <div className="pointer-events-none absolute inset-0 nabd-grid-dark opacity-70" aria-hidden />
      <div className="pointer-events-none absolute -start-28 -top-32 h-80 w-80 rounded-full bg-blue-500/20 blur-3xl" aria-hidden />
      <div className="pointer-events-none absolute -end-20 bottom-0 h-72 w-72 rounded-full bg-red-500/15 blur-3xl" aria-hidden />

      <div className={`relative mx-auto grid max-w-[1200px] items-center gap-8 px-6 ${compact ? 'py-8 sm:px-9 sm:py-10 lg:grid-cols-[1.1fr_0.9fr]' : 'py-16 sm:py-20 lg:grid-cols-[1.15fr_0.85fr]'}`}>
        <div>
          <span className="inline-flex items-center gap-2 rounded-full border border-emerald-300/20 bg-emerald-300/10 px-3 py-1.5 text-[10px] font-bold text-emerald-100">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" />
            {ar ? 'نسخة أندرويد 64-بت للتجربة' : 'Android 64-bit preview'}
          </span>
          <h2 className={`mt-4 max-w-2xl font-semibold leading-tight ${compact ? 'text-3xl sm:text-4xl' : 'text-4xl sm:text-5xl'}`}>
            {ar ? 'رعايتك الصحية، أقرب إليك.' : 'Your healthcare, closer to you.'}
          </h2>
          <p className="mt-4 max-w-xl text-sm leading-7 text-blue-100/70">
            {ar
              ? 'تابع مواعيدك وسجلك الصحي وأدويتك، واحجز من هاتفك باللغة العربية أو الإنجليزية.'
              : 'Manage appointments, health records, and medicines, and book care from your phone in Arabic or English.'}
          </p>

          <div className="mt-6 flex flex-wrap gap-2">
            <a
              href={APK_URL}
              className="group inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-coral-500 px-5 py-3 text-sm font-extrabold text-white shadow-lg shadow-coral-950/30 transition hover:bg-coral-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <ArrowDownToLine className="h-4 w-4" />
              {ar ? 'تحميل APK للأندرويد' : 'Download Android APK'}
              <Arrow className="h-4 w-4 transition-transform group-hover:-translate-x-0.5 rtl:group-hover:translate-x-0.5" />
            </a>
            <Link
              href="/patient"
              className="inline-flex min-h-12 items-center justify-center rounded-full border border-white/20 px-5 py-3 text-sm font-bold text-white transition hover:bg-white/10"
            >
              {ar ? 'استخدم بوابة الويب' : 'Use the web portal'}
            </Link>
          </div>

          <p className="mt-3 max-w-xl text-[10px] leading-5 text-blue-100/50">
            {ar
              ? 'نسخة معاينة لأجهزة Android بمعمارية ARM64، تُحدّث مع إصدارات التطبيق. موقعة بمفتاح اختبار وليست نسخة متجر Google Play. تطبيق iOS غير متاح للتنزيل بعد.'
              : 'An ARM64 Android preview, refreshed with app updates. It uses a test signing key and is not a Google Play release. The iOS download is not available yet.'}
          </p>
        </div>

        <div className="mx-auto w-full max-w-[410px] rounded-[28px] border border-white/10 bg-white/[0.06] p-4 shadow-2xl backdrop-blur sm:p-5">
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <div className="flex items-center gap-2.5">
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white text-navy-900">
                <Smartphone className="h-5 w-5" />
              </span>
              <div>
                <p className="text-sm font-extrabold">NABD · نبض</p>
                <p className="mt-0.5 text-[10px] text-blue-100/55">{ar ? 'تطبيق المريض' : 'Patient app'}</p>
              </div>
            </div>
            <ShieldCheck className="h-5 w-5 text-emerald-300" />
          </div>
          <div className="grid gap-2.5 pt-3 sm:grid-cols-2">
            {[
              { icon: CalendarDays, ar: 'المواعيد والحجز', en: 'Appointments & booking' },
              { icon: FileHeart, ar: 'السجل الصحي', en: 'Health record' },
              { icon: ShieldCheck, ar: 'الجلسة محفوظة بأمان', en: 'Secure session' },
              { icon: Smartphone, ar: 'العربية والإنجليزية', en: 'Arabic & English' },
            ].map(({ icon: Icon, ar: arLabel, en }) => (
              <div key={en} className="flex min-h-14 items-center gap-2.5 rounded-2xl border border-white/[0.08] bg-black/10 px-3 py-2.5">
                <Icon className="h-4 w-4 shrink-0 text-coral-300" />
                <span className="text-[11px] font-semibold text-blue-50/85">{ar ? arLabel : en}</span>
              </div>
            ))}
          </div>
          <p className="mt-3 rounded-xl bg-white/[0.05] px-3 py-2 text-[9px] leading-5 text-blue-100/50">
            {ar ? 'للتثبيت: نزّل الملف، افتحه على هاتف Android، ثم وافق على التثبيت من هذا المصدر عند ظهور طلب النظام.' : 'To install: download the file, open it on Android, then allow installation from this source if prompted.'}
          </p>
        </div>
      </div>
    </section>
  );
}
