import { getLocale } from '@/lib/i18n';
import { BookingFlow } from '@/components/portal/booking-flow';

export default async function BookPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const locale = await getLocale();
  const params = await searchParams;
  const doctor = typeof params.doctor === 'string' ? params.doctor : undefined;
  const organization = typeof params.organization === 'string' ? params.organization : undefined;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-navy-900">{locale === 'ar' ? 'حجز موعد' : 'Book an appointment'}</h1>
        <p className="mt-1 text-xs text-slate-500">
          {locale === 'ar' ? 'ثلاث خطوات سريعة — اختر الطبيب، الوقت، وأكد.' : 'Three quick steps — choose a doctor, a time, and confirm.'}
        </p>
      </div>
      <BookingFlow locale={locale} initialDoctor={doctor} initialOrganization={organization} />
    </div>
  );
}
