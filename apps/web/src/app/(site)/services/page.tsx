import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, ArrowUpLeft, BadgeCheck, Building2, CalendarCheck2, Check, ClipboardList, FileHeart, HeartPulse, LockKeyhole, MapPin, ShieldCheck, Stethoscope, UsersRound } from 'lucide-react';
import type { Locale } from '@/lib/i18n';
import { getLocale } from '@/lib/i18n';
import { pageMetadata } from '@/lib/seo';
import { PageHero } from '@/components/site/page-hero';

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return pageMetadata({
    title: locale === 'ar' ? 'خدمات نبض' : 'NABD services',
    description: locale === 'ar'
      ? 'اكتشف خدمات نبض للمريض والطبيب والمؤسسات الصحية، واختر مساحة العمل المناسبة لك.'
      : 'Explore NABD services for patients, clinicians, and healthcare organizations, and choose the workspace that fits you.',
    path: '/services',
  });
}

const patientFeatures = [
  { icon: BadgeCheck, ar: 'دليل الأطباء والمؤسسات المعتمدة', en: 'Directory of verified doctors and organizations' },
  { icon: CalendarCheck2, ar: 'اختيار مكان العمل والموعد المناسب', en: 'Choose a practice location and a suitable time' },
  { icon: FileHeart, ar: 'مواعيد وسجل صحي مع موافقات واضحة', en: 'Appointments and a health record with clear consent' },
  { icon: HeartPulse, ar: 'مساعد نبض للإرشاد إلى خدمات المنصة', en: 'NABD assistant to help navigate the platform' },
];

const doctorFeatures = [
  { icon: ClipboardList, ar: 'ملف مهني واحد لترخيصك وتخصصاتك', en: 'One professional profile for your licence and specialties' },
  { icon: MapPin, ar: 'إدارة أكثر من موقع عمل وعيادة', en: 'Manage multiple practice locations and clinics' },
  { icon: CalendarCheck2, ar: 'جدول موحد يساعد على منع تعارض المواعيد', en: 'A unified schedule designed to prevent appointment conflicts' },
  { icon: UsersRound, ar: 'طابور وزيارات ضمن صلاحيات كل مؤسسة', en: 'Queue and encounters scoped to each organization' },
];

const organizationFeatures = [
  { icon: Building2, ar: 'إدارة الفروع والأقسام والخدمات', en: 'Manage branches, departments, and services' },
  { icon: Stethoscope, ar: 'ربط الأطباء بمواقع عملهم بموافقة الطرفين', en: 'Connect clinicians to practice locations with mutual consent' },
  { icon: CalendarCheck2, ar: 'إعداد الجداول وإتاحة المواعيد للحجز', en: 'Configure schedules and publish bookable appointments' },
  { icon: ShieldCheck, ar: 'إدارة الفريق والصلاحيات والتحقق', en: 'Manage staff, permissions, and verification' },
];

function FeatureList({ items, locale }: { items: typeof patientFeatures; locale: Locale }) {
  const ar = locale === 'ar';
  return (
    <ul className="mt-6 grid gap-2.5 sm:grid-cols-2">
      {items.map(({ icon: Icon, ar: labelAr, en }) => (
        <li key={en} className="flex items-start gap-3 rounded-2xl border border-line bg-sand-50/60 p-3.5">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-red-50 to-white text-coral-600 ring-1 ring-red-100">
            <Icon className="h-4 w-4" />
          </span>
          <span className="pt-1 text-[11px] font-semibold leading-6 text-navy-900">{ar ? labelAr : en}</span>
        </li>
      ))}
    </ul>
  );
}

