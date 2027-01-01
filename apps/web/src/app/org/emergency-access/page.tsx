import Link from 'next/link';
import { ShieldAlert, ShieldCheck, UserRound } from 'lucide-react';
import { prisma } from '@nabd/db';
import { formatDateInZone } from '@nabd/core';
import { getLocale } from '@/lib/i18n';
import { requireOrg } from '@/lib/portal';
import { EmergencyAccessReview } from '@/components/portal/emergency-access-review';
import { EmptyState, PageHeader, Panel, StatCard, StatusBadge } from '@/components/portal/ui';

export default async function OrgEmergencyAccessPage() {
  const locale = await getLocale();
  const ar = locale === 'ar';
  const { user, membership, organization } = await requireOrg('/org/emergency-access', 'emergency:review');

  const isReviewer =
    user.platformRole === 'SUPER_ADMIN' ||
    membership.roles.some((role) => role === 'ORG_OWNER' || role === 'ORG_ADMIN');

  if (!isReviewer) {
    return (
      <div className="space-y-5">
        <PageHeader title={ar ? 'مراجعة الوصول الطارئ' : 'Emergency access review'} />
        <Panel>
          <EmptyState
            icon={<ShieldAlert className="h-5 w-5" />}
            title={ar ? 'هذه الصفحة لمدير المؤسسة' : 'Organization administrators only'}
            body={ar
              ? 'مراجعة الوصول الطارئ متاحة لمالك المؤسسة أو مديرها فقط، حفاظًا على فصل الصلاحيات.'
              : 'Break-glass review is limited to the organization owner or administrator to preserve separation of duties.'}
          />
        </Panel>
      </div>
    );
  }

  const items = await prisma.emergencyAccess.findMany({
    where: { organizationId: organization.id },
    orderBy: { createdAt: 'desc' },
    take: 100,
    select: {
      id: true,
      reason: true,
      actorRole: true,
      status: true,
      createdAt: true,
      expiresAt: true,
      reviewedAt: true,
      reviewNote: true,
      actorUserId: true,
      actor: { select: { id: true, name: true, email: true } },
      reviewedBy: { select: { name: true } },
      organizationPatient: {
        select: {
          id: true,
          fileNumber: true,
          patientProfileId: true,
          patientProfile: { select: { user: { select: { name: true } } } },
        },
      },
    },
  });

  const now = Date.now();
  const pending = items.filter((item) => item.status === 'ACTIVE' && item.expiresAt.getTime() > now);
  const reviewed = items.filter((item) => item.status === 'REVIEWED');
  const expired = items.filter((item) => item.status === 'ACTIVE' && item.expiresAt.getTime() <= now);

  return (
    <div className="space-y-5">
      <PageHeader
        title={ar ? 'مراجعة الوصول الطارئ' : 'Emergency access review'}
        subtitle={ar
          ? 'سجل مستقل لكل فتح استثنائي للبيانات الحرجة. راجع السبب والتوقيت دون الاطلاع على المحتوى السريري.'
          : 'An independent log of every exceptional critical-data open. Review the reason and timing without viewing clinical content.'}
      />

      <div className="rounded-2xl border border-blue-100 bg-blue-50/60 p-3.5 text-[9px] leading-5 text-blue-900">
        <p className="flex items-center gap-1.5 font-bold"><ShieldCheck className="h-3.5 w-3.5" />{ar ? 'فصل الصلاحيات' : 'Separation of duties'}</p>
        <p className="mt-1">
          {ar
            ? 'لا تعرض هذه الصفحة محتوى الملف الطارئ. يمكن للمراجع رؤية المنفّذ والسبب والتوقيت فقط، ولا يمكنه مراجعة وصول سجّله بنفسه.'
            : 'This page does not show emergency clinical content. Reviewers see only the actor, reason, and timing, and cannot review an access they recorded themselves.'}
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard label={ar ? 'بانتظار المراجعة' : 'Awaiting review'} value={pending.length} tone="amber" icon={<ShieldAlert className="h-4 w-4" />} />
        <StatCard label={ar ? 'تمت مراجعتها' : 'Reviewed'} value={reviewed.length} tone="emerald" icon={<ShieldCheck className="h-4 w-4" />} />
        <StatCard label={ar ? 'منتهية دون مراجعة' : 'Expired unreviewed'} value={expired.length} tone="slate" />
      </div>

      <Panel title={ar ? `السجل (${items.length})` : `Log (${items.length})`}>
        {items.length ? (
          <div className="space-y-2">
            {items.map((item) => {
              const isExpired = item.status === 'ACTIVE' && item.expiresAt.getTime() <= now;
              const own = item.actorUserId === user.id;
              return (
                <div key={item.id} className="rounded-xl border border-slate-200 p-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex min-w-0 flex-1 items-start gap-2.5">
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-rose-50 text-rose-600"><UserRound className="h-4 w-4" /></span>
                      <div className="min-w-0">
                        <p className="text-[10px] font-extrabold text-navy-900">
                          {item.organizationPatient.patientProfile.user.name} · {item.organizationPatient.fileNumber}
                        </p>
                        <p className="mt-0.5 text-[9px] text-slate-500">
                          {item.actor.name} ({item.actorRole === 'DOCTOR' ? (ar ? 'طبيب' : 'Doctor') : item.actorRole === 'NURSE' ? (ar ? 'تمريض' : 'Nurse') : item.actorRole})
                          {' · '}
                          {formatDateInZone(item.createdAt, organization.timezone, locale)}
                        </p>
                        <p className="mt-1 rounded-lg bg-slate-50 px-2 py-1 text-[9px] leading-5 text-slate-600">{item.reason}</p>
                        {item.reviewNote ? <p className="mt-1 text-[9px] text-slate-500">{ar ? 'ملاحظة المراجعة' : 'Review note'}: {item.reviewNote}</p> : null}
                        {item.reviewedAt ? <p className="mt-0.5 text-[8px] text-slate-400">{ar ? 'راجعها' : 'Reviewed by'} {item.reviewedBy?.name ?? '—'} · {formatDateInZone(item.reviewedAt, organization.timezone, locale)}</p> : null}
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-1.5">
                      <StatusBadge status={item.status === 'REVIEWED' ? 'REVIEWED' : isExpired ? 'EXPIRED' : 'ACTIVE'} locale={locale} />
                      <p className="text-[8px] text-slate-400">{ar ? 'تنتهي' : 'Expires'} {formatDateInZone(item.expiresAt, organization.timezone, locale)}</p>
                      {item.status === 'ACTIVE' ? (
                        own ? (
                          <p className="text-[8px] font-semibold text-amber-700">{ar ? 'سجلته بنفسك — يلزم مراجع آخر' : 'Recorded by you — another reviewer required'}</p>
                        ) : (
                          <EmergencyAccessReview accessId={item.id} locale={locale} />
                        )
                      ) : null}
                    </div>
                  </div>
                  <div className="mt-2 flex justify-end">
                    <Link href={`/org/patients/${item.organizationPatient.patientProfileId}`} className="text-[8px] font-bold text-blue-600">
                      {ar ? 'فتح ملف المريض الاعتيادي' : 'Open normal patient file'}
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <EmptyState
            icon={<ShieldCheck className="h-5 w-5" />}
            title={ar ? 'لا عمليات وصول طارئ' : 'No emergency accesses'}
            body={ar ? 'سيظهر هنا كل فتح طارئ يسجله أطباء المؤسسة أو تمريضها.' : 'Every emergency open recorded by the organization’s doctors or nurses will appear here.'}
          />
        )}
      </Panel>
    </div>
  );
}
