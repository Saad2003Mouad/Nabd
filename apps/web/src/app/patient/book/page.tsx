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
  const locale = await getLocale();
  const { user } = await requirePatient('/patient/book');
  const [doctors, params] = await Promise.all([listBookableDoctors(), searchParams]);
  const doctor = typeof params.doctor === 'string' ? params.doctor : undefined;
  const organization = typeof params.organization === 'string' ? params.organization : undefined;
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
      />
    </div>
  );
}
