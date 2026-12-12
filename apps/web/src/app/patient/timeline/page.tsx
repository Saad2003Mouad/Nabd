import Link from 'next/link';
import { Activity, ArrowLeft, ArrowRight, FileHeart, FlaskConical, Pill, ScanLine, Stethoscope } from 'lucide-react';
import { getPatientChart } from '@nabd/core';
import { formatDateInZone } from '@nabd/core';
import { getLocale } from '@/lib/i18n';
import { requirePatient } from '@/lib/portal';
import { EmptyState, PageHeader, Panel, StatusBadge } from '@/components/portal/ui';
import { PrintButton } from '@/components/portal/print-button';

type HealthEvent = {
  id: string;
  kind: 'visit' | 'prescription' | 'lab' | 'imaging';
  at: Date;
  organization: string;
  title: string;
  summary: string;
  status?: string;
};

export default async function PatientTimelinePage() {
  const locale = await getLocale();
  const ar = locale === 'ar';
  const { patientProfileId } = await requirePatient('/patient/timeline');
  const chart = await getPatientChart(patientProfileId);
  const events: HealthEvent[] = [
    ...chart.encounters.map((item) => ({ id: item.id, kind: 'visit' as const, at: item.signedAt ?? item.updatedAt, organization: item.organization.name, title: ar ? 'زيارة طبية' : 'Clinical visit', summary: [item.chiefComplaint, item.diagnoses.map((d) => d.description).join('، ')].filter(Boolean).join(' · ') || (ar ? 'زيارة موقعة' : 'Signed visit') })),
    ...chart.prescriptions.map((item) => ({ id: item.id, kind: 'prescription' as const, at: item.issuedAt ?? item.createdAt, organization: item.organization.name, title: ar ? 'وصفة طبية' : 'Prescription', summary: item.items.map((med) => [med.medicationName, med.dose, med.frequency].filter(Boolean).join(' · ')).join('، ') || (ar ? 'لا توجد تفاصيل للأدوية' : 'No medication details'), status: item.status })),
    ...chart.labs.map((item) => ({ id: item.id, kind: 'lab' as const, at: item.resultedAt ?? item.orderedAt, organization: item.organization.name, title: ar ? 'طلب / نتيجة مختبر' : 'Lab order / result', summary: item.results.map((result) => [result.testName, result.value, result.unit, result.flag].filter(Boolean).join(' ')).join(' · ') || (ar ? 'لم تُسجل نتيجة بعد' : 'No result recorded yet'), status: item.status })),
    ...chart.imaging.map((item) => ({ id: item.id, kind: 'imaging' as const, at: item.resultedAt ?? item.orderedAt, organization: item.organization.name, title: ar ? 'طلب / تقرير أشعة' : 'Imaging order / report', summary: item.results.map((result) => result.impression || result.findings).filter(Boolean).join(' · ') || [item.modality, item.bodyPart].filter(Boolean).join(' · '), status: item.status })),
  ].sort((a, b) => b.at.getTime() - a.at.getTime());
  const Back = ar ? ArrowRight : ArrowLeft;

  return <div className="print-root space-y-5">
    <PageHeader title={ar ? 'الخط الزمني الصحي' : 'Health timeline'} subtitle={ar ? 'رحلة سجلك الصحي عبر الزيارات والوصفات والفحوص المسجلة في المؤسسات.' : 'A chronological view of visits, prescriptions, and tests recorded by your care providers.'} action={<div className="no-print flex flex-wrap gap-2"><PrintButton locale={locale} /><Link href="/patient/records" className="inline-flex h-9 items-center gap-2 rounded-xl border border-slate-200 px-3 text-[10px] font-bold text-navy-800"><Back className="h-3.5 w-3.5" />{ar ? 'السجل الصحي' : 'Health record'}</Link></div>} />
    {events.length ? <Panel>
      <ol className="relative space-y-0 before:absolute before:bottom-4 before:start-[15px] before:top-4 before:w-px before:bg-slate-200 sm:before:start-[17px]">
        {events.map((event) => {
          const Icon = event.kind === 'visit' ? Stethoscope : event.kind === 'prescription' ? Pill : event.kind === 'lab' ? FlaskConical : ScanLine;
          const tone = event.kind === 'visit' ? 'bg-emerald-50 text-emerald-700' : event.kind === 'prescription' ? 'bg-violet-50 text-violet-700' : event.kind === 'lab' ? 'bg-blue-50 text-blue-700' : 'bg-amber-50 text-amber-700';
          return <li key={`${event.kind}-${event.id}`} className="relative grid grid-cols-[32px_minmax(0,1fr)] gap-3 py-3 first:pt-0 last:pb-0 sm:grid-cols-[36px_minmax(0,1fr)] sm:gap-4">
            <span className={`z-10 grid h-8 w-8 place-items-center rounded-full ring-4 ring-white sm:h-9 sm:w-9 ${tone}`}><Icon className="h-4 w-4" /></span>
            <article className="min-w-0 rounded-xl border border-slate-100 p-3 sm:p-4">
              <div className="flex flex-wrap items-start justify-between gap-2"><div className="min-w-0"><h2 className="text-[11px] font-bold text-navy-900">{event.title}</h2><p className="mt-1 break-words text-[9px] text-slate-500">{event.organization}</p></div>{event.status ? <StatusBadge status={event.status} locale={locale} /> : null}</div>
              <p className="mt-2 break-words text-[10px] leading-5 text-slate-700">{event.summary}</p>
              <time className="mt-2 block text-[9px] text-slate-400" dateTime={event.at.toISOString()}>{formatDateInZone(event.at, 'Asia/Aden', locale)}</time>
            </article>
          </li>;
        })}
      </ol>
      <p className="mt-4 border-t border-slate-100 pt-3 text-[9px] leading-5 text-slate-400">{ar ? 'يعرض هذا الخط الزمني البيانات المتاحة في ملفك. قد لا تظهر سجلات مؤسسة أخرى إلا بعد ربط ملفك ومشاركة البيانات وفق الموافقة.' : 'This timeline shows records available in your chart. Records from other providers may require linking your patient file and permission to share.'}</p>
    </Panel> : <EmptyState icon={<Activity className="h-5 w-5" />} title={ar ? 'لا توجد أحداث صحية بعد' : 'No health events yet'} body={ar ? 'ستظهر هنا الزيارات الموقعة والوصفات الصادرة وطلبات الفحوص.' : 'Signed visits, issued prescriptions, and test orders will appear here.'} action={<Link href="/patient/records" className="text-[10px] font-bold text-blue-700">{ar ? 'فتح السجل الصحي' : 'Open health record'}</Link>} />}
  </div>;
}
