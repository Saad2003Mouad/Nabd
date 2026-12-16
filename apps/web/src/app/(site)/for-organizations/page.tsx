import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  BarChart3,
  Building2,
  CalendarClock,
  CheckCircle2,
  Clock,
  FileCheck2,
  Layers,
  Lock,
  ShieldCheck,
  Users,
  Wallet,
} from 'lucide-react';
import { getLocale } from '@/lib/i18n';
import { pageMetadata } from '@/lib/seo';
import { PageHero } from '@/components/site/page-hero';
import { OrganizationApplyForm } from '@/components/forms/organization-apply-form';

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return pageMetadata({
    title: locale === 'ar' ? 'للمؤسسات' : 'For organizations',
    description:
      locale === 'ar'
        ? 'أدر الفروع والأطباء والمواعيد والفواتير وسجل التدقيق من لوحة واحدة، بعزل بيانات وأدوار دقيقة.'
        : 'Run branches, doctors, appointments, invoices, and the audit trail from one console, with strict data isolation and precise roles.',
    path: '/for-organizations',
  });
}

export default async function ForOrganizationsPage() {
  const locale = await getLocale();
  const ar = locale === 'ar';
  const Arrow = ar ? ArrowLeft : ArrowRight;

  const features = [
    { icon: CalendarClock, title: ar ? 'مواعيد ذكية' : 'Smart scheduling', body: ar ? 'جدول لكل فرع وطبيب، منع تعارض تلقائي، وقائمة انتظار.' : 'Per-branch and per-doctor schedules, automatic conflict prevention, and waitlists.' },
    { icon: Users, title: ar ? 'ملفات مرضى محلية' : 'Local patient files', body: ar ? 'رقم ملف لكل مؤسسة، مع هوية مريض عالمية منفصلة.' : 'A file number per organization, with a separate global patient identity.' },
    { icon: ShieldCheck, title: ar ? 'أدوار وصلاحيات' : 'Roles & permissions', body: ar ? 'مالك، مدير، طبيب، استقبال، ممرض، محاسب — بصلاحيات دقيقة.' : 'Owner, admin, doctor, reception, nurse, accountant — with precise permissions.' },
    { icon: Wallet, title: ar ? 'فواتير ومدفوعات يدوية' : 'Invoices & manual payments', body: ar ? 'إصدار فواتير، تتبع جزئي، وتسجيل مدفوعات يدويًا. لا بوابة دفع إلكتروني.' : 'Issue invoices, track partial payments, and record payments manually. No online payment gateway.' },
    { icon: Layers, title: ar ? 'فروع متعددة' : 'Multiple branches', body: ar ? 'إدارة مركزية للفروع والأقسام والخدمات دون تكرار.' : 'Central management for branches, departments, and services without duplication.' },
    { icon: BarChart3, title: ar ? 'تقارير تشغيلية' : 'Operational reports', body: ar ? 'إشغال، نسبة عدم الحضور، وإيرادات محسوبة من سجلات المؤسسة.' : 'Occupancy, no-show rate, and revenue calculated from the organization’s own records.' },
  ];

  const previewModules = [
    { icon: CalendarClock, label: ar ? 'المواعيد والجداول' : 'Appointments & schedules', hint: ar ? 'لكل فرع وطبيب' : 'Per branch and doctor' },
    { icon: Users, label: ar ? 'المرضى والزيارات' : 'Patients & visits', hint: ar ? 'ملف محلي لكل مؤسسة' : 'Local file per organization' },
    { icon: Wallet, label: ar ? 'الفواتير والمدفوعات' : 'Invoices & payments', hint: ar ? 'تسجيل يدوي' : 'Manual recording' },
    { icon: Lock, label: ar ? 'الموافقات وسجل التدقيق' : 'Consent & audit trail', hint: ar ? 'كل وصول مسجّل' : 'Every access logged' },
  ];

  return (
    <>
      <PageHero
        locale={locale}
        eyebrow={ar ? 'نبض للمؤسسات' : 'NABD for organizations'}
        title={
          ar ? (
            <>
              أدر مؤسستك بالكامل،
              <span className="text-blue-600"> من شاشة واحدة.</span>
            </>
          ) : (
            <>
              Run your entire organization,
              <span className="text-blue-600"> from one console.</span>
            </>
          )
        }
        description={
          ar
            ? 'من استقبال المريض إلى الفاتورة وسجل التدقيق. نظام متعدد الفروع، بصلاحيات دقيقة وعزل بيانات كامل، وتجربة عربية تليق بمؤسستك.'
            : 'From patient intake to invoice and audit trail. Multi-branch operations, precise permissions, full data isolation, and an Arabic-first experience.'
        }
        aside={
          <div className="overflow-hidden rounded-[26px] border border-line bg-white shadow-float">
            <div className="relative flex items-center justify-between gap-2 border-b border-line bg-navy-950 px-4 py-3 text-white">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/10">
                  <Building2 className="h-4 w-4 text-blue-200" />
                </span>
                <div>
                  <p className="text-[11px] font-bold">{ar ? 'لوحة المؤسسة' : 'Organization console'}</p>
                  <p className="text-[8.5px] text-blue-200/70">{ar ? 'معاينة توضيحية للوحدات' : 'Illustrative module preview'}</p>
                </div>
              </div>
              <span className="rounded-full border border-white/15 bg-white/10 px-2 py-0.5 text-[8px] font-bold text-blue-100">
                {ar ? 'بدون بيانات حقيقية' : 'No real data'}
              </span>
            </div>
            <div className="grid gap-2 p-3">
              {previewModules.map((module) => (
                <div key={module.label} className="flex items-center gap-3 rounded-xl border border-line/80 bg-sand-50/50 px-3 py-2.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-blue-600 ring-1 ring-line">
                    <module.icon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[10.5px] font-bold text-navy-900">{module.label}</p>
                    <p className="truncate text-[8.5px] text-slate-400">{module.hint}</p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-[8px] font-bold text-emerald-600">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                    {ar ? 'جاهز' : 'Included'}
                  </span>
                </div>
              ))}
            </div>
            <div className="border-t border-line px-4 py-2.5 text-[8.5px] leading-4 text-slate-400">
              {ar
                ? 'تعرض المعاينة الوحدات المتاحة فقط، وليست أرقامًا تشغيلية أو ادعاءً بحجم استخدام.'
                : 'This preview lists available modules only; it is not operational data or a claim of usage.'}
            </div>
          </div>
        }
      >
        <div className="mt-7 flex flex-wrap gap-2">
          <Link href="#apply" className="group inline-flex h-11 items-center gap-2 rounded-full bg-navy-950 px-5 text-sm font-bold text-white shadow-sm transition hover:bg-blue-700">
            {ar ? 'قدّم طلب الانضمام' : 'Apply to join'}
            <Arrow className="h-4 w-4 transition-transform group-hover:-translate-x-0.5 rtl:group-hover:translate-x-0.5" />
          </Link>
          <Link href="/pricing" className="inline-flex h-11 items-center rounded-full border border-navy-200 bg-white px-5 text-sm font-bold text-navy-900 transition hover:border-blue-300 hover:bg-blue-50">
            {ar ? 'اطلع على الباقات' : 'See plans'}
          </Link>
        </div>
        <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-[10.5px] font-semibold text-slate-500">
          {[
            ar ? 'بياناتك ملكك' : 'Your data stays yours',
            ar ? 'عزل كامل بين المؤسسات' : 'Full tenant isolation',
            ar ? 'عربي وإنجليزي' : 'Arabic and English',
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
          <p className="eyebrow">{ar ? 'كل ما تحتاجه' : 'Everything you need'}</p>
          <h2 className="display-xl title-gradient mt-3 text-3xl sm:text-4xl lg:text-5xl">
            {ar ? 'نظام واحد… بدل خمسة أنظمة.' : 'One system instead of five.'}
          </h2>
        </div>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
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
        <div className="mx-auto max-w-[1320px] px-6">
          <p className="eyebrow">{ar ? 'مسار الانضمام' : 'Onboarding path'}</p>
          <h2 className="display-xl title-gradient mt-3 text-3xl sm:text-4xl">
            {ar ? 'من الطلب إلى التشغيل.' : 'From application to live.'}
          </h2>
          <div className="mt-9 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { icon: FileCheck2, title: ar ? 'قدّم الطلب' : 'Apply', body: ar ? 'بيانات المؤسسة والترخيص والمستندات.' : 'Organization details, license, and documents.' },
              { icon: BadgeCheck, title: ar ? 'المراجعة والاعتماد' : 'Review & verify', body: ar ? 'التحقق من الترخيص والهوية قبل الظهور العام.' : 'License and identity checks before public listing.' },
              { icon: Clock, title: ar ? 'التجهيز' : 'Set up', body: ar ? 'الفروع، الخدمات، الأطباء، والصلاحيات.' : 'Branches, services, doctors, and permissions.' },
              { icon: CalendarClock, title: ar ? 'استقبل الحجوزات' : 'Go live', body: ar ? 'صفحة عامة، حجوزات، وإشعارات وفق إعدادات المؤسسة.' : 'Public page and bookings configured by the organization.' },
            ].map((step, index) => (
              <div key={step.title} className="relative rounded-[22px] border border-line bg-sand-50/60 p-5">
                <span className="tabular absolute end-4 top-4 text-[10px] font-bold text-slate-300">0{index + 1}</span>
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-blue-600 shadow-sm ring-1 ring-line">
                  <step.icon className="h-5 w-5" />
                </span>
                <h3 className="mt-3 text-sm font-bold text-navy-950">{step.title}</h3>
                <p className="mt-1 text-[11px] leading-6 text-slate-500">{step.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="apply" className="mx-auto max-w-[1320px] px-6 py-16 sm:py-20">
        <div className="grid gap-8 lg:grid-cols-[0.8fr_1.2fr] lg:gap-14">
          <div>
            <p className="eyebrow">{ar ? 'طلب الانضمام' : 'Application'}</p>
            <h2 className="display-xl title-gradient mt-3 text-3xl sm:text-4xl">
              {ar ? 'طلب انضمام مؤسسة.' : 'Organization application.'}
            </h2>
            <p className="mt-3 text-sm leading-7 text-slate-500">
              {ar
                ? 'أرسل بيانات المؤسسة الأساسية للحصول على رقم متابعة. لن تظهر المؤسسة في الدليل العام قبل اعتمادها.'
                : 'Submit the organization details to receive a tracking reference. The organization will not appear in the public directory before approval.'}
            </p>
            <ul className="mt-5 grid gap-2.5">
              {[
                ar ? 'ترخيص منشأة صحية ساري' : 'Valid healthcare facility license',
                ar ? 'خطاب تفويض ممثل المؤسسة' : 'Authorization letter for the representative',
                ar ? 'بيانات الفروع والأطباء' : 'Branch and doctor information',
              ].map((item) => (
                <li key={item} className="flex items-start gap-2 text-xs text-slate-600">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" /> {item}
                </li>
              ))}
            </ul>
            <p className="mt-5 rounded-xl border border-line bg-sand-50/60 px-3 py-2.5 text-[9px] leading-5 text-slate-400">
              {ar
                ? 'لا تُرسل بيانات مرضى عبر نموذج الانضمام. الطلب مخصص لبيانات المؤسسة فقط.'
                : 'Do not send patient data through the application form. It is for organization information only.'}
            </p>
          </div>
          <OrganizationApplyForm locale={locale} />
        </div>
      </section>
    </>
  );
}
