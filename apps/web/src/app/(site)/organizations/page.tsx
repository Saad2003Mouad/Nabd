import type { Metadata } from 'next';
import Link from 'next/link';
import { Building2, PlusCircle, SearchX, ShieldCheck } from 'lucide-react';
import { getDictionary, getLocale } from '@/lib/i18n';
import { listPublishedOrganizationCities, listPublishedOrganizations } from '@/lib/organizations';
import { pageMetadata } from '@/lib/seo';
import { PublicOrganizationCard } from '@/components/site/public-organization-card';

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return pageMetadata({
    title: locale === 'ar' ? 'المؤسسات الصحية' : 'Healthcare organizations',
    description:
      locale === 'ar'
        ? 'تصفح المؤسسات الصحية المعتمدة والمنشورة على منصة نبض: عيادات، مستشفيات، مختبرات، ومراكز أشعة، مع الخدمات والأطباء قبل الحجز.'
        : 'Browse approved and published healthcare organizations on NABD: clinics, hospitals, laboratories, and imaging centers, with services and doctors before booking.',
    path: '/organizations',
  });
}

const typeFilters = [
  { key: '', ar: 'الكل', en: 'All' },
  { key: 'CLINIC', ar: 'عيادات', en: 'Clinics' },
  { key: 'HOSPITAL', ar: 'مستشفيات', en: 'Hospitals' },
  { key: 'MEDICAL_CENTER', ar: 'مراكز طبية', en: 'Medical centers' },
  { key: 'LABORATORY', ar: 'مختبرات', en: 'Laboratories' },
  { key: 'IMAGING_CENTER', ar: 'مراكز أشعة', en: 'Imaging centers' },
];

