import Link from 'next/link';
import { Building2, CalendarDays, Clock, MapPin, Stethoscope, Video } from 'lucide-react';
import { prisma } from '@nabd/db';
import { formatDateInZone, formatTimeInZone, parseDateKey, zonedDateKey } from '@nabd/core';
import { getLocale } from '@/lib/i18n';
import { requireDoctor } from '@/lib/portal';
import { EmptyState, PageHeader, Panel, StatusBadge } from '@/components/portal/ui';

export default async function DoctorSchedulePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const locale = await getLocale();
  const ar = locale === 'ar';
  const { doctorProfileId } = await requireDoctor('/doctor/schedule');
  const params = await searchParams;
  const organizationId = typeof params.organization === 'string' ? params.organization : undefined;
  const now = new Date();

  const [appointments, practices] = await Promise.all([
    prisma.appointment.findMany({
      where: {
        doctorProfileId,
        ...(organizationId ? { organizationId } : {}),
        startAt: { gte: now },
        status: { notIn: ['CANCELLED', 'RESCHEDULED'] },
      },
      orderBy: { startAt: 'asc' },
      take: 120,
      include: {
        organization: { select: { id: true, name: true, timezone: true } },
        branch: { select: { name: true, city: true } },
        service: { select: { name: true } },
        organizationPatient: {
          include: { patientProfile: { include: { user: { select: { name: true } } } } },
        },
      },
    }),
    prisma.doctorOrganization.findMany({
      where: { doctorProfileId, status: 'ACTIVE' },
      orderBy: { createdAt: 'asc' },
      include: { organization: { select: { id: true, name: true } }, branch: { select: { name: true } } },
    }),
  ]);

  const groups = new Map<string, typeof appointments>();
  for (const appointment of appointments) {
    const key = zonedDateKey(appointment.startAt, appointment.organization.timezone);
    groups.set(key, [...(groups.get(key) ?? []), appointment]);
  }
  const days = Array.from(groups.entries()).slice(0, 14);

  return (
    <div className="space-y-5">
      <PageHeader
        title={ar ? 'الجدول الكامل' : 'Full schedule'}
        subtitle={ar ? 'كل مواعيدك القادمة في جميع المستشفيات والعيادات التي تعمل بها، بتوقيت كل موقع.' : 'All upcoming appointments across every hospital and clinic you practise at, in each location’s own time zone.'}
      />

      <div className="flex flex-wrap gap-2">
        <Link href="/doctor/schedule" className={`inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[9px] font-bold ring-1 ${!organizationId ? 'bg-navy-900 text-white ring-navy-900' : 'bg-white text-slate-600 ring-slate-200'}`}>
          <CalendarDays className="h-3 w-3" /> {ar ? 'كل المواقع' : 'All locations'}
        </Link>
        {practices.map((practice) => (
          <Link
            key={practice.organization.id}
            href={`/doctor/schedule?organization=${practice.organization.id}`}
            className={`inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[9px] font-bold ring-1 ${organizationId === practice.organization.id ? 'bg-navy-900 text-white ring-navy-900' : 'bg-white text-slate-600 ring-slate-200'}`}
          >
            <Building2 className="h-3 w-3" /> {practice.organization.name}{practice.branch ? ` · ${practice.branch.name}` : ''}
          </Link>
        ))}
      </div>

      {days.length ? (
        <div className="space-y-4">
          {days.map(([key, items]) => {
            const parsed = parseDateKey(key);
            const date = parsed ? new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day, 12)) : new Date();
            return (
              <Panel key={key} title={new Intl.DateTimeFormat(ar ? 'ar-YE' : 'en-US', { weekday: 'long', day: 'numeric', month: 'long', numberingSystem: 'latn' }).format(date)}>
                <div className="space-y-2">
                  {items.map((item) => (
                    <div key={item.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-100 p-3">
                      <div className="w-16 shrink-0 rounded-lg bg-slate-50 py-1.5 text-center">
                        <p className="text-[11px] font-extrabold tabular-nums text-navy-900">{formatTimeInZone(item.startAt, item.organization.timezone, locale)}</p>
                        <p className="text-[8px] text-slate-400">{item.service.name}</p>
                      </div>
                      <div className="min-w-0 flex-1">
                        <Link href={`/doctor/patients/${item.organizationPatient.patientProfileId}?organization=${item.organization.id}`} className="text-[11px] font-bold text-navy-900 hover:text-blue-600">
                          {item.organizationPatient.patientProfile.user.name}
                        </Link>
                        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[9px] text-slate-500">
                          <span className="inline-flex items-center gap-1"><Building2 className="h-3 w-3" />{item.organization.name}</span>
                          <span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3" />{item.branch.name}{item.branch.city ? ` · ${item.branch.city}` : ''}</span>
                          {item.type === 'TELEMEDICINE' ? <span className="inline-flex items-center gap-1 text-blue-600"><Video className="h-3 w-3" />{ar ? 'عن بعد' : 'Telemedicine'}</span> : null}
                        </p>
                        {item.reason ? <p className="mt-1 text-[9px] text-slate-400">{item.reason}</p> : null}
                      </div>
                      <StatusBadge status={item.status} locale={locale} />
                    </div>
                  ))}
                </div>
              </Panel>
            );
          })}
        </div>
      ) : (
        <Panel>
          <EmptyState
            icon={<Clock className="h-5 w-5" />}
            title={ar ? 'لا مواعيد قادمة' : 'No upcoming appointments'}
            body={ar ? 'عندما يحجز المرضى من صفحة الأطباء ستظهر مواعيدهم هنا حسب الموقع.' : 'When patients book from the public directory, their appointments appear here by location.'}
          />
        </Panel>
      )}

      <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-[10px] text-slate-500">
        <Stethoscope className="h-3.5 w-3.5 text-blue-500" />
        {ar ? 'المواعيد مرتبطة بموقع العمل الفعلي. لا يتم دمج جداول المستشفى والعيادة الخاصة.' : 'Appointments are tied to the actual practice location. Hospital and private-clinic schedules are never merged.'}
      </div>
    </div>
  );
}
