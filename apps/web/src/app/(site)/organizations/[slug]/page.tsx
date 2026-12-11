import type { Metadata } from 'next';
import Link from 'next/link';
import Image from 'next/image';
import { notFound } from 'next/navigation';
import {
  BadgeCheck,
  MapPin,
  Star,
  Phone,
  Globe,
  Clock,
  Building2,
  Stethoscope,
  FlaskConical,
  ScanLine,
  CheckCircle2,
  ArrowLeft,
  ArrowRight,
} from 'lucide-react';
import { getLocale } from '@/lib/i18n';
import { demoDoctors, demoOrganizations, organizationServices } from '@/lib/demo-data';
import { localizeOrganization, localizeService } from '@/lib/demo-i18n';
import { formatMoney } from '@/lib/format';
import { DoctorCard } from '@/components/site/doctor-card';

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const locale = await getLocale();
  const { slug } = await params;
  const organization = demoOrganizations.find((item) => item.slug === slug);
  if (!organization) {
    return { title: locale === 'ar' ? 'مؤسسة غير موجودة' : 'Organization not found' };
  }
  const view = localizeOrganization(organization, locale);
  return { title: view.name, description: view.description };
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

  const Icon = typeIcon[organization.type] ?? Building2;
  const view = localizeOrganization(organization, locale);
  const name = view.name;
  const Arrow = locale === 'ar' ? ArrowLeft : ArrowRight;
  const doctors = demoDoctors.filter((doctor) => doctor.organizationSlug === organization.slug);
  const services = organizationServices.slice(0, 4).map((service) => ({
    ...service,
    view: localizeService(service, locale),
  }));

  return (
    <>
      <section className="border-b border-slate-200 bg-white">
        <div className="relative h-[280px] overflow-hidden bg-[#102b39] sm:h-[360px]">
          <Image
            src="/images/scenes/clinic.jpg"
            alt=""
            fill
            priority
            sizes="100vw"
            className="scale-110 object-cover opacity-45 blur-2xl"
            aria-hidden
          />
          <Image
            src="/images/scenes/clinic.jpg"
            alt=""
            fill
            priority
            sizes="100vw"
            className="object-contain"
            aria-hidden
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#102b39]/45 via-transparent to-coral-600/15" aria-hidden />
          <div className="pointer-events-none absolute inset-0 nabd-dots opacity-15" aria-hidden />
        </div>
        <div className="mx-auto max-w-7xl px-6">
          <div className="relative z-10 flex flex-col gap-5 pb-6 pt-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="flex items-end gap-4">
              <div className="-mt-12 flex h-24 w-24 shrink-0 items-center justify-center rounded-3xl border-4 border-white bg-coral-100 text-coral-700 shadow-md">
                <Icon className="h-11 w-11" />
              </div>
              <div className="pb-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-2xl font-extrabold text-navy-900 sm:text-3xl">{name}</h1>
                  {organization.verified && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-emerald-700 ring-1 ring-emerald-100">
                      <BadgeCheck className="h-3.5 w-3.5" /> {locale === 'ar' ? 'معتمد' : 'Verified'}
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs font-semibold text-coral-600">{view.typeLabel} · {view.area}، {view.city}</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link href={`/patient/book?organization=${organization.slug}`} className="inline-flex h-11 items-center gap-2 rounded-xl bg-coral-600 px-5 text-sm font-bold text-white transition hover:bg-coral-700">
                {locale === 'ar' ? 'احجز في المؤسسة' : 'Book here'} <Arrow className="h-4 w-4" />
              </Link>
              <button type="button" className="inline-flex h-11 items-center gap-2 rounded-xl border border-coral-200 bg-white px-4 text-sm font-bold text-coral-700 transition hover:bg-coral-50">
                <Phone className="h-4 w-4" /> {locale === 'ar' ? 'اتصال' : 'Call'}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-slate-100 py-4 text-[11px] text-slate-500">
            <span className="flex items-center gap-1 font-semibold text-amber-600">
              <Star className="h-4 w-4 fill-amber-400 text-amber-400" /> {organization.rating.toFixed(1)}
              <span className="font-normal text-slate-400">({organization.reviews} {locale === 'ar' ? 'تقييم' : 'reviews'})</span>
            </span>
            <span className="flex items-center gap-1"><MapPin className="h-4 w-4 text-blue-500" /> {view.city}</span>
            <span className="flex items-center gap-1"><Clock className="h-4 w-4 text-blue-500" /> {locale === 'ar' ? 'مفتوح حتى 9:00 م' : 'Open until 9:00 PM'}</span>
            <span className="flex items-center gap-1"><Globe className="h-4 w-4 text-blue-500" /> nabd.health</span>
            <span className="flex items-center gap-1">{organization.doctors} {locale === 'ar' ? 'طبيبًا' : 'doctors'} · {organization.services} {locale === 'ar' ? 'خدمة' : 'services'}</span>
          </div>
        </div>
      </section>

      <section className="mx-auto grid max-w-7xl gap-8 px-6 py-10 lg:grid-cols-[1fr_320px]">
        <div className="space-y-8">
          <div className="rounded-2xl border border-slate-200 bg-white p-6">
            <h2 className="text-base font-bold text-navy-900">{locale === 'ar' ? 'عن المؤسسة' : 'About'}</h2>
            <p className="mt-3 text-sm leading-8 text-slate-600">{view.description}</p>
            <div className="mt-4 flex flex-wrap gap-1.5">
              {view.tags.map((tag) => (
                <span key={tag} className="rounded-full bg-slate-50 px-2.5 py-1 text-[10px] font-semibold text-slate-500 ring-1 ring-slate-100">{tag}</span>
              ))}
            </div>
            <div className="mt-5 grid gap-3 sm:grid-cols-3">
              {[
                { label: locale === 'ar' ? 'الاعتماد' : 'Accreditation', value: locale === 'ar' ? 'ساري حتى 2027' : 'Valid until 2027' },
                { label: locale === 'ar' ? 'الفروع' : 'Branches', value: `${organization.doctors > 20 ? 3 : 1} ${locale === 'ar' ? 'فروع' : 'branches'}` },
                { label: locale === 'ar' ? 'الدفع' : 'Payment', value: locale === 'ar' ? 'نقدًا / تأمين' : 'Cash / insurance' },
              ].map((item) => (
                <div key={item.label} className="rounded-xl bg-slate-50 p-3">
                  <p className="text-[10px] text-slate-400">{item.label}</p>
                  <p className="mt-0.5 text-xs font-bold text-navy-900">{item.value}</p>
                </div>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-navy-900">{locale === 'ar' ? 'الأطباء' : 'Doctors'}</h2>
              <Link href={`/doctors?q=${encodeURIComponent(name)}`} className="text-[11px] font-bold text-blue-600 hover:text-navy-800">{locale === 'ar' ? 'عرض الكل' : 'View all'}</Link>
            </div>
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              {doctors.map((doctor) => (
                <DoctorCard key={doctor.id} doctor={doctor} locale={locale} />
              ))}
              {doctors.length === 0 && (
                <div className="rounded-2xl border border-dashed border-line bg-sand-50/60 p-5 md:col-span-2">
                  <p className="text-xs font-bold text-navy-900">
                    {locale === 'ar' ? 'لا يوجد أطباء منشورون لهذه المؤسسة بعد' : 'No doctors are listed for this organization yet'}
                  </p>
                  <p className="mt-1 text-[11px] leading-6 text-slate-500">
                    {locale === 'ar'
                      ? 'تظهر ملفات الأطباء هنا بعد اعتماد المؤسسة ونشر جداول الأطباء.'
                      : 'Doctor profiles appear here once the organization is verified and publishes its schedules.'}
                  </p>
                  <Link href="/doctors" className="mt-3 inline-flex text-[11px] font-bold text-blue-600 hover:text-navy-800">
                    {locale === 'ar' ? 'تصفح دليل الأطباء' : 'Browse the doctor directory'}
                  </Link>
                </div>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6">
            <h2 className="text-base font-bold text-navy-900">{locale === 'ar' ? 'الخدمات والأسعار' : 'Services & fees'}</h2>
            <div className="mt-4 divide-y divide-slate-100">
              {services.map((service) => (
                <div key={service.id} className="flex items-center justify-between gap-3 py-3">
                  <div>
                    <p className="text-xs font-bold text-navy-900">{service.view.name}</p>
                    <p className="mt-0.5 text-[10px] text-slate-400">{service.view.department} · {service.duration} {locale === 'ar' ? 'دقيقة' : 'min'}</p>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className="text-xs font-extrabold text-navy-900">{formatMoney(service.price, 'YER', locale)}</span>
                    <Link href={`/patient/book?organization=${organization.slug}&service=${service.id}`} className="rounded-lg bg-blue-50 px-2.5 py-1.5 text-[10px] font-bold text-blue-700 transition hover:bg-navy-800 hover:text-white">
                      {locale === 'ar' ? 'احجز' : 'Book'}
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6">
            <h2 className="text-base font-bold text-navy-900">{locale === 'ar' ? 'الفروع' : 'Branches'}</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {[
                { name: locale === 'ar' ? 'الفرع الرئيسي' : 'Main branch', address: `${view.area}، ${view.city}`, phone: '+967 1 234 567', primary: true },
                { name: locale === 'ar' ? 'فرع إضافي' : 'Secondary branch', address: `${view.city}`, phone: '+967 1 234 568', primary: false },
              ].map((branch) => (
                <div key={branch.name} className="rounded-xl border border-slate-200 p-4">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-bold text-navy-900">{branch.name}</p>
                    {branch.primary && <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[9px] font-bold text-blue-700">{locale === 'ar' ? 'رئيسي' : 'Main'}</span>}
                  </div>
                  <p className="mt-1.5 flex items-center gap-1 text-[10px] text-slate-500"><MapPin className="h-3 w-3" /> {branch.address}</p>
                  <p className="mt-1 flex items-center gap-1 text-[10px] text-slate-500"><Phone className="h-3 w-3" /> {branch.phone}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="text-sm font-bold text-navy-900">{locale === 'ar' ? 'أوقات العمل' : 'Opening hours'}</h3>
            <div className="mt-3 grid gap-1.5 text-[11px]">
              {[
                { day: locale === 'ar' ? 'السبت — الخميس' : 'Sat — Thu', hours: locale === 'ar' ? '8:00 ص — 9:00 م' : '8:00 AM — 9:00 PM' },
                { day: locale === 'ar' ? 'الجمعة' : 'Friday', hours: locale === 'ar' ? '2:00 م — 9:00 م' : '2:00 PM — 9:00 PM' },
              ].map((row) => (
                <div key={row.day} className="flex items-center justify-between rounded-lg bg-slate-50 px-2.5 py-2">
                  <span className="text-slate-500">{row.day}</span>
                  <span className="font-bold text-navy-800">{row.hours}</span>
                </div>
              ))}
            </div>
            <div className="mt-4 flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2.5 text-[10px] font-bold text-emerald-700">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> {locale === 'ar' ? 'مفتوح الآن — يمكنك الحجز' : 'Open now — booking available'}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <h3 className="text-sm font-bold text-navy-900">{locale === 'ar' ? 'لماذا هذه المؤسسة؟' : 'Why this organization?'}</h3>
            <ul className="mt-3 grid gap-2.5">
              {[
                locale === 'ar' ? 'اعتماد مركزي من نبض' : 'Centrally verified by NABD',
                locale === 'ar' ? 'سجل طبي إلكتروني موحد' : 'Unified electronic record',
                locale === 'ar' ? 'تذكير تلقائي بالمواعيد' : 'Automatic appointment reminders',
                locale === 'ar' ? 'خصوصية وموافقات واضحة' : 'Clear privacy & consent',
              ].map((item) => (
                <li key={item} className="flex items-start gap-2 text-[11px] text-slate-600">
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
