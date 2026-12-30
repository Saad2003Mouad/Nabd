import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowDownToLine,
  ArrowLeft,
  ArrowRight,
  CalendarCheck2,
  FileHeart,
  Info,
  MessageCircle,
  Pill,
} from 'lucide-react';
import type { Locale } from '@/lib/i18n';

// Always serve the immutable asset published by the Android preview workflow
// for the current source commit. Keeping a checked-in APK caused visitors to
// receive a stale build even after newer previews were published.
const APK_URL =
  'https://github.com/Saad2003Mouad/Nabd/releases/download/nabd-android-preview/nabd-android-preview.apk';

const FEATURES = [
  { icon: CalendarCheck2, ar: 'مواعيدك وحجزك في مكان واحد', en: 'Appointments and booking in one place' },
  { icon: FileHeart, ar: 'سجلك الصحي بين يديك', en: 'Your health record, at hand' },
  { icon: Pill, ar: 'أدويتك وتذكيراتك', en: 'Medicines and reminders' },
  { icon: MessageCircle, ar: 'رسائل مع فريق رعايتك', en: 'Messages with your care team' },
] as const;

/**
 * App showcase: the approved NABD artwork, cropped to the phone UI and merged
 * into a light gradient with no cards, grid, or device frames behind it.
 */
export function AppDownloadSection({ locale, compact = false }: { locale: Locale; compact?: boolean }) {
  const ar = locale === 'ar';
  const Arrow = ar ? ArrowLeft : ArrowRight;

  return (
    <section
      id="download-app"
      className={
        compact
          ? 'relative isolate overflow-hidden rounded-[36px] border border-white/90 bg-[linear-gradient(120deg,#ffffff_0%,#f5fbff_46%,#e4f4ff_100%)] shadow-[0_44px_120px_-72px_rgba(7,31,51,0.5)]'
          : 'relative isolate overflow-hidden'
      }
    >
      <div
        className="pointer-events-none absolute -start-24 top-[-10%] h-80 w-80 rounded-full bg-blue-200/35 blur-[90px] animate-aurora"
        aria-hidden
      />
      <div
        className="pointer-events-none absolute -end-16 bottom-[-20%] h-96 w-96 rounded-full bg-red-200/25 blur-[100px] animate-float-slow"
        aria-hidden
      />
      <div
        className="pointer-events-none absolute start-[8%] top-[14%] hidden h-24 w-24 opacity-[0.05] lg:block"
        aria-hidden
      >
        <Image src="/brand/nabd-mark.png" alt="" width={931} height={693} className="h-full w-full object-contain" />
      </div>

      <div
        className={`relative mx-auto grid max-w-[1200px] items-center gap-8 px-6 ${
          compact
            ? 'py-10 sm:px-10 sm:py-12 lg:grid-cols-[0.9fr_1.1fr]'
            : 'py-16 sm:py-20 lg:grid-cols-[0.9fr_1.1fr]'
        }`}
      >
        <div>
          <span className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em] text-blue-700">
            <span className="relative flex h-1.5 w-1.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-400 opacity-60" />
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-red-500" />
            </span>
            {ar ? 'تطبيق نبض للمريض' : 'NABD patient app'}
          </span>

          <h2
            className={`title-gradient mt-4 max-w-xl text-balance font-semibold leading-[1.18] ${
              compact ? 'text-3xl sm:text-4xl' : 'text-4xl sm:text-5xl'
            }`}
          >
            {ar ? 'صحتك في جيبك، بنبض أهدأ.' : 'Your health in your pocket. A calmer pulse.'}
          </h2>
          <p className="mt-4 max-w-lg text-sm leading-7 text-slate-600">
            {ar
              ? 'مواعيدك، سجلك الصحي، أدويتك، ورسائلك مع فريق الرعاية — في تطبيق واحد بالعربية والإنجليزية، صُمم ليكون واضحًا وهادئًا.'
              : 'Appointments, health record, medicines, and messages with your care team — one Arabic and English app designed to feel clear and calm.'}
          </p>

          <ul className="mt-7 grid max-w-xl gap-x-6 gap-y-3.5 sm:grid-cols-2">
            {FEATURES.map(({ icon: Icon, ar: arLabel, en }) => (
              <li key={en} className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-blue-700 shadow-[0_12px_30px_-18px_rgba(7,31,51,0.55)] ring-1 ring-blue-100">
                  <Icon className="h-4 w-4" aria-hidden />
                </span>
                <span className="text-[12px] font-bold leading-5 text-navy-900">{ar ? arLabel : en}</span>
              </li>
            ))}
          </ul>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <a
              href={APK_URL}
              className="group inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-navy-950 px-6 py-3 text-sm font-extrabold text-white shadow-[0_24px_60px_-28px_rgba(7,31,51,0.9)] transition hover:bg-blue-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
            >
              <ArrowDownToLine className="h-4 w-4" aria-hidden />
              {ar ? 'تحميل تطبيق أندرويد' : 'Download for Android'}
              <Arrow className="h-4 w-4 transition-transform group-hover:-translate-x-0.5 rtl:group-hover:translate-x-0.5" aria-hidden />
            </a>
            <Link
              href="/patient"
              className="inline-flex min-h-12 items-center justify-center rounded-full border border-navy-950/12 bg-white/70 px-5 py-3 text-sm font-bold text-navy-900 backdrop-blur transition hover:border-blue-200 hover:bg-white"
            >
              {ar ? 'أو استخدم بوابة الويب' : 'Or use the web portal'}
            </Link>
          </div>

          <p className="mt-5 flex max-w-lg items-start gap-2 text-[10px] leading-5 text-slate-600">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
            <span>
              {ar
                ? 'نسخة معاينة لأجهزة Android بمعمارية ARM64، موقعة بمفتاح اختبار وليست إصدار Google Play. تطبيق iOS غير متاح للتنزيل بعد.'
                : 'An ARM64 Android preview signed with a test key; not a Google Play release. The iOS download is not available yet.'}
            </span>
          </p>
        </div>

        <div className="relative mx-auto w-full max-w-[680px]">
          <Image
            src="/images/app/nabd-app-scene.webp"
            alt={
              ar
                ? 'رجل يستخدم تطبيق نبض على هاتفه، إلى جانبه واجهة التطبيق والمواعيد والخدمات الصحية'
                : 'A man using the NABD app on his phone beside the app’s appointments and health services screen'
            }
            width={1536}
            height={1024}
            sizes="(max-width: 1023px) 92vw, 620px"
            className="relative z-10 h-auto w-full object-contain mix-blend-multiply"
            style={{
              maskImage: 'linear-gradient(to bottom, #000 0%, #000 94%, transparent 100%)',
              WebkitMaskImage: 'linear-gradient(to bottom, #000 0%, #000 94%, transparent 100%)',
            }}
          />
        </div>
      </div>
    </section>
  );
}
