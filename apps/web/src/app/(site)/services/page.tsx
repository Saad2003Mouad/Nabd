import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Building2,
  CalendarCheck2,
  Check,
  ClipboardList,
  FileHeart,
  HeartPulse,
  LockKeyhole,
  MapPin,
  ShieldCheck,
  Stethoscope,
  UsersRound,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { Locale } from '@/lib/i18n';
import { getLocale } from '@/lib/i18n';
import { pageMetadata } from '@/lib/seo';
import { PageHero } from '@/components/site/page-hero';

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return pageMetadata({
    title: locale === 'ar' ? 'خدمات نبض' : 'NABD services',
    description:
      locale === 'ar'
        ? 'اكتشف خدمات نبض للمريض والطبيب والمؤسسات الصحية، واختر مساحة العمل المناسبة لك.'
        : 'Explore NABD services for patients, clinicians, and healthcare organizations, and choose the workspace that fits you.',
    path: '/services',
  });
}

type Feature = { icon: LucideIcon; ar: string; en: string };
type Step = { ar: string; en: string };

type RoleSection = {
  id: 'patient' | 'doctor' | 'organization';
  index: string;
  icon: LucideIcon;
  labelAr: string;
  labelEn: string;
  titleAr: string;
  titleEn: string;
  bodyAr: string;
  bodyEn: string;
  features: Feature[];
  steps: Step[];
  noteAr: string;
  noteEn: string;
  primary: { href: string; ar: string; en: string };
  secondary: { href: string; ar: string; en: string };
};

