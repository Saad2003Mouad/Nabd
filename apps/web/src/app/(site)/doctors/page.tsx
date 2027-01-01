import type { Metadata } from 'next';
import { BadgeCheck, CheckCircle2, ShieldCheck } from 'lucide-react';
import { getLocale } from '@/lib/i18n';
import { listBookableDoctors } from '@/lib/booking';
import { PublicDoctorDirectory } from '@/components/site/public-doctor-directory';

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return locale === 'ar'
    ? {
        title: 'الأطباء',
        description: 'ابحث عن طبيب موثق حسب التخصص وموقع العمل، راجع الخدمات والأيام المتاحة، ثم احجز.',
      }
    : {
        title: 'Doctors',
        description: 'Find a verified doctor by specialty and practice location, review services and available days, then book.',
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
  let doctors: Awaited<ReturnType<typeof listBookableDoctors>> = [];
  let directoryAvailable = true;
  try {
    doctors = await listBookableDoctors();
  } catch (error) {
    directoryAvailable = false;
    console.error('[site] doctor directory is temporarily unavailable', error);
  }

  return (
    <>
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute -start-24 top-0 h-72 w-72 rounded-full bg-blue-200/30 blur-3xl" aria-hidden />
        <div className="pointer-events-none absolute -end-20 top-6 h-64 w-64 rounded-full bg-red-200/20 blur-3xl animate-float-slow" aria-hidden />
        <div className="relative mx-auto max-w-[1320px] px-6 py-12 sm:py-16">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white/80 px-3 py-1.5 text-[10px] font-bold text-blue-700">
              <BadgeCheck className="h-3.5 w-3.5" />
              {locale === 'ar' ? 'أطباء يستحقون ثقتك' : 'Doctors worthy of your trust'}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50/80 px-3 py-1.5 text-[10px] font-bold text-emerald-700">
              <ShieldCheck className="h-3.5 w-3.5" />
              {locale === 'ar' ? 'ملفات أطباء موثقة' : 'Verified doctor profiles'}
            </span>
          </div>

          <h1 className="display-xl title-gradient mt-5 max-w-3xl text-balance text-4xl sm:text-5xl lg:text-6xl">
            {locale === 'ar' ? (
              <>
                وجوه تعرف معنى
                <span className="text-blue-600"> الرعاية.</span>
              </>
            ) : (
              <>
                Faces that understand <span className="text-blue-600">care.</span>
              </>
            )}
          </h1>
          <p className="mt-4 max-w-2xl text-sm leading-7 text-slate-600">
            {locale === 'ar'
              ? 'ملفات واضحة، تخصصات دقيقة، وخيارات معروضة قبل الحجز — معلومات موثوقة تساعدك على اختيار موقع العمل والوقت.'
              : 'Clear profiles, focused specialties, and useful details before you book — so you can choose the practice location and time with confidence.'}
          </p>
          <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-[11px] text-slate-600">
            {[
              locale === 'ar' ? 'أسعار الخدمات واضحة قبل الحجز' : 'Clear service fees before you book',
              locale === 'ar' ? 'بياناتك لا تُشارك إلا بموافقتك' : 'Data shared only with consent',
              locale === 'ar' ? 'جدول موحد يمنع تعارض المواعيد' : 'A global calendar prevents double-booking',
              locale === 'ar' ? 'عربي وإنجليزي' : 'Arabic and English',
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
        <PublicDoctorDirectory
          doctors={doctors}
          locale={locale}
          directoryAvailable={directoryAvailable}
          initial={{ q, specialty, city, sort }}
        />
      </section>
    </>
  );
}
