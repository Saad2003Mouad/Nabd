import type { Metadata } from 'next';
import Link from 'next/link';
import Image from 'next/image';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CalendarCheck2,
  CheckCircle2,
  FileHeart,
  FlaskConical,
  Globe2,
  HeartPulse,
  Languages,
  ListChecks,
  Lock,
  MapPin,
  ScanLine,
  ShieldCheck,
  Stethoscope,
  Users,
} from 'lucide-react';
import { getLocale } from '@/lib/i18n';
import { demoSpecialties } from '@/lib/demo-data';
import { getStaticHealthArticles } from '@/lib/health-articles';
import { listBookableDoctors } from '@/lib/booking';
import { listPublishedOrganizations } from '@/lib/organizations';
import { countDoctorsForSpecialty } from '@/lib/specialty-match';
import { PublicDoctorCard } from '@/components/site/public-doctor-directory';
import { organizationTypeLabel } from '@/components/site/public-organization-card';
import { PatientHero } from '@/components/site/patient-hero';
import { ScrollStatement } from '@/components/site/scroll-statement';
import { Tilt } from '@/components/site/tilt';
import { HowItWorks } from '@/components/site/how-it-works';
import { ConsentPreview } from '@/components/site/consent-preview';
import { Reveal } from '@/components/site/reveal';
import { AppDownloadSection } from '@/components/site/app-download-section';
import { HealthArticleCard } from '@/components/site/health-article-card';
import { JsonLd } from '@/components/seo/json-ld';
import { SITE_URL } from '@/lib/site';
import { specialtyVisual } from '@/components/site/specialty-visuals';

const organizationIcons = {
  CLINIC: Stethoscope,
  HOSPITAL: Building2,
  MEDICAL_CENTER: Building2,
  LABORATORY: FlaskConical,
  IMAGING_CENTER: ScanLine,
} as const;

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const ar = locale === 'ar';
  return {
    title: {
      absolute: ar
        ? 'NABD | نبض — رعايتك الصحية أقرب إليك'
        : 'NABD — Your care, closer than you think',
    },
    description: ar
      ? 'منصة نبض الصحية الرقمية: اعثر على طبيب، احجز موعدًا، تابع سجلك الطبي، وشارك بياناتك بموافقة واضحة. عربي أولًا ومصمم لليمن.'
      : 'NABD is a digital health platform to find a doctor, book appointments, follow your health record, and share data with clear consent. Arabic-first, built for Yemen.',
    alternates: { canonical: '/' },
    openGraph: {
      url: '/',
      title: ar ? 'NABD | نبض — رعاية صحية رقمية' : 'NABD — Digital care, one pulse',
      description: ar
        ? 'مواعيد مؤكدة، سجل طبي موحد، وخصوصية واضحة — في منصة واحدة.'
        : 'Confirmed appointments, one health record, and clear privacy — in one platform.',
      images: [{ url: '/opengraph-image.png', width: 1200, height: 630, alt: 'NABD | نبض' }],
    },
  };
}

