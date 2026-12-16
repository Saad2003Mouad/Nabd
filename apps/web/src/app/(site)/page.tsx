import Link from 'next/link';
import Image from 'next/image';
import {
  ArrowLeft,
  ArrowRight,
  Baby,
  Brain,
  Building2,
  CheckCircle2,
  FileHeart,
  FlaskConical,
  Globe2,
  HeartPulse,
  Lock,
  MapPin,
  ScanLine,
  ShieldCheck,
  Sparkles,
  Star,
  Stethoscope,
  Users,
  Activity,
} from 'lucide-react';
import { getLocale } from '@/lib/i18n';
import { demoDoctors, demoOrganizations, demoSpecialties } from '@/lib/demo-data';
import { localizeDoctor, localizeOrganization } from '@/lib/demo-i18n';
import { DoctorCard } from '@/components/site/doctor-card';
import { DoctorPhoto } from '@/components/site/doctor-photo';
import { HeroSearch } from '@/components/site/hero-search';
import { HeroStage } from '@/components/site/hero-stage';
import { HeroGlow } from '@/components/site/hero-glow';
import { AnimatedCounter } from '@/components/site/animated-counter';
import { ScrollStatement } from '@/components/site/scroll-statement';
import { Tilt } from '@/components/site/tilt';
import { HowItWorks } from '@/components/site/how-it-works';
import { ConsentPreview } from '@/components/site/consent-preview';
import { Reveal } from '@/components/site/reveal';
import { AppDownloadSection } from '@/components/site/app-download-section';
import { cn } from '@nabd/ui-web';

const specialtyIcons = {
  family: Stethoscope,
  heart: HeartPulse,
  child: Baby,
  internal: Activity,
  skin: Sparkles,
  mind: Brain,
  women: HeartPulse,
  surgery: Stethoscope,
} as const;

const organizationIcons = {
  CLINIC: Stethoscope,
  HOSPITAL: Building2,
  MEDICAL_CENTER: Building2,
  LABORATORY: FlaskConical,
  IMAGING_CENTER: ScanLine,
} as const;

