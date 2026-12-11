import type { Metadata } from 'next';
import Link from 'next/link';
import { ShieldCheck, CheckCircle2, HeartPulse } from 'lucide-react';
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
  const params = await searchParams;
  const role = typeof params.role === 'string' ? params.role : undefined;

  return (
    <div className="grid min-h-[calc(100vh-72px)] lg:grid-cols-2">
      <div className="flex items-center justify-center px-4 py-12">
        <LoginForm locale={locale} initialRole={role} />
      </div>

      <div className="relative hidden overflow-hidden bg-navy-900 p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="absolute inset-0 nabd-dots opacity-10" aria-hidden />
        <div className="absolute -left-24 top-10 h-80 w-80 rounded-full bg-blue-500/20 blur-3xl" aria-hidden />
        <div className="absolute -right-16 bottom-0 h-72 w-72 rounded-full bg-red-500/10 blur-3xl" aria-hidden />

        <div className="relative">
          <Logo inverted />
        </div>

        <div className="relative max-w-md">
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10 ring-1 ring-white/15">
            <HeartPulse className="h-6 w-6 text-blue-200" />
          </span>
          <h2 className="mt-5 text-3xl font-extrabold leading-tight">
            {locale === 'ar' ? 'نبض واحد… لكل رحلة علاجك.' : 'One pulse for your entire care journey.'}
          </h2>
          <p className="mt-3 text-sm leading-8 text-blue-100/80">
            {locale === 'ar'
              ? 'مواعيدك، سجلك الطبي، نتائج التحاليل، وموافقاتك — في مساحة واحدة آمنة، عربية أولًا.'
              : 'Appointments, medical records, lab results, and consents — in one secure, Arabic-first space.'}
          </p>
          <ul className="mt-6 grid gap-2.5">
            {[
              locale === 'ar' ? 'جلسات آمنة وحماية من الوصول غير المصرح' : 'Secure sessions and unauthorized access protection',
              locale === 'ar' ? 'سجل تدقيق لكل إجراء حساس' : 'Audit trail for every sensitive action',
              locale === 'ar' ? 'أدوار منفصلة للمريض والطبيب والمؤسسة' : 'Separate patient, doctor, and organization roles',
            ].map((item) => (
              <li key={item} className="flex items-start gap-2 text-xs text-blue-100/80">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" /> {item}
              </li>
            ))}
          </ul>
        </div>

        <div className="relative flex items-center gap-2 text-[10px] text-blue-200/60">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-300" />
          {locale === 'ar' ? 'بيئة تجريبية — لا تُستخدم بيانات مرضى حقيقية' : 'Demo environment — no real patient data'}
        </div>
      </div>
    </div>
  );
}
