import Link from 'next/link';
import { ShieldAlert } from 'lucide-react';
import { getLocale } from '@/lib/i18n';

export default async function Forbidden() {
  const locale = await getLocale();
  const ar = locale === 'ar';
  return (
    <main className="flex min-h-[70vh] items-center justify-center px-4 py-16" dir={ar ? 'rtl' : 'ltr'}>
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-red-50 text-red-600">
          <ShieldAlert className="h-6 w-6" aria-hidden="true" />
        </div>
        <p className="mt-4 text-xs font-bold tracking-widest text-red-600">403</p>
        <h1 className="mt-2 text-xl font-bold text-navy-900">
          {ar ? 'لا تملك صلاحية الوصول إلى هذه الصفحة' : 'You do not have permission to access this page'}
        </h1>
        <p className="mt-2 text-sm leading-6 text-slate-500">
          {ar
            ? 'هذه الصفحة تتطلب صلاحية غير ممنوحة لدورك الحالي. يمكن لمالك المؤسسة أو مدير المنصة مراجعة الصلاحيات عند الحاجة.'
            : 'This page requires a permission that is not granted to your current role. Ask an organization owner or platform administrator to review your permissions if needed.'}
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/"
            className="rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-blue-700"
          >
            {ar ? 'العودة إلى الصفحة الرئيسية' : 'Return home'}
          </Link>
          <Link
            href="/login"
            className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-700 transition hover:bg-slate-50"
          >
            {ar ? 'تسجيل الدخول بحساب آخر' : 'Sign in with another account'}
          </Link>
        </div>
      </div>
    </main>
  );
}
