import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CalendarCheck2,
  CheckCircle2,
  FileHeart,
  Globe2,
  Lock,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { getLocale } from '@/lib/i18n';
import { pageMetadata } from '@/lib/seo';
import { PageHero } from '@/components/site/page-hero';

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return pageMetadata({
    title: locale === 'ar' ? 'عن نبض' : 'About NABD',
    description:
      locale === 'ar'
        ? 'نبض طبقة رقمية تربط المرضى بالأطباء والمؤسسات: مواعيد، سجل موحد، موافقات، وأدوار صلاحيات — بشفافية حول الحدود.'
        : 'NABD is a digital layer connecting patients with doctors and organizations: appointments, one record, consent, and role-based access — with transparency about limits.',
    path: '/about',
  });
}

export default async function AboutPage() {
  const locale = await getLocale();
  const ar = locale === 'ar';
  const Arrow = ar ? ArrowLeft : ArrowRight;

  const principles = [
    { icon: Lock, title: ar ? 'الخصوصية أولًا' : 'Privacy first', body: ar ? 'الوصول إلى السجل يتطلب موافقة نشطة، وكل فتح يُدوَّن في سجل تدقيق.' : 'Record access requires active consent, and every open is written to an audit trail.' },
    { icon: ShieldCheck, title: ar ? 'عزل صارم' : 'Strict isolation', body: ar ? 'كل استعلام محصور بمؤسسة واحدة، والصلاحيات تُفحص في الخادم.' : 'Every query is scoped to one organization, and permissions are checked server-side.' },
    { icon: Users, title: ar ? 'هوية عالمية' : 'Global identity', body: ar ? 'مريض واحد، طبيب واحد، وملفات محلية منفصلة لكل مؤسسة.' : 'One patient, one doctor, and separate local files per organization.' },
    { icon: Globe2, title: ar ? 'عربي أولًا' : 'Arabic first', body: ar ? 'RTL وتجربة عربية أصيلة، مع دعم كامل للإنجليزية.' : 'RTL and an authentic Arabic experience, with full English support.' },
  ];

  const modules = [
    { icon: CalendarCheck2, title: ar ? 'المواعيد والحجز' : 'Appointments & booking', body: ar ? 'دليل أطباء، مواعيد، تأكيد، وإلغاء وفق سياسة المؤسسة.' : 'Doctor directory, slots, confirmation, and cancellation per organization policy.' },
    { icon: FileHeart, title: ar ? 'السجل الطبي' : 'Health record', body: ar ? 'زيارات ووصفات ونتائج، ضمن صلاحية المؤسسة والموافقة.' : 'Visits, prescriptions, and results, within organization authorization and consent.' },
    { icon: Lock, title: ar ? 'الموافقات' : 'Consent', body: ar ? 'نطاق ومدة محددان، وإمكانية السحب في أي وقت.' : 'Defined scope and duration, revocable at any time.' },
    { icon: Building2, title: ar ? 'لوحة المؤسسة' : 'Organization console', body: ar ? 'فروع، أطباء، خدمات، فواتير، ومدفوعات يدوية.' : 'Branches, doctors, services, invoices, and manual payments.' },
  ];

  return (
    <>
      <PageHero
        locale={locale}
        eyebrow={ar ? 'عن نبض' : 'About NABD'}
        title={
          ar ? (
            <>
              طبقة الثقة الرقمية
              <span className="text-blue-600"> التي تربط الرعاية.</span>
            </>
          ) : (
            <>
              The digital trust layer
              <span className="text-blue-600"> connecting care.</span>
            </>
          )
        }
        description={
          ar
            ? 'نبض ليس مجرد نظام حجوزات. إنه أساس مشترك للمرضى والأطباء والمؤسسات: هوية موحدة، سجل طبي، موافقات، وأدوار صلاحيات — دون أن تفقد أي مؤسسة سيادتها على بياناتها.'
            : 'NABD is not just a booking system. It is a shared foundation for patients, doctors, and organizations: unified identity, medical records, consent, and role-based access — without any organization losing sovereignty over its data.'
        }
      >
        <div className="mt-6 flex flex-wrap gap-2">
          <Link href="/services#organization" className="group inline-flex h-11 items-center gap-2 rounded-full bg-navy-950 px-5 text-sm font-bold text-white transition hover:bg-blue-700">
            {ar ? 'انضم كمؤسسة' : 'Join as an organization'}
            <Arrow className="h-4 w-4 transition-transform group-hover:-translate-x-0.5 rtl:group-hover:translate-x-0.5" />
          </Link>
          <Link href="/services#doctor" className="inline-flex h-11 items-center rounded-full border border-navy-200 bg-white px-5 text-sm font-bold text-navy-900 transition hover:border-blue-300 hover:bg-blue-50">
            {ar ? 'انضم كطبيب' : 'Join as a doctor'}
          </Link>
        </div>
      </PageHero>

      <section className="mx-auto max-w-[1320px] px-6 py-16 sm:py-20">
        <div className="grid gap-10 lg:grid-cols-[0.85fr_1.15fr] lg:gap-16">
          <div>
            <p className="eyebrow">{ar ? 'مبادئنا' : 'Our principles'}</p>
            <h2 className="display-xl title-gradient mt-3 text-3xl sm:text-4xl lg:text-5xl">
              {ar ? 'قرارات تصميم لا نتنازل عنها.' : 'Design decisions we do not compromise.'}
            </h2>
            <p className="mt-4 max-w-md text-sm leading-8 text-slate-500">
              {ar
                ? 'كل ميزة تمر عبر سؤال واحد: هل تحمي المريض وتُبقي القرار بيده؟ إن لم تفعل، لا نطلقها.'
                : 'Every feature passes one question: does it protect the patient and keep the decision with them? If not, we do not ship it.'}
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {principles.map((item) => (
              <article key={item.title} className="rounded-[22px] border border-line bg-white p-5 shadow-card">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                  <item.icon className="h-5 w-5" />
                </span>
                <h3 className="mt-3.5 text-sm font-bold text-navy-950">{item.title}</h3>
                <p className="mt-1.5 text-[11px] leading-6 text-slate-500">{item.body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="py-16 sm:py-20">
        <div className="mx-auto max-w-[1320px] px-6">
          <div className="max-w-2xl">
            <p className="eyebrow">{ar ? 'ما بنيناه' : 'What we built'}</p>
            <h2 className="display-xl title-gradient mt-3 text-3xl sm:text-4xl">
              {ar ? 'أساس مشترك، لا نظام حجوزات فقط.' : 'Shared foundations, not just booking.'}
            </h2>
            <p className="mt-3 text-sm leading-7 text-slate-500">
              {ar
                ? 'الوحدات الأساسية موجودة في هذه النسخة. بعض القدرات ما زالت قيد التطوير، ونوضحها بدلًا من الادعاء بها.'
                : 'Core modules exist in this build. Some capabilities are still in progress, and we disclose them rather than claim them.'}
            </p>
          </div>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {modules.map((module) => (
              <article key={module.title} className="rounded-[22px] border border-line bg-sand-50/50 p-5 transition hover:border-blue-200 hover:bg-white hover:shadow-card">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-blue-600 shadow-sm ring-1 ring-line">
                  <module.icon className="h-5 w-5" />
                </span>
                <h3 className="mt-4 text-sm font-bold text-navy-950">{module.title}</h3>
                <p className="mt-1.5 text-[11px] leading-6 text-slate-500">{module.body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[1320px] px-6 py-16 sm:py-20">
        <div className="grid gap-8 lg:grid-cols-[1fr_0.9fr] lg:gap-14">
          <div>
            <p className="eyebrow">{ar ? 'الشفافية' : 'Transparency'}</p>
            <h2 className="display-xl title-gradient mt-3 text-3xl sm:text-4xl">
              {ar ? 'ما لا ندّعي أننا نفعله.' : 'What we do not claim to do.'}
            </h2>
            <ul className="mt-6 grid gap-3">
              {[
                ar ? 'لا نشخّص ولا نصف دواءً تلقائيًا. القرار السريري يبقى للطبيب المرخّص.' : 'We do not diagnose or prescribe automatically. Clinical decisions stay with a licensed clinician.',
                ar ? 'الذكاء الاصطناعي غير مفعّل في الإنتاج، ويفشل مغلقًا عند عدم التهيئة.' : 'AI is not enabled in production and fails closed when unconfigured.',
                ar ? 'لا توجد بوابة دفع إلكتروني. الفواتير والمدفوعات تُدار يدويًا.' : 'There is no online payment gateway. Invoices and payments are handled manually.',
                ar ? 'فحص التفاعلات الدوائية الحالي قواعد أولية محدودة، وليس قاعدة بيانات مرخّصة.' : 'The current drug interaction check is a limited starter rule set, not a licensed database.',
                ar ? 'لا نعرض ملفات أطباء أو مؤسسات وهمية: الصفحات العامة تعرض فقط أطباء موثقي الترخيص مرتبطين بفروع نشطة لمؤسسات معتمدة ومنشورة، دون تقييمات أو أرقام مُختلقة.' : 'We do not show fabricated doctor or organization profiles: public pages list only licence-verified doctors affiliated with active branches of approved, published organizations, with no invented reviews or metrics.',
              ].map((item) => (
                <li key={item} className="flex items-start gap-2.5 rounded-2xl border border-line bg-white p-4 text-[11px] leading-6 text-slate-600">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                  {item}
                </li>
              ))}
            </ul>
          </div>

          <aside className="relative overflow-hidden rounded-[28px] border border-line/80 bg-white/80 p-7 shadow-card backdrop-blur sm:p-9 lg:self-start">
            <div className="pointer-events-none absolute -end-16 -top-16 h-56 w-56 rounded-full bg-blue-200/45 blur-[70px] animate-aurora" aria-hidden />
            <div className="relative">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 ring-1 ring-blue-100">
                <ShieldCheck className="h-5 w-5" />
              </span>
              <h2 className="title-gradient mt-5 text-2xl font-semibold">{ar ? 'التزامنا' : 'Our commitment'}</h2>
              <ul className="mt-4 grid gap-2.5">
                {[
                  ar ? 'لا نبيع بيانات المرضى. أبدًا.' : 'We never sell patient data. Ever.',
                  ar ? 'لا نفعّل تكاملًا خارجيًا قبل مراجعة أمنية.' : 'No external integration is enabled before a security review.',
                  ar ? 'لا نصنع أرقامًا أو تقييمات وهمية.' : 'We do not fabricate numbers or reviews.',
                  ar ? 'نُظهر حالة المنصة وحدودها بوضوح.' : 'We are transparent about platform status and limits.',
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2 text-[11px] leading-6 text-slate-600">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                    {item}
                  </li>
                ))}
              </ul>
              <Link href="/services#organization" className="group mt-6 inline-flex h-11 items-center gap-2 rounded-full bg-navy-950 px-5 text-sm font-bold text-white shadow-sm transition hover:bg-blue-700">
                {ar ? 'انضم إلى النبض' : 'Join the pulse'}
                <Arrow className="h-4 w-4 transition-transform group-hover:-translate-x-0.5 rtl:group-hover:translate-x-0.5" />
              </Link>
            </div>
          </aside>
        </div>
      </section>
    </>
  );
}
