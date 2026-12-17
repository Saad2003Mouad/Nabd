import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Building2,
  CalendarCheck2,
  CheckCircle2,
  Clock,
  Info,
  MapPin,
  Phone,
  ShieldCheck,
  Stethoscope,
  Video,
} from 'lucide-react';
import { getLocale } from '@/lib/i18n';
import { formatMoney } from '@/lib/format';
import { pageMetadata } from '@/lib/seo';
import { getPublishedOrganizationBySlug } from '@/lib/organizations';
import { listBookableDoctors } from '@/lib/booking';
import { PublicDoctorCard } from '@/components/site/public-doctor-directory';
import { organizationTypeLabel } from '@/components/site/public-organization-card';

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const locale = await getLocale();
  const { slug } = await params;
  const organization = await getPublishedOrganizationBySlug(slug);
  if (!organization) {
    return { title: locale === 'ar' ? 'مؤسسة غير موجودة' : 'Organization not found' };
  }
  return pageMetadata({
    title: organization.name,
    description:
      organization.description ||
      (locale === 'ar'
        ? `صفحة ${organization.name} على منصة نبض: الفروع والخدمات والأطباء المتاحون للحجز.`
        : `${organization.name} on NABD: branches, services, and doctors available for booking.`),
    path: `/organizations/${organization.slug}`,
  });
}