const roles: RoleSection[] = [
  {
    id: 'patient',
    index: '01',
    icon: HeartPulse,
    labelAr: 'للمريض',
    labelEn: 'For patients',
    titleAr: 'رعاية أوضح، وقرار يبقى بيدك.',
    titleEn: 'Clearer care, with decisions that stay yours.',
    bodyAr:
      'ابحث عن طبيب موثّق أو مؤسسة صحية معتمدة، احجز موعدك، وتابع سجلك وموافقاتك من مكان واحد.',
    bodyEn:
      'Find a licence-verified doctor or an approved healthcare organization, book your appointment, and follow your record and consent from one place.',
    features: [
      { icon: BadgeCheck, ar: 'دليل أطباء ومؤسسات تظهر فيه فقط الملفات الموثّقة', en: 'A directory that lists only verified doctors and organizations' },
      { icon: CalendarCheck2, ar: 'اختيار مكان العمل والموعد المناسب', en: 'Choose the practice location and a suitable time' },
      { icon: FileHeart, ar: 'مواعيد وسجل صحي مع موافقات واضحة النطاق والمدة', en: 'Appointments and a health record with clearly scoped, time-limited consent' },
      { icon: LockKeyhole, ar: 'تحكم كامل في من يرى بياناتك ومتى، مع إمكانية السحب', en: 'Full control over who sees your data and when, with revocation' },
    ],
    steps: [
      { ar: 'ابحث حسب التخصص أو المدينة أو اسم المؤسسة.', en: 'Search by specialty, city, or organization name.' },
      { ar: 'راجع الملف والتخصص والموقع قبل اختيار الموعد.', en: 'Review the profile, specialty, and location before choosing a slot.' },
      { ar: 'أكّد الحجز وتابع تفاصيل الزيارة من حسابك.', en: 'Confirm the booking and follow visit details from your account.' },
    ],
    noteAr: 'الوصول إلى سجلك الطبي يتطلب موافقة نشطة، وكل فتح يُسجَّل في سجل تدقيق.',
    noteEn: 'Access to your medical record requires active consent, and every open is written to an audit log.',
    primary: { href: '/join?path=patient', ar: 'إنشاء حساب مريض', en: 'Create a patient account' },
    secondary: { href: '/login?role=patient', ar: 'تسجيل الدخول', en: 'Sign in' },
  },
  {
    id: 'doctor',
    index: '02',
    icon: Stethoscope,
    labelAr: 'للطبيب',
    labelEn: 'For clinicians',
    titleAr: 'ملف مهني واحد، أينما تعمل.',
    titleEn: 'One professional profile, wherever you practise.',
    bodyAr:
      'اربط عيادتك الخاصة أو مواقع عملك المؤسسية بحساب مهني واحد، مع جدول موحّد يمنع تعارض المواعيد وصلاحيات منفصلة لكل مؤسسة.',
    bodyEn:
      'Connect your private clinic or organization practice locations to one professional account, with a unified schedule that prevents conflicts and separate permissions for each organization.',
    features: [
      { icon: ClipboardList, ar: 'ملف مهني واحد لترخيصك وتخصصاتك', en: 'One professional profile for your licence and specialties' },
      { icon: MapPin, ar: 'إدارة أكثر من موقع عمل وعيادة', en: 'Manage multiple practice locations and clinics' },
      { icon: CalendarCheck2, ar: 'جدول موحد يساعد على منع تعارض المواعيد', en: 'A unified schedule designed to prevent appointment conflicts' },
      { icon: UsersRound, ar: 'طابور وزيارات ضمن صلاحيات كل مؤسسة', en: 'Queue and encounters scoped to each organization' },
    ],
    steps: [
      { ar: 'أكمل ملفك المهني وبيانات الترخيص والتخصصات.', en: 'Complete your professional profile, licence details, and specialties.' },
      { ar: 'اربط مواقع عملك بموافقة الطرفين وحدّد الجداول.', en: 'Link practice locations with mutual consent and set schedules.' },
      { ar: 'أدر الطابور والزيارات والوصفات ضمن مساحة كل مؤسسة.', en: 'Manage the queue, encounters, and prescriptions within each organization workspace.' },
    ],
    noteAr: 'الوصول إلى بيانات المرضى محدود بعلاقة الرعاية القائمة والصلاحيات الممنوحة في المؤسسة.',
    noteEn: 'Access to patient data is limited to the active care relationship and permissions granted inside the organization.',
    primary: { href: '/join?path=doctor', ar: 'انضم كطبيب', en: 'Join as a clinician' },
    secondary: { href: '/login?role=doctor', ar: 'مساحة الطبيب', en: 'Clinician sign in' },
  },
  {
    id: 'organization',
    index: '03',
    icon: Building2,
    labelAr: 'للمؤسسات الصحية',
    labelEn: 'For healthcare organizations',
    titleAr: 'منشأتك وفريقك وجداولك، في مساحة واحدة.',
    titleEn: 'Your organization, team, and schedules, in one workspace.',
    bodyAr:
      'أنشئ مساحة لمستشفى أو عيادة أو مختبر أو مركز طبي، ثم أعدّ الفروع والأقسام والخدمات والفريق قبل نشر صفحتك للعامة.',
    bodyEn:
      'Create a workspace for a hospital, clinic, laboratory, or medical centre, then set up branches, departments, services, and staff before publishing your public profile.',
    features: [
      { icon: Building2, ar: 'إدارة الفروع والأقسام والخدمات', en: 'Manage branches, departments, and services' },
      { icon: Stethoscope, ar: 'ربط الأطباء بمواقع عملهم بموافقة الطرفين', en: 'Connect clinicians to practice locations with mutual consent' },
      { icon: CalendarCheck2, ar: 'إعداد الجداول وإتاحة المواعيد للحجز', en: 'Configure schedules and publish bookable appointments' },
      { icon: ShieldCheck, ar: 'إدارة الفريق والصلاحيات والأدوار والتحقق', en: 'Manage staff, roles, permissions, and verification' },
    ],
    steps: [
      { ar: 'سجّل المؤسسة وأكمل بياناتها الأساسية.', en: 'Register the organization and complete its basic details.' },
      { ar: 'أضف الفروع والأقسام والخدمات ثم ادعُ فريقك بأدوار محددة.', en: 'Add branches, departments, and services, then invite your team with defined roles.' },
      { ar: 'أكمل التحقق وانشر صفحتك وابدأ باستقبال الحجوزات.', en: 'Complete verification, publish your profile, and start receiving bookings.' },
    ],
    noteAr: 'كل استعلام محصور بمؤسسة واحدة، والصلاحيات تُفحص في الخادم وليس في الواجهة فقط.',
    noteEn: 'Every query is scoped to a single organization, and permissions are enforced server-side, not only in the interface.',
    primary: { href: '/join?path=organization', ar: 'سجّل مؤسستك', en: 'Register your organization' },
    secondary: { href: '/login?role=org', ar: 'تسجيل الدخول', en: 'Sign in' },
  },
];

