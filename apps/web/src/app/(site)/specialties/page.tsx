import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, ShieldCheck } from 'lucide-react';
import { getLocale } from '@/lib/i18n';
import { demoSpecialties } from '@/lib/demo-data';
import { listBookableDoctors } from '@/lib/booking';
import { countDoctorsForSpecialty } from '@/lib/specialty-match';
import { pageMetadata } from '@/lib/seo';
import { PageHero } from '@/components/site/page-hero';
import { specialtyVisual } from '@/components/site/specialty-visuals';

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return pageMetadata({
    title: locale === 'ar' ? 'التخصصات' : 'Specialties',
    description:
      locale === 'ar'
        ? 'تصفح التخصصات الطبية للوصول إلى الأطباء والخدمات وأقرب المواعيد، من الرعاية الأولية إلى التخصصات الدقيقة.'
        : 'Browse medical specialties to reach doctors, services, and the next available appointments, from primary care to subspecialties.',
    path: '/specialties',
  });
}

export default async function SpecialtiesPage() {
  const locale = await getLocale();
  const ar = locale === 'ar';
  const Arrow = ar ? ArrowLeft : ArrowRight;

  const bookableDoctors = await listBookableDoctors();
  const specialties = demoSpecialties
    .concat([
      { name: 'طب العيون', nameEn: 'Ophthalmology', count: 0, key: 'eye' },
      { name: 'العظام', nameEn: 'Orthopedics', count: 0, key: 'bone' },
      { name: 'الأنف والأذن', nameEn: 'ENT', count: 0, key: 'ent' },
      { name: 'الأسنان', nameEn: 'Dentistry', count: 0, key: 'dental' },
    ])
    .map((specialty) => ({
      ...specialty,
      count: countDoctorsForSpecialty(bookableDoctors, [specialty.name, specialty.nameEn]),
    }));

  return (
    <>
      <PageHero
        locale={locale}
        eyebrow={ar ? 'التخصصات الطبية' : 'Medical specialties'}
        title={
          ar ? (
            <>
              كل تخصص…
              <span className="text-blue-600"> في مكان واحد.</span>
            </>
          ) : (
            <>
              Every specialty,
              <span className="text-blue-600"> one place.</span>
            </>
          )
        }
        description={
          ar
            ? 'اختر التخصص لعرض الأطباء الموثقين المتاحين للحجز حسب تخصصاتهم المسجلة فعليًا. الأعداد أدناه تعكس الأطباء القابلين للحجز الآن فقط.'
            : 'Choose a specialty to see licence-verified, bookable doctors by the specialties recorded on their profiles. The counts below reflect only doctors bookable right now.'
        }
      />

      <section className="relative isolate mx-auto max-w-[1320px] overflow-hidden px-6 py-12 sm:py-16">
        <span className="pointer-events-none absolute -end-20 top-10 -z-10 h-64 w-64 rounded-full bg-red-200/25 blur-[100px] animate-float-slow" aria-hidden />
        <span className="pointer-events-none absolute -start-16 bottom-8 -z-10 h-64 w-64 rounded-full bg-blue-200/30 blur-[100px] animate-aurora" aria-hidden />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {specialties.map((specialty, index) => {
            const { icon: Icon, tone } = specialtyVisual(specialty.key, specialty.nameEn);
            const red = tone === 'red';
            return (
              <Link
                key={specialty.key}
                href={`/doctors?specialty=${encodeURIComponent(specialty.name)}`}
                className="specialty-depth group relative flex min-h-[172px] flex-col justify-between overflow-hidden rounded-[24px] border border-line bg-white p-5 hover:border-navy-900 hover:bg-navy-950 hover:shadow-float"
              >
                <span
                  className={`pointer-events-none absolute -end-10 -top-10 h-28 w-28 rounded-full blur-2xl transition-colors duration-500 ${
                    red ? 'bg-red-100/80 group-hover:bg-red-500/25' : 'bg-blue-100/70 group-hover:bg-blue-400/20'
                  }`}
                  aria-hidden
                />
                <span className="pointer-events-none absolute -bottom-10 -start-8 h-24 w-24 rounded-full bg-red-500/0 blur-2xl transition-colors duration-500 group-hover:bg-red-500/20" aria-hidden />
                <span
                  className={`tabular pointer-events-none absolute -bottom-4 end-3 text-[4rem] font-light leading-none transition-colors duration-500 group-hover:text-white/[0.08] ${
                    red ? 'text-red-500/[0.08]' : 'text-navy-900/[0.05]'
                  }`}
                  aria-hidden
                >
                  {String(index + 1).padStart(2, '0')}
                </span>
                <span
                  className={`relative flex h-11 w-11 items-center justify-center rounded-2xl ring-1 transition duration-500 ${
                    red
                      ? 'bg-gradient-to-br from-red-50 to-white text-red-600 ring-red-100 group-hover:from-red-500/25 group-hover:to-red-500/5 group-hover:text-red-100 group-hover:ring-red-400/40'
                      : 'bg-gradient-to-br from-blue-50 to-sand-100 text-blue-600 ring-blue-100 group-hover:from-white/15 group-hover:to-white/5 group-hover:text-white group-hover:ring-white/15'
                  }`}
                >
                  <Icon className="h-[19px] w-[19px]" />
                </span>
                <span className="relative mt-7 flex items-end justify-between gap-2">
                  <span>
                    <span className="block text-[14px] font-bold text-navy-900 transition group-hover:text-white">
                      {ar ? specialty.name : specialty.nameEn}
                    </span>
                    <span className={`mt-0.5 block text-[10px] transition group-hover:text-blue-200/80 ${red ? 'text-red-500/80' : 'text-slate-400'}`}>
                      {specialty.count === 0
                        ? ar
                          ? 'لا يوجد طبيب متاح حاليًا'
                          : 'No bookable doctors yet'
                        : ar
                          ? `${specialty.count} ${specialty.count === 1 ? 'طبيب متاح' : 'أطباء متاحون'} للحجز`
                          : `${specialty.count} bookable ${specialty.count === 1 ? 'doctor' : 'doctors'}`}
                    </span>
                  </span>
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-line bg-white/60 text-slate-400 transition duration-300 group-hover:border-red-400/50 group-hover:bg-red-500 group-hover:text-white">
                    <Arrow className="h-3.5 w-3.5" />
                  </span>
                </span>
              </Link>
            );
          })}
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-4 rounded-[24px] border border-line bg-white p-6 shadow-card sm:flex-row sm:items-center">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-navy-950">
              <ShieldCheck className="h-4 w-4 text-red-500" />
              {ar ? 'لم تجد تخصصك؟' : 'Can’t find your specialty?'}
            </h2>
            <p className="mt-1 max-w-lg text-xs leading-6 text-slate-500">
              {ar
                ? 'ابدأ من دليل الأطباء وابحث بالاسم أو الخدمة، أو تصفح المؤسسات القريبة منك.'
                : 'Start from the doctor directory and search by name or service, or browse organizations near you.'}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/doctors" className="inline-flex h-10 items-center rounded-full bg-navy-950 px-4 text-xs font-bold text-white transition hover:bg-blue-700">
              {ar ? 'دليل الأطباء' : 'Doctor directory'}
            </Link>
            <Link href="/organizations" className="inline-flex h-10 items-center rounded-full border border-line px-4 text-xs font-bold text-navy-800 transition hover:border-red-200 hover:bg-red-50/40">
              {ar ? 'المؤسسات' : 'Organizations'}
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
