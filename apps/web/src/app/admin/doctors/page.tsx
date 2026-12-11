import Link from 'next/link';
import {
  Stethoscope, Search, Download, BadgeCheck, Clock, AlertTriangle, Star, Building2,
  ChevronRight, Users, FileText, Filter, ShieldCheck,
} from 'lucide-react';
import { getLocale } from '@/lib/i18n';
import { adminDoctors } from '@/lib/demo-data';
import { cn } from '@nabd/ui-web';

const doctors = [
  { id: 'd1', name: 'د. سارة العبسي', specialty: 'طب الأسرة', license: 'YE-MD-88421', orgs: 2, rating: 4.9, visits: 148, status: 'VERIFIED' },
  { id: 'd2', name: 'د. أحمد الحداد', specialty: 'القلب', license: 'YE-MD-77120', orgs: 1, rating: 4.8, visits: 61, status: 'VERIFIED' },
  { id: 'd3', name: 'د. مريم الشامي', specialty: 'الأطباء', license: 'YE-MD-91004', orgs: 1, rating: 4.9, visits: 104, status: 'VERIFIED' },
  { id: 'd4', name: 'د. نور القدسي', specialty: 'الصحة النفسية', license: 'YE-MD-90112', orgs: 1, rating: 4.9, visits: 57, status: 'UNDER_REVIEW' },
  { id: 'd5', name: 'د. خالد الصبري', specialty: 'الجراحة', license: 'YE-MD-65004', orgs: 1, rating: 4.7, visits: 81, status: 'INFO_REQUIRED' },
  { id: 'd6', name: 'د. يوسف الريمي', specialty: 'الباطنة', license: 'YE-MD-83320', orgs: 1, rating: 4.7, visits: 122, status: 'VERIFIED' },
  { id: 'd7', name: 'د. لينا المقطري', specialty: 'الجلدية', license: 'YE-MD-95510', orgs: 1, rating: 4.8, visits: 66, status: 'VERIFIED' },
  { id: 'd8', name: 'د. هدى الشرعبي', specialty: 'النساء والولادة', license: 'YE-MD-70218', orgs: 1, rating: 4.9, visits: 112, status: 'VERIFIED' },
];

const statusMeta = {
  VERIFIED: { ar: 'معتمد', en: 'Verified', tone: 'bg-emerald-50 text-emerald-700', icon: BadgeCheck },
  UNDER_REVIEW: { ar: 'قيد المراجعة', en: 'Under review', tone: 'bg-blue-50 text-blue-700', icon: Clock },
  INFO_REQUIRED: { ar: 'معلومات مطلوبة', en: 'Info required', tone: 'bg-amber-50 text-amber-700', icon: AlertTriangle },
} as const;