export default async function OrganizationDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const locale = await getLocale();
  const ar = locale === 'ar';
  const { slug } = await params;
  const organization = await getPublishedOrganizationBySlug(slug);
  if (!organization) notFound();

  const doctors = await listBookableDoctors({ organizationId: organization.id });
  const Arrow = ar ? ArrowLeft : ArrowRight;
  const typeLabel = organizationTypeLabel(organization.type, locale);

  const offeredServiceIds = new Set(
    doctors.flatMap((doctor) =>
      doctor.practices
        .filter((practice) => practice.organizationId === organization.id)
        .flatMap((practice) => practice.services.map((service) => service.id)),
    ),
  );
  const offeredServices = organization.services.filter((service) => offeredServiceIds.has(service.id));
  const otherServices = organization.services.filter((service) => !offeredServiceIds.has(service.id));
  const firstDoctor = doctors[0];

  return (
    <>
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute -start-28 -top-40 h-[420px] w-[420px] rounded-full bg-blue-300/20 blur-[100px]" aria-hidden />
        <div className="pointer-events-none absolute -end-24 top-6 h-[320px] w-[320px] rounded-full bg-red-300/10 blur-[100px]" aria-hidden />

        <div className="relative mx-auto max-w-[1320px] px-6 py-8 sm:py-12">
          <nav aria-label={ar ? 'مسار التنقل' : 'Breadcrumb'} className="mb-6 flex flex-wrap items-center gap-1.5 text-[10px] font-semibold text-slate-400">
            <Link href="/" className="transition hover:text-navy-900">{ar ? 'الرئيسية' : 'Home'}</Link>
            <span className="text-slate-300">/</span>
            <Link href="/organizations" className="transition hover:text-navy-900">{ar ? 'المؤسسات' : 'Organizations'}</Link>
            <span className="text-slate-300">/</span>
            <span className="text-slate-600">{organization.name}</span>
          </nav>

          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
              <span className="relative flex h-20 w-20 shrink-0 items-center justify-center rounded-[24px] bg-navy-950 text-white shadow-brand sm:h-24 sm:w-24">
                <span className="pointer-events-none absolute inset-0 rounded-[24px] bg-[radial-gradient(circle_at_30%_20%,rgba(15,155,224,0.45),transparent_60%)]" aria-hidden />
                <Building2 className="relative h-9 w-9 sm:h-10 sm:w-10" />
              </span>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[9px] font-bold text-emerald-700">
                    <BadgeCheck className="h-3 w-3" />
                    {ar ? 'مؤسسة معتمدة ومنشورة على نبض' : 'NABD-approved & published'}
                  </span>
                  {organization.publishedAt ? (
                    <span className="text-[9px] font-semibold text-slate-400">
                      {ar ? 'منشورة منذ ' : 'Published '}
                      {new Intl.DateTimeFormat(ar ? 'ar-YE' : 'en-US', { dateStyle: 'medium', numberingSystem: 'latn' }).format(organization.publishedAt)}
                    </span>
                  ) : null}
                </div>
                <h1 className="display-xl title-gradient mt-3 text-4xl sm:text-5xl">{organization.name}</h1>
                <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-semibold text-slate-500">
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-blue-500" />
                    {typeLabel}
                    {organization.city ? ` · ${organization.city}` : ''}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Stethoscope className="h-3.5 w-3.5 text-blue-500" />
                    {doctors.length} {ar ? 'طبيبًا متاحًا للحجز' : 'bookable doctors'}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Building2 className="h-3.5 w-3.5 text-blue-500" />
                    {organization.branches.length} {ar ? (organization.branches.length === 1 ? 'فرع' : 'فروع') : organization.branches.length === 1 ? 'branch' : 'branches'}
                  </span>
                  {organization.phone ? (
                    <span className="inline-flex items-center gap-1.5" dir="ltr">
                      <Phone className="h-3.5 w-3.5 text-blue-500" />
                      {organization.phone}
                    </span>
                  ) : null}
                </p>
                {organization.description ? (
                  <p className="mt-3 max-w-2xl text-sm leading-8 text-slate-600">{organization.description}</p>
                ) : null}
              </div>
            </div>

            {doctors.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {firstDoctor ? (
                  <Link
                    href={`/doctors/${firstDoctor.id}?organization=${organization.slug}`}
                    className="group inline-flex h-11 items-center gap-2 rounded-full bg-navy-950 px-5 text-sm font-bold text-white shadow-sm transition hover:bg-blue-700"
                  >
                    <CalendarCheck2 className="h-4 w-4" />
                    {ar ? 'احجز موعدًا' : 'Book an appointment'}
                    <Arrow className="h-4 w-4 transition-transform group-hover:-translate-x-0.5 rtl:group-hover:translate-x-0.5" />
                  </Link>
                ) : null}
                <Link
                  href="#organization-doctors"
                  className="inline-flex h-11 items-center gap-2 rounded-full border border-navy-200 bg-white px-5 text-sm font-bold text-navy-900 transition hover:border-blue-300 hover:bg-blue-50"
                >
                  {ar ? 'أطباء المؤسسة' : 'Organization doctors'}
                </Link>
              </div>
            ) : null}
          </div>
        </div>
      </section>

      <section className="mx-auto grid max-w-[1320px] gap-8 px-6 py-10 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          {organization.branches.length > 0 ? (
            <div className="rounded-[24px] border border-line bg-white p-5 shadow-card sm:p-6">
              <h2 className="flex items-center gap-2 text-sm font-bold text-navy-900">
                <Building2 className="h-4 w-4 text-blue-500" />
                {ar ? 'الفروع والمواقع' : 'Branches & locations'}
              </h2>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {organization.branches.map((branch) => (
                  <div key={branch.id} className="rounded-2xl border border-slate-100 bg-slate-50/60 p-3.5">
                    <p className="flex flex-wrap items-center gap-2 text-xs font-bold text-navy-900">
                      {branch.name}
                      {branch.isPrimary ? (
                        <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[8px] font-bold text-blue-700">
                          {ar ? 'الفرع الرئيسي' : 'Main branch'}
                        </span>
                      ) : null}
                    </p>
                    <p className="mt-1 flex items-start gap-1.5 text-[10px] leading-5 text-slate-500">
                      <MapPin className="mt-0.5 h-3 w-3 shrink-0 text-slate-400" />
                      <span>
                        {[branch.address, branch.city].filter(Boolean).join(' · ') || (ar ? 'العنوان غير مضاف بعد' : 'Address not added yet')}
                      </span>
                    </p>
                    {branch.phone ? (
                      <p className="mt-1 inline-flex items-center gap-1.5 text-[10px] text-slate-500" dir="ltr">
                        <Phone className="h-3 w-3 text-slate-400" />
                        {branch.phone}
                      </p>
                    ) : null}
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          {organization.departments.length > 0 ? (
            <div className="rounded-[24px] border border-line bg-white p-5 shadow-card sm:p-6">
              <h2 className="flex items-center gap-2 text-sm font-bold text-navy-900">
                <Stethoscope className="h-4 w-4 text-blue-500" />
                {ar ? 'الأقسام' : 'Departments'}
              </h2>
              <div className="mt-3 flex flex-wrap gap-2">
                {organization.departments.map((department) => (
                  <span key={department.id} className="rounded-full border border-line bg-white px-3 py-1.5 text-[10px] font-semibold text-slate-600">
                    {department.name}
                  </span>
                ))}
              </div>
            </div>
          ) : null}

          <div className="rounded-[24px] border border-line bg-white p-5 shadow-card sm:p-6">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <h2 className="title-gradient text-lg font-bold sm:text-xl">{ar ? 'الخدمات والأسعار' : 'Services & fees'}</h2>
              <span className="text-[9px] font-semibold text-slate-400">
                {ar ? 'الخدمات والأسعار تحددها المؤسسة' : 'Services and prices are defined by the organization'}
              </span>
            </div>
            {offeredServices.length > 0 ? (
              <div className="mt-4 divide-y divide-line">
                {offeredServices.map((service) => (
                  <div key={service.id} className="flex flex-wrap items-center justify-between gap-3 py-3.5">
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-2 text-xs font-bold text-navy-900">
                        {service.type === 'TELEMEDICINE' ? <Video className="h-3.5 w-3.5 text-blue-500" /> : null}
                        {service.name}
                      </p>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[10px] text-slate-400">
                        {service.department ? <span>{service.department.name}</span> : null}
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-2.5 w-2.5" />
                          {service.durationMinutes} {ar ? 'دقيقة' : 'min'}
                        </span>
                      </p>
                    </div>
                    <div className="flex items-center gap-4">
                      <span className="text-xs font-extrabold text-navy-900">
                        {formatMoney(Number(service.price ?? 0), service.currency, locale)}
                      </span>
                      {firstDoctor ? (
                        <Link
                          href={`/doctors/${firstDoctor.id}?organization=${organization.slug}`}
                          className="inline-flex h-8 items-center rounded-lg bg-blue-50 px-3 text-[10px] font-bold text-blue-700 transition hover:bg-navy-900 hover:text-white"
                        >
                          {ar ? 'اختر طبيبًا' : 'Choose doctor'}
                        </Link>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-4 rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-8 text-center text-[11px] leading-6 text-slate-500">
                {ar
                  ? 'لا توجد خدمات جاهزة للحجز بعد. تظهر الخدمة بعد ربطها بطبيب موثق مصرح له بها وجدول عمل معتمد.'
                  : 'No services are ready for booking yet. A service appears once assigned to a verified, authorized doctor with an approved schedule.'}
              </p>
            )}
            {otherServices.length > 0 ? (
              <div className="mt-5 border-t border-line pt-4">
                <p className="text-[10px] font-bold text-slate-500">
                  {ar ? 'خدمات أخرى في قائمة المؤسسة (لم يُسند لها طبيب بعد)' : 'Other services in the organization catalog (no doctor assigned yet)'}
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {otherServices.map((service) => (
                    <span key={service.id} className="rounded-full bg-slate-50 px-2.5 py-1 text-[9px] font-semibold text-slate-500 ring-1 ring-slate-100">
                      {service.name} · {formatMoney(Number(service.price ?? 0), service.currency, locale)}
                    </span>
                  ))}
                </div>
              </div>
            ) : null}
          </div>

          <div id="organization-doctors" className="scroll-mt-28">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="title-gradient text-lg font-bold sm:text-xl">{ar ? 'أطباء المؤسسة' : 'Organization doctors'}</h2>
                <p className="mt-1 text-[10px] text-slate-400">
                  {ar
                    ? 'أطباء موثقو الترخيص، مرتبطون بهذه المؤسسة بموافقة الطرفين، ولديهم خدمات مصرح بها وجدول معتمد.'
                    : 'Licence-verified doctors actively affiliated with this organization by mutual consent, with authorized services and an approved schedule.'}
                </p>
              </div>
              <Link href={`/doctors?q=${encodeURIComponent(organization.name)}`} className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-700 hover:text-navy-900">
                {ar ? 'دليل الأطباء' : 'Doctor directory'}
                <Arrow className="h-3 w-3" />
              </Link>
            </div>
            {doctors.length > 0 ? (
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                {doctors.map((doctor) => (
                  <PublicDoctorCard key={doctor.id} doctor={doctor} locale={locale} organizationSlug={organization.slug} />
                ))}
              </div>
            ) : (
              <div className="mt-4 rounded-2xl border border-dashed border-line bg-white p-5">
                <p className="text-xs font-bold text-navy-900">
                  {ar ? 'لا يوجد أطباء متاحون للحجز في هذه المؤسسة بعد' : 'No bookable doctors at this organization yet'}
                </p>
                <p className="mt-1 text-[11px] leading-6 text-slate-500">
                  {ar
                    ? 'يظهر الطبيب هنا بعد توثيق ترخيصه، وموافقة الطرفين على الارتباط بفرع نشط، وتحديد خدمة مصرح بها، واعتماد جدول عمله من المؤسسة.'
                    : 'A doctor appears here once their licence is verified, both sides consent to an active branch affiliation, an authorized service is assigned, and the organization approves their schedule.'}
                </p>
                <Link href="/doctors" className="mt-3 inline-flex text-[11px] font-bold text-blue-600 hover:text-navy-800">
                  {ar ? 'تصفح دليل الأطباء' : 'Browse the doctor directory'}
                </Link>
              </div>
            )}
          </div>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-[124px] lg:self-start">
          <div className="overflow-hidden rounded-[26px] border border-line bg-white shadow-card">
            <div className="relative bg-navy-950 p-5 text-white">
              <div className="pointer-events-none absolute -end-10 -top-12 h-32 w-32 rounded-full bg-blue-500/25 blur-2xl" aria-hidden />
              <p className="relative text-[9px] font-bold uppercase tracking-[0.2em] text-blue-300">{ar ? 'الخطوة التالية' : 'Next step'}</p>
              <p className="relative mt-2 text-lg font-semibold leading-7">{ar ? 'اختر الطبيب والموقع ثم الخدمة والوقت.' : 'Choose a doctor and location, then service and time.'}</p>
              <p className="relative mt-2 text-[11px] leading-6 text-blue-100/70">
                {ar
                  ? 'كل موعد مرتبط بمؤسسة وفرع وطبيب وخدمة محددين. التوفر يُحسب من الجدول الكامل للطبيب عبر جميع مواقع عمله لمنع التعارض.'
                  : 'Every appointment specifies an organization, branch, doctor, and service. Availability is computed from the doctor’s full calendar across all locations to prevent conflicts.'}
              </p>
            </div>
            <div className="p-4">
              {firstDoctor ? (
                <Link
                  href={`/doctors/${firstDoctor.id}?organization=${organization.slug}`}
                  className="group flex h-11 items-center justify-center gap-2 rounded-xl bg-blue-600 text-sm font-bold text-white transition hover:bg-blue-700"
                >
                  <CalendarCheck2 className="h-4 w-4" />
                  {ar ? 'ابدأ الحجز' : 'Start booking'}
                  <Arrow className="h-4 w-4 transition-transform group-hover:-translate-x-0.5 rtl:group-hover:translate-x-0.5" />
                </Link>
              ) : (
                <Link
                  href="/doctors"
                  className="flex h-11 items-center justify-center gap-2 rounded-xl bg-navy-900 text-sm font-bold text-white transition hover:bg-blue-700"
                >
                  <Stethoscope className="h-4 w-4" />
                  {ar ? 'تصفح الأطباء المتاحين' : 'Browse bookable doctors'}
                </Link>
              )}
              <Link
                href="/organizations"
                className="mt-2 flex h-10 items-center justify-center rounded-xl border border-line text-xs font-bold text-navy-800 transition hover:bg-sand-50"
              >
                {ar ? 'كل المؤسسات' : 'All organizations'}
              </Link>
            </div>
          </div>

          <div className="rounded-[24px] border border-line bg-white p-4 shadow-card">
            <h3 className="flex items-center gap-2 text-xs font-bold text-navy-900">
              <Info className="h-4 w-4 text-blue-500" />
              {ar ? 'بيانات موثوقة' : 'Trusted data'}
            </h3>
            <p className="mt-2 text-[10px] leading-5 text-slate-500">
              {ar
                ? 'تظهر هذه الصفحة فقط بعد اعتماد المؤسسة من منصة نبض ونشرها لصفحتها من لوحة المؤسسة. لا تنشئ نبض خدمات أو أسعارًا أو جداول نيابة عن المؤسسة.'
                : 'This page appears only after NABD approval and the organization publishing it from its console. NABD never invents services, prices, or schedules on the organization’s behalf.'}
            </p>
          </div>

          <div className="rounded-[24px] border border-line bg-blue-50/60 p-4">
            <h3 className="flex items-center gap-2 text-xs font-bold text-navy-900">
              <ShieldCheck className="h-4 w-4 text-blue-600" />
              {ar ? 'لماذا نبض؟' : 'Why NABD?'}
            </h3>
            <ul className="mt-2.5 grid gap-2">
              {[
                ar ? 'سجل طبي موحد بين المؤسسات' : 'One record across organizations',
                ar ? 'موافقات بنطاق ومدة قابلة للسحب' : 'Scoped, revocable consent',
                ar ? 'سجل تدقيق لكل وصول' : 'Audit trail for every access',
              ].map((item) => (
                <li key={item} className="flex items-start gap-2 text-[10px] leading-5 text-slate-600">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" /> {item}
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </section>
    </>
  );
}
