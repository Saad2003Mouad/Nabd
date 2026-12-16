import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Clock,
  FileHeart,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Users,
} from 'lucide-react';
import { getLocale } from '@/lib/i18n';
import { pageMetadata } from '@/lib/seo';
import { PageHero } from '@/components/site/page-hero';
import { DoctorApplyForm } from '@/components/forms/doctor-apply-form';

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return pageMetadata({
    title: locale === 'ar' ? 'للأطباء' : 'For doctors',
    description:
      locale === 'ar'
        ? 'ملف مهني واحد، جدول موحد عبر المؤسسات، طابور مرضى أوضح، وأدوات توثيق تتطلب توقيعك قبل الاعتماد.'
        : 'One professional profile, a unified schedule across organizations, a clearer patient queue, and documentation tools that require your signature.',
    path: '/for-doctors',
  });
}

export default async function ForDoctorsPage() {
  const locale = await getLocale();
  const ar = locale === 'ar';
  const Arrow = ar ? ArrowLeft : ArrowRight;

  const features = [
    { icon: CalendarDays, title: ar ? 'جدول موحد' : 'Unified schedule', body: ar ? 'أوقات عملك عبر المؤسسات في تقويم واحد، مع منع التعارض.' : 'Your availability across organizations in one conflict-free calendar.' },
    { icon: Sparkles, title: ar ? 'ملف مهني واحد' : 'One professional profile', body: ar ? 'التخصصات والخبرة والترخيص مرة واحدة، وتظهر حيث تعمل.' : 'Specialties, experience, and license entered once, shown where you work.' },
    { icon: Users, title: ar ? 'طابور مرضى أوضح' : 'A clearer queue', body: ar ? 'ترتيب المرضى وحالة الزيارة دون الاعتماد على أوراق متفرقة.' : 'Patient order and visit status without scattered paperwork.' },
    { icon: ShieldCheck, title: ar ? 'صلاحيات دقيقة' : 'Precise permissions', body: ar ? 'ترى فقط مرضى المؤسسة التي تعمل بها، بموجب صلاحية نشطة وموافقة.' : 'You see only patients of the organization you are active in, under active authorization and consent.' },
  ];

  const modules = [
    { icon: CalendarDays, label: ar ? 'الجداول والمواعيد' : 'Schedules & appointments', hint: ar ? 'عبر المؤسسات التي تعمل بها' : 'Across the organizations you work with' },
    { icon: Users, label: ar ? 'طابور المرضى' : 'Patient queue', hint: ar ? 'حسب المؤسسة والفرع' : 'By organization and branch' },
    { icon: FileHeart, label: ar ? 'الزيارات والتوثيق' : 'Encounters & documentation', hint: ar ? 'مسودة ثم توقيع طبيب' : 'Draft, then clinician signature' },
    { icon: Clock, label: ar ? 'الوصفات والطلبات' : 'Prescriptions & orders', hint: ar ? 'مع فحص سلامة دوائية أولي' : 'With a limited safety check' },
  ];

  return (
    <>
      <PageHero
        locale={locale}
        eyebrow={ar ? 'نبض للأطباء' : 'NABD for doctors'}
        title={
          ar ? (
            <>
              ملفك المهني،
              <span className="text-blue-600"> معك في كل مؤسسة.</span>
            </>
          ) : (
            <>
              Your professional profile,
              <span className="text-blue-600"> across every organization.</span>
            </>
          )
        }
        description={
          ar
            ? 'ابنِ ملفًا موحدًا يوثق ترخيصك وخبرتك وتخصصاتك، واعمل مع عدة مؤسسات دون تكرار بياناتك. جدول واحد، طابور أوضح، وتوثيق يبقى قرارك.'
            : 'Build one profile for your license, experience, and specialties, and work with multiple organizations without re-entering data. One schedule, a clearer queue, and documentation that stays your decision.'
        }
        aside={
          <div className="overflow-hidden rounded-[26px] border border-line bg-white shadow-float">
            <div className="relative flex items-center justify-between gap-2 border-b border-line bg-navy-950 px-4 py-3 text-white">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/10">
                  <Stethoscope className="h-4 w-4 text-blue-200" />
                </span>
                <div>
                  <p className="text-[11px] font-bold">{ar ? 'مساحة الطبيب' : 'Doctor workspace'}</p>
                  <p className="text-[8.5px] text-blue-200/70">{ar ? 'معاينة توضيحية للوحدات' : 'Illustrative module preview'}</p>
                </div>
              </div>
              <span className="rounded-full border border-white/15 bg-white/10 px-2 py-0.5 text-[8px] font-bold text-blue-100">
                {ar ? 'بدون بيانات مرضى' : 'No patient data'}
              </span>
            </div>
            <div className="grid gap-2 p-3">
              {modules.map((module) => (
                <div key={module.label} className="flex items-center gap-3 rounded-xl border border-line/80 bg-sand-50/50 px-3 py-2.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-blue-600 ring-1 ring-line">
                    <module.icon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[10.5px] font-bold text-navy-900">{module.label}</p>
                    <p className="truncate text-[8.5px] text-slate-400">{module.hint}</p>
                  </div>
                </div>
              ))}
            </div>
            <div className="border-t border-line px-4 py-2.5 text-[8.5px] leading-4 text-slate-400">
              {ar
                ? 'لا تعرض المعاينة أسماء مرضى أو أرقامًا تشغيلية. الوصول إلى أي ملف يتطلب علاقة علاجية وصلاحية نشطة.'
                : 'The preview shows no patient names or operational figures. Access to any file requires a care relationship and active authorization.'}
            </div>
          </div>
        }
      >
        <div className="mt-7 flex flex-wrap gap-2">
          <Link href="#apply" className="group inline-flex h-11 items-center gap-2 rounded-full bg-navy-950 px-5 text-sm font-bold text-white shadow-sm transition hover:bg-blue-700">
            {ar ? 'قدّم كطبيب' : 'Apply as a doctor'}
            <Arrow className="h-4 w-4 transition-transform group-hover:-translate-x-0.5 rtl:group-hover:translate-x-0.5" />
          </Link>
          <Link href="/login?role=doctor" className="inline-flex h-11 items-center rounded-full border border-navy-200 bg-white px-5 text-sm font-bold text-navy-900 transition hover:border-blue-300 hover:bg-blue-50">
            {ar ? 'دخول الأطباء' : 'Doctor sign in'}
          </Link>
        </div>
        <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-[10.5px] font-semibold text-slate-500">
          {[
            ar ? 'توقيع الطبيب قبل الاعتماد' : 'Clinician signature before finalizing',
            ar ? 'لا وصفات تلقائية' : 'No automatic prescriptions',
            ar ? 'سجل تدقيق للوصول' : 'Access audit trail',
          ].map((item) => (
            <span key={item} className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
              {item}
            </span>
          ))}
        </div>
      </PageHero>

      <section className="mx-auto max-w-[1320px] px-6 py-16 sm:py-20">
        <div className="max-w-2xl">
          <p className="eyebrow">{ar ? 'كيف يساعدك نبض' : 'How NABD helps'}</p>
          <h2 className="display-xl title-gradient mt-3 text-3xl sm:text-4xl lg:text-5xl">
            {ar ? 'أدوات تنظم العمل، ولا تقرر بدلًا عنك.' : 'Tools that organize work, never decide for you.'}
          </h2>
          <p className="mt-3 text-sm leading-7 text-slate-500">
            {ar
              ? 'كل ما يخص القرار السريري يبقى بيد الطبيب: المراجعة، التعديل، والتوقيع. أدوات الدعم لا تشخّص ولا تصف دواءً تلقائيًا.'
              : 'Clinical decisions stay with the doctor: review, edit, and sign. Support tools do not diagnose or prescribe automatically.'}
          </p>
        </div>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {features.map((feature) => (
            <article key={feature.title} className="group rounded-[24px] border border-line bg-white p-5 shadow-card transition duration-300 hover:-translate-y-1 hover:border-blue-200 hover:shadow-float">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-50 to-blue-100/60 text-blue-700 ring-1 ring-blue-100 transition group-hover:from-blue-600 group-hover:to-blue-500 group-hover:text-white group-hover:ring-blue-500">
                <feature.icon className="h-5 w-5" />
              </span>
              <h3 className="mt-4 text-sm font-bold text-navy-950">{feature.title}</h3>
              <p className="mt-1.5 text-xs leading-6 text-slate-500">{feature.body}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="py-16 sm:py-20">
        <div className="mx-auto grid max-w-[1320px] gap-8 px-6 lg:grid-cols-[0.9fr_1.1fr] lg:items-start lg:gap-14">
          <div>
            <p className="eyebrow">{ar ? 'حدود واضحة' : 'Clear boundaries'}</p>
            <h2 className="display-xl title-gradient mt-3 text-3xl sm:text-4xl">
              {ar ? 'ما لا نفعله، نقوله صراحة.' : 'What we do not do, stated plainly.'}
            </h2>
            <p className="mt-3 text-sm leading-7 text-slate-500">
              {ar
                ? 'الشفافية جزء من التصميم. هذه الحدود تحمي الطبيب والمريض معًا.'
                : 'Transparency is part of the design. These boundaries protect both doctor and patient.'}
            </p>
          </div>
          <ul className="grid gap-3 sm:grid-cols-2">
            {[
              ar ? 'لا تشخيص آلي ولا وصفات تلقائية.' : 'No automated diagnosis or automatic prescriptions.',
              ar ? 'لا اعتماد نهائي لملاحظة دون توقيع الطبيب.' : 'No note is finalized without the doctor’s signature.',
              ar ? 'فحص التفاعلات الدوائية الحالي قواعد أولية محدودة، وليس قاعدة بيانات مرخّصة.' : 'The current interaction check is a limited starter rule set, not a licensed drug database.',
              ar ? 'الذكاء الاصطناعي غير مفعّل في الإنتاج، ويفشل مغلقًا عند عدم التهيئة.' : 'AI is not enabled in production and fails closed when unconfigured.',
            ].map((item) => (
              <li key={item} className="flex items-start gap-2.5 rounded-2xl border border-line bg-sand-50/50 p-4 text-[11px] leading-6 text-slate-600">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
                {item}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section id="apply" className="mx-auto max-w-[1320px] px-6 py-16 sm:py-20">
        <div className="grid gap-8 lg:grid-cols-[0.8fr_1.2fr] lg:gap-14">
          <div>
            <p className="eyebrow">{ar ? 'الاعتماد' : 'Verification'}</p>
            <h2 className="display-xl title-gradient mt-3 text-3xl sm:text-4xl">
              {ar ? 'طلب اعتماد طبيب.' : 'Doctor verification.'}
            </h2>
            <p className="mt-3 text-sm leading-7 text-slate-500">
              {ar
                ? 'نراجع الترخيص والهوية قبل ظهور ملفك للعامة. يمكنك الانضمام لمؤسسة بعد الاعتماد أو بدعوة منها.'
                : 'We verify your license and identity before your profile appears publicly. You can join an organization after approval or by invitation.'}
            </p>
            <ul className="mt-5 grid gap-2.5">
              {[
                ar ? 'ترخيص مزاولة مهنة ساري' : 'Active practice license',
                ar ? 'هوية رسمية' : 'Government ID',
                ar ? 'شهادات التخصص' : 'Specialty certificates',
              ].map((item) => (
                <li key={item} className="flex items-start gap-2 text-xs text-slate-600">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" /> {item}
                </li>
              ))}
            </ul>
            <p className="mt-5 rounded-xl border border-line bg-sand-50/60 px-3 py-2.5 text-[9px] leading-5 text-slate-400">
              {ar
                ? 'لا تُرسل بيانات مرضى عبر نموذج الاعتماد. الطلب مخصص لبيانات الطبيب المهنية فقط.'
                : 'Do not send patient data through the verification form. It is for professional details only.'}
            </p>
          </div>
          <DoctorApplyForm locale={locale} />
        </div>
      </section>
    </>
  );
}
