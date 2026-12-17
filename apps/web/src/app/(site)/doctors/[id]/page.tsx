import type { Metadata } from 'next';
import Link from 'next/link';
import Image from 'next/image';
import { notFound } from 'next/navigation';
import {
  BadgeCheck,
  MapPin,
  CalendarClock,
  GraduationCap,
  Languages,
  ShieldCheck,
  Clock,
  Building2,
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Video,
} from 'lucide-react';
import { getLocale } from '@/lib/i18n';
import { formatMoney } from '@/lib/format';
import { pageMetadata } from '@/lib/seo';
import { getBookableDoctorById, listBookableDoctors } from '@/lib/booking';
import { dayList } from '@/lib/doctor-schedule';
import { PublicDoctorCard } from '@/components/site/public-doctor-directory';
import { PublicDoctorBooking } from '@/components/site/public-doctor-booking';

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const locale = await getLocale();
  const { id } = await params;
  const doctor = await getBookableDoctorById(id);
  if (!doctor) return { title: locale === 'ar' ? 'طبيب غير موجود' : 'Doctor not found' };
  const first = doctor.practices[0];
  return pageMetadata({
    title: locale === 'ar' ? `د. ${doctor.name.replace(/^د\.\s*/, '')}` : `Dr. ${doctor.name.replace(/^د\.\s*/, '')}`,
    description:
      locale === 'ar'
        ? `${doctor.name} — ${doctor.specialties.join('، ')}. مواقع العمل: ${first?.organizationName ?? ''}${first?.branchName ? ` · ${first.branchName}` : ''}. راجع الخدمات والأوقات المتاحة ثم احجز.`
        : `${doctor.name} — ${doctor.specialties.join(', ')}. Practice location: ${first?.organizationName ?? ''}${first?.branchName ? ` · ${first.branchName}` : ''}. Review services and available times, then book.`,
    path: `/doctors/${doctor.id}`,
    type: 'profile',
  });
}

