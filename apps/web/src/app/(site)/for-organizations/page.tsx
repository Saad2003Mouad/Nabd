import type { Metadata } from 'next';
import Link from 'next/link';
import {
  Building2, CalendarClock, Users, Wallet, BarChart3, ShieldCheck, ArrowLeft, ArrowRight,
  CheckCircle2, Layers, Clock, FileCheck2, BadgeCheck,
} from 'lucide-react';
import { getLocale } from '@/lib/i18n';
import { OrganizationApplyForm } from '@/components/forms/organization-apply-form';

export const metadata: Metadata = { title: 'للمؤسسات' };

export default async function ForOrganizationsPage() {
  const locale = await getLocale();
  const Arrow = locale === 'ar' ? ArrowLeft : ArrowRight;

  const features = [
    { icon: CalendarClock, title: locale === 'ar' ? 'مواعيد ذكية' : 'Smart scheduling', body: locale === 'ar' ? 'جدول لكل فرع وطبيب، منع تعارض تلقائي، وقائمة انتظار.' : 'Per-branch and per-doctor schedules, automatic conflict prevention, and waitlists.' },
    { icon: Users, title: locale === 'ar' ? 'ملفات مرضى محلية' : 'Local patient files', body: locale === 'ar' ? 'رقم ملف لكل مؤسسة، مع هوية مريض عالمية منفصلة.' : 'A file number per organization, with a separate global patient identity.' },
    { icon: ShieldCheck, title: locale === 'ar' ? 'أدوار وصلاحيات' : 'Roles & permissions', body: locale === 'ar' ? 'مالك، مدير، طبيب، استقبال، ممرض، محاسب — بصلاحيات دقيقة.' : 'Owner, admin, doctor, reception, nurse, accountant — with precise permissions.' },
    { icon: Wallet, title: locale === 'ar' ? 'فواتير ومدفوعات' : 'Invoices & payments', body: locale === 'ar' ? 'إصدار فواتير، تتبع جزئي، وسجل مدفوعات نقدية أو إلكترونية.' : 'Issue invoices, track partial payments, and record cash or online payments.' },
    { icon: Layers, title: locale === 'ar' ? 'فروع متعددة' : 'Multiple branches', body: locale === 'ar' ? 'إدارة مركزية للفروع والأقسام والخدمات دون تكرار.' : 'Central management for branches, departments, and services without duplication.' },
    { icon: BarChart3, title: locale === 'ar' ? 'تقارير تشغيلية' : 'Operational reports', body: locale === 'ar' ? 'إشغال، نسبة عدم الحضور، إيرادات، وأداء الأطباء.' : 'Occupancy, no-show rate, revenue, and doctor performance.' },
  ];

  return (
    <>
      <section className="relative overflow-hidden border-b border-slate-200 bg-navy-900 text-white">
        <div className="absolute inset-0 nabd-dots opacity-10" aria-hidden />
        <div className="absolute -left-20 top-0 h-80 w-80 rounded-full bg-blue-500/20 blur-3xl" aria-hidden />
        <div className="relative mx-auto grid max-w-7xl gap-10 px-6 py-16 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-[10px] font-bold text-blue-200">
              <Building2 className="h-3.5 w-3.5" /> {locale === 'ar' ? 'نبض للمؤسسات' : 'NABD for organizations'}
            </span>
            <h1 className="mt-5 text-balance text-3xl font-extrabold leading-tight sm:text-4xl lg:text-[2.75rem]">
              {locale === 'ar' ? 'أدر مؤسستك بالكامل… من شاشة واحدة.' : 'Run your entire organization from one screen.'}
            </h1>
            <p className="mt-4 max-w-xl text-sm leading-8 text-blue-100/85">
              {locale === 'ar'
                ? 'من استقبال المريض إلى الفاتورة والتقرير. نبض يعطيك نظامًا متعدد الفروع، بصلاحيات دقيقة وعزل بيانات كامل، وتجربة عربية تليق بمؤسستك.'
                : 'From patient intake to invoice and report. NABD gives you multi-branch operations, precise permissions, full data isolation, and an Arabic-first experience.'}
            </p>
            <div className="mt-7 flex flex-wrap gap-2">
              <Link href="#apply" className="inline-flex h-11 items-center gap-2 rounded-xl bg-white px-5 text-sm font-bold text-navy-900 transition hover:bg-blue-50">
                {locale === 'ar' ? 'قدّم طلب الانضمام' : 'Apply to join'} <Arrow className="h-4 w-4" />
              </Link>
              <Link href="/pricing" className="inline-flex h-11 items-center rounded-xl border border-white/20 px-5 text-sm font-bold text-white transition hover:bg-white/10">
                {locale === 'ar' ? 'اطلع على الباقات' : 'See plans'}
              </Link>
            </div>
            <div className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-[11px] text-blue-200">
              <span className="flex items-center gap-1.5"><CheckCircle2 className="h-3.5 w-3.5 text-emerald-300" /> {locale === 'ar' ? 'تفعيل خلال أيام' : 'Live in days'}</span>
              <span className="flex items-center gap-1.5"><CheckCircle2 className="h-3.5 w-3.5 text-emerald-300" /> {locale === 'ar' ? 'بياناتك ملكك' : 'Your data stays yours'}</span>
              <span className="flex items-center gap-1.5"><CheckCircle2 className="h-3.5 w-3.5 text-emerald-300" /> {locale === 'ar' ? 'دعم عربي' : 'Arabic support'}</span>
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur">
            <div className="rounded-xl bg-white p-4 text-navy-900">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <p className="text-xs font-bold">{locale === 'ar' ? 'لوحة المؤسسة — اليوم' : 'Organization dashboard — today'}</p>
                <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[8px] font-bold text-emerald-700">LIVE</span>
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2">
                {[
                  { label: locale === 'ar' ? 'مواعيد' : 'Appointments', value: '24' },
                  { label: locale === 'ar' ? 'مرضى' : 'Patients', value: '1,248' },
                  { label: locale === 'ar' ? 'إيراد' : 'Revenue', value: '1.84M' },
                ].map((item) => (
                  <div key={item.label} className="rounded-lg bg-slate-50 p-2.5">
                    <p className="text-[8px] text-slate-400">{item.label}</p>
                    <p className="mt-0.5 text-sm font-extrabold">{item.value}</p>
                  </div>
                ))}
              </div>
              <div className="mt-3 space-y-1.5">
                {[
                  { time: '10:00', name: 'هدى العزي', status: locale === 'ar' ? 'جارٍ' : 'In progress', tone: 'bg-blue-50 text-blue-700' },
                  { time: '10:30', name: 'خالد الشرعبي', status: locale === 'ar' ? 'بانتظار' : 'Waiting', tone: 'bg-amber-50 text-amber-700' },
                  { time: '11:00', name: 'ريم القاضي', status: locale === 'ar' ? 'مؤكد' : 'Confirmed', tone: 'bg-emerald-50 text-emerald-700' },
                ].map((row) => (
                  <div key={row.time} className="flex items-center gap-2 rounded-lg border border-slate-100 px-2.5 py-2">
                    <span className="text-[9px] font-bold text-slate-400">{row.time}</span>
                    <span className="flex-1 text-[10px] font-semibold">{row.name}</span>
                    <span className={`rounded px-1.5 py-0.5 text-[8px] font-bold ${row.tone}`}>{row.status}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-6 py-14">
        <div className="text-center">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-blue-600 rtl:tracking-normal">{locale === 'ar' ? 'كل ما تحتاجه' : 'Everything you need'}</p>
          <h2 className="mt-2 text-2xl font-extrabold text-navy-900">{locale === 'ar' ? 'نظام واحد… بدل خمسة أنظمة' : 'One system instead of five'}</h2>
        </div>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((feature) => (
            <div key={feature.title} className="rounded-2xl border border-slate-200 bg-white p-5 transition hover:border-blue-300 hover:shadow-md">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-600"><feature.icon className="h-5 w-5" /></span>
              <h3 className="mt-3 text-sm font-bold text-navy-900">{feature.title}</h3>
              <p className="mt-1.5 text-xs leading-6 text-slate-500">{feature.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="border-y border-slate-200 bg-white py-14">
        <div className="mx-auto max-w-7xl px-6">
          <h2 className="text-2xl font-extrabold text-navy-900">{locale === 'ar' ? 'من الطلب إلى التشغيل' : 'From application to live'}</h2>
          <div className="mt-8 grid gap-4 lg:grid-cols-4">
            {[
              { icon: FileCheck2, title: locale === 'ar' ? 'قدّم الطلب' : 'Apply', body: locale === 'ar' ? 'بيانات المؤسسة والترخيص والمستندات.' : 'Organization details, license, and documents.' },
              { icon: BadgeCheck, title: locale === 'ar' ? 'المراجعة والاعتماد' : 'Review & verify', body: locale === 'ar' ? 'فريق الامتثال يتحقق من الترخيص والهوية.' : 'Compliance verifies license and identity.' },
              { icon: Clock, title: locale === 'ar' ? 'التجهيز' : 'Set up', body: locale === 'ar' ? 'الفروع، الخدمات، الأطباء، والصلاحيات.' : 'Branches, services, doctors, and permissions.' },
              { icon: CalendarClock, title: locale === 'ar' ? 'استقبل الحجوزات' : 'Go live', body: locale === 'ar' ? 'رابط عام، حجوزات، وإشعارات تلقائية.' : 'Public page, bookings, and automatic notifications.' },
            ].map((step, index) => (
              <div key={step.title} className="relative rounded-2xl bg-slate-50 p-5">
                <span className="absolute left-4 top-4 text-[10px] font-extrabold text-slate-300">0{index + 1}</span>
                <step.icon className="h-5 w-5 text-blue-600" />
                <h3 className="mt-2 text-sm font-bold text-navy-900">{step.title}</h3>
                <p className="mt-1 text-[11px] leading-6 text-slate-500">{step.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="apply" className="mx-auto max-w-7xl px-6 py-14">
        <div className="grid gap-8 lg:grid-cols-[0.8fr_1.2fr]">
          <div>
            <h2 className="text-2xl font-extrabold text-navy-900">{locale === 'ar' ? 'طلب انضمام مؤسسة' : 'Organization application'}</h2>
            <p className="mt-2 text-sm leading-7 text-slate-500">
              {locale === 'ar'
                ? 'املأ البيانات الأساسية. سيراجع فريق الامتثال الطلب ويتواصل معك لاستكمال المستندات. لا يتم تفعيل المؤسسة قبل الاعتماد.'
                : 'Fill in the basics. Compliance reviews the request and contacts you for documents. No organization goes live before approval.'}
            </p>
            <ul className="mt-5 grid gap-2.5">
              {[
                locale === 'ar' ? 'ترخيص منشأة صحية ساري' : 'Valid healthcare facility license',
                locale === 'ar' ? 'خطاب تفويض ممثل المؤسسة' : 'Authorization letter for the representative',
                locale === 'ar' ? 'بيانات الفروع والأطباء' : 'Branch and doctor information',
              ].map((item) => (
                <li key={item} className="flex items-start gap-2 text-xs text-slate-600">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" /> {item}
                </li>
              ))}
            </ul>
            <div className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-[11px] leading-6 text-amber-900">
              {locale === 'ar'
                ? 'ملاحظة: هذه نسخة تجريبية. الطلبات تُحفظ محليًا ولا تُرسل إلى جهة خارجية.'
                : 'Note: this is a demo build. Applications are stored locally and are not sent to an external party.'}
            </div>
          </div>
          <OrganizationApplyForm locale={locale} />
        </div>
      </section>
    </>
  );
}
