import Link from 'next/link';
import { BadgeCheck, Search, Stethoscope } from 'lucide-react';
import { prisma } from '@nabd/db';
import { hasPlatformPermission } from '@nabd/auth';
import { getLocale } from '@/lib/i18n';
import { requireAdmin } from '@/lib/portal';
import { AdminActions } from '@/components/portal/admin-action';
import { EmptyState, PageHeader, Panel, StatCard } from '@/components/portal/ui';

type SearchParams = Record<string, string | string[] | undefined>;
const statusLabel: Record<string, { ar: string; en: string }> = {
  DRAFT: { ar: 'مسودة', en: 'Draft' }, SUBMITTED: { ar: 'مقدم', en: 'Submitted' }, UNDER_REVIEW: { ar: 'قيد المراجعة', en: 'Under review' },
  VERIFIED: { ar: 'معتمد', en: 'Verified' }, REJECTED: { ar: 'مرفوض', en: 'Rejected' }, SUSPENDED: { ar: 'موقوف', en: 'Suspended' },
};
function first(value: string | string[] | undefined) { return Array.isArray(value) ? value[0] : value; }

export default async function AdminDoctorsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const locale = await getLocale();
  const ar = locale === 'ar';
  const admin = await requireAdmin('/admin/doctors', 'doctors:review');
  const params = await searchParams;
  const query = (first(params.q) ?? '').trim().slice(0, 100);
  const where = query ? { OR: [
    { user: { name: { contains: query, mode: 'insensitive' as const } } },
    { licenseNumber: { contains: query, mode: 'insensitive' as const } },
    { specialties: { has: query } },
  ] } : {};
  const [doctors, total, verified, pending] = await Promise.all([
    prisma.doctorProfile.findMany({ where, orderBy: { createdAt: 'desc' }, take: 100, select: {
      id: true, licenseNumber: true, verificationStatus: true, specialties: true, yearsOfExperience: true, createdAt: true,
      user: { select: { name: true, email: true } },
      organizations: { where: { status: 'ACTIVE' }, select: { organization: { select: { id: true, name: true } }, branch: { select: { name: true } } } },
      _count: { select: { appointments: true, verificationDocuments: true } },
    } }),
    prisma.doctorProfile.count(),
    prisma.doctorProfile.count({ where: { verificationStatus: 'VERIFIED' } }),
    prisma.doctorProfile.count({ where: { verificationStatus: { in: ['SUBMITTED', 'UNDER_REVIEW'] } } }),
  ]);
  const canReview = hasPlatformPermission(admin, 'doctors:review');

  return <div className="space-y-5">
    <PageHeader title={ar ? 'الأطباء' : 'Doctors'} subtitle={ar ? 'ملفات الأطباء وارتباطاتهم المهنية المسجلة عبر المؤسسات والفروع.' : 'Doctor profiles and their recorded affiliations across organizations and branches.'} action={<Link href="/admin/verification?tab=doctors" className="inline-flex h-9 items-center gap-2 rounded-xl bg-navy-900 px-3 text-[10px] font-bold text-white"><BadgeCheck className="h-3.5 w-3.5" />{ar ? 'طلبات الاعتماد' : 'Verification queue'}</Link>} />
    <div className="grid gap-3 sm:grid-cols-3"><StatCard label={ar ? 'إجمالي الملفات' : 'Total profiles'} value={total} tone="blue" icon={<Stethoscope className="h-4 w-4" />} /><StatCard label={ar ? 'معتمدون' : 'Verified'} value={verified} tone="emerald" icon={<BadgeCheck className="h-4 w-4" />} /><StatCard label={ar ? 'قيد المراجعة' : 'Pending review'} value={pending} tone="amber" /></div>
    <Panel>
      <form action="/admin/doctors" className="mb-4 flex gap-2"><label className="relative flex-1"><Search className="absolute start-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" /><input name="q" defaultValue={query} placeholder={ar ? 'ابحث بالاسم أو الترخيص أو التخصص' : 'Search by name, license, or specialty'} className="h-10 w-full rounded-xl border border-slate-200 ps-9 pe-3 text-[10px] outline-none focus:border-blue-400" /></label><button className="rounded-xl bg-navy-900 px-4 text-[10px] font-bold text-white">{ar ? 'بحث' : 'Search'}</button></form>
      {doctors.length ? <div className="overflow-x-auto"><table className="w-full min-w-[850px] text-start text-[10px]"><thead className="border-b border-slate-100 text-[9px] text-slate-400"><tr><th className="px-2 py-3 text-start">{ar ? 'الطبيب' : 'Doctor'}</th><th className="px-2 py-3 text-start">{ar ? 'الترخيص' : 'License'}</th><th className="px-2 py-3 text-start">{ar ? 'المؤسسات / الفروع' : 'Organizations / branches'}</th><th className="px-2 py-3 text-start">{ar ? 'الزيارات' : 'Appointments'}</th><th className="px-2 py-3 text-start">{ar ? 'الاعتماد' : 'Verification'}</th><th className="px-2 py-3" /></tr></thead>
        <tbody className="divide-y divide-slate-100">{doctors.map((doctor) => { const status = statusLabel[doctor.verificationStatus] ?? statusLabel.DRAFT; return <tr key={doctor.id}><td className="px-2 py-3"><p className="font-bold text-navy-900">{doctor.user.name}</p><p className="mt-1 text-[9px] text-slate-400">{doctor.user.email} · {doctor.specialties.join('، ') || (ar ? 'لا تخصص مسجل' : 'No specialty listed')}</p></td><td className="px-2 py-3 font-mono text-slate-600">{doctor.licenseNumber ?? '—'}</td><td className="max-w-[260px] px-2 py-3 text-slate-600">{doctor.organizations.length ? doctor.organizations.map((link) => <span key={link.organization.id} className="me-1 inline-block">{link.organization.name}{link.branch ? ` / ${link.branch.name}` : ''}</span>) : '—'}</td><td className="px-2 py-3 text-slate-600">{doctor._count.appointments}</td><td className="px-2 py-3"><span className="rounded-full bg-slate-100 px-2 py-1 text-[9px]">{ar ? status.ar : status.en}</span></td><td className="px-2 py-3">{canReview && ['SUBMITTED', 'UNDER_REVIEW'].includes(doctor.verificationStatus) ? <AdminActions locale={locale} endpoint={`/api/v1/admin/doctors/${doctor.id}`} actions={[{ label: ar ? 'اعتماد' : 'Approve', labelEn: 'Approve', payload: { action: 'APPROVE' }, tone: 'approve' }, { label: ar ? 'رفض' : 'Reject', labelEn: 'Reject', payload: { action: 'REJECT' }, tone: 'reject', promptNote: true, promptLabel: ar ? 'سبب الرفض (مطلوب)' : 'Reason for rejection (required)' }]} /> : null}</td></tr>; })}</tbody></table></div> : <EmptyState icon={<Stethoscope className="h-5 w-5" />} title={ar ? 'لا توجد ملفات أطباء' : 'No doctor profiles'} body={ar ? 'ستظهر الملفات هنا بعد تسجيلها في قاعدة البيانات.' : 'Profiles will appear here when recorded in the database.'} />}
    </Panel>
    {doctors.length === 100 ? <p className="text-[9px] text-slate-400">{ar ? 'يعرض أول 100 نتيجة.' : 'Showing the first 100 results.'}</p> : null}
  </div>;
}
