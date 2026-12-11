import type { Metadata } from 'next';
import Link from 'next/link';
import { SlidersHorizontal, ShieldCheck, SearchX } from 'lucide-react';
import { getDictionary, getLocale } from '@/lib/i18n';
import { demoDoctors, demoSpecialties } from '@/lib/demo-data';
import { DoctorListCard } from '@/components/site/doctor-card';

export const metadata: Metadata = {
  title: 'الأطباء',
  description: 'ابحث عن طبيب معتمد حسب التخصص والمدينة، واطلع على التقييمات وأقرب المواعيد.',
};

export default async function DoctorsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const locale = await getLocale();
  const t = getDictionary(locale);
  const params = await searchParams;
  const q = typeof params.q === 'string' ? params.q.trim() : '';
  const specialty = typeof params.specialty === 'string' ? params.specialty : '';
  const city = typeof params.city === 'string' ? params.city : '';
  const sort = typeof params.sort === 'string' ? params.sort : 'recommended';

  const cities = Array.from(new Set(demoDoctors.map((doctor) => doctor.city)));

  let doctors = demoDoctors.filter((doctor) => {
    const matchesQuery =
      !q ||
      [doctor.name, doctor.nameEn, doctor.specialty, doctor.specialtyEn, doctor.organization, doctor.title]
        .join(' ')
        .toLowerCase()
        .includes(q.toLowerCase());
    const matchesSpecialty = !specialty || doctor.specialty === specialty || doctor.specialtyEn === specialty;
    const matchesCity = !city || doctor.city === city;
    return matchesQuery && matchesSpecialty && matchesCity;
  });

  if (sort === 'rating') doctors = [...doctors].sort((a, b) => b.rating - a.rating);
  if (sort === 'price') doctors = [...doctors].sort((a, b) => a.fee - b.fee);
  if (sort === 'experience') doctors = [...doctors].sort((a, b) => b.experience - a.experience);

  return (
    <>
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-6 py-10">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-blue-600">{locale === 'ar' ? 'دليل الأطباء' : 'Doctor directory'}</p>
          <h1 className="mt-2 text-3xl font-extrabold text-navy-900">{locale === 'ar' ? 'ابحث عن طبيبك' : 'Find your doctor'}</h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-500">
            {locale === 'ar'
              ? 'أطباء معتمدون من مؤسسات صحية موثوقة. قارن الخبرة والتقييمات والسعر، واحجز في دقائق.'
              : 'Verified doctors from trusted healthcare organizations. Compare experience, ratings, and fees, and book in minutes.'}
          </p>

          <form className="mt-6 rounded-2xl border border-slate-200 bg-slate-50/60 p-3">
            <div className="grid gap-2 lg:grid-cols-[1fr_180px_160px_160px_auto]">
              <input
                name="q"
                defaultValue={q}
                placeholder={t.common.searchPlaceholder}
                className="h-11 rounded-xl border border-slate-200 bg-white px-3.5 text-sm outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-500/10"
              />
              <select name="specialty" defaultValue={specialty} className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm text-navy-800">
                <option value="">{locale === 'ar' ? 'كل التخصصات' : 'All specialties'}</option>
                {demoSpecialties.map((item) => (
                  <option key={item.key} value={item.name}>{locale === 'ar' ? item.name : item.nameEn}</option>
                ))}
              </select>
              <select name="city" defaultValue={city} className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm text-navy-800">
                <option value="">{locale === 'ar' ? 'كل المدن' : 'All cities'}</option>
                {cities.map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
              <select name="sort" defaultValue={sort} className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm text-navy-800">
                <option value="recommended">{locale === 'ar' ? 'الأفضل' : 'Recommended'}</option>
                <option value="rating">{locale === 'ar' ? 'الأعلى تقييمًا' : 'Top rated'}</option>
                <option value="experience">{locale === 'ar' ? 'الأكثر خبرة' : 'Most experienced'}</option>
                <option value="price">{locale === 'ar' ? 'الأقل سعرًا' : 'Lowest fee'}</option>
              </select>
              <button type="submit" className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-navy-800 px-5 text-sm font-bold text-white transition hover:bg-navy-900">
                <SlidersHorizontal className="h-4 w-4" /> {t.common.search}
              </button>
            </div>
          </form>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-6 py-10">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-slate-500">
            {locale === 'ar' ? `${doctors.length} نتيجة` : `${doctors.length} results`}
            {q && <> · «{q}»</>}
          </p>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-[10px] font-bold text-emerald-700 ring-1 ring-emerald-100">
            <ShieldCheck className="h-3.5 w-3.5" /> {locale === 'ar' ? 'كل الأطباء المعروضين معتمدون' : 'All listed doctors are verified'}
          </span>
        </div>

        {doctors.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-20 text-center">
            <SearchX className="h-10 w-10 text-slate-300" />
            <h2 className="mt-4 text-base font-bold text-navy-900">{t.common.noResults}</h2>
            <p className="mt-1 max-w-sm text-xs leading-6 text-slate-500">
              {locale === 'ar' ? 'جرّب كلمات بحث أوسع أو أزل بعض عوامل التصفية.' : 'Try broader keywords or remove some filters.'}
            </p>
            <Link href="/doctors" className="mt-5 inline-flex h-10 items-center rounded-xl bg-navy-800 px-4 text-xs font-bold text-white">
              {locale === 'ar' ? 'إعادة ضبط البحث' : 'Reset filters'}
            </Link>
          </div>
        ) : (
          <div className="grid gap-3">
            {doctors.map((doctor) => (
              <DoctorListCard key={doctor.id} doctor={doctor} locale={locale} />
            ))}
          </div>
        )}
      </section>
    </>
  );
}