export default async function HomePage() {
  const locale = await getLocale();
  const Arrow = locale === 'ar' ? ArrowLeft : ArrowRight;
  const featuredDoctors = ['doc_sara', 'doc_noor', 'doc_ahmed', 'doc_mariam']
    .map((id) => demoDoctors.find((doctor) => doctor.id === id))
    .filter((doctor): doctor is (typeof demoDoctors)[number] => Boolean(doctor));
  const heroDoctor = demoDoctors.find((doctor) => doctor.id === 'doc_noor') ?? demoDoctors[0];
  const cities = Array.from(
    new Map(
      demoDoctors.map((doctor) => [
        doctor.city,
        { name: doctor.city, nameEn: localizeDoctor(doctor, 'en').city },
      ]),
    ).values(),
  );
  const popularSpecialties = [
    { ar: 'طب الأسرة', en: 'Family medicine' },
    { ar: 'الأطفال', en: 'Pediatrics' },
    { ar: 'القلب', en: 'Cardiology' },
    { ar: 'الصحة النفسية', en: 'Mental health' },
  ];
  const avatarDoctors = ['doc_sara', 'doc_mariam', 'doc_yousef']
    .map((id) => demoDoctors.find((doctor) => doctor.id === id))
    .filter((doctor): doctor is (typeof demoDoctors)[number] => Boolean(doctor));

  const stats = [
    { value: demoDoctors.length, ar: 'طبيب معتمد', en: 'Verified doctors' },
    { value: demoOrganizations.length, ar: 'مؤسسة صحية', en: 'Care organizations' },
    { value: demoSpecialties.length, ar: 'تخصصًا طبيًا', en: 'Medical specialties' },
    { value: cities.length, ar: 'مدن مغطاة', en: 'Cities covered' },
  ];

  const marqueeItems = [
    { ar: 'أطباء موثقون', en: 'Verified doctors' },
    { ar: 'مواعيد مؤكدة فورًا', en: 'Instant booking' },
    { ar: 'سجل طبي موحد', en: 'One health record' },
    { ar: 'خصوصية بالتصميم', en: 'Privacy by design' },
    { ar: 'مؤسسات معتمدة', en: 'Trusted organizations' },
    { ar: 'عربي أولًا', en: 'Arabic-first' },
  ];

  return (
    <>
      {/* ── Hero ─────────────────────────────────────────────────────────── */}
      <section className="hero-mesh noise relative overflow-hidden text-white">
        <HeroGlow />
        <div className="nabd-grid-dark pointer-events-none absolute inset-0 opacity-45" aria-hidden />
        <div className="hero-aurora animate-aurora pointer-events-none absolute -start-32 -top-44 h-[560px] w-[560px] rounded-full bg-blue-500/35" aria-hidden />
        <div className="hero-aurora animate-aurora-delayed pointer-events-none absolute -end-24 top-24 h-[480px] w-[480px] rounded-full bg-coral-500/20" aria-hidden />
        <div className="hero-aurora pointer-events-none absolute start-1/3 bottom-0 h-[440px] w-[440px] rounded-full bg-blue-400/15" aria-hidden />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[#06151f] to-transparent" aria-hidden />

        <div className="relative mx-auto max-w-[1320px] px-6 pb-10 pt-14 sm:pt-16 lg:pb-14 lg:pt-20">
          <div className="grid items-center gap-10 lg:grid-cols-[1.02fr_0.98fr] lg:gap-8 2xl:gap-14">
            <div className="animate-fade-up">
              <span className="inline-flex items-center gap-2.5 rounded-full border border-white/15 bg-white/[0.05] px-4 py-2 text-[10px] font-bold text-blue-100/75 backdrop-blur">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-coral-400 opacity-70" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-coral-400" />
                </span>
                {locale === 'ar' ? 'منصة الرعاية الصحية الرقمية · عربي أولًا' : 'The digital health platform · Arabic-first'}
                <span className="h-3 w-px bg-white/15" aria-hidden />
                <span className="font-latin tracking-[0.22em] text-blue-200/60">NABD</span>
              </span>

              <h1 className="display-xl mt-7 text-[clamp(2.9rem,7.2vw,5.5rem)] text-white">
                {locale === 'ar' ? (
                  <>
                    <span className="block font-light text-white/90">صحتك تبدأ</span>
                    <span className="relative mt-1 block">
                      <span className="text-shimmer font-medium">بنبضة واحدة.</span>
                      <svg
                        className="absolute -bottom-4 start-0 h-3.5 w-[72%] text-coral-400/80"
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
                    <span className="block font-light text-white/90">Your health starts</span>
                    <span className="relative mt-1 block">
                      <span className="text-shimmer font-medium">with one pulse.</span>
                      <svg
                        className="absolute -bottom-4 start-0 h-3.5 w-[72%] text-coral-400/80"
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
                )}
              </h1>

              <p className="mt-7 max-w-xl text-pretty text-[15px] leading-8 text-blue-100/65">
                {locale === 'ar'
                  ? 'أطباء ومؤسسات صحية موثوقة، مواعيد بلا انتظار، وسجل طبي موحد يتحرك معك — بينما تبقى أنت صاحب القرار.'
                  : 'Trusted doctors and organizations, appointments without the wait, and one health record that moves with you — while you stay in control.'}
              </p>

              <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-[10px] font-semibold text-blue-100/45">
                <span className="inline-flex items-center gap-1.5">
                  <HeartPulse className="h-3.5 w-3.5 text-coral-300" />
                  {locale === 'ar' ? 'مواعيد مؤكدة فورًا' : 'Instant confirmed visits'}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-300" />
                  {locale === 'ar' ? 'خصوصية بالتصميم' : 'Privacy by design'}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Users className="h-3.5 w-3.5 text-blue-300" />
                  {locale === 'ar' ? 'سجل واحد يتحرك معك' : 'One record that follows you'}
                </span>
              </div>

              <div className="mt-7 max-w-2xl">
                <HeroSearch
                  locale={locale}
                  cities={cities}
                  specialties={demoSpecialties.map((specialty) => (locale === 'ar' ? specialty.name : specialty.nameEn))}
                />
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2">
                <span className="text-[10px] font-semibold text-blue-100/35">
                  {locale === 'ar' ? 'الأكثر طلبًا:' : 'Popular:'}
                </span>
                {popularSpecialties.map((item) => (
                  <Link
                    key={item.en}
                    href={`/doctors?q=${encodeURIComponent(locale === 'ar' ? item.ar : item.en)}`}
                    className="rounded-full border border-white/10 bg-white/[0.05] px-3 py-1 text-[10px] font-semibold text-blue-100/70 transition hover:border-blue-300/40 hover:bg-white/10 hover:text-white"
                  >
                    {locale === 'ar' ? item.ar : item.en}
                  </Link>
                ))}
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <div className="flex items-center">
                  {avatarDoctors.map((doctor, index) => (
                    <DoctorPhoto
                      key={doctor.id}
                      doctor={doctor}
                      locale={locale}
                      className={cn(
                        'h-9 w-9 rounded-full ring-2 ring-[#0a2231]',
                        index > 0 && '-ms-2.5',
                      )}
                      sizes="36px"
                    />
                  ))}
                  <span className="ms-3 flex h-9 items-center rounded-full border border-white/15 bg-white/[0.07] px-3 text-[10px] font-bold text-white">
                    +5
                  </span>
                </div>
                <div>
                  <span className="flex items-center gap-0.5 text-amber-400">
                    {Array.from({ length: 5 }).map((_, index) => (
                      <Star key={index} className="h-3 w-3 fill-amber-400 text-amber-400" />
                    ))}
                    <span className="ms-1 text-[10px] font-bold text-white">4.9</span>
                  </span>
                  <p className="mt-0.5 text-[10px] text-blue-100/45">
                    {locale === 'ar' ? 'تقييمات من زيارات مؤكدة فقط' : 'Reviews from confirmed visits only'}
                  </p>
                </div>
              </div>
            </div>

            <div className="relative w-full animate-fade-up stagger-2">
              <HeroStage doctor={heroDoctor} nextDoctor={demoDoctors[0]} locale={locale} />
            </div>
          </div>
        </div>

        <div className="relative border-t border-white/10">
          <div className="mx-auto grid max-w-[1320px] grid-cols-2 divide-x divide-white/[0.08] px-6 rtl:divide-x-reverse lg:grid-cols-4">
            {stats.map((stat) => (
              <div
                key={stat.en}
                className="flex flex-col items-center px-4 py-6 text-center sm:flex-row sm:justify-center sm:gap-3 sm:text-start"
              >
                <p className="tabular text-3xl font-semibold text-white">
                  <AnimatedCounter value={stat.value} />
                </p>
                <p className="mt-0.5 text-[10px] text-blue-100/45 sm:mt-0">
                  {locale === 'ar' ? stat.ar : stat.en}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <div className="relative overflow-hidden border-b border-line bg-sand-100/80">
        <div className="marquee py-3.5">
          <div className="marquee-track">
            {[...marqueeItems, ...marqueeItems].map((item, index) => (
              <span
                key={`${item.en}-${index}`}
                className="inline-flex items-center gap-2.5 text-[10px] font-bold uppercase tracking-[0.18em] text-navy-800/55 rtl:tracking-normal"
              >
                <HeartPulse className="h-3.5 w-3.5 text-coral-500" />
                {locale === 'ar' ? item.ar : item.en}
                <span className="ms-4 h-1 w-1 rounded-full bg-navy-900/20" aria-hidden />
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* ── Specialties ──────────────────────────────────────────────────── */}
      <section className="mx-auto max-w-[1320px] px-6 py-16 sm:py-24">
        <Reveal>
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div className="max-w-2xl">
              <p className="eyebrow">{locale === 'ar' ? 'التخصصات' : 'Specialties'}</p>
              <h2 className="display-xl mt-3 text-3xl text-navy-900 sm:text-4xl lg:text-5xl">
                {locale === 'ar' ? 'الرعاية المناسبة، في التخصص المناسب.' : 'The right care, in the right specialty.'}
              </h2>
              <p className="mt-3 max-w-xl text-sm leading-7 text-slate-500">
                {locale === 'ar'
                  ? 'من الرعاية الأولية إلى التخصصات الدقيقة — اختر ما تحتاجه وابدأ من هناك.'
                  : 'From primary care to subspecialties — choose what you need and start there.'}
              </p>
            </div>
            <Link href="/specialties" className="link-sweep inline-flex items-center gap-1.5 pb-1 text-xs font-bold text-navy-800 hover:text-blue-600">
              {locale === 'ar' ? 'كل التخصصات' : 'All specialties'}
              <Arrow className="h-3.5 w-3.5" />
            </Link>
          </div>
        </Reveal>

        <div className="mt-10 grid grid-cols-2 gap-3 [perspective:1200px] sm:grid-cols-3 lg:grid-cols-4">
          {demoSpecialties.map((specialty, index) => {
            const Icon = specialtyIcons[specialty.key as keyof typeof specialtyIcons] ?? Stethoscope;
            return (
              <Reveal key={specialty.key} delay={index * 40}>
                <Link
                  href={`/doctors?specialty=${encodeURIComponent(specialty.name)}`}
                  className="specialty-depth group relative flex h-full min-h-[158px] flex-col justify-between overflow-hidden rounded-[22px] border border-line bg-white p-5 hover:border-navy-900 hover:bg-navy-900 hover:shadow-float"
                >
                  <span
                    className="pointer-events-none absolute -end-10 -top-10 h-28 w-28 rounded-full bg-blue-100/70 blur-2xl transition-colors duration-500 group-hover:bg-blue-400/20"
                    aria-hidden
                  />
                  <span
                    className="tabular pointer-events-none absolute -bottom-4 end-3 text-[4rem] font-light leading-none text-navy-900/[0.05] transition-colors duration-500 group-hover:text-white/[0.08]"
                    aria-hidden
                  >
                    0{index + 1}
                  </span>
                  <span className="relative flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-50 to-sand-100 text-blue-600 ring-1 ring-blue-100 transition duration-500 group-hover:from-white/15 group-hover:to-white/5 group-hover:text-white group-hover:ring-white/15">
                    <Icon className="h-[19px] w-[19px]" />
                  </span>
                  <span className="relative mt-7 flex items-end justify-between gap-2">
                    <span>
                      <span className="block text-[13px] font-bold text-navy-900 transition group-hover:text-white">
                        {locale === 'ar' ? specialty.name : specialty.nameEn}
                      </span>
                      <span className="mt-0.5 block text-[10px] text-slate-400 transition group-hover:text-blue-200/80">
                        {specialty.count} {locale === 'ar' ? 'طبيبًا' : 'doctors'}
                      </span>
                    </span>
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-line text-slate-300 transition duration-300 group-hover:border-white/20 group-hover:bg-white/10 group-hover:text-white">
                      <Arrow className="h-3.5 w-3.5" />
                    </span>
                  </span>
                </Link>
              </Reveal>
            );
          })}
        </div>
      </section>

      {/* ── Manifesto ────────────────────────────────────────────────────── */}
      <section className="relative overflow-hidden border-t border-line/70 py-20 sm:py-28">
        <div className="pointer-events-none absolute inset-0 nabd-grid opacity-40" aria-hidden />
        <div className="pulse-ring pointer-events-none absolute start-1/2 top-1/2 h-[300px] w-[300px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-coral-300/25" aria-hidden />
        <div className="pointer-events-none absolute start-1/2 top-1/2 h-[460px] w-[460px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-blue-200/50" aria-hidden />
        <div className="pointer-events-none absolute start-1/2 top-1/2 h-[640px] w-[640px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-line/70" aria-hidden />
        <div className="relative mx-auto max-w-[1100px] px-6 text-center">
          <div className="flex justify-center">
            <p className="eyebrow">{locale === 'ar' ? 'لماذا نبض' : 'Why NABD'}</p>
          </div>
          <ScrollStatement
            className="mt-6"
            words={
              locale === 'ar'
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
          <p className="mx-auto mt-7 max-w-xl text-sm leading-8 text-slate-500">
            {locale === 'ar'
              ? 'لذلك بنينا نبض حول ثلاثة أشياء لا نساوم عليها: طبيب تستطيع الوثوق به، سجل تفهمه، وقرار يبقى بيدك.'
              : 'So we built NABD around three things we never compromise on: a doctor you can trust, a record you understand, and a decision that stays yours.'}
          </p>
        </div>
      </section>

      {/* ── Featured doctors ─────────────────────────────────────────────── */}
      <section className="border-y border-line bg-white py-16 sm:py-24">
        <div className="mx-auto max-w-[1320px] px-6">
          <Reveal>
            <div className="flex flex-wrap items-end justify-between gap-6">
              <div className="max-w-2xl">
                <p className="eyebrow">{locale === 'ar' ? 'أطباء يستحقون ثقتك' : 'Doctors worth trusting'}</p>
                <h2 className="display-xl mt-3 text-3xl text-navy-900 sm:text-4xl lg:text-5xl">
                  {locale === 'ar' ? 'وجوه تعرف معنى الرعاية.' : 'Faces that understand care.'}
                </h2>
                <p className="mt-3 max-w-xl text-sm leading-7 text-slate-500">
                  {locale === 'ar'
                    ? 'ملفات موثقة، خبرات واضحة، وتقييمات لا تُنشر إلا بعد زيارة حقيقية.'
                    : 'Verified profiles, clear experience, and reviews published only after a real visit.'}
                </p>
              </div>
              <Link href="/doctors" className="link-sweep inline-flex items-center gap-1.5 pb-1 text-xs font-bold text-navy-800 hover:text-blue-600">
                {locale === 'ar' ? 'استعرض كل الأطباء' : 'Browse all doctors'}
                <Arrow className="h-3.5 w-3.5" />
              </Link>
            </div>
          </Reveal>

          <div className="mt-10 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {featuredDoctors.map((doctor, index) => (
              <Reveal key={doctor.id} delay={index * 60}>
                <Tilt className="h-full" intensity={4} glare={false}>
                  <DoctorCard doctor={doctor} locale={locale} />
                </Tilt>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ── How it works ─────────────────────────────────────────────────── */}
      <section className="relative overflow-hidden bg-navy-900 py-16 text-white sm:py-24">
        <div className="nabd-grid-dark pointer-events-none absolute inset-0 opacity-70" aria-hidden />
        <div className="pointer-events-none absolute -end-32 top-0 h-96 w-96 rounded-full bg-blue-500/15 blur-3xl" aria-hidden />
        <div className="relative mx-auto max-w-[1320px] px-6">
          <Reveal>
            <div className="max-w-2xl">
              <p className="eyebrow !text-blue-200">{locale === 'ar' ? 'كيف يعمل نبض' : 'How NABD works'}</p>
              <h2 className="display-xl mt-3 text-3xl text-white sm:text-4xl lg:text-5xl">
                {locale === 'ar' ? 'ثلاث خطوات. ورعاية تبدأ فورًا.' : 'Three steps. Care starts now.'}
              </h2>
              <p className="mt-3 max-w-xl text-sm leading-7 text-blue-100/70">
                {locale === 'ar'
                  ? 'صمّمنا كل خطوة لتكون واضحة وسريعة. بلا مكالمات، بلا أوراق، وبلا انتظار غير ضروري.'
                  : 'Every step is clear and fast. No calls, no paperwork, no unnecessary waiting.'}
              </p>
            </div>
          </Reveal>
          <div className="mt-12">
            <HowItWorks locale={locale} />
          </div>
        </div>
      </section>

      {/* ── Privacy & consent ────────────────────────────────────────────── */}
      <section className="mx-auto max-w-[1320px] px-6 py-16 sm:py-24">
        <div className="grid items-center gap-12 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16">
          <Reveal>
            <p className="eyebrow">{locale === 'ar' ? 'الخصوصية بالتصميم' : 'Privacy by design'}</p>
            <h2 className="display-xl mt-3 max-w-xl text-3xl text-navy-900 sm:text-4xl lg:text-5xl">
              {locale === 'ar' ? 'سجل واحد. موافقة واضحة. أنت المتحكم.' : 'One record. Clear consent. You control it.'}
            </h2>
            <p className="mt-4 max-w-xl text-sm leading-8 text-slate-600">
              {locale === 'ar'
                ? 'كل مؤسسة ترى فقط ما تسمح به أنت — لنطاق محدد ومدة محددة. يمكنك سحب الوصول في أي لحظة، وكل محاولة وصول تُسجَّل في سجل تدقيق.'
                : 'Each organization sees only what you allow — for a specific scope and duration. Revoke access anytime, and every access attempt is written to an audit log.'}
            </p>

            <ul className="mt-7 grid gap-3 sm:grid-cols-2">
              {[
                {
                  icon: FileHeart,
                  ar: 'موافقات بنطاق ومدة',
                  en: 'Scoped, time-limited consent',
                },
                {
                  icon: ShieldCheck,
                  ar: 'سجل تدقيق لكل وصول',
                  en: 'Audit trail for every access',
                },
                {
                  icon: Users,
                  ar: 'عزل كامل بين المؤسسات',
                  en: 'Full tenant isolation',
                },
                {
                  icon: Lock,
                  ar: 'تشفير أثناء النقل والتخزين',
                  en: 'Encryption in transit & at rest',
                },
              ].map((item) => (
                <li key={item.en} className="flex items-start gap-2.5 rounded-xl border border-line bg-white/60 p-3 text-xs font-semibold text-slate-600">
                  <item.icon className="mt-0.5 h-4 w-4 shrink-0 text-blue-500" />
                  {locale === 'ar' ? item.ar : item.en}
                </li>
              ))}
            </ul>

            <Link
              href="/patient/consent"
              className="group mt-7 inline-flex h-11 items-center gap-2 rounded-full border border-navy-200 bg-white px-5 text-sm font-bold text-navy-900 transition hover:border-blue-300 hover:bg-blue-50"
            >
              {locale === 'ar' ? 'شاهد مركز الخصوصية' : 'Explore the privacy center'}
              <Arrow className="h-4 w-4 transition-transform group-hover:-translate-x-0.5 rtl:group-hover:translate-x-0.5" />
            </Link>
          </Reveal>

          <Reveal delay={120} className="mx-auto w-full max-w-md lg:mx-0">
            <ConsentPreview locale={locale} />
          </Reveal>
        </div>
      </section>

      {/* ── Organizations ────────────────────────────────────────────────── */}
      <section className="border-y border-line bg-white py-16 sm:py-24">
        <div className="mx-auto max-w-[1320px] px-6">
          <Reveal>
            <div className="flex flex-wrap items-end justify-between gap-6">
              <div className="max-w-2xl">
                <p className="eyebrow">{locale === 'ar' ? 'مؤسسات صحية' : 'Care organizations'}</p>
                <h2 className="display-xl mt-3 text-3xl text-navy-900 sm:text-4xl lg:text-5xl">
                  {locale === 'ar' ? 'مؤسسات تُعنى بالتفاصيل.' : 'Organizations that care about details.'}
                </h2>
              </div>
              <Link href="/organizations" className="link-sweep inline-flex items-center gap-1.5 pb-1 text-xs font-bold text-navy-800 hover:text-blue-600">
                {locale === 'ar' ? 'كل المؤسسات' : 'All organizations'}
                <Arrow className="h-3.5 w-3.5" />
              </Link>
            </div>
          </Reveal>

          <div className="mt-10 grid gap-4 lg:grid-cols-[1.05fr_0.95fr]">
            <Reveal className="h-full">
              <Link href="/organizations" className="group relative block h-full min-h-[360px] overflow-hidden rounded-[28px]">
                <Image
                  src="/images/scenes/clinic.jpg"
                  alt={locale === 'ar' ? 'استقبال حديث في مؤسسة صحية' : 'A modern healthcare reception'}
                  fill
                  sizes="(max-width: 1024px) 100vw, 55vw"
                  className="object-cover transition-transform duration-700 group-hover:scale-[1.04]"
                />
                <span className="absolute inset-0 bg-gradient-to-t from-[#071b27]/95 via-[#071b27]/45 to-[#071b27]/10" aria-hidden />
                <div className="absolute inset-x-0 bottom-0 p-6 text-white sm:p-8">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[9px] font-bold backdrop-blur">
                    <Globe2 className="h-3 w-3" />
                    {locale === 'ar' ? 'شبكة رعاية واحدة' : 'One care network'}
                  </span>
                  <h3 className="mt-3 max-w-md text-2xl font-semibold leading-9 sm:text-3xl">
                    {locale === 'ar' ? 'عيادات ومستشفيات ومختبرات… بمعيار واحد واضح.' : 'Clinics, hospitals, and labs — one clear standard.'}
                  </h3>
                  <p className="mt-2 max-w-md text-[12px] leading-6 text-white/70">
                    {locale === 'ar'
                      ? 'خدمات وأسعار وأطباء واضحون قبل الحجز، وتقييمات من زيارات فعلية.'
                      : 'Clear services, fees, and doctors before booking, with reviews from real visits.'}
                  </p>
                </div>
              </Link>
            </Reveal>

            <div className="grid gap-2.5">
              {demoOrganizations.slice(0, 4).map((organization, index) => {
                const Icon = organizationIcons[organization.type] ?? Building2;
                const orgView = localizeOrganization(organization, locale);
                return (
                  <Reveal key={organization.id} delay={index * 50}>
                    <Link
                      href={`/organizations/${organization.slug}`}
                      className="group flex items-center gap-3.5 rounded-[20px] border border-line bg-sand-50/50 p-3.5 transition-all duration-200 hover:border-blue-200 hover:bg-white hover:shadow-card"
                    >
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-blue-600 ring-1 ring-line transition group-hover:bg-navy-900 group-hover:text-white">
                        <Icon className="h-5 w-5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <p className="truncate text-[13px] font-bold text-navy-900">
                            {orgView.name}
                          </p>
                          {organization.verified && <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-500" />}
                        </div>
                        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-slate-500">
                          <span>{orgView.typeLabel} · {orgView.city} · {orgView.area}</span>
                          <span className="inline-flex items-center gap-0.5 font-bold text-amber-600">
                            <Star className="h-2.5 w-2.5 fill-amber-400 text-amber-400" />
                            {organization.rating.toFixed(1)}
                            <span className="font-normal text-slate-400">({organization.reviews})</span>
                          </span>
                        </p>
                      </div>
                      <Arrow className="h-4 w-4 shrink-0 text-slate-300 transition group-hover:-translate-x-0.5 group-hover:text-navy-900 rtl:group-hover:translate-x-0.5" />
                    </Link>
                  </Reveal>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* ── Join NABD ────────────────────────────────────────────────────── */}
      <section className="mx-auto max-w-[1320px] px-6 py-16 sm:py-20">
        <div className="grid gap-4 lg:grid-cols-2">
          <Reveal>
            <div className="relative h-full overflow-hidden rounded-[28px] bg-navy-900 p-7 text-white sm:p-9">
              <div className="nabd-grid-dark pointer-events-none absolute inset-0 opacity-60" aria-hidden />
              <div className="pointer-events-none absolute -end-16 -top-16 h-56 w-56 rounded-full bg-blue-500/20 blur-2xl" aria-hidden />
              <div className="relative">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/10 text-blue-200">
                  <Building2 className="h-5 w-5" />
                </span>
                <h2 className="mt-5 text-2xl font-semibold">
                  {locale === 'ar' ? 'لمؤسسات الرعاية الصحية' : 'For healthcare organizations'}
                </h2>
                <p className="mt-2 max-w-md text-[13px] leading-7 text-blue-100/70">
                  {locale === 'ar'
                    ? 'أدر الفروع والأطباء والمواعيد والفواتير من لوحة واحدة — بعزل بيانات صارم وأدوار دقيقة.'
                    : 'Run branches, doctors, appointments, and invoices from one console — with strict isolation and precise roles.'}
                </p>
                <Link
                  href="/for-organizations"
                  className="group mt-6 inline-flex h-11 items-center gap-2 rounded-full bg-white px-5 text-sm font-bold text-navy-900 transition hover:bg-blue-50"
                >
                  {locale === 'ar' ? 'اطلب انضمام مؤسستك' : 'Apply your organization'}
                  <Arrow className="h-4 w-4 transition-transform group-hover:-translate-x-0.5 rtl:group-hover:translate-x-0.5" />
                </Link>
              </div>
            </div>
          </Reveal>

          <Reveal delay={80}>
            <div className="relative flex h-full flex-col justify-between overflow-hidden rounded-[28px] border border-line bg-white p-7 shadow-card sm:p-9">
              <div className="pointer-events-none absolute -end-12 -top-12 h-48 w-48 rounded-full bg-red-50" aria-hidden />
              <div className="relative">
                <div className="flex items-center justify-between">
                  <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
                    <Stethoscope className="h-5 w-5" />
                  </span>
                  <DoctorPhoto doctor={demoDoctors[4]} locale={locale} className="h-12 w-12 rounded-2xl ring-2 ring-white" sizes="48px" />
                </div>
                <h2 className="mt-5 text-2xl font-semibold text-navy-900">
                  {locale === 'ar' ? 'للأطباء' : 'For doctors'}
                </h2>
                <p className="mt-2 max-w-md text-[13px] leading-7 text-slate-500">
                  {locale === 'ar'
                    ? 'ملف مهني واحد يظهر في كل المؤسسات التي تعمل بها، وجدول أذكى، وطابور مرضى أوضح.'
                    : 'One professional profile across every organization you work with, a smarter schedule, and a clearer patient queue.'}
                </p>
              </div>
              <div className="relative mt-6 flex flex-wrap gap-2">
                <Link
                  href="/for-doctors"
                  className="group inline-flex h-11 items-center gap-2 rounded-full bg-navy-900 px-5 text-sm font-bold text-white transition hover:bg-blue-700"
                >
                  {locale === 'ar' ? 'انضم كطبيب' : 'Join as a doctor'}
                  <Arrow className="h-4 w-4 transition-transform group-hover:-translate-x-0.5 rtl:group-hover:translate-x-0.5" />
                </Link>
                <Link
                  href="/login?role=doctor"
                  className="inline-flex h-11 items-center rounded-full border border-line px-5 text-sm font-bold text-navy-800 transition hover:bg-sand-50"
                >
                  {locale === 'ar' ? 'بوابة الطبيب' : 'Doctor portal'}
                </Link>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      <AppDownloadSection locale={locale} compact />

      {/* ── Final CTA ────────────────────────────────────────────────────── */}
      <section className="relative overflow-hidden border-t border-line bg-sand-100/60">
        <div className="pointer-events-none absolute inset-0 nabd-grid opacity-60" aria-hidden />
        <div className="pointer-events-none absolute -start-24 bottom-0 h-72 w-72 rounded-full bg-blue-200/30 blur-3xl" aria-hidden />
        <div className="relative mx-auto max-w-[1320px] px-6 py-20 text-center sm:py-24">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-navy-900 text-white shadow-float">
            <HeartPulse className="h-7 w-7" />
          </span>
          <h2 className="display-xl mx-auto mt-6 max-w-2xl text-balance text-4xl text-navy-900 sm:text-5xl">
            {locale === 'ar' ? 'صحتك تستحق نبضًا أهدأ.' : 'Your health deserves a calmer pulse.'}
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-sm leading-7 text-slate-600">
            {locale === 'ar'
              ? 'أنشئ حسابك، اعثر على الطبيب المناسب، واحجز أول موعد اليوم. مجاني للمرضى دائمًا.'
              : 'Create your account, find the right doctor, and book your first visit today. Always free for patients.'}
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-2">
            <Link
              href="/patient/book"
              className="group inline-flex h-12 items-center gap-2 rounded-full bg-navy-900 px-6 text-sm font-bold text-white shadow-sm transition hover:bg-blue-700"
            >
              {locale === 'ar' ? 'احجز موعدك الأول' : 'Book your first visit'}
              <Arrow className="h-4 w-4 transition-transform group-hover:-translate-x-0.5 rtl:group-hover:translate-x-0.5" />
            </Link>
            <Link
              href="/join"
              className="inline-flex h-12 items-center rounded-full border border-navy-200 bg-white px-6 text-sm font-bold text-navy-900 transition hover:border-blue-300 hover:bg-blue-50"
            >
              {locale === 'ar' ? 'إنشاء حساب' : 'Create an account'}
            </Link>
          </div>
          <p className="mt-4 inline-flex items-center gap-1.5 text-[10px] text-slate-400">
            <MapPin className="h-3 w-3" />
            {locale === 'ar' ? 'صنعاء · اليمن' : 'Sana’a · Yemen'}
          </p>
        </div>
      </section>
    </>
  );
}