function RolePanel({ role, locale }: { role: RoleSection; locale: Locale }) {
  const ar = locale === 'ar';
  const Arrow = ar ? ArrowLeft : ArrowRight;
  const Icon = role.icon;

  return (
    <section
      id={role.id}
      className="scroll-mt-28 overflow-hidden rounded-[28px] border border-line bg-white shadow-card"
    >
      <div className="grid gap-0 lg:grid-cols-[1.08fr_0.92fr]">
        <div className="p-6 sm:p-8 lg:p-10">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-navy-950 text-white">
              <Icon className="h-5 w-5" />
            </span>
            <div>
              <p className="text-[11px] font-bold text-blue-700">
                {role.index} · {ar ? role.labelAr : role.labelEn}
              </p>
              <h2 className="mt-1 text-2xl font-extrabold leading-snug text-navy-950 sm:text-[1.75rem]">
                {ar ? role.titleAr : role.titleEn}
              </h2>
            </div>
          </div>

          <p className="mt-4 max-w-2xl text-[14px] leading-8 text-slate-600">
            {ar ? role.bodyAr : role.bodyEn}
          </p>

          <h3 className="mt-7 text-[12px] font-extrabold uppercase tracking-wide text-slate-500 rtl:tracking-normal">
            {ar ? 'ما تحصل عليه' : 'What you get'}
          </h3>
          <ul className="mt-3 grid gap-2.5 sm:grid-cols-2">
            {role.features.map(({ icon: FeatureIcon, ar: labelAr, en }) => (
              <li
                key={en}
                className="flex items-start gap-2.5 rounded-2xl border border-line bg-slate-50/70 p-3.5"
              >
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-white text-blue-700 ring-1 ring-line">
                  <FeatureIcon className="h-3.5 w-3.5" />
                </span>
                <span className="text-[13px] font-medium leading-6 text-navy-900">{ar ? labelAr : en}</span>
              </li>
            ))}
          </ul>

          <div className="mt-7 flex flex-wrap gap-2.5">
            <Link
              href={role.primary.href}
              className="group inline-flex min-h-11 items-center gap-2 rounded-full bg-navy-950 px-5 text-[13px] font-bold text-white transition hover:bg-blue-700"
            >
              {ar ? role.primary.ar : role.primary.en}
              <Arrow className="h-4 w-4 transition-transform group-hover:-translate-x-0.5 rtl:group-hover:translate-x-0.5" />
            </Link>
            <Link
              href={role.secondary.href}
              className="inline-flex min-h-11 items-center rounded-full border border-navy-200 bg-white px-5 text-[13px] font-bold text-navy-900 transition hover:border-blue-300 hover:bg-blue-50"
            >
              {ar ? role.secondary.ar : role.secondary.en}
            </Link>
          </div>
        </div>

        <div className="border-t border-line bg-slate-50/70 p-6 sm:p-8 lg:border-s lg:border-t-0 lg:p-10">
          <h3 className="text-[12px] font-extrabold uppercase tracking-wide text-slate-500 rtl:tracking-normal">
            {ar ? 'كيف تبدأ' : 'How it works'}
          </h3>
          <ol className="mt-4 grid gap-3">
            {role.steps.map((step, index) => (
              <li key={step.en} className="flex items-start gap-3 rounded-2xl border border-line bg-white p-4">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-blue-50 text-[11px] font-extrabold text-blue-700 ring-1 ring-blue-100">
                  {index + 1}
                </span>
                <span className="pt-0.5 text-[13px] leading-6 text-navy-900">{ar ? step.ar : step.en}</span>
              </li>
            ))}
          </ol>

          <div className="mt-5 flex items-start gap-2.5 rounded-2xl border border-emerald-200/70 bg-emerald-50/60 p-3.5">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
            <p className="text-[12px] leading-6 text-emerald-950/80">{ar ? role.noteAr : role.noteEn}</p>
          </div>
        </div>
      </div>
    </section>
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
        title={
          ar ? (
            <>
              مساحة واحدة، <span className="text-blue-600">لرحلة رعاية أوضح.</span>
            </>
          ) : (
            <>
              One connected space <span className="text-blue-600">for clearer care.</span>
            </>
          )
        }
        description={
          ar
            ? 'تجمع نبض المريض والطبيب والمؤسسة حول رحلة صحية أكثر تنظيمًا؛ من اختيار مقدم الرعاية ومكان العمل، إلى المواعيد والصلاحيات.'
            : 'NABD brings patients, clinicians, and organizations together around a more organized care journey—from choosing a provider and practice location to appointments and permissions.'
        }
      >
        <nav aria-label={ar ? 'أقسام الخدمات' : 'Service sections'} className="mt-6 flex flex-wrap gap-2">
          {roles.map((role) => (
            <Link
              key={role.id}
              href={`#${role.id}`}
              className="inline-flex min-h-10 items-center gap-2 rounded-full border border-line bg-white px-4 text-[12px] font-bold text-navy-800 shadow-sm transition hover:border-blue-300 hover:text-blue-700"
            >
              <Check className="h-3.5 w-3.5 text-blue-600" />
              {ar ? role.labelAr : role.labelEn}
            </Link>
          ))}
        </nav>
      </PageHero>

      <div className="relative mx-auto max-w-[1200px] px-5 pb-16 sm:px-6 sm:pb-20">
        <div className="grid gap-5">
          {roles.map((role) => (
            <RolePanel key={role.id} role={role} locale={locale} />
          ))}
        </div>
      </div>
    </>
  );
}
