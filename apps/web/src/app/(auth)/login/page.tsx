import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import {
  ArrowLeft,
  Building2,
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
    <div className="relative min-h-screen overflow-hidden bg-[#f2efe8]">
      <div
        className="pointer-events-none absolute -start-32 -top-40 h-[34rem] w-[34rem] rounded-full bg-coral-200/35 blur-3xl"
        aria-hidden
      />
      <div
        className="pointer-events-none absolute -bottom-56 end-0 h-[38rem] w-[38rem] rounded-full bg-navy-200/40 blur-3xl"
        aria-hidden
      />
      <div className="pointer-events-none absolute inset-0 nabd-dots opacity-40" aria-hidden />

      <div className="relative mx-auto flex min-h-screen max-w-[1240px] items-center px-4 py-5 sm:px-6 sm:py-8 lg:px-8 lg:py-10">
        <div className="grid w-full overflow-hidden rounded-[34px] border border-white/80 bg-white shadow-[0_40px_120px_-50px_rgba(16,44,69,0.55)] lg:grid-cols-[1.02fr_0.98fr]">
          <section className="relative order-1 flex items-center justify-center bg-white px-5 py-9 sm:px-10 sm:py-12 lg:px-14 lg:py-14">
            <div
              className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-sand-50/70 to-transparent"
              aria-hidden
            />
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

              <p className="mt-6 flex items-center justify-center gap-2 text-[9px] text-slate-400">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
                {ar
                  ? 'بيانات الدخول محمية، ولا يمكن الوصول إلى سجل أي مريض دون صلاحية.'
                  : 'Sign-in is protected, and no patient record is reachable without permission.'}
              </p>
            </div>
          </section>

          <aside className="relative order-2 hidden overflow-hidden bg-[#0b2930] px-6 py-8 text-white sm:px-10 sm:py-10 lg:flex lg:flex-col lg:justify-between lg:px-12 lg:py-12">
            <div className="pointer-events-none absolute inset-0 nabd-grid-dark opacity-40" aria-hidden />
            <div
              className="pointer-events-none absolute -end-24 -top-20 h-72 w-72 rounded-full bg-coral-500/20 blur-3xl"
              aria-hidden
            />
            <div
              className="pointer-events-none absolute -bottom-28 -start-20 h-80 w-80 rounded-full bg-navy-400/25 blur-3xl"
              aria-hidden
            />
            <div
              className="pointer-events-none absolute end-8 top-8 h-44 w-44 rounded-full border border-white/10"
              aria-hidden
            />
            <div
              className="pointer-events-none absolute end-16 top-16 h-28 w-28 rounded-full border border-white/10"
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

            <div className="relative mt-8 max-w-md lg:mt-0">
              <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-[9px] font-bold tracking-[0.18em] text-blue-100/70">
                <HeartPulse className="h-3.5 w-3.5 text-coral-300" />
                {ar ? 'نبض واحد لكل رحلة صحية' : 'ONE PULSE FOR EVERY CARE JOURNEY'}
              </span>
              <h2 className="mt-4 text-[28px] font-semibold leading-[1.3] tracking-tight sm:text-[34px] lg:text-[38px]">
                {ar ? (
                  <>
                    مساحتك الصحية،
                    <br />
                    <span className="text-coral-300">بكل تفاصيلها.</span>
                  </>
                ) : (
                  <>
                    Your health space,
                    <br />
                    <span className="text-coral-300">in every detail.</span>
                  </>
                )}
              </h2>
              <p className="mt-4 max-w-sm text-[12px] leading-7 text-blue-100/65">
                {ar
                  ? 'من حجز الموعد ومتابعة الدواء إلى سجل الطبيب وإدارة المؤسسة — كل شيء يبدأ من دخول واحد مرتبط بدورك.'
                  : 'From booking and medication follow-up to the clinician record and organization operations — it all starts with one role-aware sign-in.'}
              </p>

              <div className="mt-7 grid gap-2.5 sm:grid-cols-3 lg:mt-9 lg:grid-cols-1">
                {[
                  {
                    icon: CalendarCheck2,
                    title: ar ? 'بوابة المريض' : 'Patient portal',
                    body: ar ? 'مواعيدك، أدويتك، وسجلك الصحي' : 'Appointments, medications, and records',
                  },
                  {
                    icon: Stethoscope,
                    title: ar ? 'مساحة الطبيب' : 'Clinician space',
                    body: ar ? 'الطابور، الزيارات، والملاحظات السريرية' : 'Queue, encounters, and clinical notes',
                  },
                  {
                    icon: Building2,
                    title: ar ? 'إدارة المؤسسة' : 'Organization',
                    body: ar ? 'الفروع، الفريق، الخدمات، والتقارير' : 'Branches, team, services, and reports',
                  },
                ].map((item) => (
                  <div
                    key={item.title}
                    className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.055] p-3 backdrop-blur-sm"
                  >
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white/10 text-coral-200 ring-1 ring-white/10">
                      <item.icon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold text-white">{item.title}</p>
                      <p className="mt-0.5 truncate text-[9px] text-blue-100/55">{item.body}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="relative mt-8 flex flex-col gap-3 border-t border-white/10 pt-5 text-[9px] text-blue-100/45 lg:mt-0 lg:flex-row lg:items-center lg:justify-between">
              <span className="flex items-center gap-2">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-300" />
                {ar ? 'جلسة خاصة بكل حساب وصلاحياته' : 'A session scoped to each account and role'}
              </span>
              <span className="font-latin tracking-[0.22em] text-blue-100/30">NABD · 2026</span>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
