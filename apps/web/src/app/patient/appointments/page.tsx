import Link from 'next/link';
import { Building2, CalendarDays, CalendarPlus, Clock, MapPin, Stethoscope } from 'lucide-react';
import { prisma } from '@nabd/db';
import { formatDateInZone, formatTimeInZone } from '@nabd/core';
import { getLocale } from '@/lib/i18n';
import { requirePatient } from '@/lib/portal';
import { CancelAppointmentButton } from '@/components/portal/cancel-appointment';
import { StartConversationButton } from '@/components/portal/start-conversation';
import { EmptyState, PageHeader, Panel, StatusBadge } from '@/components/portal/ui';

export default async function PatientAppointmentsPage() {
  const locale = await getLocale();
  const ar = locale === 'ar';
  const { patientProfileId } = await requirePatient('/patient/appointments');

  const appointments = await prisma.appointment.findMany({
    where: { organizationPatient: { patientProfileId } },
    orderBy: { startAt: 'desc' },
    take: 100,
    include: {
      organization: { select: { name: true, slug: true, timezone: true } },
      branch: { select: { name: true, city: true } },
      doctorProfile: { include: { user: { select: { name: true } } } },
      service: { select: { name: true, durationMinutes: true, price: true, currency: true } },
      encounter: { select: { id: true, status: true } },
    },
  });

  const now = new Date();
  const upcoming = appointments
    .filter((item) => item.startAt >= now && !['CANCELLED', 'NO_SHOW', 'COMPLETED', 'RESCHEDULED'].includes(item.status))
    .sort((a, b) => a.startAt.getTime() - b.startAt.getTime());
  const history = appointments.filter((item) => !upcoming.includes(item));
  const cancellable = new Set(['PENDING', 'CONFIRMED', 'CHECKED_IN']);

  function Card({ item }: { item: (typeof appointments)[number] }) {
    return (
      <article className="rounded-2xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex items-start gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-600">
              <CalendarDays className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm font-extrabold text-navy-900">{formatDateInZone(item.startAt, item.organization.timezone, locale)}</p>
              <p className="mt-0.5 flex items-center gap-1 text-[10px] font-semibold text-blue-600">
                <Clock className="h-3 w-3" /> {formatTimeInZone(item.startAt, item.organization.timezone, locale)}
                <span className="text-slate-300">·</span>
                {item.service.name}
              </p>
            </div>
          </div>
          <StatusBadge status={item.status} locale={locale} />
        </div>

        <div className="mt-3 grid gap-1.5 text-[10px] text-slate-500 sm:grid-cols-2">
          <p className="flex items-center gap-1.5"><Stethoscope className="h-3.5 w-3.5 text-slate-400" />{item.doctorProfile.user.name}</p>
          <p className="flex items-center gap-1.5"><Building2 className="h-3.5 w-3.5 text-slate-400" />{item.organization.name}</p>
          <p className="flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5 text-slate-400" />{item.branch.name}{item.branch.city ? ` · ${item.branch.city}` : ''}</p>
          <p className="flex items-center gap-1.5"><CalendarDays className="h-3.5 w-3.5 text-slate-400" />{item.reference}</p>
        </div>

        {item.reason ? <p className="mt-2 rounded-lg bg-slate-50 px-2.5 py-1.5 text-[10px] text-slate-500">{item.reason}</p> : null}

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
          <p className="text-[9px] text-slate-400">
            {ar ? 'الدفع في الموقع ويُسجل يدويًا' : 'Paid on site and recorded manually'}
            {item.service.price ? ` · ${new Intl.NumberFormat(ar ? 'ar-YE' : 'en-US', { style: 'currency', currency: item.service.currency, numberingSystem: 'latn', maximumFractionDigits: 0 }).format(Number(item.service.price))}` : ''}
          </p>
          <div className="flex items-center gap-2">
            {item.encounter ? <span className="text-[9px] font-bold text-emerald-600">{ar ? 'الزيارة موقعة' : 'Visit signed'}</span> : null}
            <StartConversationButton
              organizationPatientId={item.organizationPatientId}
              doctorProfileId={item.doctorProfileId}
              locale={locale}
              basePath="/patient/messages"
              label={ar ? 'مراسلة الطبيب' : 'Message doctor'}
            />
            {item.startAt >= now && cancellable.has(item.status) ? (
              <CancelAppointmentButton appointmentId={item.id} locale={locale} />
            ) : null}
          </div>
        </div>
      </article>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title={ar ? 'مواعيدي' : 'My appointments'}
        subtitle={ar ? 'كل المواعيد من قاعدة البيانات، مع الموقع الفعلي لكل زيارة.' : 'Every appointment from the database, including the actual practice location.'}
        action={<Link href="/patient/book" className="inline-flex h-10 items-center gap-2 rounded-full bg-navy-900 px-4 text-xs font-bold text-white"><CalendarPlus className="h-4 w-4" />{ar ? 'حجز موعد' : 'Book'}</Link>}
      />

      <Panel title={ar ? `المواعيد القادمة (${upcoming.length})` : `Upcoming (${upcoming.length})`}>
        {upcoming.length ? (
          <div className="grid gap-3 md:grid-cols-2">{upcoming.map((item) => <Card key={item.id} item={item} />)}</div>
        ) : (
          <EmptyState
            icon={<CalendarDays className="h-5 w-5" />}
            title={ar ? 'لا توجد مواعيد قادمة' : 'No upcoming appointments'}
            body={ar ? 'احجز مع طبيبك في المستشفى أو العيادة التي يناسبك.' : 'Book with your doctor at the hospital or clinic that suits you.'}
            action={<Link href="/patient/book" className="mt-2 inline-flex h-9 items-center gap-1.5 rounded-full bg-navy-900 px-4 text-[10px] font-bold text-white"><CalendarPlus className="h-3.5 w-3.5" />{ar ? 'احجز الآن' : 'Book now'}</Link>}
          />
        )}
      </Panel>

      <Panel title={ar ? `السجل (${history.length})` : `History (${history.length})`}>
        {history.length ? (
          <div className="grid gap-3 md:grid-cols-2">{history.map((item) => <Card key={item.id} item={item} />)}</div>
        ) : (
          <EmptyState icon={<Clock className="h-5 w-5" />} title={ar ? 'لا يوجد سجل بعد' : 'No history yet'} />
        )}
      </Panel>
    </div>
  );
}
