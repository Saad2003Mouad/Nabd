import {
  AlertTriangle,
  BadgeCheck,
  Building2,
  CalendarDays,
  CheckCircle2,
  Clock4,
  FileCheck2,
  FileText,
  Landmark,
  ShieldCheck,
} from 'lucide-react';
import { prisma } from '@nabd/db';
import { formatDateInZone } from '@nabd/core';
import { getLocale } from '@/lib/i18n';
import { can, requireOrg } from '@/lib/portal';
import { EmptyState, InfoRow, PageHeader, Panel, StatCard } from '@/components/portal/ui';
import { OrgPublishPanel, type PublishCheck } from '@/components/portal/org-publish-panel';
import { SecureFileManager } from '@/components/portal/secure-file-manager';

const DOC_LABELS: Record<string, { ar: string; en: string }> = {
  COMMERCIAL_REGISTRATION: { ar: 'السجل التجاري', en: 'Commercial registration' },
  MEDICAL_LICENSE: { ar: 'ترخيص وزارة الصحة', en: 'Ministry of Health licence' },
  LIABILITY_INSURANCE: { ar: 'تأمين المسؤولية المهنية', en: 'Professional liability insurance' },
  LEASE: { ar: 'عقد إيجار الفرع', en: 'Branch lease' },
  DOCTOR_ROSTER: { ar: 'قائمة الأطباء', en: 'Doctor roster' },
  PRIVACY_POLICY: { ar: 'سياسة الخصوصية', en: 'Privacy policy' },
};