export default async function DoctorDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const locale = await getLocale();
  const ar = locale === 'ar';
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const initialOrganizationSlug = typeof query.organization === 'string' ? query.organization : undefined;
  const doctor = await getBookableDoctorById(id);
  if (!doctor) notFound();

  const allDoctors = await listBookableDoctors();
  const similar = allDoctors
    .filter(
      (item) =>
        item.id !== doctor.id &&
        (item.specialties.some((specialty) => doctor.specialties.includes(specialty)) ||
          item.practices.some((practice) =>
            doctor.practices.some((own) => own.branchCity && own.branchCity === practice.branchCity),
          )),
    )
    .slice(0, 3);
  const Arrow = ar ? ArrowLeft : ArrowRight;
  const name = doctor.name.replace(/^د\.\s*/, ar ? 'د. ' : 'Dr. ');
  const initial = doctor.name.replace(/^د\.\s*/, '').trim().charAt(0) || 'N';
  const locationCount = doctor.practices.length;
  const serviceNames = Array.from(
    new Set(doctor.practices.flatMap((practice) => practice.services.map((service) => service.name))),
  );

  return (
    <>
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute -end-24 top-0 h-80 w-80 rounded-full bg-blue-200/30 blur-3xl" aria-hidden />
        <div className="pointer-events-none absolute -start-20 top-10 h-64 w-64 rounded-full bg-red-200/20 blur-3xl animate-float-slow" aria-hidden />
        <div className="relative mx-auto max-w-[1320px] px-6 py-8 sm:py-10">
          <nav className="mb-7 flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
            <Link href="/" className="transition hover:text-navy-800">{ar ? 'الرئيسية' : 'Home'}</Link>
            <span>/</span>
            <Link href="/doctors" className="transition hover:text-navy-800">{ar ? 'الأطباء' : 'Doctors'}</Link>
            <span>/</span>
            <span className="text-slate-600">{name}</span>
          </nav>

          <div className="grid gap-8 lg:grid-cols-[1fr_400px]">
            <div>
              <div className="grid gap-6 md:grid-cols-[220px_1fr] md:items-start">
                <div className="relative">
                  <div className="relative mx-auto aspect-[4/5] w-full max-w-[260px] overflow-hidden rounded-[28px] bg-gradient-to-br from-blue-100 via-white to-sand-100 shadow-float ring-1 ring-white/60 md:mx-0 md:max-w-none">
                    {doctor.photo ? (
                      <Image src={doctor.photo} alt={ar ? `صورة ${name}` : `Portrait of ${name}`} fill sizes="(max-width: 768px) 100vw, 260px" className="object-cover" priority />
                    ) : (
                      <span className="absolute inset-0 grid place-items-center text-6xl font-extrabold text-navy-800/80">{initial}</span>
                    )}
                  </div>
                  <div className="absolute inset-x-3 bottom-3 flex items-center justify-between gap-2 rounded-2xl bg-white/95 px-3 py-2 shadow-lg backdrop-blur">
                    <span className="flex items-center gap-1 text-[10px] font-bold text-blue-700">
                      <CalendarDays className="h-3.5 w-3.5" />
                      {locationCount} {ar ? (locationCount === 1 ? 'موقع عمل' : 'مواقع عمل') : locationCount === 1 ? 'location' : 'locations'}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[9px] font-bold text-emerald-700">
                      <BadgeCheck className="h-3.5 w-3.5" />
                      {ar ? 'موثق' : 'Verified'}
                    </span>
                  </div>
                </div>

                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-blue-600 rtl:tracking-normal">
                    {doctor.specialties[0]}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <h1 className="display-xl title-gradient text-4xl sm:text-5xl">{name}</h1>
                    <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-bold text-blue-700 ring-1 ring-blue-100">
                      <BadgeCheck className="h-3.5 w-3.5" /> {ar ? 'طبيب موثق على نبض' : 'NABD-verified doctor'}
                    </span>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] text-slate-500">
                    <span className="flex items-center gap-1.5">
                      <CalendarClock className="h-4 w-4 text-blue-500" />
                      {doctor.yearsOfExperience} {ar ? 'سنة خبرة' : 'years experience'}
                    </span>
                    <span className="flex items-center gap-1.5">
                      <Languages className="h-4 w-4 text-blue-500" />
                      {doctor.languages.join(' · ')}
                    </span>
                    <span className="flex items-center gap-1.5">
                      <Building2 className="h-4 w-4 text-blue-500" />
                      {doctor.practices.map((practice) => practice.organizationName).join(' · ')}
                    </span>
                  </div>

                  {doctor.bio ? (
                    <p className="mt-4 max-w-xl text-sm leading-8 text-slate-600">{doctor.bio}</p>
                  ) : null}

                  <div className="mt-5 flex flex-wrap gap-1.5">
                    {doctor.specialties.map((specialty) => (
                      <span key={specialty} className="rounded-full border border-line bg-white px-3 py-1.5 text-[10px] font-semibold text-slate-600">
                        {specialty}
                      </span>
                    ))}
                    {serviceNames.slice(0, 6).map((service) => (
                      <span key={service} className="rounded-full bg-blue-50/70 px-3 py-1.5 text-[10px] font-semibold text-blue-800">
                        {service}
                      </span>
                    ))}
                  </div>

                  <div className="mt-6 grid gap-2 sm:grid-cols-3">
                    {[
                      {
                        label: ar ? 'مواقع العمل' : 'Practice locations',
                        value: `${locationCount}`,
                        icon: Building2,
                      },
                      {
                        label: ar ? 'خدمات مصرح بها' : 'Authorized services',
                        value: `${serviceNames.length}`,
                        icon: GraduationCap,
                      },
                      {
                        label: ar ? 'الحجز' : 'Booking',
                        value: ar ? 'بموقع وخدمة محددين' : 'Location + service required',
                        icon: CalendarDays,
                      },
                    ].map((item) => (
                      <div key={item.label} className="rounded-2xl border border-line bg-white/80 p-3.5">
                        <item.icon className="h-4 w-4 text-blue-500" />
                        <p className="mt-2 text-[9px] text-slate-400">{item.label}</p>
                        <p className="mt-0.5 text-xs font-bold text-navy-900">{item.value}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="mt-8 space-y-4">
                <div className="flex flex-wrap items-end justify-between gap-2">
                  <div>
                    <p className="eyebrow">{ar ? 'أين يعمل الطبيب' : 'Where the doctor practises'}</p>
                    <h2 className="title-gradient mt-1 text-2xl font-semibold">
                      {ar ? 'مواقع العمل والخدمات المتاحة' : 'Practice locations & services'}
                    </h2>
                  </div>
                </div>
                {doctor.practices.map((practice) => (
                  <article key={practice.key} className="rounded-[24px] border border-line bg-white p-5 shadow-card sm:p-6">
                    <div className="flex flex-wrap items-start gap-3">
                      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-blue-50 text-blue-600">
                        <Building2 className="h-5 w-5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold text-navy-900">{practice.organizationName}</p>
                        <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-slate-500">
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3 w-3 text-blue-500" />
                            {practice.branchName}{practice.branchCity ? ` · ${practice.branchCity}` : ''}
                          </span>
                          {practice.branchAddress ? <span>{practice.branchAddress}</span> : null}
                        </p>
                        <p className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[9px] font-bold text-emerald-700">
                          <Clock className="h-3 w-3" />
                          {ar ? 'أيام العمل: ' : 'Days: '}
                          {dayList(practice.availableDays, locale)}
                        </p>
                      </div>
                      <Link
                        href={`/organizations/${practice.organizationSlug}`}
                        className="inline-flex h-8 items-center gap-1 rounded-full border border-slate-200 px-3 text-[10px] font-bold text-navy-800 transition hover:border-blue-300 hover:text-blue-700"
                      >
                        {ar ? 'صفحة المؤسسة' : 'Organization page'}
                        <Arrow className="h-3 w-3" />
                      </Link>
                    </div>
                    <div className="mt-4 grid gap-2 sm:grid-cols-2">
                      {practice.services.map((service) => (
                        <div key={service.id} className="flex items-center gap-3 rounded-xl border border-slate-100 bg-slate-50/50 px-3 py-2.5">
                          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-white text-blue-600 ring-1 ring-slate-100">
                            {service.type === 'TELEMEDICINE' ? <Video className="h-3.5 w-3.5" /> : <CalendarClock className="h-3.5 w-3.5" />}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[11px] font-bold text-navy-900">{service.name}</p>
                            <p className="text-[9px] text-slate-400">
                              {service.durationMinutes} {ar ? 'دقيقة' : 'min'}
                              {service.type === 'TELEMEDICINE' ? (ar ? ' · عن بعد' : ' · telemedicine') : ''}
                            </p>
                          </div>
                          <span className="text-[11px] font-extrabold text-navy-900">
                            {formatMoney(service.price, service.currency, locale)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </article>
                ))}
              </div>

              <div className="mt-4 flex items-start gap-3 rounded-[20px] border border-emerald-200/70 bg-emerald-50/60 p-4">
                <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                <p className="text-[11px] leading-6 text-emerald-900">
                  {ar
                    ? 'هذا الملف حقيقي من قاعدة بيانات نبض: الترخيص موثق، والارتباط بكل موقع مفعّل بموافقة الطرفين، والخدمات مصرح بها من المؤسسة. التوفر يُحسب من الجدول الكامل للطبيب عبر جميع المواقع لمنع تعارض المواعيد.'
                    : 'This is a live NABD profile: the licence is verified, each location affiliation is active with both sides’ consent, and services are authorized by the organization. Availability is computed from the doctor’s full calendar across all locations to prevent conflicts.'}
                </p>
              </div>
            </div>

            <aside className="lg:sticky lg:top-[124px] lg:self-start">
              <PublicDoctorBooking
                doctorId={doctor.id}
                practices={doctor.practices}
                locale={locale}
                initialOrganizationSlug={initialOrganizationSlug}
              />
            </aside>
          </div>
        </div>
      </section>

      {similar.length > 0 && (
        <section className="mx-auto max-w-[1320px] px-4 py-14 sm:px-6 sm:py-16">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="eyebrow">{ar ? 'قد يناسبك أيضًا' : 'You may also like'}</p>
              <h2 className="title-gradient mt-2 text-2xl font-semibold sm:text-3xl">
                {ar ? 'أطباء مشابهون' : 'Similar doctors'}
              </h2>
            </div>
            <Link href="/doctors" className="inline-flex items-center gap-1.5 text-xs font-bold text-navy-800 transition hover:text-blue-600">
              {ar ? 'كل الأطباء' : 'All doctors'}
              <Arrow className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {similar.map((item) => (
              <PublicDoctorCard key={item.id} doctor={item} locale={locale} />
            ))}
          </div>
        </section>
      )}
    </>
  );
}
