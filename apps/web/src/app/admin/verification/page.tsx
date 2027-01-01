import Link from 'next/link';
import {
  BadgeCheck,
  Building2,
  CheckCircle2,
  FileText,
  MapPin,
  Stethoscope,
  XCircle,
} from 'lucide-react';
import { prisma } from '@nabd/db';
import { formatDateInZone } from '@nabd/core';
import { hasPlatformPermission } from '@nabd/auth';
import { getLocale } from '@/lib/i18n';
import { requireAdmin } from '@/lib/portal';
import { AdminActions } from '@/components/portal/admin-action';
import { EmptyState, PageHeader, Panel, StatCard, StatusBadge } from '@/components/portal/ui';

export default async function AdminVerificationPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const locale = await getLocale();
  const ar = locale === 'ar';
  const admin = await requireAdmin('/admin/verification', ['organizations:review', 'doctors:review']);
  const params = await searchParams;
  const canReviewOrgs = hasPlatformPermission(admin, 'organizations:review');
  const canReviewDoctors = hasPlatformPermission(admin, 'doctors:review');
  const requestedTab = params.tab === 'doctors' ? 'doctors' : 'orgs';
  const tab = requestedTab === 'doctors' && !canReviewDoctors ? 'orgs' : requestedTab === 'orgs' && !canReviewOrgs ? 'doctors' : requestedTab;

  const [organizations, doctors, counts, decisions] = await Promise.all([
    canReviewOrgs
      ? prisma.organization.findMany({
          where: { status: { in: ['SUBMITTED', 'UNDER_REVIEW', 'ADDITIONAL_INFO_REQUIRED'] } },
          orderBy: { createdAt: 'asc' },
          include: {
            branches: { select: { name: true, city: true }, take: 1 },
            verificationDocuments: { orderBy: { createdAt: 'desc' } },
            _count: { select: { doctorOrganizations: true, memberships: true } },
          },
        })
      : Promise.resolve([]),
    canReviewDoctors
      ? prisma.doctorProfile.findMany({
          where: { verificationStatus: { in: ['SUBMITTED', 'UNDER_REVIEW'] } },
          orderBy: { createdAt: 'asc' },
          include: {
            user: { select: { name: true, email: true, phone: true } },
            verificationDocuments: { orderBy: { createdAt: 'desc' } },
            organizations: { include: { organization: { select: { name: true } } }, take: 3 },
          },
        })
      : Promise.resolve([]),
    Promise.all([
      canReviewOrgs ? prisma.organization.count() : Promise.resolve(0),
      canReviewDoctors ? prisma.doctorProfile.count() : Promise.resolve(0),
      prisma.verificationDocument.count({ where: { status: 'VERIFIED' } }),
      prisma.verificationDocument.count({ where: { status: 'PENDING' } }),
    ]),
    prisma.auditLog.findMany({
      where: {
        OR: [
          ...(canReviewOrgs ? [{ action: { startsWith: 'organization.' } }] : []),
          ...(canReviewDoctors ? [{ action: { startsWith: 'doctor.' } }] : []),
        ],
      },
      orderBy: { createdAt: 'desc' },
      take: 10,
      include: { actor: { select: { name: true } } },
    }),
  ]);

  const [organizationTotal, doctorTotal, verifiedDocs, pendingDocs] = counts;

  return (
    <div className="space-y-5">
      <PageHeader
        title={ar ? 'طابور الاعتماد' : 'Verification queue'}
        subtitle={ar ? 'مراجعة المؤسسات والأطباء باستخدام البيانات والمستندات المسجلة فعليًا.' : 'Review organizations and doctors using the data and documents actually on file.'}
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label={ar ? 'مؤسسات قيد المراجعة' : 'Organizations in queue'} value={organizations.length} hint={`${organizationTotal} ${ar ? 'إجمالي المؤسسات' : 'total organizations'}`} tone="amber" icon={<Building2 className="h-4 w-4" />} />
        <StatCard label={ar ? 'أطباء قيد المراجعة' : 'Doctors in queue'} value={doctors.length} hint={`${doctorTotal} ${ar ? 'إجمالي الأطباء' : 'total doctors'}`} tone="violet" icon={<Stethoscope className="h-4 w-4" />} />
        <StatCard label={ar ? 'مستندات موثقة' : 'Verified documents'} value={verifiedDocs} tone="emerald" icon={<CheckCircle2 className="h-4 w-4" />} />
        <StatCard label={ar ? 'مستندات معلقة' : 'Pending documents'} value={pendingDocs} tone={pendingDocs ? 'rose' : 'slate'} icon={<FileText className="h-4 w-4" />} />
      </div>

      <div className="flex flex-wrap gap-1.5 rounded-2xl border border-slate-200 bg-white p-1.5">
        {[
          ...(canReviewOrgs ? [{ key: 'orgs', ar: 'المؤسسات', en: 'Organizations', count: organizations.length }] : []),
          ...(canReviewDoctors ? [{ key: 'doctors', ar: 'الأطباء', en: 'Doctors', count: doctors.length }] : []),
        ].map((item) => (
          <Link
            key={item.key}
            href={`/admin/verification?tab=${item.key}`}
            className={`inline-flex h-8 items-center gap-1.5 rounded-xl px-3 text-[10px] font-bold ${tab === item.key ? 'bg-navy-900 text-white' : 'text-slate-500 hover:bg-slate-50'}`}
          >
            {ar ? item.ar : item.en}
            <span className={`rounded-full px-1.5 text-[8px] ${tab === item.key ? 'bg-white/20' : 'bg-slate-100'}`}>{item.count}</span>
          </Link>
        ))}
      </div>

      {tab === 'orgs' && canReviewOrgs ? (
        organizations.length ? (
          <div className="space-y-3">
            {organizations.map((organization) => (
              <Panel key={organization.id}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <span className="grid h-10 w-10 place-items-center rounded-xl bg-blue-50 text-blue-600"><Building2 className="h-5 w-5" /></span>
                    <div>
                      <p className="text-[12px] font-extrabold text-navy-900">{organization.name}</p>
                      <p className="mt-0.5 text-[9px] text-slate-500">{organization.legalName ?? '—'} · {organization.type.replaceAll('_', ' ')}</p>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-[8px] text-slate-400">
                        <span className="flex items-center gap-1"><MapPin className="h-2.5 w-2.5" />{organization.branches[0]?.city ?? organization.city ?? '—'}</span>
                        <span>{organization.licenseNumber ?? (ar ? 'لا رقم ترخيص' : 'No licence')}</span>
                        <span>{organization._count.memberships} {ar ? 'أعضاء' : 'members'} · {organization._count.doctorOrganizations} {ar ? 'أطباء' : 'doctors'}</span>
                        <span>{formatDateInZone(organization.createdAt, organization.timezone, locale)}</span>
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <StatusBadge status={organization.status} locale={locale} />
                    <AdminActions
                      locale={locale}
                      endpoint={`/api/v1/admin/organizations/${organization.id}`}
                      actions={[
                        { label: 'اعتماد', labelEn: 'Approve', payload: { action: 'APPROVE' }, tone: 'approve', confirm: ar ? 'اعتماد هذه المؤسسة؟ ستظهر خدماتها للمرضى.' : 'Approve this organization? Its services become visible to patients.', confirmEn: 'Approve this organization? Its services become visible to patients.' },
                        { label: 'رفض', labelEn: 'Reject', payload: { action: 'REJECT' }, tone: 'reject', promptNote: true, promptLabel: 'سبب الرفض', promptLabelEn: 'Rejection reason' },
                      ]}
                    />
                  </div>
                </div>

                {organization.verificationDocuments.length ? (
                  <div className="mt-3 space-y-1.5">
                    {organization.verificationDocuments.map((document) => (
                      <div key={document.id} className="flex flex-wrap items-center gap-2 rounded-lg bg-slate-50 px-2.5 py-1.5 text-[9px]">
                        <FileText className="h-3 w-3 text-slate-400" />
                        <span className="flex-1 font-semibold text-navy-800">{document.type.replaceAll('_', ' ')}</span>
                        {document.notes ? <span className="max-w-[50%] truncate text-slate-400">{document.notes}</span> : null}
                        <StatusBadge status={document.status} locale={locale} />
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="mt-3 rounded-lg bg-amber-50 px-2.5 py-1.5 text-[9px] text-amber-800">{ar ? 'لا مستندات مرفوعة لهذه المؤسسة.' : 'No documents uploaded for this organization.'}</p>
                )}
              </Panel>
            ))}
          </div>
        ) : (
          <Panel><EmptyState icon={<BadgeCheck className="h-5 w-5" />} title={ar ? 'لا مؤسسات في الطابور' : 'No organizations in the queue'} body={ar ? 'كل طلبات المؤسسات تمت مراجعتها.' : 'All organization applications have been reviewed.'} /></Panel>
        )
      ) : null}

      {tab === 'doctors' && canReviewDoctors ? (
        doctors.length ? (
          <div className="space-y-3">
            {doctors.map((doctor) => (
              <Panel key={doctor.id}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <span className="grid h-10 w-10 place-items-center rounded-xl bg-violet-50 text-violet-600"><Stethoscope className="h-5 w-5" /></span>
                    <div>
                      <p className="text-[12px] font-extrabold text-navy-900">{doctor.user.name}</p>
                      <p className="mt-0.5 text-[9px] text-slate-500">{doctor.specialties.join(' · ') || (ar ? 'لا تخصص' : 'No specialty')} · {doctor.yearsOfExperience} {ar ? 'سنة خبرة' : 'years'}</p>
                      <p className="mt-0.5 text-[8px] text-slate-400">
                        {doctor.licenseNumber ?? (ar ? 'لا رقم ترخيص' : 'No licence')} · {doctor.licenseCountry}
                        {doctor.organizations.length ? ` · ${doctor.organizations.map((item) => item.organization.name).join(' / ')}` : ''}
                      </p>
                      <p className="mt-0.5 text-[8px] text-slate-400" dir="ltr">{doctor.user.email}{doctor.user.phone ? ` · ${doctor.user.phone}` : ''}</p>
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <StatusBadge status={doctor.verificationStatus} locale={locale} />
                    <AdminActions
                      locale={locale}
                      endpoint={`/api/v1/admin/doctors/${doctor.id}`}
                      actions={[
                        { label: 'اعتماد', labelEn: 'Approve', payload: { action: 'APPROVE' }, tone: 'approve', confirm: ar ? 'اعتماد هذا الطبيب؟ سيظهر في الدليل العام.' : 'Approve this doctor? They will appear in the public directory.', confirmEn: 'Approve this doctor? They will appear in the public directory.' },
                        { label: 'رفض', labelEn: 'Reject', payload: { action: 'REJECT' }, tone: 'reject', promptNote: true, promptLabel: 'سبب الرفض', promptLabelEn: 'Rejection reason' },
                      ]}
                    />
                  </div>
                </div>

                {doctor.verificationDocuments.length ? (
                  <div className="mt-3 space-y-1.5">
                    {doctor.verificationDocuments.map((document) => (
                      <div key={document.id} className="flex flex-wrap items-center gap-2 rounded-lg bg-slate-50 px-2.5 py-1.5 text-[9px]">
                        <FileText className="h-3 w-3 text-slate-400" />
                        <span className="flex-1 font-semibold text-navy-800">{document.type.replaceAll('_', ' ')}</span>
                        {document.notes ? <span className="max-w-[50%] truncate text-slate-400">{document.notes}</span> : null}
                        <StatusBadge status={document.status} locale={locale} />
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="mt-3 rounded-lg bg-amber-50 px-2.5 py-1.5 text-[9px] text-amber-800">{ar ? 'لا مستندات مرفوعة لهذا الطبيب.' : 'No documents uploaded for this doctor.'}</p>
                )}
              </Panel>
            ))}
          </div>
        ) : (
          <Panel><EmptyState icon={<BadgeCheck className="h-5 w-5" />} title={ar ? 'لا أطباء في الطابور' : 'No doctors in the queue'} body={ar ? 'كل طلبات الأطباء تمت مراجعتها.' : 'All doctor applications have been reviewed.'} /></Panel>
        )
      ) : null}

      <Panel title={ar ? 'أحدث قرارات الاعتماد' : 'Latest verification decisions'}>
        {decisions.length ? (
          <div className="divide-y divide-slate-100">
            {decisions.map((decision) => (
              <div key={decision.id} className="flex flex-wrap items-center gap-2 py-2 text-[9px]">
                {decision.action.includes('reject') ? <XCircle className="h-3.5 w-3.5 text-rose-500" /> : <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />}
                <span className="font-bold text-navy-900">{decision.action.replaceAll('_', ' ').replaceAll('.', ' · ')}</span>
                <span className="text-slate-400">{decision.actor?.name ?? (ar ? 'النظام' : 'System')} · {decision.entity}</span>
                <span className="ms-auto text-[8px] text-slate-400">{formatDateInZone(decision.createdAt, 'Asia/Aden', locale)}</span>
              </div>
            ))}
          </div>
        ) : (
          <p className="py-3 text-center text-[10px] text-slate-400">{ar ? 'لا قرارات بعد' : 'No decisions yet'}</p>
        )}
      </Panel>

      <p className="flex items-center gap-1.5 text-[9px] text-slate-400">
        <FileText className="h-3 w-3" />
        {ar ? 'الاعتماد لا يرفع مستندات نيابة عن المؤسسة أو الطبيب. راجع المستندات المسجلة وملاحظاتها قبل القرار.' : 'Approval does not upload documents on behalf of the organization or doctor. Review the recorded documents and notes before deciding.'}
      </p>
    </div>
  );
}
