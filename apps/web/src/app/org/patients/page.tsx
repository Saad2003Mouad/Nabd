import Link from 'next/link';
import { ChevronLeft, ChevronRight, Search, UserRound, Users } from 'lucide-react';
import { listOrganizationPatients } from '@nabd/core';
import { getLocale } from '@/lib/i18n';
import { requireOrg } from '@/lib/portal';
import { EmptyState, PageHeader, Panel, StatusBadge } from '@/components/portal/ui';

function age(dateOfBirth: Date | null) {
  if (!dateOfBirth) return '—';
  return String(Math.max(0, Math.floor((Date.now() - dateOfBirth.getTime()) / (365.25 * 24 * 60 * 60_000))));
}

export default async function OrgPatientsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const locale = await getLocale();
  const ar = locale === 'ar';
  const { organization } = await requireOrg('/org/patients');
  const params = await searchParams;
  const query = typeof params.q === 'string' ? params.q : '';
  const page = typeof params.page === 'string' ? Math.max(1, Number(params.page) || 1) : 1;

  const result = await listOrganizationPatients(organization.id, { q: query, page, pageSize: 20 });

  function href(nextPage: number) {
    const search = new URLSearchParams();
    if (query) search.set('q', query);
    search.set('page', String(nextPage));
    return `/org/patients?${search.toString()}`;
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title={ar ? 'ملفات المرضى' : 'Patient files'}
        subtitle={ar ? `${result.total} ملف في ${organization.name}. كل ملف مرتبط بالمؤسسة فقط.` : `${result.total} files at ${organization.name}. Each file is scoped to this organization only.`}
      />

      <Panel>
        <form action="/org/patients" className="flex flex-wrap items-center gap-2">
          <label className="relative min-w-[240px] flex-1">
            <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input name="q" defaultValue={query} placeholder={ar ? 'ابحث بالاسم أو رقم الملف أو الهاتف…' : 'Search by name, file number, or phone…'} className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 ps-9 pe-3 text-[11px] outline-none focus:border-blue-400 focus:bg-white" />
          </label>
          <button type="submit" className="h-10 rounded-xl bg-navy-900 px-4 text-[10px] font-bold text-white">{ar ? 'بحث' : 'Search'}</button>
          {query ? <Link href="/org/patients" className="text-[10px] font-bold text-blue-600">{ar ? 'مسح' : 'Clear'}</Link> : null}
        </form>
      </Panel>

      {result.items.length ? (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <table className="w-full text-start text-[10px]">
            <thead className="bg-slate-50 text-[9px] font-bold uppercase tracking-wide text-slate-400">
              <tr>
                <th className="px-4 py-2.5 text-start">{ar ? 'المريض' : 'Patient'}</th>
                <th className="px-3 py-2.5 text-start">{ar ? 'الملف' : 'File'}</th>
                <th className="hidden px-3 py-2.5 text-start sm:table-cell">{ar ? 'العمر' : 'Age'}</th>
                <th className="hidden px-3 py-2.5 text-start md:table-cell">{ar ? 'التواصل' : 'Contact'}</th>
                <th className="px-3 py-2.5 text-start">{ar ? 'الزيارات' : 'Visits'}</th>
                <th className="px-3 py-2.5 text-start">{ar ? 'الحالة' : 'Status'}</th>
                <th className="px-4 py-2.5" />
              </tr>
            </thead>
            <tbody>
              {result.items.map((item) => (
                <tr key={item.id} className="border-t border-slate-100 hover:bg-slate-50/50">
                  <td className="px-4 py-3">
                    <p className="font-bold text-navy-900">{item.patientProfile.user.name}</p>
                    <p className="mt-0.5 text-[8px] text-slate-400">{item.patientProfile.city ?? ''}</p>
                  </td>
                  <td className="px-3 py-3 font-mono text-[9px] text-slate-500">{item.fileNumber}</td>
                  <td className="hidden px-3 py-3 text-slate-500 sm:table-cell">{age(item.patientProfile.dateOfBirth)}</td>
                  <td className="hidden px-3 py-3 text-slate-500 md:table-cell">{item.patientProfile.user.phone ?? item.patientProfile.user.email}</td>
                  <td className="px-3 py-3 text-slate-500">{item._count.appointments} · {item._count.encounters}</td>
                  <td className="px-3 py-3"><StatusBadge status={item.status} locale={locale} /></td>
                  <td className="px-4 py-3 text-end">
                    <Link href={`/org/patients/${item.patientProfileId}`} className="inline-flex items-center gap-1 text-[9px] font-bold text-blue-600">{ar ? 'الملف' : 'Open'} <ChevronRight className="h-3 w-3 rtl:rotate-180" /></Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {result.pages > 1 ? (
            <div className="flex items-center justify-between border-t border-slate-100 px-4 py-2.5 text-[9px] text-slate-500">
              <span>{ar ? `صفحة ${result.page} من ${result.pages}` : `Page ${result.page} of ${result.pages}`}</span>
              <div className="flex gap-1">
                {page > 1 ? <Link href={href(page - 1)} className="inline-flex h-7 items-center gap-1 rounded-lg border border-slate-200 px-2 font-bold text-navy-800"><ChevronLeft className="h-3 w-3 rtl:rotate-180" />{ar ? 'السابق' : 'Previous'}</Link> : null}
                {page < result.pages ? <Link href={href(page + 1)} className="inline-flex h-7 items-center gap-1 rounded-lg border border-slate-200 px-2 font-bold text-navy-800">{ar ? 'التالي' : 'Next'}<ChevronRight className="h-3 w-3 rtl:rotate-180" /></Link> : null}
              </div>
            </div>
          ) : null}
        </div>
      ) : (
        <Panel><EmptyState icon={<Users className="h-5 w-5" />} title={ar ? 'لا ملفات مرضى' : 'No patient files'} body={ar ? 'تُنشأ ملفات المرضى تلقائيًا عند أول حجز أو زيارة.' : 'Patient files are created automatically on the first booking or visit.'} /></Panel>
      )}

      <div className="flex items-center gap-2 text-[9px] text-slate-400">
        <UserRound className="h-3 w-3" />
        {ar ? 'لا يمكن للمؤسسة رؤية ملفات المرضى لدى مؤسسات أخرى.' : 'An organization cannot see patient files held by other organizations.'}
      </div>
    </div>
  );
}
