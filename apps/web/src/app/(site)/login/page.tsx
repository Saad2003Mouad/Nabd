import type { Metadata } from 'next';
import { ShieldCheck, HeartPulse, CalendarCheck2, Building2, Stethoscope } from 'lucide-react';
import { getLocale } from '@/lib/i18n';
import { LoginForm } from '@/components/auth/login-form';
import { Logo } from '@/components/brand/logo';

export const metadata: Metadata = { title: 'تسجيل الدخول' };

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
    requested && requested.startsWith('/') && !requested.startsWith('//') ? requested : undefined;
  const role = typeof params.role === 'string' ? params.role : undefined;
  const fallback = role === 'admin' ? '/admin' : role === 'doctor' ? '/doctor' : role === 'org' ? '/org' : role === 'patient' ? '/patient' : undefined;

  return (
    <div className="grid min-h-[calc(100vh-72px)] lg:grid-cols-2">
      <div className="flex items-center justify-center px-4 py-12">
          <LoginForm locale={locale} next={next ?? fallback} />
      </div>

      <div className="relative hidden overflow-hidden bg-[#102c32] p-12 text-white lg:flex lg:flex-col lg:justify-between xl:p-16">
        <div className="absolute inset-0 nabd-grid-dark opacity-35" aria-hidden />
        <div className="absolute -left-24 top-10 h-80 w-80 rounded-full bg-blue-500/15 blur-3xl" aria-hidden />
        <div className="absolute -right-16 bottom-0 h-72 w-72 rounded-full bg-coral-500/15 blur-3xl" aria-hidden />

        <div className="relative">
          <Logo inverted />
        </div>

        <div className="relative max-w-md">
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10 ring-1 ring-white/15">
            <HeartPulse className="h-6 w-6 text-blue-200" />
          </span>
          <h2 className="mt-5 text-3xl font-semibold leading-tight xl:text-4xl">
            {ar ? 'مدخل واحد. مساحة تناسب دورك.' : 'One sign-in. The right space for your role.'}
          </h2>
          <p className="mt-3 text-sm leading-8 text-blue-100/80">
            {locale === 'ar'
              ? 'بعد تسجيل الدخول، تنتقل إلى بوابة المريض أو الطبيب أو المؤسسة المرتبطة بحسابك.'
              : 'After sign-in, continue to the patient, doctor, or organization space linked to your account.'}
          </p>
          <ul className="mt-6 grid gap-2.5">
            {[
              { icon: CalendarCheck2, text: ar ? 'مساحة المريض ومواعيده' : 'Patient space and appointments' },
              { icon: Stethoscope, text: ar ? 'مساحة الطبيب' : 'Doctor workspace' },
              { icon: Building2, text: ar ? 'مساحة المؤسسة وفريقها' : 'Organization workspace and team' },
            ].map((item) => (
              <li key={item.text} className="flex items-start gap-2 text-xs text-blue-100/80">
                <item.icon className="mt-0.5 h-4 w-4 shrink-0 text-coral-200" /> {item.text}
              </li>
            ))}
          </ul>
        </div>

        <div className="relative flex items-center gap-2 text-[10px] text-blue-200/60">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-300" />
          {ar ? 'جلسة دخول خاصة بحسابك' : 'A sign-in session for your account'}
        </div>
      </div>
    </div>
  );
}
