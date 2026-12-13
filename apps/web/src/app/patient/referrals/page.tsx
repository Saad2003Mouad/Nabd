import { ArrowUpRight, Building2, FileHeart, ShieldCheck, Stethoscope } from 'lucide-react';
import Link from 'next/link';
import { prisma } from '@nabd/db';
import { formatDateInZone } from '@nabd/core';
import { getLocale } from '@/lib/i18n';
import { requirePatient } from '@/lib/portal';
import { PatientReferralActions } from '@/components/portal/referral-actions';
import { EmptyState, PageHeader, Panel } from '@/components/portal/ui';

const STATUS: Record<string, { ar: string; en: string }> = {
  AWAITING_PATIENT: { ar: 'بانتظار موافقتك', en: 'Awaiting your approval' },
  SENT: { ar: 'أُرسلت بموافقتك', en: 'Shared with your approval' },
  ACCEPTED: { ar: 'قُبلت للمتابعة', en: 'Accepted for follow-up' },
  DECLINED: { ar: 'لم تُقبل', en: 'Declined' },
  COMPLETED: { ar: 'اكتملت المتابعة', en: 'Follow-up complete' },
  CANCELLED: { ar: 'ألغيت', en: 'Cancelled' },
  WITHDRAWN: { ar: 'سحبت موافقتك', en: 'Consent withdrawn' },
};