export default async function OrganizationsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const locale = await getLocale();
  const ar = locale === 'ar';
  const t = getDictionary(locale);
  const params = await searchParams;
  const rawType = typeof params.type === 'string' ? params.type : '';
  const type = typeFilters.some((filter) => filter.key === rawType) ? rawType : '';
  const city = typeof params.city === 'string' ? params.city : '';
  const q = typeof params.q === 'string' ? params.q.trim() : '';

  const [organizations, cities] = await Promise.all([
    listPublishedOrganizations({ q: q || undefined, type: type || undefined, city: city || undefined }),
    listPublishedOrganizationCities(),
  ]);

  const typeHref = (key: string) => {
    const next = new URLSearchParams();
    if (key) next.set('type', key);
    if (q) next.set('q', q);
    if (city) next.set('city', city);
    const search = next.toString();
    return search ? `/organizations?${search}` : '/organizations';
  };

  return (
    <>
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute -end-24 top-0 h-72 w-72 rounded-full bg-blue-200/30 blur-3xl" aria-hidden />
        <div className="pointer-events-none absolute -start-20 top-6 h-64 w-64 rounded-full bg-red-200/20 blur-3xl animate-float-slow" aria-hidden />
        <div className="relative mx-auto max-w-[1320px] px-6 py-12 sm:py-16">
          <p className="eyebrow">{ar ? 'دليل المؤسسات' : 'Organization directory'}</p>
          <h1 className="display-xl title-gradient mt-3 max-w-3xl text-balance text-4xl sm:text-5xl lg:text-6xl">
            {ar ? 'مؤسسات صحية، بمعيار واحد واضح.' : 'Healthcare organizations, one clear standard.'}
          </h1>
          <p className="mt-4 max-w-2xl text-sm leading-7 text-slate-600">
            {ar
              ? 'عيادات ومستشفيات ومختبرات ومراكز أشعة معتمدة من نبض واختارت نشر صفحتها العامة. الخدمات والأسعار والأطباء المعروضون هنا بيانات حقيقية أدخلتها المؤسسات والأطباء، ولا يظهر أي طبيب للحجز إلا بترخيص موثق وارتباط نشط وجدول معتمد.'
              : 'Clinics, hospitals, laboratories, and imaging centers approved by NABD that chose to publish their public page. Services, fees, and doctors shown here are real data entered by organizations and doctors; a doctor only appears for booking with a verified licence, active affiliation, and an approved schedule.'}
          </p>

          <form className="mt-6 grid gap-2 rounded-[22px] border border-line bg-white p-2.5 shadow-card sm:grid-cols-[1fr_180px_auto]">
            <input
              name="q"
              defaultValue={q}
              placeholder={ar ? 'ابحث باسم المؤسسة أو الخدمة…' : 'Search by organization or service…'}
              className="h-11 rounded-xl border border-line bg-sand-50/60 px-3.5 text-sm outline-none transition focus:border-blue-300 focus:bg-white focus:ring-4 focus:ring-blue-500/10"
            />
            <select name="city" defaultValue={city} className="h-11 rounded-xl border border-line bg-white px-3 text-sm text-navy-800 outline-none focus:border-blue-300">
              <option value="">{ar ? 'كل المدن' : 'All cities'}</option>
              {cities.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
            <button className="h-11 rounded-xl bg-navy-900 px-6 text-sm font-bold text-white transition hover:bg-blue-700">{t.common.search}</button>
            {type && <input type="hidden" name="type" value={type} />}
          </form>

          <div className="mt-4 flex flex-wrap gap-1.5">
            {typeFilters.map((filter) => (
              <Link
                key={filter.key || 'all'}
                href={typeHref(filter.key)}
                className={`rounded-full px-3.5 py-1.5 text-[11px] font-bold transition ${
                  type === filter.key ? 'bg-navy-900 text-white' : 'border border-line bg-white/80 text-slate-600 hover:border-blue-300'
                }`}
              >
                {ar ? filter.ar : filter.en}
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[1320px] px-6 py-10">
        <div className="mb-5 flex items-center justify-between">
          <p className="text-xs text-slate-500">
            {ar
              ? `${organizations.length} ${organizations.length === 1 ? 'مؤسسة منشورة' : 'مؤسسة منشورة'}`
              : `${organizations.length} published ${organizations.length === 1 ? 'organization' : 'organizations'}`}
          </p>
          <span className="inline-flex items-center gap-1.5 text-[10px] font-bold text-emerald-700">
            <ShieldCheck className="h-3.5 w-3.5" /> {ar ? 'معتمدة من نبض' : 'NABD approved'}
          </span>
        </div>

        {organizations.length === 0 ? (
          <div className="flex flex-col items-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-20 text-center">
            <SearchX className="h-10 w-10 text-slate-300" />
            <h2 className="mt-4 text-base font-bold text-navy-900">{t.common.noResults}</h2>
            <p className="mx-auto mt-2 max-w-md text-[11px] leading-6 text-slate-500">
              {ar
                ? 'تظهر المؤسسة هنا بعد اعتمادها من منصة نبض ونشر صفحتها من لوحة المؤسسة مع فرع نشط وخدمة قابلة للحجز وطبيب مرتبط وجدول معتمد.'
                : 'An organization appears here after NABD approval and publishing from its console, with an active branch, a bookable service, an affiliated doctor, and an approved schedule.'}
            </p>
            {(q || type || city) ? (
              <Link href="/organizations" className="mt-5 inline-flex h-10 items-center rounded-xl bg-navy-800 px-4 text-xs font-bold text-white">
                {ar ? 'عرض الكل' : 'View all'}
              </Link>
            ) : (
              <Link href="/join?path=organization" className="mt-5 inline-flex h-10 items-center gap-1.5 rounded-xl bg-navy-800 px-4 text-xs font-bold text-white">
                <PlusCircle className="h-3.5 w-3.5" />
                {ar ? 'سجّل مؤسستك' : 'Register your organization'}
              </Link>
            )}
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {organizations.map((organization) => (
              <PublicOrganizationCard key={organization.id} organization={organization} locale={locale} />
            ))}
          </div>
        )}

        <div className="mt-10 flex flex-col items-center justify-between gap-4 rounded-[22px] border border-line bg-white p-6 shadow-card sm:flex-row">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-600"><Building2 className="h-5 w-5" /></span>
            <div>
              <p className="text-sm font-bold text-navy-900">{ar ? 'تدير مؤسسة صحية؟' : 'Run a healthcare organization?'}</p>
              <p className="text-[11px] text-slate-500">{ar ? 'قدّم طلب الانضمام، وبعد الاعتماد جهّز فروعك وخدماتك وأطباءك وانشر صفحتك.' : 'Apply to join, then after approval set up branches, services, and doctors and publish your page.'}</p>
            </div>
          </div>
          <Link href="/join?path=organization" className="inline-flex h-10 items-center gap-2 rounded-full bg-navy-900 px-4 text-xs font-bold text-white transition hover:bg-blue-700">
            {ar ? 'طلب الانضمام' : 'Apply now'} <PlusCircle className="h-3.5 w-3.5" />
          </Link>
        </div>
      </section>
    </>
  );
}
