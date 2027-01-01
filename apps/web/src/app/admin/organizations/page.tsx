import { BadgeCheck, Building2 } from 'lucide-react';
import { prisma } from '@nabd/db';
import { hasPlatformPermission } from '@nabd/auth';
import { getLocale } from '@/lib/i18n';
import { requireAdmin } from '@/lib/portal';
import { AdminActions } from '@/components/portal/admin-action';
import { EmptyState, PageHeader, Panel, StatCard } from '@/components/portal/ui';

const statuses: Record<string, { ar: string; en: string }> = {
  DRAFT: { ar: 'مسودة', en: 'Draft' }, SUBMITTED: { ar: 'مقدم', en: 'Submitted' }, UNDER_REVIEW: { ar: 'قيد المراجعة', en: 'Under review' },
  ADDITIONAL_INFO_REQUIRED: { ar: 'معلومات مطلوبة', en: 'Info required' }, APPROVED: { ar: 'معتمد', en: 'Approved' }, REJECTED: { ar: 'مرفوض', en: 'Rejected' }, SUSPENDED: { ar: 'موقوف', en: 'Suspended' },
};

export default async function AdminOrganizationsPage() {
  const locale = await getLocale();
  const ar = locale === 'ar';
  const admin = await requireAdmin('/admin/organizations', 'organizations:review');
  const [organizations, total, approved, pending] = await Promise.all([
    prisma.organization.findMany({ orderBy: { createdAt: 'desc' }, take: 100, select: {
      id: true, name: true, slug: true, type: true, status: true, city: true, currency: true, createdAt: true,
      _count: { select: { branches: true, memberships: true, doctorOrganizations: true, patients: true } },
    } }),
    prisma.organization.count(),
    prisma.organization.count({ where: { status: 'APPROVED' } }),
    prisma.organization.count({ where: { status: { in: ['SUBMITTED', 'UNDER_REVIEW', 'ADDITIONAL_INFO_REQUIRED'] } } }),
  ]);
  const canReview = hasPlatformPermission(admin, 'organizations:review');

  return <div className="space-y-5">
    <PageHeader title={ar ? 'المؤسسات الصحية' : 'Healthcare organizations'} subtitle={ar ? 'بيانات المؤسسات وفروعها وعضوياتها المسجلة. إجراءات الاعتماد تُسجّل في سجل التدقيق.' : 'Recorded organizations, branches, and memberships. Verification actions are written to the audit trail.'} />
    <div className="grid gap-3 sm:grid-cols-3"><StatCard label={ar ? 'المؤسسات المسجلة' : 'Registered organizations'} value={total} tone="blue" icon={<Building2 className="h-4 w-4" />} /><StatCard label={ar ? 'معتمدة' : 'Approved'} value={approved} tone="emerald" icon={<BadgeCheck className="h-4 w-4" />} /><StatCard label={ar ? 'تحتاج مراجعة' : 'Needs review'} value={pending} tone="amber" /></div>
    <Panel>
      {organizations.length ? <div className="overflow-x-auto"><table className="w-full min-w-[900px] text-start text-[10px]"><thead className="border-b border-slate-100 text-[9px] text-slate-400"><tr><th className="px-2 py-3 text-start">{ar ? 'المؤسسة' : 'Organization'}</th><th className="px-2 py-3 text-start">{ar ? 'النوع والموقع' : 'Type and location'}</th><th className="px-2 py-3 text-start">{ar ? 'الفروع' : 'Branches'}</th><th className="px-2 py-3 text-start">{ar ? 'الطاقم الطبي' : 'Care team'}</th><th className="px-2 py-3 text-start">{ar ? 'المرضى المسجلون' : 'Registered patients'}</th><th className="px-2 py-3 text-start">{ar ? 'الحالة' : 'Status'}</th><th className="px-2 py-3" /></tr></thead>
        <tbody className="divide-y divide-slate-100">{organizations.map((organization) => {
          const status = statuses[organization.status] ?? statuses.DRAFT;
          const actions = [];
          if (['SUBMITTED', 'UNDER_REVIEW', 'ADDITIONAL_INFO_REQUIRED'].includes(organization.status)) {
            actions.push({ label: ar ? 'اعتماد' : 'Approve', labelEn: 'Approve', payload: { action: 'APPROVE' }, tone: 'approve' as const });
            actions.push({ label: ar ? 'رفض' : 'Reject', labelEn: 'Reject', payload: { action: 'REJECT' }, tone: 'reject' as const, promptNote: true, promptLabel: ar ? 'سبب الرفض (مطلوب)' : 'Reason for rejection (required)' });
          } else if (organization.status === 'APPROVED') actions.push({ label: ar ? 'إيقاف' : 'Suspend', labelEn: 'Suspend', payload: { action: 'SUSPEND' }, tone: 'reject' as const, confirm: ar ? 'إيقاف المؤسسة عن استقبال الحجوزات؟' : 'Suspend this organization and stop new bookings?' });
          else if (organization.status === 'SUSPENDED') actions.push({ label: ar ? 'إعادة التفعيل' : 'Reactivate', labelEn: 'Reactivate', payload: { action: 'REACTIVATE' }, tone: 'approve' as const });
          return <tr key={organization.id}><td className="px-2 py-3"><p className="font-bold text-navy-900">{organization.name}</p><p className="mt-1 text-[9px] text-slate-400" dir="ltr">{organization.slug}</p></td><td className="px-2 py-3 text-slate-600">{organization.type.replaceAll('_', ' ')}{organization.city ? ` · ${organization.city}` : ''}</td><td className="px-2 py-3 text-slate-600">{organization._count.branches}</td><td className="px-2 py-3 text-slate-600">{organization._count.doctorOrganizations} {ar ? 'طبيبًا مرتبطًا' : 'doctor links'} · {organization._count.memberships} {ar ? 'عضوًا' : 'members'}</td><td className="px-2 py-3 text-slate-600">{organization._count.patients}</td><td className="px-2 py-3"><span className="rounded-full bg-slate-100 px-2 py-1 text-[9px]">{ar ? status.ar : status.en}</span></td><td className="px-2 py-3">{canReview && actions.length ? <AdminActions locale={locale} endpoint={`/api/v1/admin/organizations/${organization.id}`} actions={actions} /> : null}</td></tr>;
        })}</tbody></table></div> : <EmptyState icon={<Building2 className="h-5 w-5" />} title={ar ? 'لا توجد مؤسسات مسجلة' : 'No organizations recorded'} body={ar ? 'ستظهر المؤسسات هنا بعد تسجيلها في المنصة.' : 'Organizations will appear here after registration.'} />}
    </Panel>
    {organizations.length === 100 ? <p className="text-[9px] text-slate-400">{ar ? 'يعرض أحدث 100 مؤسسة.' : 'Showing the latest 100 organizations.'}</p> : null}
  </div>;
}
