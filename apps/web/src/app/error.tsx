'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { RefreshCw, ShieldAlert } from 'lucide-react';

/**
 * Route-level fallback for unexpected server errors (for example a temporary
 * database outage while reading the session). It deliberately offers a retry
 * instead of treating the visitor as signed out.
 */
export default function RouteError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    console.error('[app] route error', error);
  }, [error]);

  return (
    <div className="grid min-h-screen place-items-center bg-canvas px-5 py-10" dir="rtl">
      <div className="w-full max-w-md rounded-[28px] border border-slate-200 bg-white p-7 text-center shadow-[0_30px_90px_-50px_rgba(16,44,69,0.5)]">
        <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-amber-50 text-amber-600">
          <ShieldAlert className="h-5 w-5" />
        </span>
        <h1 className="mt-4 text-lg font-extrabold text-navy-900">تعذّر تحميل الصفحة مؤقتًا</h1>
        <p className="mt-2 text-[12px] leading-6 text-slate-500">
          تعذّر التحقق من الجلسة أو تحميل بيانات الصفحة. لم يتم إنهاء جلستك؛ جرّب مرة أخرى، وإذا تكرر الخطأ تواصل مع الدعم.
        </p>
        <p className="mt-1 text-[11px] leading-5 text-slate-400" dir="ltr">
          We could not verify your session or load this page. Your session was not ended; retry, or contact support if this keeps happening.
        </p>

        <div className="mt-5 grid gap-2 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => retry()}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-navy-900 px-4 text-[11px] font-bold text-white transition hover:bg-navy-800"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            إعادة المحاولة
          </button>
          <Link
            href="/"
            className="inline-flex h-10 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 text-[11px] font-bold text-navy-800 transition hover:bg-slate-50"
          >
            العودة للرئيسية
          </Link>
        </div>
      </div>
    </div>
  );
}