export default async function AdminDoctorsPage() {
  const locale = await getLocale();

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-navy-900">{locale === 'ar' ? 'الأطباء' : 'Doctors'}</h1>
          <p className="mt-1 text-xs text-slate-500">
            {locale === 'ar' ? 'هوية طبيب عالمية واحدة — كل ارتباط بمؤسسة يُدار بشكل مستقل.' : 'One global doctor identity — each organization affiliation is managed separately.'}
          </p>
        </div>
        <div className="flex gap-2">
          <button type="button" className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-navy-800"><Download className="h-4 w-4" /> {locale === 'ar' ? 'تصدير' : 'Export'}</button>
          <Link href="/admin/verification?tab=doctors" className="inline-flex h-10 items-center gap-2 rounded-xl bg-navy-800 px-4 text-xs font-bold text-white">
            <BadgeCheck className="h-4 w-4" /> {locale === 'ar' ? 'مراجعة الطلبات' : 'Review applications'} <span className="rounded-full bg-white/20 px-1.5 text-[8px]">{adminDoctors.length}</span>
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: locale === 'ar' ? 'إجمالي الأطباء' : 'Total doctors', value: '312', icon: Stethoscope, tone: 'bg-blue-50 text-blue-600' },
          { label: locale === 'ar' ? 'معتمدون' : 'Verified', value: '298', icon: BadgeCheck, tone: 'bg-emerald-50 text-emerald-600' },
          { label: locale === 'ar' ? 'قيد المراجعة' : 'In review', value: '14', icon: Clock, tone: 'bg-amber-50 text-amber-600' },
          { label: locale === 'ar' ? 'متوسط التقييم' : 'Avg. rating', value: '4.8', icon: Star, tone: 'bg-navy-800 text-white' },
        ].map((stat) => (
          <div key={stat.label} className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4">
            <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${stat.tone}`}><stat.icon className="h-4.5 w-4.5" /></span>
            <div><p className="text-lg font-extrabold text-navy-900">{stat.value}</p><p className="text-[9px] text-slate-400">{stat.label}</p></div>
          </div>
        ))}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 p-3">
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute start-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input placeholder={locale === 'ar' ? 'الاسم، الترخيص، أو التخصص…' : 'Name, license, or specialty…'} className="h-9 w-full rounded-xl bg-slate-50 ps-8 pe-3 text-[10px] outline-none focus:bg-white focus:ring-2 focus:ring-blue-500/10" />
          </div>
          <div className="flex gap-1">
            <span className="rounded-full bg-navy-800 px-3 py-1.5 text-[9px] font-bold text-white">{locale === 'ar' ? 'الكل' : 'All'}</span>
            <span className="rounded-full bg-slate-50 px-3 py-1.5 text-[9px] font-bold text-slate-500">{locale === 'ar' ? 'معتمد' : 'Verified'}</span>
            <span className="rounded-full bg-slate-50 px-3 py-1.5 text-[9px] font-bold text-slate-500">{locale === 'ar' ? 'قيد المراجعة' : 'In review'}</span>
          </div>
          <button type="button" className="ms-auto inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 px-3 text-[9px] font-bold text-slate-500"><Filter className="h-3.5 w-3.5" /> {locale === 'ar' ? 'فلاتر' : 'Filters'}</button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-start text-[11px]">
            <thead className="bg-slate-50/70 text-[8px] uppercase tracking-wide text-slate-400">
              <tr>
                <th className="px-4 py-2.5 text-start font-semibold">{locale === 'ar' ? 'الطبيب' : 'Doctor'}</th>
                <th className="px-4 py-2.5 text-start font-semibold">{locale === 'ar' ? 'الترخيص' : 'License'}</th>
                <th className="px-4 py-2.5 text-start font-semibold">{locale === 'ar' ? 'المؤسسات' : 'Organizations'}</th>
                <th className="px-4 py-2.5 text-start font-semibold">{locale === 'ar' ? 'التقييم' : 'Rating'}</th>
                <th className="px-4 py-2.5 text-start font-semibold">{locale === 'ar' ? 'الزيارات' : 'Visits'}</th>
                <th className="px-4 py-2.5 text-start font-semibold">{locale === 'ar' ? 'الحالة' : 'Status'}</th>
                <th className="px-4 py-2.5" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {doctors.map((doctor) => {
                const meta = statusMeta[doctor.status as keyof typeof statusMeta];
                return (
                  <tr key={doctor.id} className="transition hover:bg-slate-50/50">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-50 text-[10px] font-bold text-navy-800">{doctor.name.replace('د. ', '').charAt(0)}</span>
                        <div>
                          <p className="font-bold text-navy-900">{doctor.name}</p>
                          <p className="text-[8px] text-slate-400">{doctor.specialty}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-[9px] text-slate-500">{doctor.license}</td>
                    <td className="px-4 py-3"><span className="flex items-center gap-1 text-slate-500"><Building2 className="h-3 w-3" /> {doctor.orgs}</span></td>
                    <td className="px-4 py-3"><span className="flex items-center gap-1 text-amber-600"><Star className="h-3 w-3 fill-amber-400" /> {doctor.rating}</span></td>
                    <td className="px-4 py-3 text-slate-500">{doctor.visits}</td>
                    <td className="px-4 py-3">
                      <span className={cn('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[8px] font-bold', meta.tone)}>
                        <meta.icon className="h-2.5 w-2.5" /> {locale === 'ar' ? meta.ar : meta.en}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end">
                        <Link href="/admin/verification?tab=doctors" className="flex h-7 items-center gap-1 rounded-lg border border-slate-200 px-2 text-[8px] font-bold text-navy-800 hover:bg-slate-50">
                          {locale === 'ar' ? 'ملف' : 'View'} <ChevronRight className={cn('h-3 w-3', locale === 'ar' && 'rotate-180')} />
                        </Link>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <h2 className="flex items-center gap-1.5 text-xs font-bold text-navy-900"><ShieldCheck className="h-4 w-4 text-emerald-500" /> {locale === 'ar' ? 'التحقق من الترخيص' : 'License verification'}</h2>
          <p className="mt-1 text-[9px] leading-4 text-slate-400">{locale === 'ar' ? 'يُطابق رقم الترخيص مع سجل وزارة الصحة يدويًا في هذه المرحلة. لا يتم الاعتماد التلقائي.' : 'License numbers are matched against the Ministry of Health registry manually at this stage. No automatic approval.'}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <h2 className="flex items-center gap-1.5 text-xs font-bold text-navy-900"><Users className="h-4 w-4 text-blue-500" /> {locale === 'ar' ? 'الهوية العالمية' : 'Global identity'}</h2>
          <p className="mt-1 text-[9px] leading-4 text-slate-400">{locale === 'ar' ? 'الطبيب يملك حسابًا واحدًا، ويمكنه الانضمام لعدة مؤسسات بموافقتها. بيانات كل مؤسسة تبقى معزولة.' : 'A doctor has one account and can join multiple organizations with approval. Each organization’s data stays isolated.'}</p>
        </div>
      </div>

      <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-[9px] text-slate-400">
        <FileText className="h-3.5 w-3.5 text-blue-500" />
        {locale === 'ar' ? 'لعرض تفاصيل الترخيص والمستندات، استخدم طابور الاعتماد.' : 'To inspect license details and documents, use the verification queue.'}
        <Link href="/admin/verification?tab=doctors" className="ms-auto font-bold text-blue-600">{locale === 'ar' ? 'فتح الطابور' : 'Open queue'}</Link>
      </div>
    </div>
  );
}