export default async function HomePage() {
  const locale = await getLocale();
  const ar = locale === 'ar';
  const Arrow = ar ? ArrowLeft : ArrowRight;
  let bookableDoctors: Awaited<ReturnType<typeof listBookableDoctors>> = [];
  let publishedOrganizations: Awaited<ReturnType<typeof listPublishedOrganizations>> = [];
  try {
    [bookableDoctors, publishedOrganizations] = await Promise.all([
      listBookableDoctors(),
      listPublishedOrganizations({}),
    ]);
  } catch (error) {
    // Keep the public experience available during a temporary directory/database outage.
    // Never substitute sample providers for live listings.
    console.error('[site] public directory is temporarily unavailable', error);
  }
  const featuredDoctors = bookableDoctors.slice(0, 4);
  const featuredOrganizations = publishedOrganizations.slice(0, 4);
  const specialties = demoSpecialties.map((specialty) => ({
    ...specialty,
    count: countDoctorsForSpecialty(bookableDoctors, [specialty.name, specialty.nameEn]),
  }));
  const healthArticles = getStaticHealthArticles(locale);
  const capabilities = [
    {
      icon: CalendarCheck2,
      ar: 'مواعيد مؤكدة',
      en: 'Confirmed appointments',
      arSub: 'تأكيد فوري وسياسة إلغاء واضحة',
      enSub: 'Instant confirmation and clear cancellation',
    },
    {
      icon: FileHeart,
      ar: 'سجل طبي موحد',
      en: 'One health record',
      arSub: 'زيارات ووصفات ونتائج في مكان واحد',
      enSub: 'Visits, prescriptions, and results in one place',
    },
    {
      icon: ShieldCheck,
      ar: 'موافقات بيدك',
      en: 'Consent in your hands',
      arSub: 'نطاق ومدة محددان، وسحب في أي وقت',
      enSub: 'Scoped, time-limited, and revocable',
    },
    {
      icon: Languages,
      ar: 'عربي وإنجليزي',
      en: 'Arabic & English',
      arSub: 'واجهة عربية أولًا بتجاه RTL',
      enSub: 'Arabic-first with full RTL support',
    },
  ];

  const principles = [
    {
      icon: ListChecks,
      ar: 'وضوح قبل الحجز',
      en: 'Clarity before booking',
      arBody: 'تخصص الطبيب، المؤسسة، رسوم الزيارة، وأقرب موعد — كلها ظاهرة قبل أن تلتزم.',
      enBody: 'Specialty, organization, visit fee, and the next slot — all visible before you commit.',
    },
    {
      icon: FileHeart,
      ar: 'سجل واحد يتحرك معك',
      en: 'One record that moves with you',
      arBody: 'لا تبدأ من الصفر في كل عيادة. سجلك ينتقل معك، وأنت من يحدد نطاق الوصول.',
      enBody: "You don't start over at every clinic. Your record follows you, and you set the access scope.",
    },
    {
      icon: Lock,
      ar: 'قرار يبقى بيدك',
      en: 'A decision that stays yours',
      arBody: 'الموافقة ليست خانة تُختار مرة واحدة. يمكنك سحبها، وتغييرها، ومراجعة أثرها.',
      enBody: 'Consent is not a one-time checkbox. You can revoke it, change it, and see its effect.',
    },
  ];

  const faqs = ar
    ? [
        {
          q: 'ما هو نبض؟',
          a: 'نبض منصة صحية رقمية تربط المريض بالطبيب والمؤسسة الصحية: حجز مواعيد، سجل طبي موحد، رسائل آمنة، وموافقات واضحة تحدد من يرى ماذا ومتى.',
        },
        {
          q: 'هل نبض مجاني للمرضى؟',
          a: 'إنشاء حساب المريض وحجز المواعيد مجاني. رسوم الاستشارة، إن وجدت، تحددها المؤسسة وتظهر قبل تأكيد الحجز.',
        },
        {
          q: 'كيف أحجز موعدًا؟',
          a: 'ابدأ من دليل الأطباء، اختر التخصص والمدينة، راجع رسوم الزيارة وأقرب موعد، ثم أكمل الحجز. يصلك تأكيد الموعد وفق بيانات المؤسسة.',
        },
        {
          q: 'من يرى سجلي الطبي؟',
          a: 'لا يرى سجلك إلا من تمنحه موافقة محددة النطاق والمدة. يمكنك سحب الموافقة في أي وقت، وكل وصول يُسجَّل في سجل تدقيق.',
        },
        {
          q: 'هل نبض بديل عن الطبيب؟',
          a: 'لا. نبض ينظم الوصول إلى الرعاية والتواصل مع الفريق الصحي، ولا يقدم تشخيصًا آليًا أو وصفات تلقائية. في الطوارئ اتصل بخدمات الطوارئ المحلية.',
        },
        {
          q: 'هل الدفع الإلكتروني متاح؟',
          a: 'لا تتم أي عملية دفع إلكتروني. الفواتير والمدفوعات تُدار يدويًا من المؤسسة، وأي أسعار معروضة في هذه النسخة توضيحية.',
        },
      ]
    : [
        {
          q: 'What is NABD?',
          a: 'NABD is a digital health platform connecting patients with doctors and healthcare organizations: appointment booking, one health record, secure messaging, and clear consent over who sees what, and when.',
        },
        {
          q: 'Is NABD free for patients?',
          a: 'Creating a patient account and booking appointments is free. Consultation fees, when they apply, are set by the organization and shown before you confirm.',
        },
        {
          q: 'How do I book an appointment?',
          a: 'Start in the doctor directory, choose a specialty and city, review the visit fee and next available slot, then complete booking. Confirmation follows the organization’s schedule.',
        },
        {
          q: 'Who can see my health record?',
          a: 'Only people you grant scoped, time-limited consent to. You can revoke access at any time, and every access attempt is written to an audit trail.',
        },
        {
          q: 'Does NABD replace my doctor?',
          a: 'No. NABD organizes access to care and communication with your care team. It does not diagnose automatically or issue automatic prescriptions. In an emergency, contact local emergency services.',
        },
        {
          q: 'Are online payments available?',
          a: 'No online payment is processed. Invoices and payments are managed manually by the organization, and any prices shown in this build are illustrative.',
        },
      ];

  const faqSchema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    '@id': `${SITE_URL}/#faq`,
    inLanguage: ar ? 'ar' : 'en',
    mainEntity: faqs.map((item) => ({
      '@type': 'Question',
      name: item.q,
      acceptedAnswer: { '@type': 'Answer', text: item.a },
    })),
  };

  const breadcrumbSchema = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: ar ? 'الرئيسية' : 'Home',
        item: SITE_URL,
      },
    ],
  };

  const marqueeItems = [
    { ar: 'حجز مواعيد', en: 'Appointment booking' },
    { ar: 'سجل طبي موحد', en: 'One health record' },
    { ar: 'رسائل آمنة', en: 'Secure messaging' },
    { ar: 'موافقات بنطاق', en: 'Scoped consent' },
    { ar: 'سجل تدقيق', en: 'Audit trail' },
    { ar: 'عربي أولًا', en: 'Arabic-first' },
    { ar: 'عزل بين المؤسسات', en: 'Tenant isolation' },
  ];

  return (
    <>
      {/* ── Hero ─────────────────────────────────────────────────────────── */}
      <section className="hero-light relative isolate overflow-hidden border-b border-line/70">
        <div className="pointer-events-none absolute -start-40 -top-52 h-[560px] w-[560px] rounded-full bg-blue-300/20 blur-[100px] animate-aurora" aria-hidden />
        <div className="pointer-events-none absolute -end-32 top-10 h-[460px] w-[460px] rounded-full bg-red-300/10 blur-[100px] animate-float-slow" aria-hidden />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-canvas to-transparent" aria-hidden />

        <div className="relative mx-auto max-w-[1360px] px-5 pb-8 pt-12 sm:px-6 sm:pt-16 lg:pb-12 lg:pt-20">
          <div className="grid items-center gap-10 lg:grid-cols-[1.04fr_0.96fr] lg:gap-6 2xl:gap-12">
            <div className="animate-fade-up">
              <span className="inline-flex flex-wrap items-center gap-2.5 rounded-full border border-line bg-white/80 px-4 py-2 text-[10px] font-bold text-slate-600 shadow-sm backdrop-blur">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-400 opacity-60" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-red-500" />
                </span>
                {ar ? 'منصة الرعاية الصحية الرقمية · اليمن' : 'The digital health platform · Yemen'}
                <span className="h-3 w-px bg-line" aria-hidden />
                <span className="font-latin text-[9px] tracking-[0.22em] text-blue-700">NABD</span>
              </span>

              <h1
                className={`display-xl mt-6 text-navy-950 ${
                  ar ? 'text-[clamp(2.85rem,6.8vw,5.35rem)]' : 'text-[clamp(2.5rem,5.2vw,4.35rem)]'
                }`}
              >
                {ar ? (
                  <>
                    <span className="block font-light text-navy-900/85">رعايتك الصحية</span>
                    <span className="relative mt-1 block">
                      <span className="title-gradient inline-block font-medium">
                        أقرب مما تتوقع.
                      </span>
                      <svg
                        className="absolute -bottom-4 start-0 h-3.5 w-[74%] text-red-500/75"
                        viewBox="0 0 260 12"
                        fill="none"
                        aria-hidden
                      >
                        <path
                          d="M2 8c22-4 40-5 60-1 18 4 30 3 46-1 14-3 26-2 40 1 18 4 34 2 52-2 20-4 38-4 58 0"
                          stroke="currentColor"
                          strokeWidth="3"
                          strokeLinecap="round"
                        />
                      </svg>
                    </span>
                  </>
                ) : (
                  <>
                    <span className="block font-light text-navy-900/85">Your care,</span>
                    <span className="relative mt-1 block">
                      <span className="title-gradient inline-block font-medium">
                        closer to you.
                      </span>
                      <svg className="absolute -bottom-4 start-0 h-3.5 w-[74%] text-red-500/75" viewBox="0 0 260 12" fill="none" aria-hidden>
                        <path d="M2 8c22-4 40-5 60-1 18 4 30 3 46-1 14-3 26-2 40 1 18 4 34 2 52-2 20-4 38-4 58 0" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                      </svg>
                    </span>
                  </>
                )}
              </h1>

              <p className="mt-7 max-w-xl text-pretty text-[15px] leading-8 text-slate-600">
                {ar
                  ? 'احجز موعدك مع الطبيب المناسب، تابع سجلك الصحي، وتواصل مع فريق رعايتك — بخصوصية ووضوح، وبالعربية أو الإنجليزية.'
                  : 'Book with the right doctor, follow your health record, and stay in touch with your care team — clear, private, and in Arabic or English.'}
              </p>

              <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-[10.5px] font-semibold text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <CalendarCheck2 className="h-3.5 w-3.5 text-blue-700" />
                  {ar ? 'حجز في دقائق' : 'Book in minutes'}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                  {ar ? 'خصوصية بالتصميم' : 'Privacy by design'}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Languages className="h-3.5 w-3.5 text-red-500" />
                  {ar ? 'عربي وإنجليزي' : 'Arabic & English'}
                </span>
              </div>

              <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
                <Link
                  href="/join"
                  className="group btn-shine inline-flex min-h-[58px] items-center justify-center gap-2.5 rounded-full bg-[linear-gradient(100deg,#d91f35_0%,#f02b43_55%,#ff5b70_100%)] px-7 text-center text-[15px] font-extrabold text-white shadow-[0_24px_55px_-24px_rgba(217,31,53,0.85)] transition duration-300 hover:-translate-y-0.5 hover:shadow-[0_30px_65px_-24px_rgba(217,31,53,0.95)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600"
                >
                  <HeartPulse className="h-5 w-5 shrink-0" aria-hidden />
                  <span>{ar ? 'انضم إلى نبض وابدأ رحلتك الصحية' : 'Join NABD and start your health journey'}</span>
                  <Arrow className="h-4 w-4 shrink-0 transition-transform duration-200 group-hover:-translate-x-0.5 rtl:group-hover:translate-x-0.5" aria-hidden />
                </Link>
                <Link
                  href="/doctors"
                  className="inline-flex min-h-[58px] items-center justify-center rounded-full border border-navy-950/10 bg-white/85 px-6 text-sm font-bold text-navy-900 shadow-sm backdrop-blur transition duration-300 hover:-translate-y-0.5 hover:border-blue-200 hover:bg-white"
                >
                  {ar ? 'تعرّف على الأطباء' : 'Meet the doctors'}
                </Link>
              </div>

              <p className="mt-4 inline-flex items-start gap-2 text-[11px] font-semibold leading-5 text-slate-600">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden />
                <span>
                  {ar ? 'إنشاء الحساب مجاني للمرضى · بياناتك تبقى تحت تحكمك' : 'Free for patients · Your data stays under your control'}
                </span>
              </p>
            </div>

            <div className="relative w-full max-lg:order-first">
              <PatientHero locale={locale} />
            </div>
          </div>

          <div className="mt-10 grid grid-cols-2 gap-px overflow-hidden rounded-[24px] border border-line bg-line/80 shadow-card lg:grid-cols-4">
            {capabilities.map((item) => (
              <div key={item.en} className="group flex items-start gap-3 bg-white/85 px-4 py-4 backdrop-blur transition hover:bg-white sm:px-5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-50 to-blue-100/60 text-blue-700 ring-1 ring-blue-100 transition group-hover:from-blue-600 group-hover:to-blue-500 group-hover:text-white group-hover:ring-blue-500">
                  <item.icon className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-[11.5px] font-bold text-navy-900">{ar ? item.ar : item.en}</p>
                  <p className="mt-0.5 text-[9.5px] leading-4 text-slate-600">{ar ? item.arSub : item.enSub}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Capability marquee ───────────────────────────────────────────── */}
      <div className="relative overflow-hidden">
        <div className="marquee py-3.5">
          <div className="marquee-track">
            {[...marqueeItems, ...marqueeItems].map((item, index) => (
              <span
                key={`${item.en}-${index}`}
                className="inline-flex items-center gap-2.5 text-[10px] font-bold uppercase tracking-[0.18em] text-navy-900/80 rtl:tracking-normal"
              >
                <HeartPulse className="h-3.5 w-3.5 text-red-500" />
                {ar ? item.ar : item.en}
                <span className="ms-4 h-1 w-1 rounded-full bg-navy-900/20" aria-hidden />
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* ── How it works ─────────────────────────────────────────────────── */}
      <section id="how-it-works" className="relative overflow-hidden py-16 sm:py-24">
        <div className="pointer-events-none absolute -end-32 top-0 h-96 w-96 rounded-full bg-blue-200/35 blur-[100px] animate-aurora" aria-hidden />
        <div className="pointer-events-none absolute -start-20 bottom-0 h-80 w-80 rounded-full bg-red-200/20 blur-[100px] animate-float-slow" aria-hidden />
        <div className="relative mx-auto max-w-[1320px] px-6">
          <Reveal>
            <div className="flex flex-wrap items-end justify-between gap-6">
              <div className="max-w-2xl">
                <p className="eyebrow">{ar ? 'كيف يعمل نبض' : 'How NABD works'}</p>
                <h2 className="display-xl title-gradient mt-3 text-3xl sm:text-4xl lg:text-5xl">
                  {ar ? 'ثلاث خطوات. ورعاية تبدأ فورًا.' : 'Three steps. Care starts now.'}
                </h2>
                <p className="mt-3 max-w-xl text-sm leading-7 text-slate-600">
                  {ar
                    ? 'صممنا كل خطوة لتكون واضحة وسريعة. بلا مكالمات، بلا أوراق، وبلا انتظار غير ضروري.'
                    : 'Every step is clear and fast. No calls, no paperwork, no unnecessary waiting.'}
                </p>
              </div>
              <Link href="/patient/book" className="group inline-flex h-11 items-center gap-2 rounded-full border border-navy-200/70 bg-white/70 px-5 text-sm font-bold text-navy-900 backdrop-blur transition hover:border-blue-300 hover:bg-white">
                {ar ? 'ابدأ الحجز' : 'Start booking'}
                <Arrow className="h-4 w-4 transition-transform group-hover:-translate-x-0.5 rtl:group-hover:translate-x-0.5" />
              </Link>
            </div>
          </Reveal>
          <div className="mt-12">
            <HowItWorks locale={locale} />
          </div>
        </div>
      </section>

      {/* ── Specialties ──────────────────────────────────────────────────── */}
      <section className="relative isolate mx-auto max-w-[1360px] overflow-hidden px-6 py-16 sm:py-24">
        <span className="pointer-events-none absolute -end-24 top-12 -z-10 h-72 w-72 rounded-full bg-red-200/25 blur-[100px] animate-float-slow" aria-hidden />
        <span className="pointer-events-none absolute -start-20 bottom-4 -z-10 h-64 w-64 rounded-full bg-blue-200/30 blur-[100px] animate-aurora" aria-hidden />
        <Reveal>
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div className="max-w-2xl">
              <p className="eyebrow">{ar ? 'التخصصات' : 'Specialties'}</p>
              <h2 className="display-xl title-gradient mt-3 text-3xl sm:text-4xl lg:text-5xl">
                {ar ? 'الرعاية المناسبة، في التخصص المناسب.' : 'The right care, in the right specialty.'}
              </h2>
              <p className="mt-3 max-w-xl text-sm leading-7 text-slate-600">
                {ar
                  ? 'من الرعاية الأولية إلى التخصصات الدقيقة — اختر ما تحتاجه وابدأ من هناك.'
                  : 'From primary care to subspecialties — choose what you need and start there.'}
              </p>
            </div>
            <Link href="/specialties" className="link-sweep inline-flex items-center gap-1.5 pb-1 text-xs font-bold text-navy-800 hover:text-red-600">
              {ar ? 'كل التخصصات' : 'All specialties'}
              <Arrow className="h-3.5 w-3.5 text-red-500" />
            </Link>
          </div>
        </Reveal>

        <div className="mt-10 grid grid-cols-2 gap-3 [perspective:1200px] sm:grid-cols-3 lg:grid-cols-4">
          {specialties.map((specialty, index) => {
            const { icon: Icon, tone } = specialtyVisual(specialty.key, specialty.nameEn);
            const red = tone === 'red';
            return (
              <Reveal key={specialty.key} delay={index * 40}>
                <Link
                  href={`/doctors?specialty=${encodeURIComponent(specialty.name)}`}
                  className="specialty-depth group relative flex h-full min-h-[158px] flex-col justify-between overflow-hidden rounded-[22px] border border-line bg-white p-5 hover:border-navy-900 hover:bg-navy-950 hover:shadow-float"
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
                    0{index + 1}
                  </span>
                  <span
                    className={`relative flex h-11 w-11 items-center justify-center rounded-2xl ring-1 transition duration-500 ${
                      red
                        ? 'bg-gradient-to-br from-red-50 to-white text-red-600 ring-red-100 group-hover:from-red-500/25 group-hover:to-red-500/5 group-hover:text-red-100 group-hover:ring-red-400/40'
                        : 'bg-gradient-to-br from-blue-50 to-sand-100 text-blue-700 ring-blue-100 group-hover:from-white/15 group-hover:to-white/5 group-hover:text-white group-hover:ring-white/15'
                    }`}
                  >
                    <Icon className="h-[19px] w-[19px]" />
                  </span>
                  <span className="relative mt-7 flex items-end justify-between gap-2">
                    <span>
                      <span className="block text-[13px] font-bold text-navy-900 transition group-hover:text-white">
                        {ar ? specialty.name : specialty.nameEn}
                      </span>
                      <span
                        className={`mt-0.5 block text-[10px] transition group-hover:text-blue-200/80 ${
                          red ? 'text-red-500/80' : 'text-slate-600'
                        }`}
                      >
                        {specialty.count === 0
                          ? ar
                            ? 'لا يوجد طبيب متاح حاليًا'
                            : 'No bookable doctors yet'
                          : ar
                            ? `${specialty.count} ${specialty.count === 1 ? 'طبيب متاح' : 'أطباء متاحون'} للحجز`
                            : `${specialty.count} bookable ${specialty.count === 1 ? 'doctor' : 'doctors'}`}
                      </span>
                    </span>
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-line bg-white/60 text-slate-600 transition duration-300 group-hover:border-red-400/50 group-hover:bg-red-500 group-hover:text-white">
                      <Arrow className="h-3.5 w-3.5" />
                    </span>
                  </span>
                </Link>
              </Reveal>
            );
          })}
        </div>
      </section>

      {/* ── Principles ───────────────────────────────────────────────────── */}
      <section className="relative overflow-hidden py-16 sm:py-24">
        <div className="pointer-events-none absolute -end-24 top-10 h-80 w-80 rounded-full bg-blue-200/35 blur-[100px] animate-aurora" aria-hidden />
        <div className="relative mx-auto max-w-[1320px] px-6">
          <Reveal>
            <div className="max-w-2xl">
              <p className="eyebrow">{ar ? 'مبادئ نبض' : 'NABD principles'}</p>
              <h2 className="display-xl title-gradient mt-3 text-3xl sm:text-4xl lg:text-5xl">
                {ar ? 'ثلاثة وعود لا نساوم عليها.' : 'Three promises we do not compromise on.'}
              </h2>
            </div>
          </Reveal>
          <div className="mt-10 grid gap-4 md:grid-cols-3 [perspective:1200px]">
            {principles.map((item, index) => (
              <Reveal key={item.en} delay={index * 70} className="h-full">
                <Tilt className="h-full" intensity={5} glare={false}>
                  <article className="card-3d relative flex h-full flex-col overflow-hidden rounded-[26px] border border-line bg-gradient-to-b from-white to-sand-50/70 p-6 shadow-card">
                    <span className="absolute -end-12 -top-12 h-32 w-32 rounded-full bg-blue-100/60 blur-2xl" aria-hidden />
                    <span className="relative flex h-11 w-11 items-center justify-center rounded-2xl bg-navy-950 text-white shadow-brand">
                      <item.icon className="h-5 w-5" />
                    </span>
                    <h3 className="relative mt-6 text-lg font-bold text-navy-950">{ar ? item.ar : item.en}</h3>
                    <p className="relative mt-2 text-[12.5px] leading-7 text-slate-600">{ar ? item.arBody : item.enBody}</p>
                    <span className="relative mt-6 inline-flex items-center gap-1.5 text-[10px] font-bold text-blue-700">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {ar ? 'جزء من المنصة' : 'Built into the platform'}
                    </span>
                  </article>
                </Tilt>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ── Manifesto ────────────────────────────────────────────────────── */}
      <section className="relative overflow-hidden py-20 sm:py-28">
        <div className="pulse-ring pointer-events-none absolute start-1/2 top-1/2 h-[300px] w-[300px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-red-300/25" aria-hidden />
        <div className="pointer-events-none absolute start-1/2 top-1/2 h-[460px] w-[460px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-blue-200/50" aria-hidden />
        <div className="pointer-events-none absolute start-1/2 top-1/2 h-[640px] w-[640px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-line/70" aria-hidden />
        <div className="relative mx-auto max-w-[1100px] px-6 text-center">
          <div className="flex justify-center">
            <p className="eyebrow">{ar ? 'لماذا نبض' : 'Why NABD'}</p>
          </div>
          <ScrollStatement
            className="mt-6"
            words={
              ar
                ? [
                    { text: 'الرعاية' },
                    { text: 'الجيدة' },
                    { text: 'ليست' },
                    { text: 'رفاهية.', accent: true },
                    { text: 'إنها' },
                    { text: 'حقٌّ' },
                    { text: 'واضح', accent: true },
                    { text: 'للجميع.' },
                  ]
                : [
                    { text: 'Great' },
                    { text: 'care' },
                    { text: "isn't" },
                    { text: 'a' },
                    { text: 'luxury.', accent: true },
                    { text: "It's" },
                    { text: 'a' },
                    { text: 'clear' },
                    { text: 'right', accent: true },
                    { text: 'for' },
                    { text: 'everyone.' },
                  ]
            }
          />
          <p className="mx-auto mt-7 max-w-xl text-sm leading-8 text-slate-600">
            {ar
              ? 'لذلك بنينا نبض حول ثلاثة أشياء لا نساوم عليها: طبيب تستطيع الوثوق به، سجل تفهمه، وقرار يبقى بيدك.'
              : 'So we built NABD around three things we never compromise on: a doctor you can trust, a record you understand, and a decision that stays yours.'}
          </p>
        </div>
      </section>

      {/* ── Featured doctors ─────────────────────────────────────────────── */}
      <section className="py-16 sm:py-24">
        <div className="mx-auto max-w-[1360px] px-6">
          <Reveal>
            <div className="flex flex-wrap items-end justify-between gap-6">
              <div className="max-w-2xl">
                <p className="eyebrow">{ar ? 'أطباء يستحقون ثقتك' : 'Doctors worth trusting'}</p>
                <h2 className="display-xl title-gradient mt-3 text-3xl sm:text-4xl lg:text-5xl">
                  {ar ? 'وجوه تعرف معنى الرعاية.' : 'Faces that understand care.'}
                </h2>
                <p className="mt-3 max-w-xl text-sm leading-7 text-slate-600">
                  {ar
                    ? 'ملفات واضحة، تخصصات دقيقة، وخبرات معروضة قبل الحجز — بدون وعود لا يمكن إثباتها.'
                    : 'Clear profiles, precise specialties, and experience shown before you book — without claims we cannot prove.'}
                </p>
              </div>
              <Link href="/doctors" className="link-sweep inline-flex items-center gap-1.5 pb-1 text-xs font-bold text-navy-800 hover:text-blue-700">
                {ar ? 'استعرض كل الأطباء' : 'Browse all doctors'}
                <Arrow className="h-3.5 w-3.5" />
              </Link>
            </div>
          </Reveal>

          {featuredDoctors.length > 0 ? (
            <div className="mt-10 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {featuredDoctors.map((doctor, index) => (
                <Reveal key={doctor.id} delay={index * 60}>
                  <Tilt className="h-full" intensity={4} glare={false}>
                    <PublicDoctorCard doctor={doctor} locale={locale} />
                  </Tilt>
                </Reveal>
              ))}
            </div>
          ) : (
            <div className="mt-10 rounded-[24px] border border-dashed border-slate-200 bg-white/80 px-6 py-12 text-center">
              <Stethoscope className="mx-auto h-8 w-8 text-slate-300" />
              <p className="mt-3 text-sm font-bold text-navy-900">
                {ar ? 'لا يوجد أطباء متاحون للحجز بعد' : 'No bookable doctors yet'}
              </p>
              <p className="mx-auto mt-1 max-w-lg text-[11px] leading-6 text-slate-600">
                {ar
                  ? 'يظهر الطبيب هنا بعد توثيق ترخيصه وارتباطه بفرع نشط لمؤسسة معتمدة ومنشورة مع خدمات مصرح بها وجدول معتمد.'
                  : 'A doctor appears here once their licence is verified and they are actively affiliated with a branch of an approved, published organization with authorized services and an approved schedule.'}
              </p>
            </div>
          )}
          <p className="mt-5 text-center text-[10px] text-slate-600">
            {ar
              ? 'تُعرض فقط ملفات أطباء حقيقية موثقة الترخيص، مرتبطة بفروع نشطة لمؤسسات معتمدة ومنشورة، ولديها خدمات مصرح بها وجدول معتمد.'
              : 'Only real, licence-verified doctor profiles actively affiliated with branches of approved, published organizations with authorized services and an approved schedule are shown.'}
          </p>
        </div>
      </section>

      {/* ── Privacy & consent ────────────────────────────────────────────── */}
      <section className="mx-auto max-w-[1320px] px-6 py-16 sm:py-24">
        <div className="grid items-center gap-12 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16">
          <Reveal>
            <p className="eyebrow">{ar ? 'الخصوصية بالتصميم' : 'Privacy by design'}</p>
            <h2 className="display-xl title-gradient mt-3 max-w-xl text-3xl sm:text-4xl lg:text-5xl">
              {ar ? 'سجل واحد. موافقة واضحة. أنت المتحكم.' : 'One record. Clear consent. You control it.'}
            </h2>
            <p className="mt-4 max-w-xl text-sm leading-8 text-slate-600">
              {ar
                ? 'كل مؤسسة ترى فقط ما تسمح به أنت — لنطاق محدد ومدة محددة. يمكنك سحب الوصول في أي لحظة، وكل محاولة وصول تُسجَّل في سجل تدقيق.'
                : 'Each organization sees only what you allow — for a specific scope and duration. Revoke access anytime, and every access attempt is written to an audit log.'}
            </p>

            <ul className="mt-7 grid gap-3 sm:grid-cols-2">
              {[
                { icon: FileHeart, ar: 'موافقات بنطاق ومدة', en: 'Scoped, time-limited consent' },
                { icon: ShieldCheck, ar: 'سجل تدقيق لكل وصول', en: 'Audit trail for every access' },
                { icon: Users, ar: 'عزل كامل بين المؤسسات', en: 'Full tenant isolation' },
                { icon: Lock, ar: 'تشفير أثناء النقل والتخزين', en: 'Encryption in transit & at rest' },
              ].map((item) => (
                <li key={item.en} className="flex items-start gap-2.5 rounded-xl border border-line bg-white/70 p-3 text-xs font-semibold text-slate-600">
                  <item.icon className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" />
                  {ar ? item.ar : item.en}
                </li>
              ))}
            </ul>

            <Link
              href="/patient/consent"
              className="group mt-7 inline-flex h-11 items-center gap-2 rounded-full border border-navy-200 bg-white px-5 text-sm font-bold text-navy-900 transition hover:border-blue-300 hover:bg-blue-50"
            >
              {ar ? 'شاهد مركز الخصوصية' : 'Explore the privacy center'}
              <Arrow className="h-4 w-4 transition-transform group-hover:-translate-x-0.5 rtl:group-hover:translate-x-0.5" />
            </Link>
          </Reveal>

          <Reveal delay={120} className="mx-auto w-full max-w-md lg:mx-0">
            <ConsentPreview locale={locale} />
          </Reveal>
        </div>
      </section>

      {/* ── Organizations ────────────────────────────────────────────────── */}
      <section className="py-16 sm:py-24">
        <div className="mx-auto max-w-[1360px] px-6">
          <Reveal>
            <div className="flex flex-wrap items-end justify-between gap-6">
              <div className="max-w-2xl">
                <p className="eyebrow">{ar ? 'مؤسسات صحية' : 'Care organizations'}</p>
                <h2 className="display-xl title-gradient mt-3 text-3xl sm:text-4xl lg:text-5xl">
                  {ar ? 'مؤسسات تُعنى بالتفاصيل.' : 'Organizations that care about details.'}
                </h2>
              </div>
              <Link href="/organizations" className="link-sweep inline-flex items-center gap-1.5 pb-1 text-xs font-bold text-navy-800 hover:text-blue-700">
                {ar ? 'كل المؤسسات' : 'All organizations'}
                <Arrow className="h-3.5 w-3.5" />
              </Link>
            </div>
          </Reveal>

          <div className="mt-10 grid gap-4 lg:grid-cols-[1.05fr_0.95fr]">
            <Reveal className="h-full">
              <Link href="/organizations" className="group image-sheen relative block h-full min-h-[360px] overflow-hidden rounded-[28px]">
                <Image
                  src="/images/scenes/clinic.jpg"
                  alt={ar ? 'استقبال حديث في مؤسسة صحية' : 'A modern healthcare reception'}
                  fill
                  sizes="(max-width: 1024px) 100vw, 55vw"
                  className="object-cover transition-transform duration-700 group-hover:scale-[1.04]"
                />
                <span className="absolute inset-0 bg-gradient-to-t from-[#06151f]/95 via-[#06151f]/45 to-[#06151f]/10" aria-hidden />
                <div className="absolute inset-x-0 bottom-0 p-6 text-white sm:p-8">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[9px] font-bold backdrop-blur">
                    <Globe2 className="h-3 w-3" />
                    {ar ? 'شبكة رعاية واحدة' : 'One care network'}
                  </span>
                  <h3 className="mt-3 max-w-md text-2xl font-semibold leading-9 sm:text-3xl">
                    {ar ? 'عيادات ومستشفيات ومختبرات… بمعيار واحد واضح.' : 'Clinics, hospitals, and labs — one clear standard.'}
                  </h3>
                  <p className="mt-2 max-w-md text-[12px] leading-6 text-white/70">
                    {ar
                      ? 'خدمات وأسعار وأطباء واضحون قبل الحجز، وملفات تعرض ما يمكن التحقق منه.'
                      : 'Clear services, fees, and doctors before booking, with profiles that show what can be verified.'}
                  </p>
                </div>
              </Link>
            </Reveal>

            {featuredOrganizations.length > 0 ? (
              <div className="grid gap-2.5">
                {featuredOrganizations.map((organization, index) => {
                  const Icon = organizationIcons[organization.type as keyof typeof organizationIcons] ?? Building2;
                  return (
                    <Reveal key={organization.id} delay={index * 50}>
                      <Link
                        href={`/organizations/${organization.slug}`}
                        className="group flex items-center gap-3.5 rounded-[20px] border border-white/80 bg-white/65 p-3.5 backdrop-blur transition-all duration-200 hover:border-blue-200 hover:bg-white hover:shadow-card"
                      >
                        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-blue-700 ring-1 ring-line transition group-hover:bg-navy-950 group-hover:text-white">
                          <Icon className="h-5 w-5" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <p className="truncate text-[13px] font-bold text-navy-900">{organization.name}</p>
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
                          </div>
                          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-slate-600">
                            <span>
                              {organizationTypeLabel(organization.type, locale)}
                              {organization.city ? ` · ${organization.city}` : ''}
                            </span>
                            <span className="inline-flex items-center gap-1 font-semibold text-blue-700">
                              <Stethoscope className="h-2.5 w-2.5" />
                              {organization.doctorCount} {ar ? 'أطباء' : organization.doctorCount === 1 ? 'doctor' : 'doctors'}
                            </span>
                          </p>
                        </div>
                        <Arrow className="h-4 w-4 shrink-0 text-slate-300 transition group-hover:-translate-x-0.5 group-hover:text-navy-900 rtl:group-hover:translate-x-0.5" />
                      </Link>
                    </Reveal>
                  );
                })}
              </div>
            ) : (
              <div className="flex h-full flex-col items-center justify-center rounded-[24px] border border-dashed border-slate-200 bg-white/70 px-6 py-10 text-center">
                <Building2 className="h-8 w-8 text-slate-300" />
                <p className="mt-3 text-sm font-bold text-navy-900">
                  {ar ? 'لا توجد مؤسسات منشورة بعد' : 'No published organizations yet'}
                </p>
                <p className="mt-1 max-w-xs text-[11px] leading-6 text-slate-600">
                  {ar
                    ? 'تظهر المؤسسة بعد اعتمادها من نبض ونشر صفحتها من لوحة المؤسسة.'
                    : 'An organization appears after NABD approval and publishing from its console.'}
                </p>
                <Link href="/join?path=organization" className="mt-4 inline-flex h-9 items-center rounded-full bg-navy-950 px-4 text-[10px] font-bold text-white">
                  {ar ? 'سجّل مؤسستك' : 'Register your organization'}
                </Link>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ── Health articles ──────────────────────────────────────────────── */}
      <section
        id="articles"
        className="relative overflow-hidden py-16 sm:py-24"
      >
        <div className="pointer-events-none absolute -start-28 top-10 h-72 w-72 rounded-full bg-blue-200/35 blur-3xl animate-aurora" aria-hidden />
        <div className="pointer-events-none absolute -end-24 bottom-0 h-72 w-72 rounded-full bg-red-200/20 blur-3xl animate-float-slow" aria-hidden />
        <div className="relative mx-auto max-w-[1320px] px-6">
          <Reveal>
            <div className="flex flex-wrap items-end justify-between gap-6">
              <div className="max-w-2xl">
                <p className="eyebrow">{ar ? 'مكتبة نبض الصحية' : 'NABD health library'}</p>
                <h2 className="display-xl title-gradient mt-3 text-3xl sm:text-4xl lg:text-5xl">
                  {ar ? 'معلومة صحية أوضح، بين يديك.' : 'Clearer health information, within reach.'}
                </h2>
                <p className="mt-3 max-w-xl text-sm leading-7 text-slate-600">
                  {ar
                    ? 'مقالات تثقيفية قصيرة مبنية على مصادر موثوقة — بلا وعود علاجية ولا تشخيص آلي.'
                    : 'Short educational articles grounded in reliable sources — no treatment promises and no automated diagnosis.'}
                </p>
              </div>
              <Link
                href="/articles"
                className="link-sweep inline-flex items-center gap-1.5 pb-1 text-xs font-bold text-navy-800 hover:text-blue-700"
              >
                {ar ? 'كل المقالات الصحية' : 'All health articles'}
                <Arrow className="h-3.5 w-3.5" />
              </Link>
            </div>
          </Reveal>

          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {healthArticles.slice(0, 3).map((article, index) => (
              <Reveal key={article.slug} delay={index * 60} className="h-full">
                <HealthArticleCard article={article} locale={locale} />
              </Reveal>
            ))}
          </div>

          <p className="mt-5 text-center text-[10px] leading-5 text-slate-600">
            {ar
              ? 'المحتوى تثقيفي عام ولا يشخّص حالة فردية ولا يستبدل استشارة الطبيب.'
              : 'This content is general education; it does not diagnose an individual condition or replace medical advice.'}
          </p>
        </div>
      </section>

      {/* ── FAQ / AEO ────────────────────────────────────────────────────── */}
      <section className="relative overflow-hidden py-16 sm:py-24" id="faq">
        <div className="pointer-events-none absolute -start-24 top-1/4 h-72 w-72 rounded-full bg-blue-100/50 blur-3xl animate-aurora" aria-hidden />
        <div className="relative mx-auto grid max-w-[1200px] gap-10 px-6 lg:grid-cols-[0.85fr_1.15fr] lg:gap-16">
          <Reveal>
            <div className="lg:sticky lg:top-28">
              <p className="eyebrow">{ar ? 'أسئلة شائعة' : 'Questions, answered'}</p>
              <h2 className="display-xl title-gradient mt-3 text-3xl sm:text-4xl lg:text-5xl">
                {ar ? 'إجابات واضحة، بلا مبالغة.' : 'Clear answers, without the hype.'}
              </h2>
              <p className="mt-4 max-w-md text-sm leading-8 text-slate-600">
                {ar
                  ? 'أهم ما تحتاج معرفته قبل أن تبدأ. وإذا لم تجد إجابتك، يمكنك التواصل مع فريق نبض.'
                  : 'What you need to know before you start. If your question is not here, the NABD team can help.'}
              </p>
              <Link href="/about" className="group mt-6 inline-flex items-center gap-1.5 text-xs font-bold text-blue-700">
                {ar ? 'تعرّف على نبض' : 'Learn about NABD'}
                <Arrow className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5 rtl:group-hover:translate-x-0.5" />
              </Link>
            </div>
          </Reveal>
          <Reveal delay={80}>
            <div className="divide-y divide-line overflow-hidden rounded-[26px] border border-line bg-white shadow-card">
              {faqs.map((item, index) => (
                <details key={item.q} className="group px-5 py-4 [&_summary::-webkit-details-marker]:hidden" open={index === 0}>
                  <summary className="flex cursor-pointer list-none items-start justify-between gap-4">
                    <span className="flex items-start gap-3">
                      <span className="tabular mt-0.5 text-[10px] font-bold text-blue-400">{String(index + 1).padStart(2, '0')}</span>
                      <span className="text-[13px] font-bold leading-6 text-navy-900">{item.q}</span>
                    </span>
                    <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-line text-slate-600 transition group-open:rotate-45 group-open:border-blue-300 group-open:bg-blue-50 group-open:text-blue-700">
                      <span className="text-base leading-none">+</span>
                    </span>
                  </summary>
                  <p className="mt-3 ps-8 text-[12px] leading-7 text-slate-600">{item.a}</p>
                </details>
              ))}
            </div>
          </Reveal>
        </div>
      </section>

      {/* ── Join NABD ────────────────────────────────────────────────────── */}
      <section className="mx-auto max-w-[1320px] px-6 py-4 sm:py-8">
        <div className="grid gap-4 lg:grid-cols-2">
          <Reveal>
            <div className="relative flex h-full flex-col justify-between overflow-hidden rounded-[28px] border border-line/80 bg-white/80 p-7 shadow-card backdrop-blur sm:p-9">
              <div className="pointer-events-none absolute -end-16 -top-16 h-56 w-56 rounded-full bg-blue-200/45 blur-[70px] animate-aurora" aria-hidden />
              <div className="relative">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-50 text-blue-700 ring-1 ring-blue-100">
                  <Building2 className="h-5 w-5" />
                </span>
                <h2 className="title-gradient mt-5 text-2xl font-semibold">{ar ? 'لمؤسسات الرعاية الصحية' : 'For healthcare organizations'}</h2>
                <p className="mt-2 max-w-md text-[13px] leading-7 text-slate-600">
                  {ar
                    ? 'أدر الفروع والأطباء والمواعيد والفواتير من لوحة واحدة — بعزل بيانات صارم وأدوار دقيقة.'
                    : 'Run branches, doctors, appointments, and invoices from one console — with strict isolation and precise roles.'}
                </p>
                <Link href="/join?path=organization" className="group mt-6 inline-flex h-11 items-center gap-2 rounded-full bg-navy-950 px-5 text-sm font-bold text-white shadow-sm transition hover:bg-blue-700">
                  {ar ? 'اطلب انضمام مؤسستك' : 'Apply your organization'}
                  <Arrow className="h-4 w-4 transition-transform group-hover:-translate-x-0.5 rtl:group-hover:translate-x-0.5" />
                </Link>
              </div>
            </div>
          </Reveal>

          <Reveal delay={80}>
            <div className="relative flex h-full flex-col justify-between overflow-hidden rounded-[28px] border border-line/80 bg-white/80 p-7 shadow-card backdrop-blur sm:p-9">
              <div className="pointer-events-none absolute -end-12 -top-12 h-48 w-48 rounded-full bg-red-100/50 blur-[60px] animate-float-slow" aria-hidden />
              <div className="relative">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-50 text-blue-700">
                  <Stethoscope className="h-5 w-5" />
                </span>
                <h2 className="title-gradient mt-5 text-2xl font-semibold">{ar ? 'للأطباء' : 'For doctors'}</h2>
                <p className="mt-2 max-w-md text-[13px] leading-7 text-slate-600">
                  {ar
                    ? 'ملف مهني واحد يظهر في كل المؤسسات التي تعمل بها، وجدول أذكى، وطابور مرضى أوضح.'
                    : 'One professional profile across every organization you work with, a smarter schedule, and a clearer patient queue.'}
                </p>
              </div>
              <div className="relative mt-6 flex flex-wrap gap-2">
                <Link href="/join?path=doctor" className="group inline-flex h-11 items-center gap-2 rounded-full bg-navy-950 px-5 text-sm font-bold text-white transition hover:bg-blue-700">
                  {ar ? 'انضم كطبيب' : 'Join as a doctor'}
                  <Arrow className="h-4 w-4 transition-transform group-hover:-translate-x-0.5 rtl:group-hover:translate-x-0.5" />
                </Link>
                <Link href="/login?role=doctor" className="inline-flex h-11 items-center rounded-full border border-line px-5 text-sm font-bold text-navy-800 transition hover:bg-sand-50">
                  {ar ? 'بوابة الطبيب' : 'Doctor portal'}
                </Link>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      <div className="mx-auto max-w-[1320px] px-6 py-4">
        <AppDownloadSection locale={locale} compact />
      </div>

      {/* ── Final CTA ────────────────────────────────────────────────────── */}
      <section id="final-cta" className="relative overflow-hidden">
        <div className="pointer-events-none absolute -start-24 bottom-0 h-72 w-72 rounded-full bg-blue-200/30 blur-3xl animate-float-slow" aria-hidden />
        <div className="pointer-events-none absolute -end-24 top-0 h-72 w-72 rounded-full bg-red-200/20 blur-3xl animate-aurora" aria-hidden />
        <div className="relative mx-auto max-w-[1320px] px-6 py-20 text-center sm:py-24">
          <div className="relative mx-auto flex w-fit items-center justify-center">
            <span className="pointer-events-none absolute inset-x-0 inset-y-1 rounded-full bg-blue-200/30 blur-2xl" aria-hidden />
            <Image
              src="/brand/nabd-logo.png"
              alt="NABD | نبض"
              width={1098}
              height={381}
              sizes="(max-width: 640px) 170px, 220px"
              className="relative h-14 w-auto object-contain sm:h-[72px]"
            />
          </div>
          <h2 className="display-xl title-gradient mx-auto mt-7 max-w-2xl text-balance text-4xl sm:text-5xl">
            {ar ? 'صحتك تستحق نبضًا أهدأ.' : 'Your health deserves a calmer pulse.'}
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-sm leading-7 text-slate-600">
            {ar
              ? 'أنشئ حسابك، اعثر على الطبيب المناسب، واحجز أول موعد. مجاني للمرضى.'
              : 'Create your account, find the right doctor, and book your first visit. Free for patients.'}
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-2">
            <Link href="/patient/book" className="group inline-flex h-12 items-center gap-2 rounded-full bg-navy-950 px-6 text-sm font-bold text-white shadow-sm transition hover:bg-blue-700">
              {ar ? 'احجز موعدك الأول' : 'Book your first visit'}
              <Arrow className="h-4 w-4 transition-transform group-hover:-translate-x-0.5 rtl:group-hover:translate-x-0.5" />
            </Link>
            <Link href="/join" className="inline-flex h-12 items-center rounded-full border border-navy-200 bg-white px-6 text-sm font-bold text-navy-900 transition hover:border-blue-300 hover:bg-blue-50">
              {ar ? 'إنشاء حساب' : 'Create an account'}
            </Link>
          </div>
          <p className="mt-4 inline-flex items-center gap-1.5 text-[10px] text-slate-600">
            <MapPin className="h-3 w-3" />
            {ar ? 'صنعاء · اليمن' : 'Sana’a · Yemen'}
          </p>
        </div>
      </section>

      <JsonLd data={[faqSchema, breadcrumbSchema]} />
    </>
  );
}
