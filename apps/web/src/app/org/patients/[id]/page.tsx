import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  AlertTriangle,
  ArrowLeft,
  CalendarDays,
  FileHeart,
  FlaskConical,
  MapPin,
  Phone,
  Pill,
  ScanLine,
  Stethoscope,
} from 'lucide-react';
import { prisma } from '@nabd/db';
import { formatDateInZone, getPatientChart } from '@nabd/core';
import { getLocale } from '@/lib/i18n';
import { can, requireOrg } from '@/lib/portal';
import { EmptyState, InfoRow, PageHeader, Panel, StatusBadge } from '@/components/portal/ui';

export default async function OrgPatientChartPage({ params }: { params: Promise<{ id: string }> }) {
  const locale = await getLocale();
  const ar = locale === 'ar';
  const { user, membership, organization } = await requireOrg('/org/patients', 'patients:read');
  if (!can(membership, 'clinical:read')) notFound();
  const { id } = await params;

  const file = await prisma.organizationPatient.findFirst({
    where: { organizationId: organization.id, patientProfileId: id },
    include: {
      patientProfile: { include: { user: { select: { name: true, phone: true, email: true } } } },
    },
  });
  if (!file) notFound();

  const [chart, appointments] = await Promise.all([
    getPatientChart(id, organization.id, user.id),
    prisma.appointment.findMany({
      where: { organizationId: organization.id, organizationPatientId: file.id },
      orderBy: { startAt: 'desc' },
      take: 20,
      include: {
        doctorProfile: { include: { user: { select: { name: true } } } },
        service: { select: { name: true } },
        branch: { select: { name: true } },
      },
    }),
  ]);

  const age = file.patientProfile.dateOfBirth
    ? Math.max(0, Math.floor((Date.now() - file.patientProfile.dateOfBirth.getTime()) / (365.25 * 24 * 60 * 60_000)))
    : null;
  const sharedSources = chart.organizations.filter((item) => chart.sharedSourceIds.includes(item.organizationId));

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2 text-[10px] text-slate-400">
        <Link href="/org/patients" className="hover:text-navy-800">{ar ? 'ملفات المرضى' : 'Patient files'}</Link>
        <span>/</span>
        <span className="text-slate-600">{file.patientProfile.user.name}</span>
      </div>

      <PageHeader
        title={file.patientProfile.user.name}
        subtitle={`${file.fileNumber} · ${organization.name}${age !== null ? ` · ${age} ${ar ? 'سنة' : 'yrs'}` : ''}${file.patientProfile.bloodType ? ` · ${file.patientProfile.bloodType}` : ''}`}
        action={<StatusBadge status={file.status} locale={locale} />}
      />

      {sharedSources.length ? <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-[10px] leading-5 text-emerald-900">{ar ? `تعرض هذه الصفحة أيضًا بيانات سريرية سمح المريض بمشاركتها من: ${sharedSources.map((item) => item.organization.name).join('، ')}. كل وصول مسجل.` : `This page also includes clinical data the patient approved from: ${sharedSources.map((item) => item.organization.name).join(', ')}. Access is audited.`}</div> : null}

      <div className="grid gap-4 lg:grid-cols-[1.5fr_1fr]">
        <div className="space-y-4">
          <Panel title={ar ? 'الزيارات السريرية' : 'Clinical encounters'}>
            {chart.encounters.length ? (
              <div className="space-y-2">
                {chart.encounters.map((encounter) => (
                  <details key={encounter.id} className="rounded-xl border border-slate-200">
                    <summary className="flex cursor-pointer list-none items-center gap-2 p-3">
                      <span className="grid h-8 w-8 place-items-center rounded-lg bg-emerald-50 text-emerald-600"><Stethoscope className="h-4 w-4" /></span>
                      <div className="min-w-0 flex-1">
                        <p className="text-[11px] font-bold text-navy-900">{encounter.doctorProfile.user.name}</p>
                        <p className="text-[9px] text-slate-400">{encounter.signedAt ? formatDateInZone(encounter.signedAt, organization.timezone, locale) : ''}</p>
                      </div>
                      <StatusBadge status={encounter.status} locale={locale} />
                    </summary>
                    <div className="grid gap-2 border-t border-slate-100 p-3 text-[10px] sm:grid-cols-2">
                      {[
                        { label: ar ? 'الشكوى' : 'Complaint', value: encounter.chiefComplaint },
                        { label: ar ? 'التشخيص' : 'Diagnosis', value: encounter.diagnoses.map((item) => item.description).join(' · ') },
                        { label: ar ? 'التقييم' : 'Assessment', value: encounter.assessment },
                        { label: ar ? 'الخطة' : 'Plan', value: encounter.plan },
                      ].map((field) => field.value ? (
                        <div key={field.label} className="rounded-lg bg-slate-50 p-2.5">
                          <p className="text-[8px] font-bold text-slate-400">{field.label}</p>
                          <p className="mt-1 leading-5 text-navy-800">{field.value}</p>
                        </div>
                      ) : null)}
                    </div>
                  </details>
                ))}
              </div>
            ) : <EmptyState icon={<FileHeart className="h-5 w-5" />} title={ar ? 'لا زيارات موقعة' : 'No signed encounters'} />}
          </Panel>

          <div className="grid gap-4 sm:grid-cols-2">
            <Panel title={ar ? 'الوصفات' : 'Prescriptions'}>
              {chart.prescriptions.length ? chart.prescriptions.map((prescription) => (
                <div key={prescription.id} className="border-b border-slate-100 py-2 last:border-0">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[10px] font-bold text-navy-900">{prescription.organization.name}</p>
                    <StatusBadge status={prescription.status} locale={locale} />
                  </div>
                  <ul className="mt-1 space-y-0.5">
                    {prescription.items.map((item) => (
                      <li key={item.id} className="flex items-center gap-1 text-[9px] text-slate-500"><Pill className="h-2.5 w-2.5 text-violet-400" />{item.medicationName}{item.dose ? ` · ${item.dose}` : ''}</li>
                    ))}
                  </ul>
                </div>
              )) : <p className="py-3 text-center text-[10px] text-slate-400">{ar ? 'لا وصفات' : 'No prescriptions'}</p>}
            </Panel>
            <Panel title={ar ? 'المختبر والأشعة' : 'Labs & imaging'}>
              {chart.labs.map((lab) => (
                <div key={lab.id} className="flex items-center justify-between gap-2 border-b border-slate-100 py-2 text-[9px] last:border-0">
                  <span className="flex items-center gap-1 text-slate-600"><FlaskConical className="h-3 w-3 text-blue-500" />{lab.results[0]?.testName ?? (ar ? 'طلب مختبر' : 'Lab order')}</span>
                  <StatusBadge status={lab.status} locale={locale} />
                </div>
              ))}
              {chart.imaging.map((image) => (
                <div key={image.id} className="flex items-center justify-between gap-2 border-b border-slate-100 py-2 text-[9px] last:border-0">
                  <span className="flex items-center gap-1 text-slate-600"><ScanLine className="h-3 w-3 text-amber-500" />{image.modality} · {image.bodyPart}</span>
                  <StatusBadge status={image.status} locale={locale} />
                </div>
              ))}
              {!chart.labs.length && !chart.imaging.length ? <p className="py-3 text-center text-[10px] text-slate-400">{ar ? 'لا طلبات' : 'No orders'}</p> : null}
            </Panel>
          </div>
        </div>

        <div className="space-y-3">
          <Panel title={ar ? 'بيانات الملف' : 'File details'}>
            <InfoRow label={ar ? 'رقم الملف' : 'File number'} value={file.fileNumber} />
            <InfoRow label={ar ? 'الهاتف' : 'Phone'} value={file.patientProfile.user.phone ?? '—'} />
            <InfoRow label={ar ? 'البريد' : 'Email'} value={<span dir="ltr">{file.patientProfile.user.email}</span>} />
            <InfoRow label={ar ? 'المدينة' : 'City'} value={file.patientProfile.city ?? '—'} />
            <InfoRow label={ar ? 'فصيلة الدم' : 'Blood type'} value={file.patientProfile.bloodType ?? '—'} />
            <InfoRow label={ar ? 'أول زيارة' : 'First visit'} value={file.firstVisitAt ? formatDateInZone(file.firstVisitAt, organization.timezone, locale) : '—'} />
            <InfoRow label={ar ? 'آخر زيارة' : 'Last visit'} value={file.lastVisitAt ? formatDateInZone(file.lastVisitAt, organization.timezone, locale) : '—'} />
          </Panel>

          <Panel title={ar ? 'الحساسية والأمراض' : 'Allergies & conditions'}>
            {chart.allergies.map((item) => (
              <p key={item.id} className="mb-1.5 flex items-center gap-1.5 rounded-lg bg-rose-50 px-2 py-1.5 text-[9px] font-bold text-rose-700"><AlertTriangle className="h-3 w-3" />{item.substance}</p>
            ))}
            {chart.conditions.map((item) => (
              <p key={item.id} className="mb-1.5 rounded-lg bg-amber-50 px-2 py-1.5 text-[9px] font-bold text-amber-700">{item.name}</p>
            ))}
            {!chart.allergies.length && !chart.conditions.length ? <p className="py-3 text-center text-[10px] text-slate-400">{ar ? 'لا بيانات مسجلة' : 'Nothing recorded'}</p> : null}
          </Panel>

          <Panel title={ar ? 'المواعيد في المؤسسة' : 'Appointments here'}>
            {appointments.length ? (
              <div className="space-y-2">
                {appointments.map((item) => (
                  <div key={item.id} className="rounded-xl border border-slate-100 p-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[10px] font-bold text-navy-900">{formatDateInZone(item.startAt, organization.timezone, locale)}</p>
                      <StatusBadge status={item.status} locale={locale} />
                    </div>
                    <p className="mt-0.5 text-[9px] text-slate-500">{item.doctorProfile.user.name} · {item.service.name}</p>
                    <p className="text-[8px] text-slate-400">{item.branch.name}</p>
                  </div>
                ))}
              </div>
            ) : <p className="py-3 text-center text-[10px] text-slate-400">{ar ? 'لا مواعيد' : 'No appointments'}</p>}
          </Panel>
        </div>
      </div>

      <Link href="/org/patients" className="inline-flex items-center gap-1.5 text-[10px] font-bold text-blue-600">
        <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" /> {ar ? 'العودة إلى المرضى' : 'Back to patients'}
      </Link>
      <p className="flex items-center gap-1 text-[9px] text-slate-400"><MapPin className="h-3 w-3" />{organization.name}</p>
    </div>
  );
}
