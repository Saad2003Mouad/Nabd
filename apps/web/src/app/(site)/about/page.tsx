import type { Metadata } from 'next';
import Link from 'next/link';
import { HeartPulse, ShieldCheck, Globe2, Users, Building2, Lock, ArrowLeft, ArrowRight, CheckCircle2 } from 'lucide-react';
import { getLocale } from '@/lib/i18n';

export const metadata: Metadata = { title: 'عن نبض' };

export default async function AboutPage() {
  const locale = await getLocale();
  const Arrow = locale === 'ar' ? ArrowLeft : ArrowRight;

  return (
    <>
      <section className="relative overflow-hidden border-b border-slate-200 bg-white">
        <div className="absolute inset-0 nabd-dots opacity-50" aria-hidden />
        <div className="relative mx-auto max-w-7xl px-6 py-16">
          <span className="inline-flex items-center gap-2 rounded-full bg-blue-50 px-3 py-1.5 text-[10px] font-bold text-blue-700 ring-1 ring-blue-100">
            <HeartPulse className="h-3.5 w-3.5" /> {locale === 'ar' ? 'عن نبض' : 'About NABD'}
          </span>
          <h1 className="mt-5 max-w-3xl text-balance text-3xl font-extrabold leading-tight text-navy-900 sm:text-4xl">
            {locale === 'ar'
              ? 'نبني طبقة الثقة الرقمية التي تربط كل أطراف الرعاية الصحية.'
              : 'Building the digital trust layer that connects every side of healthcare.'}
          </h1>
          <p className="mt-4 max-w-2xl text-sm leading-8 text-slate-500">
            {locale === 'ar'
              ? 'نبض ليس مجرد نظام حجوزات. إنه أساس مشترك للمرضى والأطباء والمؤسسات: هوية موحدة، سجل طبي، موافقات، وأدوار صلاحيات — دون أن تفقد أي مؤسسة سيادتها على بياناتها.'
              : 'NABD is not just a booking system. It is a shared foundation for patients, doctors, and organizations: unified identity, medical records, consent, and role-based access — without any organization losing sovereignty over its data.'}
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-6 py-14">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { icon: Users, value: '18k+', label: locale === 'ar' ? 'مستخدم نشط' : 'Active users' },
            { icon: Building2, value: '48', label: locale === 'ar' ? 'مؤسسة صحية' : 'Organizations' },
            { icon: Globe2, value: '2', label: locale === 'ar' ? 'لغتان: عربي وإنجليزي' : 'Languages: Arabic & English' },
            { icon: ShieldCheck, value: '100%', label: locale === 'ar' ? 'عزل بيانات بين المؤسسات' : 'Tenant data isolation' },
          ].map((stat) => (
            <div key={stat.label} className="rounded-2xl border border-slate-200 bg-white p-5">
              <stat.icon className="h-5 w-5 text-blue-500" />
              <p className="mt-3 text-2xl font-extrabold text-navy-900">{stat.value}</p>
              <p className="mt-0.5 text-[11px] text-slate-500">{stat.label}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="border-y border-slate-200 bg-white py-14">
        <div className="mx-auto grid max-w-7xl gap-10 px-6 lg:grid-cols-2">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-blue-600 rtl:tracking-normal">{locale === 'ar' ? 'مبادئنا' : 'Our principles'}</p>
            <h2 className="mt-2 text-2xl font-extrabold text-navy-900">{locale === 'ar' ? 'قرارات تصميم لا نتنازل عنها' : 'Design decisions we do not compromise'}</h2>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {[
              { icon: Lock, title: locale === 'ar' ? 'الخصوصية أولًا' : 'Privacy first', body: locale === 'ar' ? 'الوصول بالسجل يتطلب موافقة نشطة، وكل فتح سجل يُدوَّن.' : 'Record access requires active consent, and every open is logged.' },
              { icon: ShieldCheck, title: locale === 'ar' ? 'عزل صارم' : 'Strict isolation', body: locale === 'ar' ? 'كل استعلام محصور بمؤسسة واحدة، والصلاحيات تُفحص في الخادم.' : 'Every query is scoped to one organization, and permissions are checked server-side.' },
              { icon: Users, title: locale === 'ar' ? 'هوية عالمية' : 'Global identity', body: locale === 'ar' ? 'مريض واحد، طبيب واحد، وملفات محلية منفصلة لكل مؤسسة.' : 'One patient, one doctor, and separate local records per organization.' },
              { icon: Globe2, title: locale === 'ar' ? 'عربي أولًا' : 'Arabic first', body: locale === 'ar' ? 'RTL وتجربة عربية أصيلة، مع دعم كامل للإنجليزية.' : 'RTL and an authentic Arabic experience, with full English support.' },
            ].map((item) => (
              <div key={item.title} className="rounded-2xl bg-slate-50 p-4">
                <item.icon className="h-5 w-5 text-blue-600" />
                <h3 className="mt-2 text-xs font-bold text-navy-900">{item.title}</h3>
                <p className="mt-1 text-[11px] leading-6 text-slate-500">{item.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-6 py-14">
        <div className="grid gap-10 lg:grid-cols-2">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-blue-600 rtl:tracking-normal">{locale === 'ar' ? 'الرحلة' : 'The journey'}</p>
            <h2 className="mt-2 text-2xl font-extrabold text-navy-900">{locale === 'ar' ? 'من فكرة إلى منصة' : 'From an idea to a platform'}</h2>
            <div className="mt-6 space-y-5">
              {[
                { year: '2024', title: locale === 'ar' ? 'الانطلاقة' : 'The start', body: locale === 'ar' ? 'دراسة احتياجات العيادات اليمنية وعمل ميداني مع أطباء ومديري مؤسسات.' : 'Researching Yemeni clinic needs with doctors and organization managers.' },
                { year: '2025', title: locale === 'ar' ? 'تجربة أولى' : 'First pilot', body: locale === 'ar' ? 'تشغيل تجريبي لنظام المواعيد والطابور في عيادة واحدة.' : 'Piloting appointments and queue management in a single clinic.' },
                { year: '2026', title: locale === 'ar' ? 'نبض الجديد' : 'NABD reborn', body: locale === 'ar' ? 'إعادة بناء كاملة متعددة المؤسسات: هوية موحدة، موافقات، وسجل طبي.' : 'A full multi-tenant rebuild: unified identity, consent, and medical records.' },
              ].map((item) => (
                <div key={item.year} className="flex gap-4">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-navy-800 text-[11px] font-extrabold text-white">{item.year}</span>
                  <div>
                    <h3 className="text-sm font-bold text-navy-900">{item.title}</h3>
                    <p className="mt-1 text-xs leading-6 text-slate-500">{item.body}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="rounded-3xl border border-slate-200 bg-gradient-to-br from-blue-50 to-white p-8">
            <h2 className="text-lg font-extrabold text-navy-900">{locale === 'ar' ? 'التزامنا' : 'Our commitment'}</h2>
            <ul className="mt-4 grid gap-3">
              {[
                locale === 'ar' ? 'لا نبيع بيانات المرضى. أبدًا.' : 'We never sell patient data. Ever.',
                locale === 'ar' ? 'لا نفعّل تكاملًا خارجيًا قبل مراجعة أمنية.' : 'No external integration is enabled before a security review.',
                locale === 'ar' ? 'لا نصنع أرقامًا أو تقييمات وهمية.' : 'We do not fabricate numbers or reviews.',
                locale === 'ar' ? 'نُظهر حالة المنصة وحدودها بوضوح.' : 'We are transparent about platform status and limits.',
              ].map((item) => (
                <li key={item} className="flex items-start gap-2 text-xs leading-6 text-slate-600">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" /> {item}
                </li>
              ))}
            </ul>
            <Link href="/for-organizations" className="mt-6 inline-flex h-11 items-center gap-2 rounded-xl bg-navy-800 px-5 text-sm font-bold text-white">
              {locale === 'ar' ? 'انضم إلى النبض' : 'Join the pulse'} <Arrow className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
