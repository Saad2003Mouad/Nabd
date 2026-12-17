import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import {
  ArrowLeft,
  CalendarCheck2,
  HeartPulse,
  ShieldCheck,
  Stethoscope,
} from 'lucide-react';
import { getLocale } from '@/lib/i18n';
import { getPortalUser } from '@/lib/session';
import { homeFor } from '@/lib/portal';
import { LoginForm } from '@/components/auth/login-form';
import { Logo } from '@/components/brand/logo';

export const metadata: Metadata = { title: 'تسجيل الدخول', robots: { index: false, follow: false } };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const locale = await getLocale();
  const ar = locale === 'ar';
  const params = await searchParams;
  const requested = typeof params.next === 'string' ? params.next : undefined;
  const next =
    requested &&
    requested.startsWith('/') &&
    !requested.startsWith('//') &&
    !requested.startsWith('/login')
      ? requested
      : undefined;
  const role = typeof params.role === 'string' ? params.role : undefined;
  const fallback =
    role === 'admin'
      ? '/admin'
      : role === 'doctor'
        ? '/doctor'
        : role === 'org'
          ? '/org'
          : role === 'patient'
            ? '/patient'
            : undefined;

  // An authenticated visitor should never see the sign-in form again. This
  // also recovers cleanly if a stale link sent them here while their session
  // was still valid.
  const user = await getPortalUser();
  if (user) {
    const home = homeFor(user);
    const destination = next && (next === home || next.startsWith(`${home}/`)) ? next : home;
    redirect(destination);
  }

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#f2f6fa]">
      <div
        className="pointer-events-none absolute -start-32 -top-40 h-[34rem] w-[34rem] rounded-full bg-[#ef3651]/[0.12] blur-3xl"
        aria-hidden
      />
      <div
        className="pointer-events-none absolute -bottom-56 end-0 h-[38rem] w-[38rem] rounded-full bg-[#168ed0]/[0.15] blur-3xl"
        aria-hidden
      />
      <div className="pointer-events-none absolute inset-0 nabd-dots opacity-20" aria-hidden />

      <div className="relative mx-auto flex min-h-screen max-w-[1240px] items-center px-4 py-5 sm:px-6 sm:py-8 lg:px-8 lg:py-10">
        <div className="grid w-full overflow-hidden rounded-[34px] border border-white/90 bg-white shadow-[0_40px_120px_-50px_rgba(16,44,69,0.38)] lg:grid-cols-[1.02fr_0.98fr]">
          <section className="relative order-1 flex items-center justify-center bg-white px-6 py-10 sm:px-10 sm:py-14 lg:px-14 lg:py-16">
            <div className="pointer-events-none absolute inset-x-12 top-0 h-1 rounded-full bg-gradient-to-l from-[#d52242] via-[#1596d4] to-transparent" aria-hidden />
            <div className="relative w-full max-w-[440px]">
              <div className="mb-7 flex items-center justify-between gap-3 lg:hidden">
                <Logo />
                <Link
                  href="/"
                  className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-3 py-1.5 text-[10px] font-bold text-slate-500"
                >
                  {ar ? 'الرئيسية' : 'Home'}
                  <ArrowLeft className="h-3 w-3 rtl:rotate-180" />
                </Link>
              </div>

              <LoginForm locale={locale} next={next ?? fallback} />

              <p className="mt-7 flex items-center justify-center gap-2 text-[9px] text-slate-400">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
                {ar
                  ? 'لا يصل أي مستخدم إلى بيانات المريض دون صلاحية.'
                  : 'Patient records remain restricted to authorized users.'}
              </p>
            </div>
          </section>

          <aside className="relative order-2 hidden overflow-hidden bg-gradient-to-br from-[#102b40] via-[#0b2932] to-[#123d50] px-7 py-8 text-white sm:px-10 sm:py-10 lg:flex lg:flex-col lg:justify-between lg:px-12 lg:py-12">
            <div
              className="pointer-events-none absolute -end-28 -top-24 h-80 w-80 rounded-full bg-[#e52a48]/25 blur-3xl"
              aria-hidden
            />
            <div
              className="pointer-events-none absolute -bottom-28 -start-24 h-80 w-80 rounded-full bg-[#168ed0]/25 blur-3xl"
              aria-hidden
            />
            <div
              className="pointer-events-none absolute end-10 top-24 h-56 w-56 rounded-full border border-white/[0.08]"
              aria-hidden
            />
            <div
              className="pointer-events-none absolute end-20 top-[8.5rem] h-36 w-36 rounded-full border border-white/[0.08]"
              aria-hidden
            />

            <div className="relative flex items-center justify-between gap-4">
              <Logo inverted />
              <Link
                href="/"
                className="hidden items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3.5 py-2 text-[10px] font-semibold text-blue-100/80 transition hover:bg-white/10 hover:text-white lg:inline-flex"
              >
                {ar ? 'العودة للرئيسية' : 'Back home'}
                <ArrowLeft className="h-3 w-3 rtl:rotate-180" />
              </Link>
            </div>

            <div className="relative mt-14 max-w-md lg:mt-8">
              <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.07] px-3 py-1.5 text-[9px] font-bold tracking-[0.12em] text-blue-100/80">
                <HeartPulse className="h-3.5 w-3.5 text-[#ff6076]" />
                {ar ? 'رعاية صحية مترابطة' : 'CONNECTED HEALTHCARE'}
              </span>
              <h2 className="mt-5 max-w-lg text-[32px] font-semibold leading-[1.35] tracking-tight sm:text-[38px]">
                {ar ? <>موعدك وسجلك الصحي،<br /><span className="text-[#ff7183]">في مكان واحد.</span></> : <>Your care journey,<br /><span className="text-[#ff7183]">in one place.</span></>}
              </h2>
              <p className="mt-4 max-w-md text-[12px] leading-7 text-blue-100/70">
                {ar
                  ? 'من اختيار الطبيب وموقع عمله، إلى تأكيد الموعد ومتابعة ملفك — تبدأ رحلتك بخطوات واضحة وآمنة.'
                  : 'Choose a doctor and location, confirm your appointment, and keep your care details together.'}
              </p>

              <div className="relative mt-8 max-w-md overflow-hidden rounded-[26px] border border-white/[0.12] bg-white/[0.07] p-5 shadow-[0_24px_70px_-42px_rgba(0,0,0,0.8)] backdrop-blur-sm">
                <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-l from-transparent via-[#fb536e]/80 to-[#168ed0]/70" aria-hidden />
                <div className="flex items-center justify-between gap-3">
                  <p className="text-[11px] font-bold text-white">{ar ? 'رحلة الحجز في نبض' : 'Booking with NABD'}</p>
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400/10 px-2 py-1 text-[8px] font-bold text-emerald-200"><ShieldCheck className="h-3 w-3" />{ar ? 'آمنة وواضحة' : 'Secure & clear'}</span>
                </div>
                <div className="mt-4 grid gap-2.5">
                {[
                  {
                    icon: CalendarCheck2,
                    title: ar ? 'اختر الطبيب وموقع العمل' : 'Choose a doctor and location',
                    body: ar ? 'عيادة أو مستشفى أو مركز طبي' : 'Clinic, hospital, or medical centre',
                  },
                  {
                    icon: Stethoscope,
                    title: ar ? 'حدد الخدمة والوقت' : 'Pick a service and time',
                    body: ar ? 'الأوقات متصلة بجدول الطبيب' : 'Availability follows the doctor’s schedule',
                  },
                  {
                    icon: ShieldCheck,
                    title: ar ? 'راجع التفاصيل وأكد' : 'Review details and confirm',
                    body: ar ? 'يُتحقق من الموعد قبل تثبيته' : 'The slot is checked before confirmation',
                  },
                ].map((item, index) => (
                  <div
                    key={item.title}
                    className="flex items-center gap-3 rounded-2xl border border-white/[0.07] bg-[#071e2b]/35 px-3 py-3"
                  >
                    <span className="relative grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-[#d42a46]/25 to-[#168ed0]/25 text-[#ff8494] ring-1 ring-white/10">
                      <item.icon className="h-4 w-4" />
                      <span className="absolute -start-1.5 -top-1.5 grid h-4 w-4 place-items-center rounded-full bg-white text-[8px] font-black text-navy-900">{index + 1}</span>
                    </span>
                    <span className="min-w-0"><span className="block text-[10px] font-bold text-white">{item.title}</span><span className="mt-1 block truncate text-[9px] text-blue-100/55">{item.body}</span></span>
                  </div>
                ))}
                </div>
              </div>
            </div>

            <div className="relative mt-8 flex items-center justify-between gap-3 border-t border-white/10 pt-5 text-[9px] text-blue-100/50 lg:mt-9">
              <span className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-[#f34b66]" />
                {ar ? 'جلسة خاصة مرتبطة بدورك' : 'A private session for your role'}
              </span>
              <span className="font-latin tracking-[0.22em]">NABD · 2026</span>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
