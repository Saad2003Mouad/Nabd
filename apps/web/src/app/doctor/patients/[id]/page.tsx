import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  CalendarDays,
  FileHeart,
  FlaskConical,
  MapPin,
  Phone,
  Pill,
  ScanLine,
  ShieldCheck,
  Sparkles,
  Stethoscope,
} from 'lucide-react';
import { prisma } from '@nabd/db';
import { formatDateInZone, getPatientChart, writeAudit } from '@nabd/core';
import { getLocale } from '@/lib/i18n';
import { requireDoctor } from '@/lib/portal';
import { EmptyState, InfoRow, Panel, StatusBadge } from '@/components/portal/ui';
import { ReferralCreateForm } from '@/components/portal/referral-create-form';
import { DoctorReferralCancelButton } from '@/components/portal/referral-actions';
import { StartConversationButton } from '@/components/portal/start-conversation';
import { PatientActionBar } from '@/components/portal/patient-action-bar';

export default async function DoctorPatientChartPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const locale = await getLocale();
  const ar = locale === 'ar';
  const { user, doctorProfileId } = await requireDoctor('/doctor/patients');
  const { id } = await params;
  const query = await searchParams;
  const requestedOrganization = typeof query.organization === 'string' ? query.organization : undefined;

  const profile = await prisma.patientProfile.findUnique({
    where: { id },
    include: {
      user: { select: { name: true, phone: true, email: true } },
    },
  });
  if (!profile) notFound();

  const practices = await prisma.organizationPatient.findMany({
    where: { patientProfileId: id, organization: { doctorOrganizations: { some: { doctorProfileId, status: 'ACTIVE' } } } },
    include: { organization: { select: { id: true, name: true, timezone: true } } },
    orderBy: { updatedAt: 'desc' },
  });

  const practice = practices.find((item) => item.organizationId === requestedOrganization) ?? practices[0];
  if (!practice) notFound();

  const hasRelationship = await prisma.appointment.findFirst({
    where: { doctorProfileId, organizationPatient: { patientProfileId: id, organizationId: practice.organizationId } },
    select: { id: true },
  });
  if (!hasRelationship) notFound();

  const [chart, appointments, destinations, referrals, doctorStatus, draftEncounter, draftPrescriptions] = await Promise.all([
    getPatientChart(id, practice.organizationId, user.id),
    prisma.appointment.findMany({
      where: { doctorProfileId, organizationPatientId: practice.id },
      orderBy: { startAt: 'desc' },
      take: 10,
      include: { service: { select: { name: true } }, branch: { select: { name: true } } },
    }),
    prisma.organization.findMany({
      where: { id: { not: practice.organizationId }, status: 'APPROVED' },
      select: { id: true, name: true, city: true },
      orderBy: { name: 'asc' },
      take: 100,
    }),
    prisma.medicalReferral.findMany({
      where: { patientProfileId: id, sourceDoctorProfileId: doctorProfileId, sourceOrganizationId: practice.organizationId },
      orderBy: { createdAt: 'desc' },
      take: 10,
      select: { id: true, status: true, specialty: true, priority: true, createdAt: true, responseNote: true, destinationOrganization: { select: { name: true } } },
    }),
    prisma.doctorProfile.findUnique({ where: { id: doctorProfileId }, select: { verificationStatus: true } }),
    prisma.clinicalEncounter.findFirst({
      where: { organizationId: practice.organizationId, organizationPatientId: practice.id, doctorProfileId, status: 'DRAFT' },
      orderBy: { updatedAt: 'desc' },
      include: { diagnoses: { orderBy: { createdAt: 'asc' } } },
    }),
    prisma.prescription.findMany({
      where: { organizationId: practice.organizationId, organizationPatientId: practice.id, doctorProfileId, status: 'DRAFT' },
      orderBy: { createdAt: 'desc' },
      take: 20,
      include: { items: true },
    }),
  ]);
  if (referrals.length) await writeAudit({
    organizationId: practice.organizationId,
    actorUserId: user.id,
    action: 'medical_referral.list_viewed',
    entity: 'MedicalReferral',
    metadata: { count: referrals.length, referralIds: referrals.map(({ id }) => id) },
  });

  const sharedSources = chart.organizations.filter((item) => chart.sharedSourceIds.includes(item.organizationId));
  const appointment = appointments.find((item) => item.startAt > new Date());
  const age = profile.dateOfBirth
    ? Math.floor((Date.now() - profile.dateOfBirth.getTime()) / (365.25 * 24 * 60 * 60_000))
    : null;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 text-[10px] text-slate-400">
        <Link href="/doctor/patients" className="hover:text-navy-800">{ar ? 'المرضى' : 'Patients'}</Link>
        <span>/</span>
        <span className="text-slate-600">{profile.user.name}</span>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-xl font-extrabold text-navy-900">{profile.user.name}</h1>
            <p className="mt-0.5 text-[11px] text-slate-500">
              {practice.fileNumber} · {age !== null ? `${age} ${ar ? 'سنة' : 'yrs'}` : ar ? 'العمر غير محدد' : 'Age not recorded'} · {profile.gender === 'FEMALE' ? (ar ? 'أنثى' : 'Female') : profile.gender === 'MALE' ? (ar ? 'ذكر' : 'Male') : ar ? 'غير محدد' : 'Undisclosed'}
              {profile.bloodType ? ` · ${profile.bloodType}` : ''}
            </p>
            <div className="mt-1.5 flex flex-wrap items-center gap-3 text-[10px] text-slate-500">
              {profile.user.phone ? <span className="flex items-center gap-1"><Phone className="h-3 w-3" />{profile.user.phone}</span> : null}
              <span className="flex items-center gap-1"><Building2 className="h-3 w-3" />{practice.organization.name}</span>
              {appointment ? <span className="flex items-center gap-1 text-emerald-600"><CalendarDays className="h-3 w-3" />{formatDateInZone(appointment.startAt, practice.organization.timezone, locale)}</span> : null}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {practices.map((item) => (
              <Link
                key={item.organization.id}
                href={`/doctor/patients/${id}?organization=${item.organization.id}`}
                className={`inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[9px] font-bold ring-1 ${item.organizationId === practice.organizationId ? 'bg-navy-900 text-white ring-navy-900' : 'bg-white text-slate-600 ring-slate-200'}`}
              >
                <Building2 className="h-3 w-3" /> {item.organization.name}
              </Link>
            ))}
            <Link
              href={`/doctor/patients/${id}/clinical?organization=${practice.organizationId}`}
              className="inline-flex h-8 items-center gap-1.5 rounded-full bg-blue-600 px-3 text-[9px] font-bold text-white"
            >
              <Sparkles className="h-3 w-3" /> {ar ? 'الذكاء السريري' : 'Clinical intelligence'}
            </Link>
            <StartConversationButton
              organizationPatientId={practice.id}
              doctorProfileId={doctorProfileId}
              locale={locale}
              basePath="/doctor/messages"
              label={ar ? 'مراسلة المريض' : 'Message patient'}
            />
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {chart.allergies.map((item) => (
            <span key={item.id} className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-1 text-[9px] font-bold text-rose-700 ring-1 ring-rose-100">
              <AlertTriangle className="h-3 w-3" /> {item.substance}{item.severity ? ` — ${item.severity}` : ''}
            </span>
          ))}
          {chart.conditions.filter((item) => item.status === 'ACTIVE').map((item) => (
            <span key={item.id} className="rounded-full bg-amber-50 px-2.5 py-1 text-[9px] font-bold text-amber-700 ring-1 ring-amber-100">{item.name}</span>
          ))}
          {sharedSources.length ? <span className="ms-auto inline-flex flex-wrap items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[9px] font-bold text-emerald-700 ring-1 ring-emerald-100"><ShieldCheck className="h-3 w-3" />{ar ? `بيانات بموافقة المريض من: ${sharedSources.map((item) => item.organization.name).join('، ')}` : `Patient-approved data from: ${sharedSources.map((item) => item.organization.name).join(', ')}`}</span> : null}
        </div>
      </div>

      <PatientActionBar
        organizationPatientId={practice.id}
        patientName={profile.user.name}
        locale={locale}
        record={{
          bloodType: profile.bloodType,
          emergencyName: profile.emergencyName,
          emergencyPhone: profile.emergencyPhone,
          city: profile.city,
          address: profile.address,
          notes: practice.notes,
        }}
        allergies={chart.allergies.map((item) => ({
          id: item.id,
          substance: item.substance,
          reaction: item.reaction,
          severity: item.severity,
        }))}
        conditions={chart.conditions.map((item) => ({
          id: item.id,
          name: item.name,
          code: item.code,
          status: item.status,
          onsetDate: item.onsetDate?.toISOString() ?? null,
        }))}
        medications={chart.medications.map((item) => ({
          id: item.id,
          name: item.name,
          dose: item.dose,
          frequency: item.frequency,
          route: item.route,
          startDate: item.startDate?.toISOString() ?? null,
          isActive: item.isActive,
        }))}
        draftEncounter={draftEncounter ? {
          id: draftEncounter.id,
          status: draftEncounter.status,
          chiefComplaint: draftEncounter.chiefComplaint,
          subjective: draftEncounter.subjective,
          objective: draftEncounter.objective,
          assessment: draftEncounter.assessment,
          plan: draftEncounter.plan,
          diagnoses: draftEncounter.diagnoses.map((item) => ({ id: item.id, description: item.description })),
          createdAt: draftEncounter.createdAt.toISOString(),
        } : null}
        draftPrescriptions={draftPrescriptions.map((prescription) => ({
          id: prescription.id,
          createdAt: prescription.createdAt.toISOString(),
          items: prescription.items.map((item) => ({
            id: item.id,
            medicationName: item.medicationName,
            dose: item.dose,
            frequency: item.frequency,
            durationDays: item.durationDays,
          })),
        }))}
      />

      <div className="grid gap-4 lg:grid-cols-[1.5fr_1fr]">
        <div className="space-y-4">
          <div id="referral" className="scroll-mt-24">
          <Panel title={ar ? 'إحالة طبية' : 'Medical referral'}>
            {doctorStatus?.verificationStatus === 'VERIFIED' ? (
              <ReferralCreateForm
                locale={locale}
                encounters={chart.encounters.filter((item) => item.status === 'SIGNED' && item.doctorProfileId === doctorProfileId).map((item) => ({ id: item.id, label: `${formatDateInZone(item.signedAt ?? item.createdAt, practice.organization.timezone, locale)} · ${item.chiefComplaint || (ar ? 'زيارة سريرية' : 'Clinical visit')}` }))}
                organizations={destinations.map((item) => ({ id: item.id, label: `${item.name}${item.city ? ` · ${item.city}` : ''}` }))}
              />
            ) : <p className="text-[10px] leading-5 text-amber-800">{ar ? 'الإحالات متاحة بعد توثيق حساب الطبيب.' : 'Referrals are available after the doctor account is verified.'}</p>}
            {referrals.length ? <div className="mt-3 space-y-2 border-t border-slate-100 pt-3">
              <p className="text-[9px] font-bold text-slate-500">{ar ? 'إحالات أنشأتها لهذا المريض' : 'Referrals you created for this patient'}</p>
              {referrals.map((referral) => <div key={referral.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 p-2.5">
                <div className="min-w-0 flex-1"><p className="text-[9px] text-slate-600">{referral.destinationOrganization.name} · {referral.specialty} · {formatDateInZone(referral.createdAt, practice.organization.timezone, locale)}</p>{referral.responseNote ? <p className="mt-1 text-[9px] leading-5 text-slate-500">{referral.responseNote}</p> : null}</div>
                <div className="flex items-center gap-2"><StatusBadge status={referral.status} locale={locale} />{referral.status === 'AWAITING_PATIENT' ? <DoctorReferralCancelButton referralId={referral.id} locale={locale} /> : null}</div>
              </div>)}
            </div> : null}
          </Panel>
          </div>
          <Panel title={ar ? 'الزيارات السريرية' : 'Clinical encounters'}>
            {chart.encounters.length ? (
              <div className="space-y-2">
                {chart.encounters.map((encounter) => (
                  <details key={encounter.id} className="rounded-xl border border-slate-200">
                    <summary className="flex cursor-pointer list-none flex-wrap items-center gap-2 p-3">
                      <span className="grid h-8 w-8 place-items-center rounded-lg bg-emerald-50 text-emerald-600"><Stethoscope className="h-4 w-4" /></span>
                      <div className="min-w-0 flex-1">
                        <p className="text-[11px] font-bold text-navy-900">{encounter.doctorProfile.user.name}</p>
                        <p className="text-[9px] text-slate-400">{encounter.organization.name} · {encounter.signedAt ? formatDateInZone(encounter.signedAt, practice.organization.timezone, locale) : ''}</p>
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
            ) : (
              <EmptyState icon={<FileHeart className="h-5 w-5" />} title={ar ? 'لا زيارات موقعة في هذا الموقع' : 'No signed encounters at this location'} />
            )}
          </Panel>

          <Panel title={ar ? 'الوصفات' : 'Prescriptions'}>
            {chart.prescriptions.length ? (
              <div className="space-y-2">
                {chart.prescriptions.map((prescription) => (
                  <div key={prescription.id} className="rounded-xl border border-slate-100 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[10px] font-bold text-navy-900">{prescription.organization.name}</p>
                      <StatusBadge status={prescription.status} locale={locale} />
                    </div>
                    <ul className="mt-1.5 space-y-1">
                      {prescription.items.map((item) => (
                        <li key={item.id} className="flex items-center gap-1.5 text-[10px] text-slate-600">
                          <Pill className="h-3 w-3 text-violet-400" />{item.medicationName}{item.dose ? ` · ${item.dose}` : ''}{item.frequency ? ` · ${item.frequency}` : ''}{item.durationDays ? ` · ${item.durationDays}d` : ''}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            ) : <p className="py-4 text-center text-[10px] text-slate-400">{ar ? 'لا وصفات' : 'No prescriptions'}</p>}
          </Panel>

          <div className="grid gap-4 sm:grid-cols-2">
            <Panel title={ar ? 'المختبر' : 'Labs'}>
              {chart.labs.length ? chart.labs.map((lab) => (
                <div key={lab.id} className="border-b border-slate-100 py-2 last:border-0">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[10px] font-bold text-navy-900">{lab.organization.name}</p>
                    <StatusBadge status={lab.status} locale={locale} />
                  </div>
                  {lab.testNames.length ? (
                    <div className="mt-1 flex flex-wrap gap-1">
                      {lab.testNames.map((test) => <span key={test} className="rounded-full bg-blue-50 px-2 py-0.5 text-[8px] font-bold text-blue-700 ring-1 ring-blue-100">{test}</span>)}
                    </div>
                  ) : null}
                  {lab.results.map((result) => (
                    <p key={result.id} className="mt-1 flex justify-between text-[9px]"><span className="text-slate-500">{result.testName}</span><span className="font-bold text-navy-800">{result.value} {result.unit}{result.flag ? ` (${result.flag})` : ''}</span></p>
                  ))}
                </div>
              )) : <p className="py-3 text-center text-[10px] text-slate-400">{ar ? 'لا تحاليل' : 'No lab orders'}</p>}
            </Panel>
            <Panel title={ar ? 'الأشعة' : 'Imaging'}>
              {chart.imaging.length ? chart.imaging.map((image) => (
                <div key={image.id} className="border-b border-slate-100 py-2 last:border-0">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[10px] font-bold text-navy-900">{image.modality} · {image.bodyPart}</p>
                    <StatusBadge status={image.status} locale={locale} />
                  </div>
                  {image.results[0] ? <p className="mt-1 line-clamp-2 text-[9px] leading-5 text-slate-500">{image.results[0].impression || image.results[0].findings}</p> : null}
                </div>
              )) : <p className="py-3 text-center text-[10px] text-slate-400">{ar ? 'لا أشعة' : 'No imaging'}</p>}
            </Panel>
          </div>
        </div>

        <div className="space-y-3">
          <Panel title={ar ? 'ملخص الملف' : 'File summary'}>
            <div className="grid gap-x-4">
              <InfoRow label={ar ? 'رقم الملف' : 'File number'} value={practice.fileNumber} />
              <InfoRow label={ar ? 'المؤسسة' : 'Organization'} value={practice.organization.name} />
              <InfoRow label={ar ? 'الحالة' : 'Status'} value={practice.status} />
              <InfoRow label={ar ? 'أول زيارة' : 'First visit'} value={practice.firstVisitAt ? formatDateInZone(practice.firstVisitAt, practice.organization.timezone, locale) : '—'} />
              <InfoRow label={ar ? 'آخر زيارة' : 'Last visit'} value={practice.lastVisitAt ? formatDateInZone(practice.lastVisitAt, practice.organization.timezone, locale) : '—'} />
              <InfoRow label={ar ? 'الوصفات' : 'Prescriptions'} value={chart.prescriptions.length} />
              <InfoRow label={ar ? 'التحاليل' : 'Lab orders'} value={chart.labs.length} />
            </div>
          </Panel>

          <Panel title={ar ? 'مواعيدي مع المريض' : 'My appointments with this patient'}>
            {appointments.length ? (
              <div className="space-y-2">
                {appointments.map((item) => (
                  <div key={item.id} className="rounded-xl border border-slate-100 p-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[10px] font-bold text-navy-900">{formatDateInZone(item.startAt, practice.organization.timezone, locale)}</p>
                      <StatusBadge status={item.status} locale={locale} />
                    </div>
                    <p className="mt-0.5 text-[9px] text-slate-500">{item.service.name} · {item.branch.name}</p>
                  </div>
                ))}
              </div>
            ) : <p className="py-3 text-center text-[10px] text-slate-400">{ar ? 'لا مواعيد' : 'No appointments'}</p>}
          </Panel>

          <div className="rounded-2xl border border-blue-100 bg-blue-50/60 p-3.5 text-[9px] leading-5 text-blue-900">
            <p className="flex items-center gap-1.5 font-bold"><ShieldCheck className="h-3.5 w-3.5" />{ar ? 'نطاق الوصول' : 'Access scope'}</p>
            <p className="mt-1">
              {ar
                ? 'تعرض هذه الصفحة ملف المريض داخل المؤسسة المحددة فقط. السجلات من مؤسسات أخرى لا تظهر إلا بموافقة نشطة من المريض.'
                : 'This page shows the patient file inside the selected organization only. Records from other organizations appear only with an active patient consent.'}
            </p>
            <p className="mt-2 flex items-center gap-1 font-semibold"><MapPin className="h-3 w-3" />{practice.organization.name}</p>
          </div>
        </div>
      </div>

      <Link href="/doctor/patients" className="inline-flex items-center gap-1.5 text-[10px] font-bold text-blue-600">
        <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" /> {ar ? 'العودة إلى المرضى' : 'Back to patients'}
      </Link>
    </div>
  );
}
