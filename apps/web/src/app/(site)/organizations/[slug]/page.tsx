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
  FlaskConical,
  Info,
  MapPin,
  ScanLine,
  ShieldCheck,
  Stethoscope,
} from 'lucide-react';
import { getLocale } from '@/lib/i18n';
import { demoDoctors, demoOrganizations, organizationServices } from '@/lib/demo-data';
import { localizeOrganization, localizeService } from '@/lib/demo-i18n';
import { formatMoney } from '@/lib/format';
import { pageMetadata } from '@/lib/seo';
import { DoctorCard } from '@/components/site/doctor-card';

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const locale = await getLocale();
  const { slug } = await params;
  const organization = demoOrganizations.find((item) => item.slug === slug);
  if (!organization) {
    return { title: locale === 'ar' ? 'مؤسسة غير موجودة' : 'Organization not found' };
  }
  const view = localizeOrganization(organization, locale);
  return pageMetadata({
    title: view.name,
    description: view.description,
    path: `/organizations/${organization.slug}`,
  });
}

const typeIcon = {
  CLINIC: Stethoscope,
  HOSPITAL: Building2,
  MEDICAL_CENTER: Building2,
  LABORATORY: FlaskConical,
  IMAGING_CENTER: ScanLine,
} as const;

export default async function OrganizationDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const locale = await getLocale();
  const { slug } = await params;
  const organization = demoOrganizations.find((item) => item.slug === slug);
  if (!organization) notFound();

  const ar = locale === 'ar';
  const Icon = typeIcon[organization.type] ?? Building2;
  const view = localizeOrganization(organization, locale);
  const Arrow = ar ? ArrowLeft : ArrowRight;
  const doctors = demoDoctors.filter((doctor) => doctor.organizationSlug === organization.slug);
  const services = organizationServices.slice(0, 6).map((service) => ({
    ...service,
    view: localizeService(service, locale),
  }));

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
            <span className="text-slate-600">{view.name}</span>
          </nav>

          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
              <span className="relative flex h-20 w-20 shrink-0 items-center justify-center rounded-[24px] bg-navy-950 text-white shadow-brand sm:h-24 sm:w-24">
                <span className="pointer-events-none absolute inset-0 rounded-[24px] bg-[radial-gradient(circle_at_30%_20%,rgba(15,155,224,0.45),transparent_60%)]" aria-hidden />
                <Icon className="relative h-9 w-9 sm:h-10 sm:w-10" />
              </span>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white/80 px-3 py-1 text-[9px] font-bold text-blue-700 shadow-sm backdrop-blur">
                    <ShieldCheck className="h-3 w-3" />
                    {ar ? 'ملف توضيحي' : 'Illustrative profile'}
                  </span>
                  {organization.verified ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[9px] font-bold text-emerald-700 ring-1 ring-emerald-100">
                      <BadgeCheck className="h-3 w-3" /> {ar ? 'بيانات معتمدة في النموذج' : 'Verified in this demo'}
                    </span>
                  ) : null}
                </div>
                <h1 className="display-xl title-gradient mt-3 text-4xl sm:text-5xl">{view.name}</h1>
                <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-semibold text-slate-500">
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-blue-500" /> {view.typeLabel} · {view.area}، {view.city}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Stethoscope className="h-3.5 w-3.5 text-blue-500" /> {organization.doctors} {ar ? 'طبيبًا' : 'doctors'}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Building2 className="h-3.5 w-3.5 text-blue-500" /> {organization.services} {ar ? 'خدمة' : 'services'}
                  </span>
                </p>
                <p className="mt-3 max-w-2xl text-sm leading-8 text-slate-600">{view.description}</p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <Link
                href={`/patient/book?organization=${organization.slug}`}
                className="group inline-flex h-11 items-center gap-2 rounded-full bg-navy-950 px-5 text-sm font-bold text-white shadow-sm transition hover:bg-blue-700"
              >
                <CalendarCheck2 className="h-4 w-4" />
                {ar ? 'احجز في المؤسسة' : 'Book here'}
                <Arrow className="h-4 w-4 transition-transform group-hover:-translate-x-0.5 rtl:group-hover:translate-x-0.5" />
              </Link>
              <Link
                href={`/doctors?q=${encodeURIComponent(view.name)}`}
                className="inline-flex h-11 items-center gap-2 rounded-full border border-navy-200 bg-white px-5 text-sm font-bold text-navy-900 transition hover:border-blue-300 hover:bg-blue-50"
              >
                {ar ? 'أطباء المؤسسة' : 'Organization doctors'}
              </Link>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap gap-1.5">
            {view.tags.map((tag) => (
              <span key={tag} className="rounded-full border border-line bg-white/75 px-3 py-1 text-[10px] font-semibold text-slate-600">
                {tag}
              </span>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto grid max-w-[1320px] gap-8 px-6 py-10 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-[24px] border border-line bg-white p-5 shadow-card">
              <h2 className="flex items-center gap-2 text-sm font-bold text-navy-900">
                <CalendarCheck2 className="h-4 w-4 text-blue-500" />
                {ar ? 'ما يمكنك فعله هنا' : 'What you can do here'}
              </h2>
              <ul className="mt-4 grid gap-3 text-xs leading-6 text-slate-600">
                {[
                  ar ? 'حجز موعد في مؤسسة محددة، مع ظهور رسوم الخدمة قبل التأكيد.' : 'Book an appointment at a specific organization, with the fee shown before confirmation.',
                  ar ? 'مراجعة الأطباء المرتبطين بالمؤسسة وتخصصاتهم.' : 'Review the doctors linked to the organization and their specialties.',
                  ar ? 'الوصول إلى سجل موحد بموافقة محددة النطاق والمدة.' : 'Access one health record under scoped, time-limited consent.',
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-[24px] border border-line bg-white p-5 shadow-card">
              <h2 className="flex items-center gap-2 text-sm font-bold text-navy-900">
                <ShieldCheck className="h-4 w-4 text-blue-500" />
                {ar ? 'الخصوصية والحدود' : 'Privacy and boundaries'}
              </h2>
              <ul className="mt-4 grid gap-3 text-xs leading-6 text-slate-600">
                {[
                  ar ? 'لا تُشارك بياناتك مع مؤسسة أخرى دون موافقتك.' : 'Your data is not shared with another organization without your consent.',
                  ar ? 'كل وصول إلى السجل يُسجَّل في سجل تدقيق.' : 'Every record access is written to an audit trail.',
                  ar ? 'المنصة لا تشخّص ولا تصف دواءً تلقائيًا.' : 'The platform does not diagnose or prescribe automatically.',
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="rounded-[24px] border border-line bg-white p-5 shadow-card sm:p-6">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <h2 className="title-gradient text-lg font-bold sm:text-xl">{ar ? 'الخدمات والأسعار' : 'Services & fees'}</h2>
              <span className="text-[9px] font-semibold text-slate-400">{ar ? 'أسعار توضيحية لهذه النسخة' : 'Illustrative fees in this build'}</span>
            </div>
            <div className="mt-4 divide-y divide-line">
              {services.map((service) => (
                <div key={service.id} className="flex flex-wrap items-center justify-between gap-3 py-3.5">
                  <div>
                    <p className="text-xs font-bold text-navy-900">{service.view.name}</p>
                    <p className="mt-0.5 text-[10px] text-slate-400">
                      {service.view.department} · {service.duration} {ar ? 'دقيقة' : 'min'}
                    </p>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className="text-xs font-extrabold text-navy-900">{formatMoney(service.price, 'YER', locale)}</span>
                    <Link
                      href={`/patient/book?organization=${organization.slug}&service=${service.id}`}
                      className="inline-flex h-8 items-center rounded-lg bg-blue-50 px-3 text-[10px] font-bold text-blue-700 transition hover:bg-navy-900 hover:text-white"
                    >
                      {ar ? 'احجز' : 'Book'}
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="title-gradient text-lg font-bold sm:text-xl">{ar ? 'أطباء المؤسسة' : 'Organization doctors'}</h2>
                <p className="mt-1 text-[10px] text-slate-400">
                  {ar ? 'ملفات توضيحية تعرض التخصص والخبرة قبل الحجز.' : 'Illustrative profiles showing specialty and experience before booking.'}
                </p>
              </div>
              <Link href={`/doctors?q=${encodeURIComponent(view.name)}`} className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-700 hover:text-navy-900">
                {ar ? 'عرض الكل' : 'View all'}
                <Arrow className="h-3 w-3" />
              </Link>
            </div>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {doctors.map((doctor) => (
                <DoctorCard key={doctor.id} doctor={doctor} locale={locale} />
              ))}
              {doctors.length === 0 && (
                <div className="rounded-2xl border border-dashed border-line bg-white p-5 sm:col-span-2">
                  <p className="text-xs font-bold text-navy-900">
                    {ar ? 'لا يوجد أطباء منشورون لهذه المؤسسة بعد' : 'No doctors are listed for this organization yet'}
                  </p>
                  <p className="mt-1 text-[11px] leading-6 text-slate-500">
                    {ar
                      ? 'تظهر ملفات الأطباء هنا بعد نشر جداول الأطباء.'
                      : 'Doctor profiles appear here once schedules are published.'}
                  </p>
                  <Link href="/doctors" className="mt-3 inline-flex text-[11px] font-bold text-blue-600 hover:text-navy-800">
                    {ar ? 'تصفح دليل الأطباء' : 'Browse the doctor directory'}
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-[124px] lg:self-start">
          <div className="overflow-hidden rounded-[26px] border border-line bg-white shadow-card">
            <div className="relative bg-navy-950 p-5 text-white">
              <div className="pointer-events-none absolute -end-10 -top-12 h-32 w-32 rounded-full bg-blue-500/25 blur-2xl" aria-hidden />
              <p className="relative text-[9px] font-bold uppercase tracking-[0.2em] text-blue-300">{ar ? 'الخطوة التالية' : 'Next step'}</p>
              <p className="relative mt-2 text-lg font-semibold leading-7">{ar ? 'اختر الخدمة والوقت المناسب.' : 'Choose your service and time.'}</p>
              <p className="relative mt-2 text-[11px] leading-6 text-blue-100/70">
                {ar
                  ? 'تظهر رسوم الخدمة قبل تأكيد الحجز، ويمكنك إلغاء الموعد وفق سياسة المؤسسة.'
                  : 'The fee is shown before you confirm, and cancellation follows the organization policy.'}
              </p>
            </div>
            <div className="p-4">
              <Link
                href={`/patient/book?organization=${organization.slug}`}
                className="group flex h-11 items-center justify-center gap-2 rounded-xl bg-blue-600 text-sm font-bold text-white transition hover:bg-blue-700"
              >
                <CalendarCheck2 className="h-4 w-4" />
                {ar ? 'ابدأ الحجز' : 'Start booking'}
                <Arrow className="h-4 w-4 transition-transform group-hover:-translate-x-0.5 rtl:group-hover:translate-x-0.5" />
              </Link>
              <Link
                href={`/doctors?q=${encodeURIComponent(view.name)}`}
                className="mt-2 flex h-10 items-center justify-center rounded-xl border border-line text-xs font-bold text-navy-800 transition hover:bg-sand-50"
              >
                {ar ? 'تصفح أطباء المؤسسة' : 'Browse doctors'}
              </Link>
            </div>
          </div>

          <div className="rounded-[24px] border border-line bg-white p-4 shadow-card">
            <h3 className="flex items-center gap-2 text-xs font-bold text-navy-900">
              <Info className="h-4 w-4 text-blue-500" />
              {ar ? 'بيانات تشغيلية غير منشورة' : 'Operational details withheld'}
            </h3>
            <p className="mt-2 text-[10px] leading-5 text-slate-500">
              {ar
                ? 'أرقام الهاتف وساعات العمل والفروع التفصيلية تُدار من لوحة المؤسسة. لم تُدرج هنا لأن هذا الملف توضيحي، ولا نعرض بيانات اتصال غير حقيقية.'
                : 'Phone numbers, opening hours, and branch details are managed from the organization console. They are not shown here because this profile is illustrative, and we do not display fabricated contact details.'}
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