export default async function PatientReferralsPage({ searchParams }: { searchParams: Promise<{ page?: string | string[] }> }) {
  const locale = await getLocale();
  const ar = locale === 'ar';
  const { patientProfileId } = await requirePatient('/patient/referrals');
  if (process.env.NABD_FEATURE_REFERRALS !== 'true') return <div className="space-y-5"><PageHeader title={ar ? 'الإحالات الطبية' : 'Medical referrals'} subtitle={ar ? 'تبادل آمن للمعلومات الطبية بعد موافقة المريض.' : 'Secure clinical referrals shared with patient approval.'} /><EmptyState icon={<ShieldCheck className="h-5 w-5" />} title={ar ? 'الميزة غير مفعّلة بعد' : 'Feature is not enabled yet'} body={ar ? 'تُفعّل الإحالات بعد تطبيق ترحيل قاعدة البيانات ومراجعة إعدادات بيئة التشغيل.' : 'Referrals can be enabled after the database migration is applied and runtime settings are reviewed.'} /></div>;
  const params = await searchParams;
  const requestedPage = Array.isArray(params.page) ? params.page[0] : params.page;
  const requested = Math.max(1, Number.parseInt(requestedPage || '1', 10) || 1);
  const pageSize = 25;
  const total = await prisma.medicalReferral.count({ where: { patientProfileId } });
  const page = Math.min(requested, Math.max(1, Math.ceil(total / pageSize)));
  const referrals = await prisma.medicalReferral.findMany({
    where: { patientProfileId },
    orderBy: { createdAt: 'desc' },
    take: pageSize,
    skip: (page - 1) * pageSize,
    include: {
      sourceOrganization: { select: { name: true } },
      sourceDoctor: { select: { user: { select: { name: true } } } },
      destinationOrganization: { select: { name: true, city: true } },
    },
  });

  return <div className="space-y-5">
    <PageHeader title={ar ? 'الإحالات الطبية' : 'Medical referrals'} subtitle={ar ? 'راجع المعلومات التي سيُسمح بمشاركتها مع كل جهة، ووافق أو ارفض. يمكنك سحب الموافقة بعد الإرسال.' : 'Review what will be shared with each care organization. Approve, decline, or withdraw your approval later.'} />
    {referrals.length ? <div className="space-y-3">{referrals.map((referral) => {
      const encounter = referral.encounterSnapshot as unknown as { signedAt: string | null; chiefComplaint: string | null; assessment: string | null; plan: string | null; diagnoses: string[] };
      return (
      <Panel key={referral.id}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="break-words text-sm font-extrabold text-navy-900">{referral.specialty}</h2>
            <p className="mt-1 flex flex-wrap items-center gap-x-2 text-[9px] text-slate-500"><span className="inline-flex items-center gap-1"><Building2 className="h-3 w-3" />{referral.sourceOrganization.name}</span><span>·</span><span className="inline-flex items-center gap-1"><Stethoscope className="h-3 w-3" />{referral.sourceDoctor.user.name}</span><span>·</span>{formatDateInZone(referral.createdAt, 'Asia/Aden', locale)}</p>
          </div>
          <span className={`rounded-full px-2.5 py-1 text-[9px] font-bold ${referral.status === 'AWAITING_PATIENT' ? 'bg-amber-50 text-amber-800' : referral.status === 'WITHDRAWN' || referral.status === 'DECLINED' ? 'bg-slate-100 text-slate-600' : 'bg-emerald-50 text-emerald-800'}`}>{STATUS[referral.status]?.[locale] ?? referral.status}</span>
        </div>

        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <div className="rounded-xl border border-slate-100 p-3"><p className="text-[8px] font-bold text-slate-400">{ar ? 'الجهة التي ستستقبل الإحالة' : 'Receiving organization'}</p><p className="mt-1 text-[10px] font-bold text-navy-800">{referral.destinationOrganization.name}{referral.destinationOrganization.city ? ` · ${referral.destinationOrganization.city}` : ''}</p></div>
          <div className="rounded-xl border border-slate-100 p-3"><p className="text-[8px] font-bold text-slate-400">{ar ? 'الأولوية' : 'Priority'}</p><p className={`mt-1 text-[10px] font-bold ${referral.priority === 'URGENT' ? 'text-rose-700' : 'text-navy-800'}`}>{referral.priority === 'URGENT' ? ar ? 'عاجلة' : 'Urgent' : ar ? 'اعتيادية' : 'Routine'}</p></div>
        </div>

        <div className="mt-2 rounded-xl bg-slate-50 p-3">
          <p className="text-[8px] font-bold text-slate-400">{ar ? 'سبب الإحالة' : 'Reason for referral'}</p>
          <p className="mt-1 whitespace-pre-wrap text-[10px] leading-5 text-slate-700">{referral.reason}</p>
          {referral.clinicalQuestion ? <><p className="mt-2 text-[8px] font-bold text-slate-400">{ar ? 'السؤال السريري' : 'Clinical question'}</p><p className="mt-1 whitespace-pre-wrap text-[10px] leading-5 text-slate-700">{referral.clinicalQuestion}</p></> : null}
        </div>

        <details className="mt-2 rounded-xl border border-blue-100 bg-blue-50/40">
          <summary className="flex cursor-pointer list-none items-center gap-2 p-3 text-[9px] font-bold text-blue-900"><FileHeart className="h-3.5 w-3.5" />{ar ? 'الزيارة الموقعة التي سيجري مشاركتها' : 'Signed encounter that will be shared'}<ArrowUpRight className="ms-auto h-3 w-3" /></summary>
          <div className="grid gap-2 border-t border-blue-100 p-3 sm:grid-cols-2">
            {[
              { label: ar ? 'تاريخ الزيارة' : 'Visit date', value: encounter.signedAt ? formatDateInZone(new Date(encounter.signedAt), 'Asia/Aden', locale) : null },
              { label: ar ? 'الشكوى' : 'Complaint', value: encounter.chiefComplaint },
              { label: ar ? 'التشخيصات' : 'Diagnoses', value: encounter.diagnoses.join('، ') || null },
              { label: ar ? 'التقييم' : 'Assessment', value: encounter.assessment },
              { label: ar ? 'الخطة' : 'Plan', value: encounter.plan },
            ].map((field) => field.value ? <div key={field.label} className="rounded-lg bg-white p-2.5"><p className="text-[8px] font-bold text-slate-400">{field.label}</p><p className="mt-1 whitespace-pre-wrap text-[9px] leading-5 text-navy-800">{field.value}</p></div> : null)}
          </div>
        </details>

        {referral.responseNote ? <div className="mt-2 rounded-xl border border-emerald-100 bg-emerald-50/50 p-3"><p className="text-[8px] font-bold text-emerald-800">{ar ? 'رد الجهة المستقبلة' : 'Receiving organization response'}</p><p className="mt-1 whitespace-pre-wrap text-[10px] leading-5 text-emerald-950">{referral.responseNote}</p></div> : null}

        {referral.status === 'AWAITING_PATIENT' ? <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-[9px] leading-5 text-amber-950"><ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" /><p>{ar ? 'لن تصل هذه التفاصيل إلى الجهة المستقبلة قبل موافقتك. عند الموافقة، ستشارك سبب الإحالة والسؤال السريري والزيارة المحددة أعلاه فقط.' : 'The receiving organization cannot see these details before you approve. Approval shares only the referral reason, clinical question, and encounter shown above.'}</p></div> : null}
        {referral.status === 'WITHDRAWN' ? <p className="mt-2 text-[9px] text-slate-500">{ar ? 'لا يمكن للجهة المستقبلة فتح الإحالة بعد سحب الموافقة.' : 'The receiving organization can no longer open this referral after consent was withdrawn.'}</p> : null}
        <PatientReferralActions referralId={referral.id} status={referral.status} locale={locale} />
      </Panel>
      );
    })}</div> : page === 1 ? <EmptyState icon={<FileHeart className="h-5 w-5" />} title={ar ? 'لا توجد إحالات بعد' : 'No referrals yet'} body={ar ? 'ستظهر هنا الإحالات التي ينشئها طبيبك لتراجعها وتتحكم في مشاركتها.' : 'Referrals from your doctor will appear here for your review and sharing control.'} /> : <EmptyState icon={<FileHeart className="h-5 w-5" />} title={ar ? 'هذه الصفحة غير موجودة' : 'Page not found'} />}
    {total > pageSize ? <nav aria-label={ar ? 'صفحات الإحالات' : 'Referral pages'} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-3 text-[9px]">
      <span className="text-slate-500">{ar ? `${total} إحالة · الصفحة ${page} من ${Math.ceil(total / pageSize)}` : `${total} referrals · page ${page} of ${Math.ceil(total / pageSize)}`}</span>
      <div className="flex gap-2">
        {page > 1 ? <Link href={`/patient/referrals?page=${page - 1}`} className="rounded-lg border border-slate-200 px-3 py-2 font-bold text-navy-800">{ar ? 'السابق' : 'Previous'}</Link> : null}
        {page < Math.ceil(total / pageSize) ? <Link href={`/patient/referrals?page=${page + 1}`} className="rounded-lg border border-slate-200 px-3 py-2 font-bold text-navy-800">{ar ? 'التالي' : 'Next'}</Link> : null}
      </div>
    </nav> : null}
  </div>;
}
