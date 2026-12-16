import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  BadgeCheck,
  MapPin,
  CalendarClock,
  Video,
  GraduationCap,
  Languages,
  ShieldCheck,
  CheckCircle2,
  Clock,
  Building2,
  ArrowLeft,
  ArrowRight,
} from 'lucide-react';
import { getLocale } from '@/lib/i18n';
import { demoDoctors } from '@/lib/demo-data';
import { localizeDoctor } from '@/lib/demo-i18n';
import { formatMoney } from '@/lib/format';
import { pageMetadata } from '@/lib/seo';
import { DoctorPhoto } from '@/components/site/doctor-photo';
import { DoctorBookingPanel } from '@/components/site/doctor-booking-panel';
import { DoctorCard } from '@/components/site/doctor-card';

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const locale = await getLocale();
  const { id } = await params;
  const doctor = demoDoctors.find((item) => item.id === id);
  if (!doctor) return { title: locale === 'ar' ? 'طبيب غير موجود' : 'Doctor not found' };
  const view = localizeDoctor(doctor, locale);
  return pageMetadata({
    title: view.name,
    description:
      locale === 'ar'
        ? `ملف توضيحي للطبيب ${view.name}، ${view.specialty} في ${view.organization}. راجع الخبرة والخدمات والرسوم قبل الحجز.`
        : `Illustrative profile for ${view.name}, ${view.specialty} at ${view.organization}. Review experience, services, and fees before booking.`,
    path: `/doctors/${doctor.id}`,
    type: 'profile',
  });
}

