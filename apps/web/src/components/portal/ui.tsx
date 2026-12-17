import type { ReactNode } from 'react';
import { cn } from '@nabd/ui-web';

export function PageHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-navy-900">{title}</h1>
        {subtitle ? <p className="mt-1 text-xs leading-6 text-slate-500">{subtitle}</p> : null}
      </div>
      {action}
    </div>
  );
}

const tones = {
  blue: 'bg-blue-50 text-blue-700',
  emerald: 'bg-emerald-50 text-emerald-700',
  amber: 'bg-amber-50 text-amber-700',
  rose: 'bg-rose-50 text-rose-700',
  slate: 'bg-slate-100 text-slate-700',
  violet: 'bg-violet-50 text-violet-700',
} as const;

export function StatCard({
  label,
  value,
  hint,
  tone = 'blue',
  icon,
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  tone?: keyof typeof tones;
  icon?: ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400 rtl:tracking-normal">{label}</p>
        {icon ? <span className={cn('grid h-8 w-8 place-items-center rounded-xl', tones[tone])}>{icon}</span> : null}
      </div>
      <p className="mt-2 text-2xl font-extrabold tabular-nums text-navy-900">{value}</p>
      {hint ? <p className="mt-1 text-[10px] leading-5 text-slate-400">{hint}</p> : null}
    </div>
  );
}

export function Panel({
  title,
  action,
  children,
  className,
}: {
  title?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn('rounded-2xl border border-slate-200 bg-white', className)}>
      {(title || action) && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3">
          {title ? <h2 className="text-xs font-bold text-navy-900">{title}</h2> : <span />}
          {action}
        </div>
      )}
      <div className="p-4">{children}</div>
    </section>
  );
}

export function EmptyState({
  title,
  body,
  icon,
  action,
}: {
  title: string;
  body?: string;
  icon?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-200 bg-slate-50/60 px-4 py-10 text-center">
      {icon ? <span className="grid h-10 w-10 place-items-center rounded-2xl bg-white text-slate-400 ring-1 ring-slate-200">{icon}</span> : null}
      <p className="text-xs font-bold text-navy-800">{title}</p>
      {body ? <p className="max-w-sm text-[10px] leading-5 text-slate-500">{body}</p> : null}
      {action}
    </div>
  );
}

const STATUS_LABELS: Record<string, { ar: string; en: string; tone: keyof typeof tones }> = {
  PENDING: { ar: 'قيد الانتظار', en: 'Pending', tone: 'amber' },
  CONFIRMED: { ar: 'مؤكد', en: 'Confirmed', tone: 'blue' },
  CHECKED_IN: { ar: 'تم الوصول', en: 'Checked in', tone: 'violet' },
  IN_PROGRESS: { ar: 'قيد الزيارة', en: 'In progress', tone: 'violet' },
  COMPLETED: { ar: 'مكتمل', en: 'Completed', tone: 'emerald' },
  CANCELLED: { ar: 'ملغي', en: 'Cancelled', tone: 'rose' },
  NO_SHOW: { ar: 'لم يحضر', en: 'No show', tone: 'rose' },
  RESCHEDULED: { ar: 'أعيدت جدولته', en: 'Rescheduled', tone: 'slate' },
  ACTIVE: { ar: 'نشط', en: 'Active', tone: 'emerald' },
  REVIEWED: { ar: 'تمت المراجعة', en: 'Reviewed', tone: 'blue' },
  REVOKED: { ar: 'مسحوب', en: 'Revoked', tone: 'rose' },
  EXPIRED: { ar: 'منتهي', en: 'Expired', tone: 'slate' },
  DRAFT: { ar: 'مسودة', en: 'Draft', tone: 'slate' },
  ISSUED: { ar: 'صادرة', en: 'Issued', tone: 'blue' },
  PARTIALLY_PAID: { ar: 'مدفوعة جزئيًا', en: 'Partially paid', tone: 'amber' },
  PAID: { ar: 'مدفوعة', en: 'Paid', tone: 'emerald' },
  VOID: { ar: 'ملغاة', en: 'Void', tone: 'slate' },
  REFUNDED: { ar: 'مستردة', en: 'Refunded', tone: 'violet' },
  SUBMITTED: { ar: 'مقدم', en: 'Submitted', tone: 'blue' },
  UNDER_REVIEW: { ar: 'قيد المراجعة', en: 'Under review', tone: 'amber' },
  ADDITIONAL_INFO_REQUIRED: { ar: 'مطلوب معلومات إضافية', en: 'Info required', tone: 'amber' },
  APPROVED: { ar: 'معتمد', en: 'Approved', tone: 'emerald' },
  REJECTED: { ar: 'مرفوض', en: 'Rejected', tone: 'rose' },
  SUSPENDED: { ar: 'موقوف', en: 'Suspended', tone: 'rose' },
  REQUESTED: { ar: 'طلب قيد المراجعة', en: 'Requested', tone: 'amber' },
  INVITED: { ar: 'دعوة بانتظار موافقتك', en: 'Invited', tone: 'blue' },
  PENDING_VERIFICATION: { ar: 'بانتظار استكمال الاعتماد', en: 'Pending verification', tone: 'amber' },
  ENDED: { ar: 'منتهي', en: 'Ended', tone: 'slate' },
  VERIFIED: { ar: 'موثق', en: 'Verified', tone: 'emerald' },
  SIGNED: { ar: 'موقعة', en: 'Signed', tone: 'emerald' },
  ORDERED: { ar: 'مطلوب', en: 'Ordered', tone: 'blue' },
  TRIALING: { ar: 'تجريبي', en: 'Trialing', tone: 'amber' },
  PAST_DUE: { ar: 'متأخر', en: 'Past due', tone: 'rose' },
  OPEN: { ar: 'مفتوحة', en: 'Open', tone: 'amber' },
  WAITING: { ar: 'بالانتظار', en: 'Waiting', tone: 'violet' },
  RESOLVED: { ar: 'محلولة', en: 'Resolved', tone: 'emerald' },
  CLOSED: { ar: 'مغلقة', en: 'Closed', tone: 'slate' },
};

export function statusLabel(status: string, locale: 'ar' | 'en') {
  return STATUS_LABELS[status]?.[locale] ?? status.replaceAll('_', ' ').toLowerCase();
}

export function StatusBadge({ status, locale }: { status: string; locale: 'ar' | 'en' }) {
  const tone = STATUS_LABELS[status]?.tone ?? 'slate';
  return (
    <span className={cn('inline-flex items-center rounded-full px-2 py-0.5 text-[9px] font-bold', tones[tone])}>
      {statusLabel(status, locale)}
    </span>
  );
}

export function InfoRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-slate-100 py-2 last:border-0">
      <span className="text-[10px] font-semibold text-slate-400">{label}</span>
      <span className="text-end text-[11px] font-semibold text-navy-800">{value}</span>
    </div>
  );
}
