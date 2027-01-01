import Link from 'next/link';
import { ChevronLeft, ChevronRight, Search, UserRound, Users } from 'lucide-react';
import { listOrganizationPatients } from '@nabd/core';
import { getLocale } from '@/lib/i18n';
import { requireOrg } from '@/lib/portal';
import { EmptyState, PageHeader, Panel } from '@/components/portal/ui';
import { OrgPatientsTable, type OrgPatientRow } from '@/components/portal/org-patients-table';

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
  const { organization } = await requireOrg('/org/patients', 'patients:read');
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
            <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-600" />
            <input name="q" defaultValue={query} placeholder={ar ? 'ابحث بالاسم أو رقم الملف أو الهاتف…' : 'Search by name, file number, or phone…'} className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 ps-9 pe-3 text-[11px] outline-none focus:border-blue-400 focus:bg-white" />
          </label>
          <button type="submit" className="h-10 rounded-xl bg-navy-900 px-4 text-[10px] font-bold text-white">{ar ? 'بحث' : 'Search'}</button>
          {query ? <Link href="/org/patients" className="text-[10px] font-bold text-blue-700">{ar ? 'مسح' : 'Clear'}</Link> : null}
        </form>
      </Panel>

      {result.items.length ? (
        <div className="space-y-3">
          <OrgPatientsTable
            locale={locale}
            rows={result.items.map((item): OrgPatientRow => ({
              id: item.id,
              patientProfileId: item.patientProfileId,
              patientName: item.patientProfile.user.name,
              city: item.patientProfile.city ?? '',
              fileNumber: item.fileNumber,
              ageLabel: age(item.patientProfile.dateOfBirth),
              contact: item.patientProfile.user.phone ?? item.patientProfile.user.email,
              visitsLabel: `${item._count.appointments} · ${item._count.encounters}`,
              status: item.status,
            }))}
          />
          {result.pages > 1 ? (
            <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-[11px] text-slate-600">
              <span>{ar ? `صفحة ${result.page} من ${result.pages}` : `Page ${result.page} of ${result.pages}`}</span>
              <div className="flex gap-1">
                {page > 1 ? <Link href={href(page - 1)} className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 px-3 font-bold text-navy-900"><ChevronLeft className="h-3.5 w-3.5 rtl:rotate-180" />{ar ? 'السابق' : 'Previous'}</Link> : null}
                {page < result.pages ? <Link href={href(page + 1)} className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 px-3 font-bold text-navy-900">{ar ? 'التالي' : 'Next'}<ChevronRight className="h-3.5 w-3.5 rtl:rotate-180" /></Link> : null}
              </div>
            </div>
          ) : null}
        </div>
      ) : (
        <Panel><EmptyState icon={<Users className="h-5 w-5" />} title={ar ? 'لا ملفات مرضى' : 'No patient files'} body={ar ? 'تُنشأ ملفات المرضى تلقائيًا عند أول حجز أو زيارة.' : 'Patient files are created automatically on the first booking or visit.'} /></Panel>
      )}

      <div className="flex items-center gap-2 text-[9px] text-slate-600">
        <UserRound className="h-3 w-3" />
        {ar ? 'لا يمكن للمؤسسة رؤية ملفات المرضى لدى مؤسسات أخرى.' : 'An organization cannot see patient files held by other organizations.'}
      </div>
    </div>
  );
}
