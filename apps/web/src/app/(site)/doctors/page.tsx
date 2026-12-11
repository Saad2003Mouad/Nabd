import type { Metadata } from 'next';
import { CheckCircle2, ShieldCheck, Sparkles } from 'lucide-react';
import { getLocale } from '@/lib/i18n';
import { demoDoctors, demoSpecialties } from '@/lib/demo-data';
import { localizeDoctor } from '@/lib/demo-i18n';
import { DoctorDirectory } from '@/components/site/doctor-directory';

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return locale === 'ar'
    ? {
        title: 'الأطباء',
        description: 'ابحث عن طبيب معتمد حسب التخصص والمدينة، واطلع على التقييمات وأقرب المواعيد.',
      }
    : {
        title: 'Doctors',
        description: 'Find a verified doctor by specialty and city, compare ratings, and see the next available slot.',
      };
}

export default async function DoctorsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const locale = await getLocale();
  const params = await searchParams;
  const q = typeof params.q === 'string' ? params.q : '';
  const specialty = typeof params.specialty === 'string' ? params.specialty : '';
  const city = typeof params.city === 'string' ? params.city : '';
  const sort = typeof params.sort === 'string' ? params.sort : 'recommended';

  const cities = Array.from(
    new Map(
      demoDoctors.map((doctor) => [
        doctor.city,
        { name: doctor.city, nameEn: localizeDoctor(doctor, 'en').city },
      ]),
    ).values(),
  );

  return (
    <>
      <section className="relative overflow-hidden border-b border-line bg-sand-100/50">
        <div className="pointer-events-none absolute inset-0 nabd-grid opacity-60" aria-hidden />
        <div className="pointer-events-none absolute -start-24 top-0 h-72 w-72 rounded-full bg-blue-200/30 blur-3xl" aria-hidden />
        <div className="relative mx-auto max-w-[1320px] px-6 py-12 sm:py-16">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white/80 px-3 py-1.5 text-[10px] font-bold text-blue-700">
              <Sparkles className="h-3.5 w-3.5" />
              {locale === 'ar' ? 'دليل الأطباء' : 'Doctor directory'}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50/80 px-3 py-1.5 text-[10px] font-bold text-emerald-700">
              <ShieldCheck className="h-3.5 w-3.5" />
              {locale === 'ar' ? 'كل الأطباء معتمدون' : 'Every doctor is verified'}
            </span>
          </div>

          <h1 className="display-xl mt-5 max-w-3xl text-balance text-4xl text-navy-900 sm:text-5xl lg:text-6xl">
            {locale === 'ar' ? (
              <>
                طبيبك المناسب،
                <span className="text-blue-600"> بثقة أكبر.</span>
              </>
            ) : (
              <>
                The right doctor, <span className="text-blue-600">with more confidence.</span>
              </>
            )}
          </h1>
          <p className="mt-4 max-w-2xl text-sm leading-7 text-slate-600">
            {locale === 'ar'
              ? 'قارن الخبرة والتقييمات وأقرب المواعيد بين أطباء معتمدين من مؤسسات صحية موثوقة — ثم احجز في دقائق.'
              : 'Compare experience, ratings, and next available slots across verified doctors from trusted organizations — then book in minutes.'}
          </p>
          <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-[11px] text-slate-500">
            {[
              locale === 'ar' ? 'تقييمات من زيارات مؤكدة' : 'Reviews from confirmed visits',
              locale === 'ar' ? 'أسعار واضحة قبل الحجز' : 'Clear fees before you book',
              locale === 'ar' ? 'بياناتك لا تُشارك إلا بموافقتك' : 'Data shared only with consent',
            ].map((item) => (
              <span key={item} className="flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                {item}
              </span>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[1320px] px-4 py-8 sm:px-6 sm:py-10">
        <DoctorDirectory
          doctors={demoDoctors}
          cities={cities}
          specialties={demoSpecialties}
          locale={locale}
          initial={{ q, specialty, city, sort }}
        />
      </section>
    </>
  );
}
