import { FileHeart, ShieldCheck, Stethoscope } from 'lucide-react';
import Link from 'next/link';
import { prisma, Prisma } from '@nabd/db';
import { formatDateInZone, writeAudit } from '@nabd/core';
import { getLocale } from '@/lib/i18n';
import { can, requireOrg } from '@/lib/portal';
import { OrganizationReferralActions } from '@/components/portal/referral-actions';
import { EmptyState, PageHeader, Panel } from '@/components/portal/ui';

const STATUS: Record<string, { ar: string; en: string }> = {
  SENT: { ar: 'بانتظار المراجعة', en: 'Needs review' },
  ACCEPTED: { ar: 'قيد المتابعة', en: 'In follow-up' },
  DECLINED: { ar: 'تعذر الاستقبال', en: 'Declined' },
  COMPLETED: { ar: 'اكتملت المتابعة', en: 'Completed' },
};

export default async function OrganizationReferralsPage({ searchParams }: { searchParams: Promise<{ page?: string | string[] }> }) {
  const locale = await getLocale();
  const ar = locale === 'ar';
  const { user, membership, organization } = await requireOrg('/org/referrals');
  if (!can(membership, 'clinical:read')) return <EmptyState icon={<ShieldCheck className="h-5 w-5" />} title={ar ? 'لا تملك صلاحية الإحالات الطبية' : 'You do not have permission to view referrals'} />;
  if (process.env.NABD_FEATURE_REFERRALS !== 'true') return <div className="space-y-5"><PageHeader title={ar ? 'الإحالات الطبية' : 'Medical referrals'} subtitle={ar ? 'الوصول يبدأ بعد موافقة المريض.' : 'Access begins only after patient approval.'} /><EmptyState icon={<ShieldCheck className="h-5 w-5" />} title={ar ? 'الميزة غير مفعّلة بعد' : 'Feature is not enabled yet'} body={ar ? 'تُفعّل الإحالات بعد تطبيق ترحيل قاعدة البيانات ومراجعة إعدادات بيئة التشغيل.' : 'Referrals can be enabled after the database migration is applied and runtime settings are reviewed.'} /></div>;

  const params = await searchParams;
  const requestedPage = Array.isArray(params.page) ? params.page[0] : params.page;
  const requested = Math.max(1, Number.parseInt(requestedPage || '1', 10) || 1);
  const pageSize = 25;
  const where: Prisma.MedicalReferralWhereInput = {
    destinationOrganizationId: organization.id,
    patientApprovedAt: { not: null },
    status: { in: ['SENT', 'ACCEPTED', 'COMPLETED'] },
  };
  const [total, openCount] = await Promise.all([
    prisma.medicalReferral.count({ where }),
    prisma.medicalReferral.count({ where: { ...where, status: 'SENT' } }),
  ]);
  const page = Math.min(requested, Math.max(1, Math.ceil(total / pageSize)));
  const referrals = await prisma.medicalReferral.findMany({
    where,
    orderBy: [{ priority: 'desc' }, { createdAt: 'asc' }],
    take: pageSize,
    skip: (page - 1) * pageSize,
    include: {
      patientProfile: { select: { user: { select: { name: true } } } },
      sourceOrganization: { select: { name: true } },
      sourceDoctor: { select: { user: { select: { name: true } } } },
      destinationDoctor: { select: { user: { select: { name: true } } } },
    },
  });

  if (referrals.length) await writeAudit({
    organizationId: organization.id,
    actorUserId: user.id,
    action: 'medical_referral.list_viewed',
    entity: 'MedicalReferral',
    metadata: { count: referrals.length, referralIds: referrals.map(({ id }) => id) },
  });

  return <div className="space-y-5">
    <PageHeader title={ar ? 'الإحالات الطبية' : 'Medical referrals'} subtitle={ar ? `${openCount} إحالة بانتظار المراجعة. لا تظهر هنا إلا الإحالات التي وافق المريض صراحة على مشاركتها.` : `${openCount} referrals need review. Only referrals explicitly approved by the patient appear here.`} />
    {referrals.length ? <div className="space-y-3">{referrals.map((referral) => {
      const encounter = referral.encounterSnapshot as unknown as { signedAt: string | null; chiefComplaint: string | null; assessment: string | null; plan: string | null; diagnoses: string[] };
      return <Panel key={referral.id}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="break-words text-sm font-extrabold text-navy-900">{referral.patientProfile.user.name}</h2>
          <p className="mt-1 flex flex-wrap items-center gap-x-2 text-[9px] text-slate-500"><span className="inline-flex items-center gap-1"><Stethoscope className="h-3 w-3" />{referral.specialty}</span><span>·</span>{referral.sourceOrganization.name} · {referral.sourceDoctor.user.name} · {formatDateInZone(referral.createdAt, organization.timezone, locale)}</p>
        </div>
        <span className={`rounded-full px-2.5 py-1 text-[9px] font-bold ${referral.priority === 'URGENT' ? 'bg-rose-50 text-rose-800' : 'bg-slate-100 text-slate-600'}`}>{referral.priority === 'URGENT' ? ar ? 'عاجلة' : 'Urgent' : ar ? 'اعتيادية' : 'Routine'}</span>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-y border-slate-100 py-2 text-[9px]">
        <span className="font-bold text-slate-600">{ar ? 'موافقة المريض' : 'Patient consent'}: <span className="text-emerald-700">{referral.patientApprovedAt ? formatDateInZone(referral.patientApprovedAt, organization.timezone, locale) : '—'}</span></span>
        <span className={`rounded-full px-2 py-1 font-bold ${referral.status === 'SENT' ? 'bg-amber-50 text-amber-800' : referral.status === 'COMPLETED' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>{STATUS[referral.status]?.[locale] ?? referral.status}</span>
      </div>

      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <div className="rounded-xl bg-slate-50 p-3"><p className="text-[8px] font-bold text-slate-400">{ar ? 'سبب الإحالة' : 'Reason for referral'}</p><p className="mt-1 whitespace-pre-wrap text-[10px] leading-5 text-slate-700">{referral.reason}</p></div>
        {referral.clinicalQuestion ? <div className="rounded-xl bg-slate-50 p-3"><p className="text-[8px] font-bold text-slate-400">{ar ? 'السؤال السريري' : 'Clinical question'}</p><p className="mt-1 whitespace-pre-wrap text-[10px] leading-5 text-slate-700">{referral.clinicalQuestion}</p></div> : null}
      </div>

      <details className="mt-2 rounded-xl border border-blue-100 bg-blue-50/40">
        <summary className="flex cursor-pointer list-none items-center gap-2 p-3 text-[9px] font-bold text-blue-900"><FileHeart className="h-3.5 w-3.5" />{ar ? 'الزيارة التي وافق المريض على مشاركتها' : 'Encounter shared with patient approval'}</summary>
        <div className="grid gap-2 border-t border-blue-100 p-3 sm:grid-cols-2">
          {[
            { label: ar ? 'تاريخ الزيارة' : 'Visit date', value: encounter.signedAt ? formatDateInZone(new Date(encounter.signedAt), organization.timezone, locale) : null },
            { label: ar ? 'الشكوى' : 'Complaint', value: encounter.chiefComplaint },
            { label: ar ? 'التشخيصات' : 'Diagnoses', value: encounter.diagnoses.join('، ') || null },
            { label: ar ? 'التقييم' : 'Assessment', value: encounter.assessment },
            { label: ar ? 'الخطة' : 'Plan', value: encounter.plan },
          ].map((field) => field.value ? <div key={field.label} className="rounded-lg bg-white p-2.5"><p className="text-[8px] font-bold text-slate-400">{field.label}</p><p className="mt-1 whitespace-pre-wrap text-[9px] leading-5 text-navy-800">{field.value}</p></div> : null)}
        </div>
      </details>

      {referral.destinationDoctor ? <p className="mt-2 text-[9px] text-slate-500">{ar ? 'الطبيب المقصود' : 'Referred doctor'}: {referral.destinationDoctor.user.name}</p> : null}
      {referral.responseNote ? <div className="mt-2 rounded-xl border border-emerald-100 bg-emerald-50/50 p-3"><p className="text-[8px] font-bold text-emerald-800">{ar ? 'الرد المسجل' : 'Recorded response'}</p><p className="mt-1 whitespace-pre-wrap text-[10px] leading-5 text-emerald-950">{referral.responseNote}</p></div> : null}
      <OrganizationReferralActions referralId={referral.id} organizationId={organization.id} status={referral.status} locale={locale} />
    </Panel>;
    })}</div> : page === 1 ? <EmptyState icon={<FileHeart className="h-5 w-5" />} title={ar ? 'لا توجد إحالات موافق عليها' : 'No approved referrals'} body={ar ? 'لن تظهر أي بيانات هنا قبل موافقة المريض على مشاركة إحالة موجهة إلى مؤسستكم.' : 'No referral data is shown until a patient approves a referral addressed to your organization.'} /> : <EmptyState icon={<FileHeart className="h-5 w-5" />} title={ar ? 'هذه الصفحة غير موجودة' : 'Page not found'} />}
    {total > pageSize ? <nav aria-label={ar ? 'صفحات الإحالات' : 'Referral pages'} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-3 text-[9px]">
      <span className="text-slate-500">{ar ? `${total} إحالة · الصفحة ${page} من ${Math.ceil(total / pageSize)}` : `${total} referrals · page ${page} of ${Math.ceil(total / pageSize)}`}</span>
      <div className="flex gap-2">
        {page > 1 ? <Link href={`/org/referrals?page=${page - 1}`} className="rounded-lg border border-slate-200 px-3 py-2 font-bold text-navy-800">{ar ? 'السابق' : 'Previous'}</Link> : null}
        {page < Math.ceil(total / pageSize) ? <Link href={`/org/referrals?page=${page + 1}`} className="rounded-lg border border-slate-200 px-3 py-2 font-bold text-navy-800">{ar ? 'التالي' : 'Next'}</Link> : null}
      </div>
    </nav> : null}
  </div>;
}
