'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertTriangle, CheckCircle2, ExternalLink, Globe2, Loader2, ShieldCheck } from 'lucide-react';
import { cn } from '@nabd/ui-web';
import type { Locale } from '@/lib/i18n';

export type PublishCheck = {
  key: string;
  labelAr: string;
  labelEn: string;
  done: boolean;
  hintAr: string;
  hintEn: string;
  href: string;
};

export function OrgPublishPanel({
  locale,
  slug,
  isPublished,
  publishedAt,
  organizationApproved,
  checks,
  canWrite,
}: {
  locale: Locale;
  slug: string;
  isPublished: boolean;
  publishedAt: string | null;
  organizationApproved: boolean;
  checks: PublishCheck[];
  canWrite: boolean;
}) {
  const router = useRouter();
  const ar = locale === 'ar';
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const allReady = checks.every((check) => check.done);

  async function toggle() {
    if (!isPublished && !allReady) {
      setError(ar ? 'أكمل جميع شروط النشر أولًا.' : 'Complete all publishing requirements first.');
      return;
    }
    if (
      isPublished &&
      !window.confirm(
        ar
          ? 'إلغاء نشر صفحة المؤسسة؟ ستختفي المؤسسة وأطباؤها من البحث العام والحجز الجديد.'
          : 'Unpublish the organization page? The organization and its doctors will disappear from public search and new bookings.',
      )
    ) {
      return;
    }
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const response = await fetch('/api/v1/org/publish', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ isPublished: !isPublished }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(body?.error?.message || (ar ? 'تعذر تحديث حالة النشر.' : 'Could not update publishing status.'));
      setNotice(
        !isPublished
          ? ar
            ? 'تم نشر صفحة المؤسسة. أصبح الأطباء المرتبطون بخدمات مصرح بها وجداول معتمدة ظاهرين للحجز.'
            : 'Organization page published. Affiliated doctors with authorized services and approved schedules are now bookable.'
          : ar
            ? 'تم إلغاء نشر صفحة المؤسسة.'
            : 'Organization page unpublished.',
      );
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : ar ? 'تعذر تحديث حالة النشر.' : 'Could not update publishing status.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5">
      <div className="flex flex-wrap items-start gap-4">
        <span
          className={cn(
            'grid h-12 w-12 shrink-0 place-items-center rounded-2xl',
            isPublished ? 'bg-emerald-50 text-emerald-600' : 'bg-slate-100 text-slate-500',
          )}
        >
          <Globe2 className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-extrabold text-navy-900">{ar ? 'نشر صفحة المؤسسة' : 'Publish organization page'}</h2>
            <span
              className={cn(
                'rounded-full px-2 py-0.5 text-[8px] font-bold',
                isPublished ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600',
              )}
            >
              {isPublished ? (ar ? 'منشورة' : 'Published') : ar ? 'غير منشورة' : 'Not published'}
            </span>
          </div>
          <p className="mt-1 max-w-2xl text-[10px] leading-5 text-slate-500">
            {ar
              ? 'النشر لا يعني إنشاء خدمات أو جداول تلقائيًا. تُعرض فقط بيانات المؤسسة الحقيقية: الفروع النشطة، والخدمات القابلة للحجز، والأطباء الموثقين المرتبطين بخدمات مصرح بها وجداول معتمدة منكم.'
              : 'Publishing never invents services or schedules. Only real data is shown: active branches, bookable services, and verified affiliated doctors with authorized services and schedules you approved.'}
          </p>
          {isPublished && publishedAt ? (
            <p className="mt-1 text-[9px] text-slate-400">
              {ar ? 'نُشرت في ' : 'Published '}
              {new Intl.DateTimeFormat(ar ? 'ar-YE' : 'en-US', { dateStyle: 'medium', numberingSystem: 'latn' }).format(new Date(publishedAt))}
              {' · '}
              <Link href={`/organizations/${slug}`} className="inline-flex items-center gap-1 font-bold text-blue-700 hover:underline">
                {ar ? 'عرض الصفحة العامة' : 'View public page'}
                <ExternalLink className="h-2.5 w-2.5" />
              </Link>
            </p>
          ) : null}
        </div>
        {canWrite ? (
          <button
            type="button"
            onClick={() => void toggle()}
            disabled={busy || (!organizationApproved && !isPublished) || (!isPublished && !allReady)}
            className={cn(
              'inline-flex h-10 items-center gap-2 rounded-xl px-4 text-[11px] font-bold text-white transition disabled:opacity-40',
              isPublished ? 'bg-rose-600 hover:bg-rose-700' : 'bg-navy-900 hover:bg-blue-700',
            )}
          >
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Globe2 className="h-3.5 w-3.5" />}
            {isPublished ? (ar ? 'إلغاء النشر' : 'Unpublish') : ar ? 'نشر الصفحة' : 'Publish page'}
          </button>
        ) : null}
      </div>

      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        {checks.map((check) => (
          <div
            key={check.key}
            className={cn(
              'flex items-start gap-2 rounded-xl border px-3 py-2.5',
              check.done ? 'border-emerald-100 bg-emerald-50/50' : 'border-amber-100 bg-amber-50/50',
            )}
          >
            {check.done ? (
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
            ) : (
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
            )}
            <div className="min-w-0 flex-1">
              <p className={cn('text-[10px] font-bold', check.done ? 'text-navy-900' : 'text-amber-900')}>
                {ar ? check.labelAr : check.labelEn}
              </p>
              {!check.done ? (
                <p className="mt-0.5 text-[9px] leading-4 text-slate-500">
                  {ar ? check.hintAr : check.hintEn}{' '}
                  <Link href={check.href} className="font-bold text-blue-700 hover:underline">
                    {ar ? 'انتقل' : 'Open'}
                  </Link>
                </p>
              ) : null}
            </div>
          </div>
        ))}
      </div>

      {!organizationApproved ? (
        <p className="mt-3 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-[10px] leading-5 text-amber-900">
          <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          {ar
            ? 'النشر يتطلب اعتماد المؤسسة من منصة نبض أولًا. يمكن تجهيز الفروع والأقسام والخدمات والأطباء والجداول أثناء المراجعة.'
            : 'Publishing requires NABD platform approval first. You can still prepare branches, departments, services, doctors, and schedules while under review.'}
        </p>
      ) : null}
      {error ? <p role="alert" className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-[10px] text-rose-700">{error}</p> : null}
      {notice ? <p className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-[10px] leading-5 text-emerald-800">{notice}</p> : null}
    </section>
  );
}