function RoleActions({
  locale,
  role,
  primary,
  secondary,
}: {
  locale: Locale;
  role: 'patient' | 'doctor' | 'organization';
  primary: { ar: string; en: string };
  secondary: { ar: string; en: string };
}) {
  const ar = locale === 'ar';
  const Arrow = ar ? ArrowLeft : ArrowRight;
  return (
    <div className="mt-7 flex flex-wrap gap-2.5">
      <Link href={`/join?path=${role}`} className="group inline-flex h-11 items-center gap-2 rounded-full bg-navy-950 px-5 text-[12px] font-bold text-white shadow-sm transition hover:bg-blue-700">
        {ar ? primary.ar : primary.en}
        <Arrow className="h-4 w-4 transition-transform group-hover:-translate-x-0.5 rtl:group-hover:translate-x-0.5" />
      </Link>
      <Link href={`/login?role=${role === 'organization' ? 'org' : role}`} className="inline-flex h-11 items-center gap-2 rounded-full border border-navy-200 bg-white px-5 text-[12px] font-bold text-navy-900 transition hover:border-blue-300 hover:bg-blue-50">
        {ar ? secondary.ar : secondary.en}
        <ArrowUpLeft className="h-3.5 w-3.5" />
      </Link>
    </div>
  );
}

function ProductPreview({ locale, kind }: { locale: Locale; kind: 'patient' | 'doctor' | 'organization' }) {
  const ar = locale === 'ar';
  const content = {
    patient: {
      icon: HeartPulse,
      title: ar ? 'رحلتك الصحية' : 'Your care journey',
      rows: ar ? ['اعثر على مقدم رعاية', 'اختر الموقع والموعد', 'تابع مواعيدك وموافقاتك'] : ['Find a care provider', 'Choose a location and time', 'Follow appointments and consent'],
    },
    doctor: {
      icon: Stethoscope,
      title: ar ? 'مساحة الطبيب' : 'Clinician workspace',
      rows: ar ? ['عيادة خاصة', 'مستشفى أو مركز', 'تقويم موحد'] : ['Private clinic', 'Hospital or medical centre', 'Unified calendar'],
    },
    organization: {
      icon: Building2,
      title: ar ? 'تشغيل المؤسسة' : 'Organization operations',
      rows: ar ? ['الفروع والأقسام', 'الخدمات والأطباء', 'الجداول والحجوزات'] : ['Branches and departments', 'Services and clinicians', 'Schedules and bookings'],
    },
  }[kind];
  const Icon = content.icon;
  return (
    <div className="relative mx-auto w-full max-w-[420px]">
      <div className="absolute -inset-4 rounded-[2.5rem] bg-gradient-to-br from-red-100/70 via-transparent to-blue-100/80 blur-2xl" aria-hidden />
      <div className="relative overflow-hidden rounded-[26px] border border-line bg-white p-5 shadow-float sm:p-6">
        <div className="flex items-center justify-between border-b border-line pb-4">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-navy-950 text-white"><Icon className="h-4.5 w-4.5" /></span>
            <div>
              <p className="font-latin text-[8px] font-bold tracking-[.18em] text-slate-400">NABD</p>
              <p className="mt-1 text-[12px] font-bold text-navy-900">{content.title}</p>
            </div>
          </div>
          <span className="grid h-8 w-8 place-items-center rounded-full bg-emerald-50 text-emerald-600"><ShieldCheck className="h-4 w-4" /></span>
        </div>
        <div className="mt-4 grid gap-2.5">
          {content.rows.map((label, index) => (
            <div key={label} className="flex items-center gap-3 rounded-xl border border-line/70 bg-sand-50/65 px-3 py-3">
              <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full ${index === 0 ? 'bg-coral-500 text-white' : 'bg-white text-emerald-600 ring-1 ring-line'}`}>
                {index === 0 ? <span className="text-[9px] font-bold">0{index + 1}</span> : <Check className="h-3.5 w-3.5" />}
              </span>
              <span className="text-[10.5px] font-semibold text-slate-700">{label}</span>
            </div>
          ))}
        </div>
        <div className="mt-3 flex items-center gap-2 rounded-xl border border-blue-100 bg-blue-50/60 px-3 py-2.5 text-[9px] leading-5 text-blue-900/75">
          <LockKeyhole className="h-3.5 w-3.5 shrink-0 text-blue-700" />
          {ar ? 'صلاحيات واضحة وبيانات ضمن نطاق دورك' : 'Clear permissions and role-scoped data'}
        </div>
      </div>
    </div>
  );
}

export default async function ServicesPage() {
  const locale = await getLocale();
  const ar = locale === 'ar';

  return (
    <>
      <PageHero
        locale={locale}
        eyebrow={ar ? 'خدمات نبض' : 'NABD services'}
        title={ar ? <>مساحة واحدة، <span className="text-blue-600">لرحلة رعاية أوضح.</span></> : <>One connected space <span className="text-blue-600">for clearer care.</span></>}
        description={ar
          ? 'تجمع نبض المريض والطبيب والمؤسسة حول رحلة صحية أكثر تنظيمًا؛ من اختيار مقدم الرعاية ومكان العمل، إلى المواعيد والصلاحيات.'
          : 'NABD brings patients, clinicians, and organizations together around a more organized care journey—from choosing a provider and practice location to appointments and permissions.'}
        aside={
          <div className="rounded-[26px] border border-line bg-white p-4 shadow-float sm:p-5">
            <p className="px-1 text-[9px] font-bold uppercase tracking-[.18em] text-slate-400">{ar ? 'منظومة مترابطة' : 'ONE CONNECTED PLATFORM'}</p>
            <div className="mt-3 grid gap-2">
              {[
                { icon: UsersRound, label: ar ? 'المريض' : 'Patient', body: ar ? 'رعاية وملف صحي' : 'Care and health record', tone: 'bg-blue-50 text-blue-600' },
                { icon: Stethoscope, label: ar ? 'الطبيب' : 'Clinician', body: ar ? 'ممارسة وجدول مهني' : 'Practice and schedule', tone: 'bg-red-50 text-coral-600' },
                { icon: Building2, label: ar ? 'المؤسسة' : 'Organization', body: ar ? 'فروع وفريق وخدمات' : 'Branches, team, and services', tone: 'bg-emerald-50 text-emerald-600' },
              ].map(({ icon: Icon, label, body, tone }) => (
                <div key={label} className="flex items-center gap-3 rounded-2xl border border-line/70 bg-sand-50/50 px-3.5 py-3">
                  <span className={`grid h-9 w-9 place-items-center rounded-xl ${tone}`}><Icon className="h-4 w-4" /></span>
                  <span className="min-w-0 flex-1"><span className="block text-[11px] font-bold text-navy-900">{label}</span><span className="mt-0.5 block text-[9px] text-slate-500">{body}</span></span>
                  <Check className="h-3.5 w-3.5 text-emerald-500" />
                </div>
              ))}
            </div>
          </div>
        }
      >
        <div className="mt-6 flex flex-wrap gap-2">
          {[
            { href: '#patient', label: ar ? 'للمريض' : 'Patients' },
            { href: '#doctor', label: ar ? 'للطبيب' : 'Clinicians' },
            { href: '#organization', label: ar ? 'للمؤسسات' : 'Organizations' },
          ].map((item) => (
            <Link key={item.href} href={item.href} className="inline-flex h-9 items-center rounded-full border border-line bg-white/85 px-4 text-[10px] font-bold text-navy-800 shadow-sm transition hover:border-coral-300 hover:text-coral-600">{item.label}</Link>
          ))}
        </div>
      </PageHero>

      <main className="relative isolate mx-auto max-w-[1320px] px-5 pb-14 sm:px-6 sm:pb-20">
        <div className="grid gap-4 sm:gap-5">
          <section id="patient" className="scroll-mt-24 rounded-[26px] border border-line bg-white p-5 shadow-card sm:rounded-[30px] sm:p-8 lg:p-10">
            <div className="grid items-center gap-8 lg:grid-cols-[1.1fr_.9fr] lg:gap-12">
              <div>
                <p className="text-[9px] font-extrabold tracking-[.18em] text-coral-600">{ar ? '01 · للمريض' : '01 · FOR PATIENTS'}</p>
                <h2 className="mt-2 text-2xl font-extrabold leading-tight text-navy-950 sm:text-[2rem]">{ar ? 'رعاية أسهل، وقرارك يبقى بيدك.' : 'Care made easier, with your choices in your hands.'}</h2>
                <p className="mt-3 max-w-2xl text-[12px] leading-7 text-slate-600 sm:text-[13px]">{ar ? 'اكتشف خيارات الرعاية، اختر الطبيب ومكان العمل، وأدر تفاصيل رحلتك من حساب واحد.' : 'Discover care options, choose a clinician and practice location, and manage your journey from one account.'}</p>
                <FeatureList items={patientFeatures} locale={locale} />
                <RoleActions locale={locale} role="patient" primary={{ ar: 'إنشاء حساب مريض', en: 'Create a patient account' }} secondary={{ ar: 'تسجيل الدخول', en: 'Sign in' }} />
              </div>
              <ProductPreview locale={locale} kind="patient" />
            </div>
          </section>

          <section id="doctor" className="scroll-mt-24 rounded-[26px] border border-line bg-white p-5 shadow-card sm:rounded-[30px] sm:p-8 lg:p-10">
            <div className="grid items-center gap-8 lg:grid-cols-[.9fr_1.1fr] lg:gap-12">
              <div className="order-2 lg:order-1">
                <p className="text-[9px] font-extrabold tracking-[.18em] text-coral-600">{ar ? '02 · للطبيب' : '02 · FOR CLINICIANS'}</p>
                <h2 className="mt-2 text-2xl font-extrabold leading-tight text-navy-950 sm:text-[2rem]">{ar ? 'ملف مهني واحد، أينما كنت تعمل.' : 'One professional profile, wherever you practise.'}</h2>
                <p className="mt-3 max-w-2xl text-[12px] leading-7 text-slate-600 sm:text-[13px]">{ar ? 'اربط عيادتك أو مواقع عملك المؤسسية بحساب مهني واحد، مع فصل الجداول والصلاحيات حسب كل موقع.' : 'Link your clinic or organization practice locations to one professional account, with schedules and permissions scoped to each location.'}</p>
                <FeatureList items={doctorFeatures} locale={locale} />
                <RoleActions locale={locale} role="doctor" primary={{ ar: 'انضم إلى رحلة نبض', en: 'Join the NABD journey' }} secondary={{ ar: 'مساحة الطبيب', en: 'Clinician sign in' }} />
              </div>
              <div className="order-1 lg:order-2"><ProductPreview locale={locale} kind="doctor" /></div>
            </div>
          </section>

          <section id="organization" className="scroll-mt-24 rounded-[26px] border border-line bg-white p-5 shadow-card sm:rounded-[30px] sm:p-8 lg:p-10">
            <div className="grid items-center gap-8 lg:grid-cols-[1.1fr_.9fr] lg:gap-12">
              <div>
                <p className="text-[9px] font-extrabold tracking-[.18em] text-coral-600">{ar ? '03 · للمؤسسات الصحية' : '03 · FOR HEALTHCARE ORGANIZATIONS'}</p>
                <h2 className="mt-2 text-2xl font-extrabold leading-tight text-navy-950 sm:text-[2rem]">{ar ? 'منشأتك وفريقك وجداولك، معًا.' : 'Your organization, team, and schedules—together.'}</h2>
                <p className="mt-3 max-w-2xl text-[12px] leading-7 text-slate-600 sm:text-[13px]">{ar ? 'أنشئ مساحة لمستشفى أو عيادة أو مختبر أو مركز طبي، ثم أعدد الفروع والخدمات والفريق قبل نشر صفحتك.' : 'Create a workspace for a hospital, clinic, laboratory, or medical centre, then set up branches, services, and staff before publishing your profile.'}</p>
                <FeatureList items={organizationFeatures} locale={locale} />
                <RoleActions locale={locale} role="organization" primary={{ ar: 'سجّل مؤسستك', en: 'Register your organization' }} secondary={{ ar: 'تسجيل الدخول', en: 'Sign in' }} />
              </div>
              <ProductPreview locale={locale} kind="organization" />
            </div>
          </section>
        </div>
      </main>
    </>
  );
}