export default async function DoctorDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const locale = await getLocale();
  const { id } = await params;
  const doctor = demoDoctors.find((item) => item.id === id);
  if (!doctor) notFound();

  const view = localizeDoctor(doctor, locale);
  const name = view.name;
  const specialty = view.specialty;
  const Arrow = locale === 'ar' ? ArrowLeft : ArrowRight;
  const similar = demoDoctors
    .filter((item) => item.id !== doctor.id && (item.specialty === doctor.specialty || item.city === doctor.city))
    .slice(0, 3);

  return (
    <>
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute -end-24 top-0 h-80 w-80 rounded-full bg-blue-200/30 blur-3xl" aria-hidden />
        <div className="pointer-events-none absolute -start-20 top-10 h-64 w-64 rounded-full bg-red-200/20 blur-3xl animate-float-slow" aria-hidden />
        <div className="relative mx-auto max-w-[1320px] px-6 py-8 sm:py-10">
          <nav className="mb-7 flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
            <Link href="/" className="transition hover:text-navy-800">{locale === 'ar' ? 'الرئيسية' : 'Home'}</Link>
            <span>/</span>
            <Link href="/doctors" className="transition hover:text-navy-800">{locale === 'ar' ? 'الأطباء' : 'Doctors'}</Link>
            <span>/</span>
            <span className="text-slate-600">{name}</span>
          </nav>

          <div className="grid gap-8 lg:grid-cols-[1fr_380px]">
            <div>
              <div className="grid gap-6 md:grid-cols-[250px_1fr] md:items-start">
                <div className="relative">
                  <DoctorPhoto
                    doctor={doctor}
                    locale={locale}
                    priority
                    sizes="(max-width: 768px) 320px, 250px"
                    className="aspect-[4/5] w-full max-w-[320px] mx-auto rounded-[28px] shadow-float ring-1 ring-white/60 md:mx-0 md:max-w-none"
                    imageClassName="transition-transform duration-700 hover:scale-[1.02]"
                  />
                  <div className="absolute inset-x-3 bottom-3 flex items-center justify-between gap-2 rounded-2xl bg-white/95 px-3 py-2 shadow-lg backdrop-blur">
                    <span className="flex items-center gap-1 text-[10px] font-bold text-blue-700">
                      <Video className="h-3.5 w-3.5" />
                      {locale === 'ar' ? 'حضوري / عن بُعد' : 'In-person / video'}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[9px] font-bold text-emerald-700">
                      <BadgeCheck className="h-3.5 w-3.5" />
                      {locale === 'ar' ? 'معتمد' : 'Verified'}
                    </span>
                  </div>
                </div>

                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-blue-600 rtl:tracking-normal">{specialty}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <h1 className="display-xl title-gradient text-4xl sm:text-5xl">{name}</h1>
                    {doctor.verified && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-bold text-blue-700 ring-1 ring-blue-100">
                        <BadgeCheck className="h-3.5 w-3.5" /> {locale === 'ar' ? 'طبيب معتمد' : 'Verified doctor'}
                      </span>
                    )}
                  </div>
                  <p className="mt-2 text-sm font-semibold text-slate-600">{view.title}</p>

                  <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] text-slate-500">
                    <span className="flex items-center gap-1.5"><MapPin className="h-4 w-4 text-blue-500" /> {view.branch} · {view.city}</span>
                    <span className="flex items-center gap-1.5"><Clock className="h-4 w-4 text-blue-500" /> {doctor.experience} {locale === 'ar' ? 'سنة خبرة' : 'years experience'}</span>
                    <span className="flex items-center gap-1.5"><Languages className="h-4 w-4 text-blue-500" /> {view.languages.join(' · ')}</span>
                  </div>

                  <p className="mt-4 max-w-xl text-sm leading-8 text-slate-600">{view.bio}</p>

                  <div className="mt-5 flex flex-wrap gap-1.5">
                    {view.services.map((service) => (
                      <span key={service} className="rounded-full border border-line bg-white px-3 py-1.5 text-[10px] font-semibold text-slate-600">
                        {service}
                      </span>
                    ))}
                  </div>

                  <div className="mt-6 grid gap-2 sm:grid-cols-3">
                    {[
                      { label: locale === 'ar' ? 'الاستشارة' : 'Consultation', value: formatMoney(doctor.fee, 'YER', locale), icon: CalendarClock },
                      { label: locale === 'ar' ? 'مدة الجلسة' : 'Session', value: locale === 'ar' ? '٣٠ دقيقة' : '30 minutes', icon: Clock },
                      { label: locale === 'ar' ? 'نوع الزيارة' : 'Visit type', value: locale === 'ar' ? 'حضوري / عن بُعد' : 'In-person / video', icon: Video },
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

              <div className="mt-6 grid gap-4 lg:grid-cols-2">
                <div className="rounded-[24px] border border-line bg-white p-5 shadow-card sm:p-6">
                  <h2 className="flex flex-wrap items-center gap-2 text-sm font-bold text-navy-900">
                    <GraduationCap className="h-4 w-4 text-blue-500" />
                    {locale === 'ar' ? 'المؤهلات والترخيص' : 'Qualifications & license'}
                    <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[8px] font-bold text-amber-700">
                      {locale === 'ar' ? 'بيانات توضيحية' : 'Illustrative'}
                    </span>
                  </h2>
                  <ul className="mt-4 grid gap-3 text-xs text-slate-600">
                    {[
                      locale === 'ar' ? 'بورد عربي في التخصص' : 'Arab Board in specialty',
                      locale === 'ar' ? 'زمالة سريرية معتمدة' : 'Accredited clinical fellowship',
                      locale === 'ar' ? 'ترخيص مزاولة ساري' : 'Active practice license',
                    ].map((item) => (
                      <li key={item} className="flex items-start gap-2.5">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                        {item}
                      </li>
                    ))}
                  </ul>
                  <p className="mt-3 text-[9px] leading-5 text-slate-400">
                    {locale === 'ar'
                      ? 'هذه القائمة جزء من البيانات التوضيحية، وليست ادعاءً باعتماد أو ترخيص واقعي.'
                      : 'This list is part of the illustrative data and is not a claim of real credentialing or licensing.'}
                  </p>
                </div>

                <div className="rounded-[24px] border border-line bg-white p-5 shadow-card sm:p-6">
                  <h2 className="flex items-center gap-2 text-sm font-bold text-navy-900">
                    <Building2 className="h-4 w-4 text-blue-500" />
                    {locale === 'ar' ? 'المؤسسة' : 'Organization'}
                  </h2>
                  <Link href={`/organizations/${doctor.organizationSlug}`} className="mt-4 block text-base font-bold text-navy-900 transition hover:text-blue-600">
                    {view.organization}
                  </Link>
                  <p className="mt-1 text-[11px] text-slate-500">{view.branch} · {view.city}</p>
                  <div className="mt-4 flex items-center justify-between border-t border-line/80 pt-3">
                    <span className="inline-flex items-center gap-1.5 text-[10px] font-bold text-slate-500">
                      <span className="h-1.5 w-1.5 rounded-full bg-blue-500" />
                      {locale === 'ar' ? 'الحجز وفق جدول المؤسسة' : 'Booking follows organization schedule'}
                    </span>
                    <Link href={`/organizations/${doctor.organizationSlug}`} className="inline-flex items-center gap-1 text-[10px] font-bold text-navy-800 hover:text-blue-600">
                      {locale === 'ar' ? 'زيارة المؤسسة' : 'View organization'}
                      <Arrow className="h-3 w-3" />
                    </Link>
                  </div>
                </div>
              </div>

              <div className="mt-4 flex items-start gap-3 rounded-[20px] border border-emerald-200/70 bg-emerald-50/60 p-4">
                <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                <p className="text-[11px] leading-6 text-emerald-900">
                  {locale === 'ar'
                    ? 'في هذه النسخة، ملفات الأطباء توضيحية. التحقق من الترخيص والهوية والانتماء المؤسسي جزء من مسار الاعتماد عند انضمام طبيب فعلي.'
                    : 'In this build, doctor profiles are illustrative. License, identity, and organization affiliation checks are part of the onboarding review when a real doctor joins.'}
                </p>
              </div>
            </div>

            <aside className="lg:sticky lg:top-[124px] lg:self-start">
              <DoctorBookingPanel doctor={doctor} locale={locale} />
            </aside>
          </div>
        </div>
      </section>

      {similar.length > 0 && (
        <section className="mx-auto max-w-[1320px] px-4 py-14 sm:px-6 sm:py-16">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="eyebrow">{locale === 'ar' ? 'قد يناسبك أيضًا' : 'You may also like'}</p>
              <h2 className="title-gradient mt-2 text-2xl font-semibold sm:text-3xl">
                {locale === 'ar' ? 'أطباء مشابهون' : 'Similar doctors'}
              </h2>
            </div>
            <Link href="/doctors" className="inline-flex items-center gap-1.5 text-xs font-bold text-navy-800 transition hover:text-blue-600">
              {locale === 'ar' ? 'كل الأطباء' : 'All doctors'}
              <Arrow className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {similar.map((item) => (
              <DoctorCard key={item.id} doctor={item} locale={locale} />
            ))}
          </div>
        </section>
      )}
    </>
  );
}