export default async function OrgVerificationPage() {
  const locale = await getLocale();
  const ar = locale === 'ar';
  const { organization, membership } = await requireOrg('/org/verification', 'settings:read');

  const [details, documents, audit, publishReadiness, approvedAvailability] = await Promise.all([
    prisma.organization.findUniqueOrThrow({
      where: { id: organization.id },
      select: {
        name: true,
        slug: true,
        legalName: true,
        type: true,
        city: true,
        status: true,
        licenseNumber: true,
        approvedAt: true,
        createdAt: true,
        email: true,
        isPublished: true,
        publishedAt: true,
      },
    }),
    prisma.verificationDocument.findMany({
      where: { organizationId: organization.id },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.auditLog.findMany({
      where: {
        organizationId: organization.id,
        OR: [
          { entity: 'Organization' },
          { entity: 'VerificationDocument' },
          { action: { startsWith: 'organization.' } },
          { action: { startsWith: 'verification.' } },
        ],
      },
      orderBy: { createdAt: 'desc' },
      take: 20,
      include: { actor: { select: { name: true } } },
    }),
    prisma.organization.findUniqueOrThrow({
      where: { id: organization.id },
      select: {
        branches: { where: { isActive: true }, select: { id: true } },
        services: { where: { isActive: true, isBookable: true }, select: { id: true } },
        doctorOrganizations: {
          where: {
            status: 'ACTIVE',
            authorizedServices: { some: { isActive: true, service: { isActive: true, isBookable: true } } },
          },
          select: { id: true },
        },
      },
    }),
    prisma.doctorAvailability.count({
      where: { organizationId: organization.id, isActive: true, isApproved: true },
    }),
  ]);

  const verified = documents.filter((document) => document.status === 'VERIFIED').length;
  const pending = documents.filter((document) => document.status === 'PENDING').length;
  const approved = details.status === 'APPROVED';

  const publishChecks: PublishCheck[] = [
    {
      key: 'approved',
      labelAr: 'اعتماد المؤسسة من منصة نبض',
      labelEn: 'Organization approved by NABD',
      done: approved,
      hintAr: 'بانتظار مراجعة فريق المنصة.',
      hintEn: 'Awaiting platform review.',
      href: '/org/verification',
    },
    {
      key: 'branch',
      labelAr: 'فرع نشط واحد على الأقل',
      labelEn: 'At least one active branch',
      done: publishReadiness.branches.length > 0,
      hintAr: 'أضف أو فعّل فرعًا من إدارة الفروع.',
      hintEn: 'Add or activate a branch from Branches.',
      href: '/org/branches',
    },
    {
      key: 'service',
      labelAr: 'خدمة نشطة قابلة للحجز',
      labelEn: 'Active bookable service',
      done: publishReadiness.services.length > 0,
      hintAr: 'أنشئ خدمة وفعّلها واجعلها قابلة للحجز.',
      hintEn: 'Create a service, activate it, and mark it bookable.',
      href: '/org/services',
    },
    {
      key: 'doctor',
      labelAr: 'طبيب مرتبط نشطًا بخدمة مصرح بها',
      labelEn: 'Actively affiliated doctor with an authorized service',
      done: publishReadiness.doctorOrganizations.length > 0,
      hintAr: 'ادعُ طبيبًا أو وافق على طلب، ثم حدد خدماته المصرح بها.',
      hintEn: 'Invite or approve a doctor, then assign authorized services.',
      href: '/org/affiliations',
    },
    {
      key: 'schedule',
      labelAr: 'جدول عمل معتمد من المؤسسة',
      labelEn: 'Organization-approved schedule window',
      done: approvedAvailability > 0,
      hintAr: 'اعتمد وقت عمل واحدًا على الأقل للطبيب في فرعه.',
      hintEn: 'Approve at least one availability window for a doctor at their branch.',
      href: '/org/availability',
    },
  ];

  const checklist = [
    { ar: 'السجل التجاري ساري', en: 'Valid commercial registration', done: details.legalName !== null },
    { ar: 'رقم ترخيص وزارة الصحة مسجل', en: 'Ministry licence recorded', done: Boolean(details.licenseNumber) },
    { ar: 'مستندات موثقة', en: 'Documents verified', done: verified > 0 },
    { ar: 'اعتماد المؤسسة من المنصة', en: 'Organization approved by platform', done: approved },
    { ar: 'لا مستندات معلقة', en: 'No pending documents', done: pending === 0 },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title={ar ? 'الاعتماد والامتثال' : 'Verification & compliance'}
        subtitle={ar ? 'حالة اعتماد المؤسسة والمستندات الحقيقية المسجلة لدى المنصة.' : 'Your organization’s verification status and the real documents recorded with the platform.'}
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label={ar ? 'حالة الاعتماد' : 'Verification'} value={approved ? (ar ? 'معتمد' : 'Approved') : (ar ? 'قيد المراجعة' : 'In review')} tone={approved ? 'emerald' : 'amber'} icon={<ShieldCheck className="h-4 w-4" />} />
        <StatCard label={ar ? 'مستندات موثقة' : 'Verified documents'} value={`${verified} / ${documents.length}`} tone="blue" icon={<FileCheck2 className="h-4 w-4" />} />
        <StatCard label={ar ? 'قيد المراجعة' : 'Pending review'} value={pending} tone={pending ? 'amber' : 'slate'} icon={<Clock4 className="h-4 w-4" />} />
        <StatCard label={ar ? 'سجل الاعتماد' : 'Verification events'} value={audit.length} tone="violet" icon={<CalendarDays className="h-4 w-4" />} />
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center gap-4">
          <span className={`grid h-14 w-14 place-items-center rounded-2xl ${approved ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-600'}`}>
            <BadgeCheck className="h-7 w-7" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="flex flex-wrap items-center gap-2 text-base font-extrabold text-navy-900">
              {details.name}
              <span className={`rounded-full px-2 py-0.5 text-[8px] font-bold ${approved ? 'bg-emerald-600 text-white' : 'bg-amber-100 text-amber-800'}`}>
                {approved ? 'NABD VERIFIED' : ar ? 'قيد المراجعة' : 'UNDER REVIEW'}
              </span>
            </p>
            <p className="mt-0.5 text-[10px] text-slate-500">
              {details.legalName ?? '—'} · {details.city ?? '—'} · {details.type.replaceAll('_', ' ')}
            </p>
            <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-[9px] text-slate-500">
              <span className="flex items-center gap-1"><Landmark className="h-3 w-3 text-emerald-500" />{details.licenseNumber ?? (ar ? 'لا رقم ترخيص' : 'No licence number')}</span>
              <span className="flex items-center gap-1"><CalendarDays className="h-3 w-3 text-emerald-500" />{details.approvedAt ? `${ar ? 'اعتُمدت' : 'Approved'} ${formatDateInZone(details.approvedAt, organization.timezone, locale)}` : ar ? 'لم تُعتمد بعد' : 'Not approved yet'}</span>
            </div>
          </div>
        </div>
      </div>

      {can(membership, 'settings:write') ? (
        <SecureFileManager
          locale={locale}
          endpoint="/api/v1/org/verification/documents"
          organizationId={organization.id}
          title={ar ? 'مستندات اعتماد المؤسسة' : 'Organization verification documents'}
          typeField="type"
          typeOptions={[
            { value: 'LICENSE', labelAr: 'الترخيص الصحي', labelEn: 'Health licence' },
            { value: 'REGISTRATION', labelAr: 'السجل التجاري', labelEn: 'Commercial registration' },
            { value: 'ADDRESS_PROOF', labelAr: 'إثبات العنوان', labelEn: 'Address proof' },
            { value: 'OTHER', labelAr: 'مستند آخر', labelEn: 'Other document' },
          ]}
        />
      ) : null}

      <OrgPublishPanel
        locale={locale}
        slug={details.slug}
        isPublished={details.isPublished}
        publishedAt={details.publishedAt ? details.publishedAt.toISOString() : null}
        organizationApproved={approved}
        checks={publishChecks}
        canWrite={can(membership, 'org:write')}
      />

      <div className="grid gap-4 lg:grid-cols-[1.35fr_0.65fr]">
        <div className="space-y-4">
          <Panel title={ar ? 'المستندات' : 'Documents'}>
            {documents.length ? (
              <div className="divide-y divide-slate-100">
                {documents.map((document) => (
                  <div key={document.id} className="flex flex-wrap items-center gap-3 py-3">
                    <span className={`grid h-9 w-9 place-items-center rounded-xl ${document.status === 'VERIFIED' ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-600'}`}>
                      {document.status === 'VERIFIED' ? <FileCheck2 className="h-4 w-4" /> : <Clock4 className="h-4 w-4" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] font-bold text-navy-900">{DOC_LABELS[document.type]?.[locale] ?? document.type.replaceAll('_', ' ')}</p>
                      <p className="text-[8px] text-slate-400">{formatDateInZone(document.createdAt, organization.timezone, locale)}{document.notes ? ` · ${document.notes}` : ''}</p>
                    </div>
                    {document.fileId ? <a href={`/api/v1/files/${document.fileId}`} target="_blank" rel="noopener noreferrer" className="text-[8px] font-bold text-blue-700">{ar ? 'تنزيل' : 'Download'}</a> : null}
                    <StatusPill status={document.status} locale={locale} />
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState icon={<FileText className="h-5 w-5" />} title={ar ? 'لا مستندات مسجلة' : 'No documents on file'} body={ar ? 'تظهر المستندات هنا عند تسجيلها من فريق الامتثال.' : 'Documents appear here once recorded by the compliance team.'} />
            )}
          </Panel>

          <Panel title={ar ? 'سجل الاعتماد' : 'Verification timeline'}>
            {audit.length ? (
              <div className="space-y-3">
                {audit.map((event, index) => (
                  <div key={event.id} className="flex gap-3">
                    <div className="flex flex-col items-center">
                      <span className={`mt-1 h-2.5 w-2.5 rounded-full border-2 ${index === 0 ? 'border-emerald-500 bg-emerald-500' : 'border-slate-300 bg-white'}`} />
                      {index < audit.length - 1 ? <span className="mt-1 w-px flex-1 bg-slate-100" /> : null}
                    </div>
                    <div className="flex-1 pb-1">
                      <div className="flex flex-wrap items-center justify-between gap-1">
                        <p className="text-[10px] font-bold text-navy-900">{event.action.replaceAll('_', ' ').replaceAll('.', ' · ')}</p>
                        <span className="text-[8px] text-slate-400">{formatDateInZone(event.createdAt, organization.timezone, locale)}</span>
                      </div>
                      <p className="text-[8px] text-slate-400">{event.actor?.name ?? (ar ? 'النظام' : 'System')} · {event.entity}</p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="py-4 text-center text-[10px] text-slate-400">{ar ? 'لا أحداث اعتماد بعد' : 'No verification events yet'}</p>
            )}
          </Panel>
        </div>

        <aside className="space-y-3">
          <Panel title={ar ? 'قائمة الامتثال' : 'Compliance checklist'}>
            <div className="space-y-1.5">
              {checklist.map((item) => (
                <div key={item.en} className="flex items-start gap-2 rounded-lg bg-slate-50 px-2.5 py-2">
                  {item.done ? <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" /> : <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />}
                  <span className={`text-[9px] leading-4 ${item.done ? 'text-slate-500' : 'font-semibold text-amber-700'}`}>{ar ? item.ar : item.en}</span>
                </div>
              ))}
            </div>
          </Panel>

          <Panel title={ar ? 'بيانات المؤسسة' : 'Organization details'}>
            <InfoRow label={ar ? 'الاسم القانوني' : 'Legal name'} value={details.legalName ?? '—'} />
            <InfoRow label={ar ? 'النوع' : 'Type'} value={details.type.replaceAll('_', ' ')} />
            <InfoRow label={ar ? 'المدينة' : 'City'} value={details.city ?? '—'} />
            <InfoRow label={ar ? 'البريد الرسمي' : 'Official email'} value={<span dir="ltr">{details.email ?? '—'}</span>} />
            <InfoRow label={ar ? 'تاريخ الإنشاء' : 'Created'} value={formatDateInZone(details.createdAt, organization.timezone, locale)} />
          </Panel>

          <div className="flex items-start gap-2 rounded-xl border border-blue-200 bg-blue-50/60 p-3 text-[9px] leading-5 text-blue-900">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            {ar ? 'اعتماد المؤسسة لا يعني اعتماد كل طبيب تلقائيًا. كل طبيب يمر بمراجعة ترخيص مستقلة.' : 'Organization verification does not automatically verify every doctor. Each doctor undergoes a separate licence review.'}
          </div>
          <p className="flex items-center justify-center gap-1 text-[8px] text-slate-400">
            <Building2 className="h-3 w-3" /> {ar ? 'بيانات مباشرة من قاعدة البيانات' : 'Live data from the database'}
          </p>
        </aside>
      </div>
    </div>
  );
}

function StatusPill({ status, locale }: { status: string; locale: 'ar' | 'en' }) {
  const verified = status === 'VERIFIED';
  return (
    <span className={`rounded-full px-2 py-0.5 text-[8px] font-bold ${verified ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
      {verified ? (locale === 'ar' ? 'موثق' : 'Verified') : locale === 'ar' ? 'قيد المراجعة' : 'In review'}
    </span>
  );
}
