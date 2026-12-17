import { CalendarPlus, MapPin, ShieldCheck } from 'lucide-react';
import { getLocale } from '@/lib/i18n';
import { requirePatient } from '@/lib/portal';
import { listBookableDoctors } from '@/lib/booking';
import { BookingFlow } from '@/components/portal/booking-flow';

export default async function BookPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [locale, params] = await Promise.all([getLocale(), searchParams]);
  const doctor = typeof params.doctor === 'string' ? params.doctor : undefined;
  const organization = typeof params.organization === 'string' ? params.organization : undefined;
  const branch = typeof params.branch === 'string' ? params.branch : undefined;
  const service = typeof params.service === 'string' ? params.service : undefined;
  const date = typeof params.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(params.date) ? params.date : undefined;
  const slot = typeof params.slot === 'string' && !Number.isNaN(new Date(params.slot).getTime()) ? params.slot : undefined;
  const bookingQuery = new URLSearchParams();
  for (const [key, value] of Object.entries({ doctor, organization, branch, service, date, slot })) {
    if (value) bookingQuery.set(key, value);
  }
  const returnToBooking = `/patient/book${bookingQuery.size ? `?${bookingQuery.toString()}` : ''}`;
  const { user } = await requirePatient(returnToBooking);
  const doctors = await listBookableDoctors();
  const ar = locale === 'ar';

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-navy-900">
            {ar ? 'احجز موعدك' : 'Book an appointment'}
          </h1>
          <p className="mt-1 text-xs leading-6 text-slate-500">
            {ar
              ? 'اختر الطبيب ثم موقع العمل — كل مستشفى أو عيادة لها جدولها وخدماتها وسعرها.'
              : 'Choose the doctor, then the practice location — every hospital or clinic has its own schedule, services, and price.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2 text-[9px] font-bold text-slate-500">
          <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 ring-1 ring-slate-200"><MapPin className="h-3 w-3 text-blue-500" />{ar ? 'مواقع متعددة' : 'Multiple locations'}</span>
          <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 ring-1 ring-slate-200"><ShieldCheck className="h-3 w-3 text-emerald-500" />{ar ? 'مربوط بملفك' : 'Linked to your file'}</span>
          <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 ring-1 ring-slate-200"><CalendarPlus className="h-3 w-3 text-violet-500" />{ar ? 'تأكيد فوري' : 'Instant confirmation'}</span>
        </div>
      </div>

      <BookingFlow
        locale={locale}
        doctors={doctors}
        patientName={user.name}
        initialDoctor={doctor}
        initialOrganization={organization}
        initialBranch={branch}
        initialService={service}
        initialDate={date}
        initialSlot={slot}
      />
    </div>
  );
}
