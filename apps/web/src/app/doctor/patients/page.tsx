import Link from 'next/link';
import { AlertTriangle, Building2, CalendarDays, ChevronRight, Search, Users } from 'lucide-react';
import { prisma } from '@nabd/db';
import { formatDateInZone } from '@nabd/core';
import { getLocale } from '@/lib/i18n';
import { requireDoctor } from '@/lib/portal';
import { EmptyState, PageHeader, Panel, StatusBadge } from '@/components/portal/ui';

function age(dateOfBirth: Date | null) {
  if (!dateOfBirth) return null;
  const now = new Date();
  let value = now.getFullYear() - dateOfBirth.getFullYear();
  if (now.getMonth() < dateOfBirth.getMonth() || (now.getMonth() === dateOfBirth.getMonth() && now.getDate() < dateOfBirth.getDate())) value -= 1;
  return value;
}

export default async function DoctorPatientsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const locale = await getLocale();
  const ar = locale === 'ar';
  const { doctorProfileId } = await requireDoctor('/doctor/patients');
  const params = await searchParams;
  const query = typeof params.q === 'string' ? params.q.trim() : '';

  const appointments = await prisma.appointment.findMany({
    where: { doctorProfileId, status: { notIn: ['CANCELLED', 'RESCHEDULED'] } },
    orderBy: { startAt: 'desc' },
    take: 500,
    include: {
      organization: { select: { id: true, name: true, timezone: true } },
      organizationPatient: {
        include: {
          patientProfile: {
            include: {
              user: { select: { name: true, phone: true, email: true } },
              consents: {
                where: { status: 'ACTIVE', grantorOrganizationId: { not: null } },
                select: { id: true, scope: true, granteeOrganizationId: true, expiresAt: true },
              },
            },
          },
          allergies: { select: { substance: true, severity: true }, take: 3 },
          conditions: { where: { status: 'ACTIVE' }, select: { name: true }, take: 3 },
        },
      },
    },
  });

  const map = new Map<string, {
    id: string;
    patientProfileId: string;
    fileNumber: string;
    name: string;
    phone: string | null;
    email: string;
    dateOfBirth: Date | null;
    organizationId: string;
    organizationName: string;
    timeZone: string;
    lastVisit: Date;
    nextVisit: Date | null;
    allergies: string[];
    conditions: string[];
    consentScopes: string[];
    status: string;
  }>();

  for (const appointment of appointments) {
    const key = appointment.organizationPatientId;
    const profile = appointment.organizationPatient.patientProfile;
    const existing = map.get(key);
    const nextVisit = appointment.startAt > new Date() && (!existing?.nextVisit || appointment.startAt < existing.nextVisit) ? appointment.startAt : existing?.nextVisit ?? null;
    map.set(key, {
      id: key,
      patientProfileId: profile.id,
      fileNumber: appointment.organizationPatient.fileNumber,
      name: profile.user.name,
      phone: profile.user.phone,
      email: profile.user.email,
      dateOfBirth: profile.dateOfBirth,
      organizationId: appointment.organization.id,
      organizationName: appointment.organization.name,
      timeZone: appointment.organization.timezone,
      lastVisit: existing ? new Date(Math.max(existing.lastVisit.getTime(), appointment.startAt.getTime())) : appointment.startAt,
      nextVisit,
      allergies: appointment.organizationPatient.allergies.map((item) => item.substance),
      conditions: appointment.organizationPatient.conditions.map((item) => item.name),
      consentScopes: profile.consents.filter((consent) => consent.granteeOrganizationId === appointment.organization.id && (!consent.expiresAt || consent.expiresAt > new Date())).map((consent) => consent.scope),
      status: appointment.organizationPatient.status,
    });
  }

  const patients = Array.from(map.values())
    .filter((patient) => !query || `${patient.name} ${patient.fileNumber} ${patient.phone ?? ''}`.toLowerCase().includes(query.toLowerCase()))
    .sort((a, b) => b.lastVisit.getTime() - a.lastVisit.getTime());

  return (
    <div className="space-y-5">
      <PageHeader
        title={ar ? 'مرضاي' : 'My patients'}
        subtitle={ar ? 'المرضى الذين لديهم مواعيد معك، مع ملفهم في المؤسسة التي تمت فيها الزيارة.' : 'Patients who have appointments with you, with their file at the organization where the visit took place.'}
      />

      <Panel>
        <form action="/doctor/patients" className="flex flex-wrap items-center gap-2">
          <label className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              name="q"
              defaultValue={query}
              placeholder={ar ? 'ابحث بالاسم أو رقم الملف أو الهاتف…' : 'Search by name, file number, or phone…'}
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 ps-9 pe-3 text-[11px] outline-none focus:border-blue-400 focus:bg-white"
            />
          </label>
          <button type="submit" className="h-10 rounded-xl bg-navy-900 px-4 text-[10px] font-bold text-white">{ar ? 'بحث' : 'Search'}</button>
          {query ? <Link href="/doctor/patients" className="text-[10px] font-bold text-blue-600">{ar ? 'مسح' : 'Clear'}</Link> : null}
          <span className="ms-auto text-[10px] text-slate-400">{patients.length} {ar ? 'مريض' : 'patients'}</span>
        </form>
      </Panel>

      {patients.length ? (
        <div className="grid gap-3 md:grid-cols-2">
          {patients.map((patient) => (
            <article key={patient.id} className="rounded-2xl border border-slate-200 bg-white p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-extrabold text-navy-900">{patient.name}</p>
                  <p className="mt-0.5 text-[9px] text-slate-500">{patient.fileNumber} · {age(patient.dateOfBirth) ?? '—'} {ar ? 'سنة' : 'yrs'} · {patient.phone || patient.email}</p>
                </div>
                <StatusBadge status={patient.status} locale={locale} />
              </div>

              <div className="mt-2 flex flex-wrap gap-1.5">
                {patient.allergies.slice(0, 2).map((allergy) => (
                  <span key={allergy} className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-[8px] font-bold text-rose-700"><AlertTriangle className="h-2.5 w-2.5" />{allergy}</span>
                ))}
                {patient.conditions.slice(0, 3).map((condition) => (
                  <span key={condition} className="rounded-full bg-slate-100 px-2 py-0.5 text-[8px] font-bold text-slate-600">{condition}</span>
                ))}
              </div>

              <div className="mt-3 grid gap-1.5 rounded-xl bg-slate-50 p-2.5 text-[9px] text-slate-600">
                <p className="flex items-center gap-1.5"><Building2 className="h-3 w-3 text-blue-500" />{patient.organizationName}</p>
                <p className="flex items-center gap-1.5"><CalendarDays className="h-3 w-3 text-slate-400" />{ar ? 'آخر زيارة' : 'Last visit'}: {formatDateInZone(patient.lastVisit, patient.timeZone, locale)}</p>
                {patient.nextVisit ? <p className="flex items-center gap-1.5 font-semibold text-emerald-700">{ar ? 'الموعد القادم' : 'Next'}: {formatDateInZone(patient.nextVisit, patient.timeZone, locale)}</p> : null}
              </div>

              <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5">
                <span className="text-[8px] text-slate-400">
                  {patient.consentScopes.length ? `${patient.consentScopes.length} ${ar ? 'موافقة نشطة' : 'active consents'}` : ar ? 'لا موافقات مشتركة' : 'No shared consents'}
                </span>
                <Link href={`/doctor/patients/${patient.patientProfileId}?organization=${patient.organizationId}`} className="inline-flex items-center gap-1 text-[9px] font-bold text-blue-600">
                  {ar ? 'الملف الطبي' : 'Open chart'} <ChevronRight className="h-3 w-3 rtl:rotate-180" />
                </Link>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <Panel>
          <EmptyState icon={<Users className="h-5 w-5" />} title={ar ? 'لا مرضى مطابقون' : 'No matching patients'} body={ar ? 'يظهر المرضى بعد أول موعد معك.' : 'Patients appear after their first appointment with you.'} />
        </Panel>
      )}
    </div>
  );
}
