import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  BadgeCheck,
  Star,
  MapPin,
  CalendarClock,
  Video,
  GraduationCap,
  Languages,
  ShieldCheck,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import { getLocale } from '@/lib/i18n';
import { demoDoctors } from '@/lib/demo-data';
import { formatMoney, dayName, addDays, atTime, formatShortDate } from '@/lib/format';

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const doctor = demoDoctors.find((item) => item.id === id);
  return doctor ? { title: doctor.name, description: doctor.bio } : { title: 'طبيب غير موجود' };
}

export default async function DoctorDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const locale = await getLocale();
  const { id } = await params;
  const doctor = demoDoctors.find((item) => item.id === id);
  if (!doctor) notFound();

  const name = locale === 'ar' ? doctor.name : doctor.nameEn;
  const specialty = locale === 'ar' ? doctor.specialty : doctor.specialtyEn;

  const days = Array.from({ length: 7 }, (_, index) => {
    const date = addDays(new Date(), index);
    return {
      date,
      label: index === 0 ? (locale === 'ar' ? 'اليوم' : 'Today') : index === 1 ? (locale === 'ar' ? 'غدًا' : 'Tomorrow') : dayName(date, locale),
      dayNumber: new Intl.DateTimeFormat('en-US', { day: 'numeric' }).format(date),
      month: new Intl.DateTimeFormat(locale === 'ar' ? 'ar-YE' : 'en-US', { month: 'short' }).format(date),
    };
  });

  const slots = ['09:00', '09:30', '10:00', '10:30', '11:00', '12:30', '16:00', '16:30', '17:00', '17:30', '18:00'];

  return (
    <>
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-6 py-10">
          <nav className="mb-6 flex items-center gap-2 text-[11px] text-slate-400">
            <Link href="/" className="hover:text-navy-800">{locale === 'ar' ? 'الرئيسية' : 'Home'}</Link>
            <span>/</span>
            <Link href="/doctors" className="hover:text-navy-800">{locale === 'ar' ? 'الأطباء' : 'Doctors'}</Link>
            <span>/</span>
            <span className="text-slate-600">{name}</span>
          </nav>

          <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
            <div>
              <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
                <div className={`flex h-24 w-24 shrink-0 items-center justify-center rounded-3xl bg-gradient-to-br text-4xl font-extrabold text-navy-800 ring-1 ring-blue-200/60 ${doctor.accent}`}>
                  {name.replace('د. ', '').trim().charAt(0)}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="text-2xl font-extrabold text-navy-900 sm:text-3xl">{name}</h1>
                    {doctor.verified && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-bold text-blue-700 ring-1 ring-blue-100">
                        <BadgeCheck className="h-3.5 w-3.5" /> {locale === 'ar' ? 'طبيب معتمد' : 'Verified doctor'}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-sm font-semibold text-blue-600">{doctor.title}</p>
                  <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] text-slate-500">
                    <span className="flex items-center gap-1 font-semibold text-amber-600">
                      <Star className="h-4 w-4 fill-amber-400 text-amber-400" /> {doctor.rating.toFixed(1)}
                      <span className="font-normal text-slate-400">({doctor.reviews} {locale === 'ar' ? 'تقييم' : 'reviews'})</span>
                    </span>
                    <span className="flex items-center gap-1"><MapPin className="h-4 w-4 text-blue-500" /> {doctor.branch} · {doctor.city}</span>
                    <span className="flex items-center gap-1"><Clock className="h-4 w-4 text-blue-500" /> {doctor.experience} {locale === 'ar' ? 'سنة خبرة' : 'years experience'}</span>
                  </div>
                </div>
              </div>

              <div className="mt-8 grid gap-3 sm:grid-cols-3">
                {[
                  { label: locale === 'ar' ? 'الاستشارة' : 'Consultation', value: formatMoney(doctor.fee, 'YER', locale), icon: CalendarClock },
                  { label: locale === 'ar' ? 'مدة الجلسة' : 'Session length', value: locale === 'ar' ? '30 دقيقة' : '30 minutes', icon: Clock },
                  { label: locale === 'ar' ? 'نوع الزيارة' : 'Visit type', value: locale === 'ar' ? 'حضوري / عن بُعد' : 'In-person / video', icon: Video },
                ].map((item) => (
                  <div key={item.label} className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4">
                    <item.icon className="h-4 w-4 text-blue-500" />
                    <p className="mt-2 text-[10px] text-slate-400">{item.label}</p>
                    <p className="mt-0.5 text-sm font-bold text-navy-900">{item.value}</p>
                  </div>
                ))}
              </div>

              <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-6">
                <h2 className="text-base font-bold text-navy-900">{locale === 'ar' ? 'نبذة عن الطبيب' : 'About the doctor'}</h2>
                <p className="mt-3 text-sm leading-8 text-slate-600">{doctor.bio}</p>

                <div className="mt-6 grid gap-5 sm:grid-cols-2">
                  <div>
                    <h3 className="flex items-center gap-2 text-xs font-bold text-navy-900"><GraduationCap className="h-4 w-4 text-blue-500" /> {locale === 'ar' ? 'المؤهلات' : 'Qualifications'}</h3>
                    <ul className="mt-3 grid gap-2 text-xs text-slate-500">
                      <li className="flex items-start gap-2"><CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" /> {locale === 'ar' ? 'بورد عربي في التخصص' : 'Arab Board in specialty'}</li>
                      <li className="flex items-start gap-2"><CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" /> {locale === 'ar' ? 'زمالة سريرية معتمدة' : 'Accredited clinical fellowship'}</li>
                      <li className="flex items-start gap-2"><CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" /> {locale === 'ar' ? 'ترخيص مزاولة ساري' : 'Active practice license'}</li>
                    </ul>
                  </div>
                  <div>
                    <h3 className="flex items-center gap-2 text-xs font-bold text-navy-900"><Languages className="h-4 w-4 text-blue-500" /> {locale === 'ar' ? 'الخدمات واللغات' : 'Services & languages'}</h3>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {doctor.services.map((service) => (
                        <span key={service} className="rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-semibold text-blue-700">{service}</span>
                      ))}
                    </div>
                    <p className="mt-3 flex items-center gap-2 text-xs text-slate-500">
                      <Languages className="h-3.5 w-3.5 text-slate-400" /> {doctor.languages.join(' · ')}
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-4 flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4">
                <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                <p className="text-[11px] leading-6 text-emerald-900">
                  {locale === 'ar'
                    ? 'تم التحقق من ترخيص الطبيب وهويته وربطه بالمؤسسة. أي مراجعة أو تقييم تمر عبر تحقق الحجز الفعلي.'
                    : 'The doctor’s license, identity, and organization affiliation were verified. Reviews require a confirmed visit.'}
                </p>
              </div>
            </div>

            {/* Booking panel */}
            <aside className="lg:sticky lg:top-24 lg:self-start">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-md shadow-navy-900/5">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-navy-900">{locale === 'ar' ? 'احجز موعدًا' : 'Book an appointment'}</h2>
                  <span className="text-sm font-extrabold text-navy-900">{formatMoney(doctor.fee, 'YER', locale)}</span>
                </div>

                <div className="mt-4 grid grid-cols-7 gap-1">
                  {days.map((day) => (
                    <div key={day.dayNumber} className={`rounded-xl border p-1.5 text-center ${day.dayNumber === days[0].dayNumber ? 'border-navy-800 bg-navy-800 text-white' : 'border-slate-200 bg-white text-slate-600'}`}>
                      <p className="text-[8px]">{day.label.slice(0, 3)}</p>
                      <p className="mt-0.5 text-xs font-bold">{day.dayNumber}</p>
                    </div>
                  ))}
                </div>

                <p className="mt-4 text-[10px] font-bold text-slate-500">{locale === 'ar' ? 'الأوقات المتاحة — اليوم' : 'Available times — today'}</p>
                <div className="mt-2 grid grid-cols-3 gap-1.5">
                  {slots.map((slot, index) => (
                    <button
                      key={slot}
                      type="button"
                      disabled={index === 2 || index === 5}
                      className={`h-9 rounded-lg border text-[11px] font-semibold transition ${
                        index === 0
                          ? 'border-navy-800 bg-navy-800 text-white'
                          : index === 2 || index === 5
                            ? 'cursor-not-allowed border-slate-100 bg-slate-50 text-slate-300 line-through'
                            : 'border-slate-200 bg-white text-navy-800 hover:border-blue-400 hover:bg-blue-50'
                      }`}
                    >
                      {locale === 'ar' ? slot.replace(':00', ':00').replace('09', '٩').replace('10', '١٠').replace('11', '١١').replace('12', '١٢').replace('16', '٤').replace('17', '٥').replace('18', '٦') : slot}
                    </button>
                  ))}
                </div>

                <div className="mt-4 grid gap-2">
                  <select className="h-10 w-full rounded-xl border border-slate-200 px-3 text-xs text-navy-800">
                    <option>{locale === 'ar' ? 'زيارة حضورية — العيادة' : 'In-person — clinic'}</option>
                    <option>{locale === 'ar' ? 'استشارة عن بُعد' : 'Video consultation'}</option>
                  </select>
                  <input
                    placeholder={locale === 'ar' ? 'سبب الزيارة (اختياري)' : 'Reason for visit (optional)'}
                    className="h-10 w-full rounded-xl border border-slate-200 px-3 text-xs outline-none focus:border-blue-400"
                  />
                </div>

                <Link
                  href={`/patient/book?doctor=${doctor.id}`}
                  className="mt-4 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-navy-800 text-sm font-bold text-white transition hover:bg-navy-900"
                >
                  {locale === 'ar' ? 'متابعة الحجز' : 'Continue to booking'}
                </Link>
                <p className="mt-2.5 text-center text-[10px] leading-5 text-slate-400">
                  {locale === 'ar' ? 'لن يتم خصم أي مبلغ الآن. الدفع عند تفعيل بوابة الدفع.' : 'No charge now. Payment when the payment gateway is enabled.'}
                </p>

                <div className="mt-4 flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2.5 text-[10px] text-slate-500">
                  <span>{locale === 'ar' ? 'أقرب موعد متاح' : 'Next available'}</span>
                  <strong className="text-navy-900">{doctor.nextSlot}</strong>
                </div>
              </div>

              <div className="mt-3 rounded-2xl border border-slate-200 bg-white p-4">
                <p className="text-[10px] font-bold text-slate-400">{locale === 'ar' ? 'المؤسسة' : 'Organization'}</p>
                <Link href={`/organizations/${doctor.organizationSlug}`} className="mt-1 block text-sm font-bold text-navy-900 hover:text-blue-600">
                  {doctor.organization}
                </Link>
                <p className="mt-1 text-[11px] text-slate-500">{doctor.branch}</p>
                <p className="mt-2 text-[10px] text-slate-400">{formatShortDate(atTime(addDays(new Date(), 0), 9, 0), locale)} · {locale === 'ar' ? 'مفتوح الآن' : 'Open now'}</p>
              </div>
            </aside>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-6 py-12">
        <h2 className="text-lg font-extrabold text-navy-900">{locale === 'ar' ? 'أطباء مشابهون' : 'Similar doctors'}</h2>
        <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {demoDoctors
            .filter((item) => item.id !== doctor.id && (item.specialty === doctor.specialty || item.city === doctor.city))
            .slice(0, 3)
            .map((item) => (
              <Link key={item.id} href={`/doctors/${item.id}`} className="group flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 transition hover:border-blue-300 hover:shadow-md">
                <div className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br text-xl font-extrabold text-navy-800 ${item.accent}`}>
                  {item.name.replace('د. ', '').charAt(0)}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-navy-900">{item.name}</p>
                  <p className="text-[11px] text-blue-600">{item.specialty}</p>
                  <p className="mt-1 text-[10px] text-slate-400">{item.organization}</p>
                </div>
                <span className="text-sm font-extrabold text-navy-900">{formatMoney(item.fee, 'YER', locale)}</span>
              </Link>
            ))}
        </div>
      </section>
    </>
  );
}
