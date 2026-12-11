import Link from 'next/link';
import {
  Search,
  ShieldCheck,
  Star,
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  HeartPulse,
  Baby,
  Brain,
  Stethoscope,
  Activity,
  Sparkles,
  FlaskConical,
  ScanLine,
  CheckCircle2,
  Lock,
  FileHeart,
  Building2,
  Users,
  Globe2,
} from 'lucide-react';
import { getDictionary, getLocale } from '@/lib/i18n';
import { demoDoctors, demoOrganizations, demoSpecialties, doctorToday } from '@/lib/demo-data';
import { DoctorCard } from '@/components/site/doctor-card';
import { OrganizationCard } from '@/components/site/organization-card';
import { formatNumber } from '@/lib/format';

const specialtyIcons = {
  family: Stethoscope,
  heart: HeartPulse,
  child: Baby,
  internal: Activity,
  skin: Sparkles,
  mind: Brain,
  women: HeartPulse,
  surgery: Activity,
} as const;

export default async function HomePage() {
  const locale = await getLocale();
  const t = getDictionary(locale);
  const Arrow = locale === 'ar' ? ArrowLeft : ArrowRight;

  return (
    <>
      {/* ── Hero ─────────────────────────────────────────────────────────── */}
      <section className="relative overflow-hidden border-b border-slate-200 bg-white">
        <div className="pointer-events-none absolute inset-0 nabd-dots opacity-60" aria-hidden />
        <div className="pointer-events-none absolute -left-40 top-[-10%] h-[420px] w-[420px] rounded-full bg-blue-100/50 blur-3xl" aria-hidden />
        <div className="pointer-events-none absolute -right-32 bottom-[-20%] h-[360px] w-[360px] rounded-full bg-red-50 blur-3xl" aria-hidden />

        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-6 py-16 lg:grid-cols-[1.05fr_0.95fr] lg:py-24">
          <div className="animate-fade-up">
            <span className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50/80 px-3 py-1.5 text-[11px] font-bold text-navy-800">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-400 opacity-60" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-red-500" />
              </span>
              {locale === 'ar' ? 'منصة صحية رقمية واحدة · عالمية التصميم' : 'One digital health platform · global by design'}
            </span>

            <h1 className="mt-6 text-balance text-4xl font-extrabold leading-[1.15] tracking-tight text-navy-900 sm:text-5xl lg:text-[3.4rem]">
              {locale === 'ar' ? (
                <>
                  صحتك…
                  <span className="relative mx-2 inline-block text-blue-600">
                    بنبض واحد
                    <svg className="absolute -bottom-2 right-0 w-full text-red-300" viewBox="0 0 200 10" fill="none" aria-hidden>
                      <path d="M2 7c24-5 44-5 66 0s44 3 66-1 40-3 64 1" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                    </svg>
                  </span>
                  <br />
                  مواعيدك وسجلك الطبي في مكان واحد.
                </>
              ) : (
                <>
                  Your health, <span className="text-blue-600">one pulse.</span>
                  <br />
                  Appointments and records in one place.
                </>
              )}
            </h1>

            <p className="mt-6 max-w-xl text-pretty text-base leading-8 text-slate-500">
              {locale === 'ar'
                ? 'ابحث عن طبيب أو مؤسسة صحية موثوقة، احجز موعدك في دقائق، وامتلك سجلًا طبيًا موحدًا ينتقل معك أينما ذهبت — بموافقتك وحدها.'
                : 'Find a trusted doctor or healthcare organization, book in minutes, and own a unified medical record that moves with you — only with your consent.'}
            </p>

            <form action="/doctors" className="mt-8 rounded-2xl border border-slate-200 bg-white p-2 shadow-md shadow-navy-900/5">
              <div className="grid gap-2 sm:grid-cols-[1fr_auto_auto]">
                <label className="relative flex items-center">
                  <Search className="pointer-events-none absolute start-3.5 h-4 w-4 text-slate-400" />
                  <input
                    name="q"
                    placeholder={t.common.searchPlaceholder}
                    className="h-12 w-full rounded-xl bg-slate-50/70 ps-10 pe-3 text-sm outline-none transition placeholder:text-slate-400 focus:bg-white"
                    aria-label={t.common.search}
                  />
                </label>
                <div className="relative">
                  <select
                    name="city"
                    aria-label={locale === 'ar' ? 'المدينة' : 'City'}
                    className="h-12 w-full appearance-none rounded-xl border border-slate-200 bg-white px-4 pe-9 text-sm font-semibold text-navy-800 outline-none sm:w-40"
                  >
                    <option value="">{locale === 'ar' ? 'كل المدن' : 'All cities'}</option>
                    <option value="sanaa">{locale === 'ar' ? 'صنعاء' : 'Sana’a'}</option>
                    <option value="aden">{locale === 'ar' ? 'عدن' : 'Aden'}</option>
                    <option value="taiz">{locale === 'ar' ? 'تعز' : 'Taiz'}</option>
                    <option value="ibb">{locale === 'ar' ? 'إب' : 'Ibb'}</option>
                  </select>
                </div>
                <button type="submit" className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-navy-800 px-6 text-sm font-bold text-white transition hover:bg-navy-900">
                  {t.common.search}
                  <Arrow className="h-4 w-4" />
                </button>
              </div>
            </form>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className="text-[11px] text-slate-400">{locale === 'ar' ? 'الأكثر بحثًا:' : 'Popular:'}</span>
              {['طب الأسرة', 'الأطفال', 'القلب', 'الجلدية'].map((item) => (
                <Link
                  key={item}
                  href={`/doctors?q=${encodeURIComponent(item)}`}
                  className="rounded-full border border-slate-200 bg-white px-3 py-1 text-[11px] font-semibold text-slate-600 transition hover:border-blue-300 hover:text-navy-800"
                >
                  {item}
                </Link>
              ))}
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3 text-[11px] text-slate-500">
              <span className="flex items-center gap-1.5"><ShieldCheck className="h-4 w-4 text-emerald-500" /> {locale === 'ar' ? 'مؤسسات وأطباء معتمدون' : 'Verified organizations & doctors'}</span>
              <span className="flex items-center gap-1.5"><Lock className="h-4 w-4 text-blue-500" /> {locale === 'ar' ? 'خصوصية المريض أولًا' : 'Patient privacy first'}</span>
              <span className="flex items-center gap-1.5"><Globe2 className="h-4 w-4 text-navy-500" /> {locale === 'ar' ? 'عربي وإنجليزي' : 'Arabic & English'}</span>
            </div>
          </div>

          {/* Hero visual: appointment + queue mockup */}
          <div className="relative mx-auto w-full max-w-md animate-fade-up stagger-2 lg:max-w-none">
            <div className="absolute -right-4 -top-4 hidden rounded-xl border border-slate-200 bg-white px-3 py-2 text-[10px] font-bold text-slate-500 shadow-md sm:flex sm:items-center sm:gap-2">
              <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-emerald-50"><CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /></span>
              {locale === 'ar' ? 'تم تأكيد الموعد' : 'Appointment confirmed'}
            </div>

            <div className="rounded-[28px] border border-slate-200 bg-white p-5 shadow-[0_24px_70px_rgba(23,43,58,0.13)]">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-navy-800 text-[10px] font-extrabold text-white">N</span>
                  <div>
                    <p className="text-[11px] font-bold text-navy-900">NABD · نَبْض</p>
                    <p className="text-[9px] text-slate-400">{locale === 'ar' ? 'الطابور المباشر — اليوم' : 'Live queue — today'}</p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-1 text-[9px] font-bold text-emerald-700">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
                  {locale === 'ar' ? 'مباشر' : 'Live'}
                </span>
              </div>

              <div className="mt-4 rounded-2xl bg-gradient-to-br from-navy-800 to-navy-900 p-4 text-white">
                <div className="flex items-center justify-between">
                  <p className="text-[10px] font-semibold text-blue-200">{locale === 'ar' ? 'موعدك القادم' : 'Your next appointment'}</p>
                  <CalendarClock className="h-4 w-4 text-blue-200" />
                </div>
                <p className="mt-2 text-lg font-bold">د. سارة العبسي</p>
                <p className="text-[11px] text-blue-200">{locale === 'ar' ? 'استشارية طب الأسرة · مركز نبض الطبي' : 'Family medicine · NABD Medical Center'}</p>
                <div className="mt-3 flex items-center gap-2 text-[10px]">
                  <span className="rounded-lg bg-white/10 px-2.5 py-1.5 font-semibold">اليوم · 4:30 م</span>
                  <span className="rounded-lg bg-white/10 px-2.5 py-1.5 font-semibold">حضوري</span>
                  <span className="ms-auto rounded-lg bg-emerald-400/15 px-2.5 py-1.5 font-bold text-emerald-300">{locale === 'ar' ? 'مؤكد' : 'Confirmed'}</span>
                </div>
              </div>

              <div className="mt-4 space-y-2">
                {doctorToday.slice(3, 6).map((item, index) => (
                  <div key={item.id} className="flex items-center gap-3 rounded-xl border border-slate-100 bg-slate-50/60 px-3 py-2.5">
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-white text-[10px] font-extrabold text-navy-700 ring-1 ring-slate-200">
                      {index + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[11px] font-bold text-navy-900">{item.patient}</p>
                      <p className="truncate text-[9px] text-slate-400">{item.reason}</p>
                    </div>
                    <span className="text-[10px] font-bold text-slate-500">{item.time}</span>
                    <span className={`rounded-md px-1.5 py-0.5 text-[8px] font-bold ${item.status === 'WAITING' ? 'bg-amber-50 text-amber-700' : 'bg-blue-50 text-blue-700'}`}>
                      {item.status === 'WAITING' ? (locale === 'ar' ? 'بانتظار' : 'Waiting') : (locale === 'ar' ? 'قادم' : 'Upcoming')}
                    </span>
                  </div>
                ))}
              </div>

              <div className="mt-4 flex items-center justify-between rounded-xl bg-blue-50/70 px-3 py-2.5">
                <span className="flex items-center gap-2 text-[10px] font-semibold text-navy-800">
                  <FileHeart className="h-3.5 w-3.5 text-blue-600" />
                  {locale === 'ar' ? 'سجل طبي موحد ومحمي' : 'Unified, protected record'}
                </span>
                <span className="flex -space-x-1.5 rtl:space-x-reverse">
                  {['م', 'س', 'ن'].map((letter) => (
                    <span key={letter} className="flex h-6 w-6 items-center justify-center rounded-full bg-white text-[9px] font-bold text-navy-700 ring-2 ring-blue-50">{letter}</span>
                  ))}
                </span>
              </div>
            </div>

            <div className="absolute -bottom-5 -left-3 hidden items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 shadow-md sm:flex">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-red-50">
                <HeartPulse className="h-4 w-4 text-red-500" />
              </span>
              <div>
                <p className="text-[9px] text-slate-400">{locale === 'ar' ? 'معدل رضا المرضى' : 'Patient satisfaction'}</p>
                <p className="text-xs font-extrabold text-navy-900">4.9 / 5.0</p>
              </div>
            </div>
          </div>
        </div>

        <div className="relative border-t border-slate-100 bg-slate-50/60">
          <div className="mx-auto grid max-w-7xl grid-cols-2 divide-x divide-slate-200/70 px-6 text-center lg:grid-cols-4 rtl:divide-x-reverse">
            {[
              { value: '48', label: locale === 'ar' ? 'مؤسسة صحية' : 'Healthcare organizations' },
              { value: '312', label: locale === 'ar' ? 'طبيبًا معتمدًا' : 'Verified doctors' },
              { value: '18k+', label: locale === 'ar' ? 'مستخدم نشط' : 'Active users' },
              { value: '99.97%', label: locale === 'ar' ? 'جهوزية المنصة' : 'Platform uptime' },
            ].map((stat) => (
              <div key={stat.label} className="px-4 py-5">
                <p className="text-xl font-extrabold text-navy-900">{stat.value}</p>
                <p className="mt-0.5 text-[10px] text-slate-500">{stat.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Specialties ──────────────────────────────────────────────────── */}
      <section className="mx-auto max-w-7xl px-6 py-16">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-blue-600">{locale === 'ar' ? 'التخصصات' : 'Specialties'}</p>
            <h2 className="mt-2 text-2xl font-extrabold text-navy-900 sm:text-3xl">{locale === 'ar' ? 'ابحث حسب ما تحتاجه' : 'Find care by specialty'}</h2>
            <p className="mt-2 max-w-xl text-sm text-slate-500">
              {locale === 'ar' ? 'من الرعاية الأولية إلى التخصصات الدقيقة — اختر التخصص وابدأ الحجز مباشرة.' : 'From primary care to subspecialties — choose a specialty and start booking.'}
            </p>
          </div>
          <Link href="/specialties" className="inline-flex items-center gap-1.5 text-xs font-bold text-navy-800 hover:text-blue-600">
            {t.common.viewAll} <Arrow className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {demoSpecialties.map((specialty) => {
            const Icon = specialtyIcons[specialty.key as keyof typeof specialtyIcons] ?? Stethoscope;
            return (
              <Link
                key={specialty.key}
                href={`/doctors?q=${encodeURIComponent(specialty.name)}`}
                className="group flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md"
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 transition group-hover:bg-navy-800 group-hover:text-white">
                  <Icon className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-navy-900">{locale === 'ar' ? specialty.name : specialty.nameEn}</p>
                  <p className="text-[10px] text-slate-400">{specialty.count} {locale === 'ar' ? 'طبيبًا' : 'doctors'}</p>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* ── Featured doctors ─────────────────────────────────────────────── */}
      <section className="border-y border-slate-200 bg-white py-16">
        <div className="mx-auto max-w-7xl px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-blue-600">{locale === 'ar' ? 'أطباء مميزون' : 'Featured doctors'}</p>
              <h2 className="mt-2 text-2xl font-extrabold text-navy-900 sm:text-3xl">{locale === 'ar' ? 'نخبة من الأطباء المعتمدين' : 'A selection of verified doctors'}</h2>
            </div>
            <Link href="/doctors" className="inline-flex items-center gap-1.5 text-xs font-bold text-navy-800 hover:text-blue-600">
              {t.common.viewAll} <Arrow className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {demoDoctors.slice(0, 6).map((doctor) => (
              <DoctorCard key={doctor.id} doctor={doctor} locale={locale} />
            ))}
          </div>
        </div>
      </section>

      {/* ── How it works ─────────────────────────────────────────────────── */}
      <section className="mx-auto max-w-7xl px-6 py-16">
        <div className="grid gap-10 lg:grid-cols-[0.85fr_1.15fr] lg:items-center">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-blue-600">{locale === 'ar' ? 'كيف يعمل نبض' : 'How NABD works'}</p>
            <h2 className="mt-2 text-2xl font-extrabold text-navy-900 sm:text-3xl">
              {locale === 'ar' ? 'ثلاث خطوات… وتبدأ الرعاية' : 'Three steps to better care'}
            </h2>
            <p className="mt-3 text-sm leading-7 text-slate-500">
              {locale === 'ar'
                ? 'صممنا كل خطوة لتكون واضحة وسريعة، مع إشعارات وتذكيرات تلقائية، وسجل يبقى معك.'
                : 'Every step is clear and fast, with automatic reminders and a record that stays with you.'}
            </p>
            <Link href="/patient/book" className="mt-6 inline-flex h-11 items-center gap-2 rounded-xl bg-navy-800 px-5 text-sm font-bold text-white transition hover:bg-navy-900">
              {locale === 'ar' ? 'ابدأ الحجز الآن' : 'Start booking'} <Arrow className="h-4 w-4" />
            </Link>
          </div>

          <div className="space-y-4">
            {[
              {
                step: '01',
                title: locale === 'ar' ? 'ابحث وقارن' : 'Search & compare',
                body: locale === 'ar' ? 'اختر التخصص، المدينة، والمؤسسة. شاهد التقييمات، الخدمات، وأقرب موعد متاح.' : 'Choose specialty, city, and organization. Compare ratings, services, and next available slots.',
                icon: Search,
              },
              {
                step: '02',
                title: locale === 'ar' ? 'احجز وادفع بأمان' : 'Book & pay securely',
                body: locale === 'ar' ? 'اختر الوقت المناسب، أكد الحجز خلال دقيقة، وادفع نقدًا أو إلكترونيًا عند التفعيل.' : 'Pick a time, confirm in under a minute, and pay cash or online when payments are enabled.',
                icon: CalendarClock,
              },
              {
                step: '03',
                title: locale === 'ar' ? 'راجع سجلك وشاركه بموافقتك' : 'Review & share on your terms',
                body: locale === 'ar' ? 'كل زيارة ووصفة وتحليل في سجل واحد. أنت من يقرر من يرى، ولأي مدة.' : 'Visits, prescriptions, and labs in one record. You decide who sees it, and for how long.',
                icon: ShieldCheck,
              },
            ].map((item) => (
              <div key={item.step} className="flex gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex flex-col items-center">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-navy-800 text-[11px] font-extrabold text-white">
                    {item.step}
                  </span>
                  <span className="mt-2 h-full w-px bg-slate-100" />
                </div>
                <div>
                  <h3 className="flex items-center gap-2 text-sm font-bold text-navy-900">
                    <item.icon className="h-4 w-4 text-blue-500" /> {item.title}
                  </h3>
                  <p className="mt-1 text-xs leading-6 text-slate-500">{item.body}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Organizations ────────────────────────────────────────────────── */}
      <section className="border-y border-slate-200 bg-white py-16">
        <div className="mx-auto max-w-7xl px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-blue-600">{locale === 'ar' ? 'مؤسسات صحية' : 'Care organizations'}</p>
              <h2 className="mt-2 text-2xl font-extrabold text-navy-900 sm:text-3xl">{locale === 'ar' ? 'رعاية قريبة منك' : 'Care close to you'}</h2>
            </div>
            <Link href="/organizations" className="inline-flex items-center gap-1.5 text-xs font-bold text-navy-800 hover:text-blue-600">
              {t.common.viewAll} <Arrow className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {demoOrganizations.slice(0, 4).map((organization) => (
              <OrganizationCard key={organization.id} organization={organization} locale={locale} />
            ))}
          </div>
        </div>
      </section>

      {/* ── Record & consent ─────────────────────────────────────────────── */}
      <section className="mx-auto max-w-7xl px-6 py-16">
        <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
          <div className="grid lg:grid-cols-2">
            <div className="p-8 sm:p-12">
              <span className="inline-flex items-center gap-2 rounded-full bg-blue-50 px-3 py-1.5 text-[10px] font-bold text-blue-700 ring-1 ring-blue-100">
                <Lock className="h-3.5 w-3.5" /> {locale === 'ar' ? 'خصوصية محمية بالتصميم' : 'Privacy by design'}
              </span>
              <h2 className="mt-5 text-2xl font-extrabold text-navy-900 sm:text-3xl">
                {locale === 'ar' ? 'سجل واحد. موافقة واضحة. أنت المتحكم.' : 'One record. Clear consent. You are in control.'}
              </h2>
              <p className="mt-3 text-sm leading-7 text-slate-500">
                {locale === 'ar'
                  ? 'كل مؤسسة ترى فقط ما تسمح به أنت. يمكنك منح الوصول لنطاق محدد، لمدة محددة، وسحبه في أي لحظة. كل وصول يُسجَّل في سجل تدقيق غير قابل للتعديل.'
                  : 'Each organization sees only what you allow. Grant access to a specific scope, for a specific time, and revoke it anytime. Every access is written to a tamper-evident audit log.'}
              </p>
              <ul className="mt-6 grid gap-3 sm:grid-cols-2">
                {[
                  locale === 'ar' ? 'موافقات بنطاق ومدة' : 'Scope & duration consent',
                  locale === 'ar' ? 'سجل تدقيق لكل وصول' : 'Audit trail for every access',
                  locale === 'ar' ? 'عزل كامل بين المؤسسات' : 'Full tenant isolation',
                  locale === 'ar' ? 'تشفير أثناء النقل والتخزين' : 'Encryption in transit & at rest',
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2 text-xs font-semibold text-slate-600">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" /> {item}
                  </li>
                ))}
              </ul>
              <Link href="/patient/consent" className="mt-7 inline-flex h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 text-sm font-bold text-navy-800 transition hover:border-blue-300 hover:bg-blue-50">
                {locale === 'ar' ? 'شاهد مركز الخصوصية' : 'Explore the privacy center'} <Arrow className="h-4 w-4" />
              </Link>
            </div>

            <div className="relative flex items-center justify-center bg-gradient-to-br from-slate-50 to-blue-50/60 p-8 sm:p-12">
              <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-lg">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <span className="flex items-center gap-2 text-xs font-bold text-navy-900">
                    <ShieldCheck className="h-4 w-4 text-blue-600" /> {locale === 'ar' ? 'موافقاتي النشطة' : 'My active consents'}
                  </span>
                  <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[9px] font-bold text-emerald-700">2</span>
                </div>
                <div className="mt-3 space-y-2.5">
                  {[
                    { org: 'مستشفى راحة', scope: 'الزيارات والوصفات', expiry: '90 يومًا', active: true },
                    { org: 'مختبر أمين الطبي', scope: 'نتائج المختبر', expiry: '60 يومًا', active: true },
                    { org: 'عيادة السلام', scope: 'السجل الكامل', expiry: 'منتهية', active: false },
                  ].map((consent) => (
                    <div key={consent.org} className="rounded-xl border border-slate-100 bg-slate-50/60 p-3">
                      <div className="flex items-center justify-between">
                        <p className="text-[11px] font-bold text-navy-900">{consent.org}</p>
                        <span className={`rounded-full px-1.5 py-0.5 text-[8px] font-bold ${consent.active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-400'}`}>
                          {consent.active ? (locale === 'ar' ? 'نشطة' : 'Active') : (locale === 'ar' ? 'منتهية' : 'Expired')}
                        </span>
                      </div>
                      <p className="mt-1 text-[10px] text-slate-500">{consent.scope} · {consent.expiry}</p>
                    </div>
                  ))}
                </div>
                <div className="mt-4 flex items-center gap-2 rounded-xl bg-navy-800 px-3 py-2.5 text-white">
                  <Users className="h-4 w-4 text-blue-200" />
                  <p className="text-[9px] leading-4 text-blue-100">{locale === 'ar' ? 'أنت من يقرر من يرى سجلك — ويمكنك السحب في أي وقت.' : 'You decide who sees your record — revoke anytime.'}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── For organizations / doctors ──────────────────────────────────── */}
      <section className="mx-auto max-w-7xl px-6 pb-16">
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="relative overflow-hidden rounded-3xl bg-navy-900 p-8 text-white sm:p-10">
            <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-blue-500/20 blur-2xl" aria-hidden />
            <Building2 className="h-8 w-8 text-blue-200" />
            <h3 className="mt-4 text-xl font-extrabold">{locale === 'ar' ? 'لمؤسسات الرعاية الصحية' : 'For healthcare organizations'}</h3>
            <p className="mt-2 max-w-md text-sm leading-7 text-blue-100/90">
              {locale === 'ar'
                ? 'أدر الفروع والأطباء والمواعيد والفواتير من لوحة واحدة. عزل بيانات صارم، وأدوار وصلاحيات دقيقة، وتجربة عربية أولًا.'
                : 'Run branches, doctors, appointments, and invoices from one console. Strict data isolation, precise roles, and an Arabic-first experience.'}
            </p>
            <div className="mt-6 flex flex-wrap gap-2">
              <Link href="/for-organizations" className="inline-flex h-10 items-center gap-2 rounded-xl bg-white px-4 text-xs font-bold text-navy-900 transition hover:bg-blue-50">
                {locale === 'ar' ? 'اطلب انضمام مؤسستك' : 'Apply your organization'} <Arrow className="h-3.5 w-3.5" />
              </Link>
              <Link href="/pricing" className="inline-flex h-10 items-center rounded-xl border border-white/20 px-4 text-xs font-bold text-white transition hover:bg-white/10">
                {locale === 'ar' ? 'الأسعار' : 'Pricing'}
              </Link>
            </div>
          </div>

          <div className="relative overflow-hidden rounded-3xl border border-slate-200 bg-white p-8 shadow-sm sm:p-10">
            <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-blue-100/60 blur-2xl" aria-hidden />
            <Stethoscope className="h-8 w-8 text-blue-600" />
            <h3 className="mt-4 text-xl font-extrabold text-navy-900">{locale === 'ar' ? 'للأطباء' : 'For doctors'}</h3>
            <p className="mt-2 max-w-md text-sm leading-7 text-slate-500">
              {locale === 'ar'
                ? 'ملف مهني موحد يظهر في كل المؤسسات التي تعمل بها، جدول عالمي واحد، وطابور مرضى أذكى — مع احترام خصوصية كل مؤسسة.'
                : 'One professional profile across every organization you work with, one global schedule, and a smarter patient queue — with each tenant’s privacy respected.'}
            </p>
            <div className="mt-6 flex flex-wrap gap-2">
              <Link href="/for-doctors" className="inline-flex h-10 items-center gap-2 rounded-xl bg-navy-800 px-4 text-xs font-bold text-white transition hover:bg-navy-900">
                {locale === 'ar' ? 'انضم كطبيب' : 'Join as a doctor'} <Arrow className="h-3.5 w-3.5" />
              </Link>
              <Link href="/login?role=doctor" className="inline-flex h-10 items-center rounded-xl border border-slate-200 px-4 text-xs font-bold text-navy-800 transition hover:bg-slate-50">
                {locale === 'ar' ? 'بوابة الطبيب' : 'Doctor portal'}
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ── Final CTA ────────────────────────────────────────────────────── */}
      <section className="border-t border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-6 py-16">
          <div className="flex flex-col items-center gap-6 rounded-3xl bg-gradient-to-br from-blue-50 via-white to-red-50/60 p-8 text-center ring-1 ring-slate-200 sm:p-12">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-navy-800 text-white shadow-lg">
              <HeartPulse className="h-6 w-6" />
            </span>
            <h2 className="text-balance text-2xl font-extrabold text-navy-900 sm:text-3xl">
              {locale === 'ar' ? 'صحتك تستحق نبضًا أفضل' : 'Your health deserves a better pulse'}
            </h2>
            <p className="max-w-xl text-sm leading-7 text-slate-500">
              {locale === 'ar'
                ? 'أنشئ حسابك، ابحث عن الطبيب المناسب، واحجز أول موعد اليوم. مجاني للمرضى دائمًا.'
                : 'Create your account, find the right doctor, and book your first appointment today. Always free for patients.'}
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              <Link href="/patient/book" className="inline-flex h-12 items-center gap-2 rounded-xl bg-navy-800 px-6 text-sm font-bold text-white shadow-sm transition hover:bg-navy-900">
                {locale === 'ar' ? 'احجز موعدك الأول' : 'Book your first appointment'} <Arrow className="h-4 w-4" />
              </Link>
              <Link href="/join" className="inline-flex h-12 items-center rounded-xl border border-slate-200 bg-white px-6 text-sm font-bold text-navy-800 transition hover:border-blue-300 hover:bg-blue-50">
                {locale === 'ar' ? 'إنشاء حساب' : 'Create an account'}
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
