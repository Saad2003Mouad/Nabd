import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, Baby, Brain, HeartPulse, Activity, Sparkles, Stethoscope, Eye, Bone, Ear, Smile, Syringe } from 'lucide-react';
import { getLocale } from '@/lib/i18n';
import { demoSpecialties } from '@/lib/demo-data';

export const metadata: Metadata = { title: 'التخصصات' };

const icons = [Stethoscope, HeartPulse, Baby, Activity, Sparkles, Brain, HeartPulse, Activity, Eye, Bone, Ear, Smile, Syringe];

export default async function SpecialtiesPage() {
  const locale = await getLocale();
  const Arrow = locale === 'ar' ? ArrowLeft : ArrowRight;

  return (
    <>
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-6 py-12">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-blue-600 rtl:tracking-normal">{locale === 'ar' ? 'التخصصات الطبية' : 'Medical specialties'}</p>
          <h1 className="mt-2 text-3xl font-extrabold text-navy-900">{locale === 'ar' ? 'كل تخصص… في مكان واحد' : 'Every specialty, one place'}</h1>
          <p className="mt-2 max-w-2xl text-sm leading-7 text-slate-500">
            {locale === 'ar'
              ? 'اختر التخصص للوصول إلى أطباء معتمدين، خدمات واضحة، وأقرب مواعيد متاحة في مؤسسات موثوقة.'
              : 'Choose a specialty to reach verified doctors, clear services, and the nearest available appointments at trusted organizations.'}
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-6 py-10">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {demoSpecialties.concat([
            { name: 'طب العيون', nameEn: 'Ophthalmology', count: 9, key: 'eye' },
            { name: 'العظام', nameEn: 'Orthopedics', count: 8, key: 'bone' },
            { name: 'الأنف والأذن', nameEn: 'ENT', count: 7, key: 'ent' },
            { name: 'الأسنان', nameEn: 'Dentistry', count: 15, key: 'dental' },
          ]).map((specialty, index) => {
            const Icon = icons[index % icons.length];
            return (
              <Link
                key={specialty.key}
                href={`/doctors?q=${encodeURIComponent(specialty.name)}`}
                className="group flex items-start gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md"
              >
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 transition group-hover:bg-navy-800 group-hover:text-white">
                  <Icon className="h-6 w-6" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-sm font-bold text-navy-900">{locale === 'ar' ? specialty.name : specialty.nameEn}</h2>
                    <Arrow className="h-3.5 w-3.5 text-slate-300 transition group-hover:text-blue-500" />
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500">
                    {specialty.count} {locale === 'ar' ? 'طبيبًا معتمدًا' : 'verified doctors'}
                  </p>
                  <p className="mt-2 text-[10px] leading-5 text-slate-400">
                    {locale === 'ar' ? 'استشارات حضورية وعن بُعد · متابعة مستمرة' : 'In-person and video visits · continuous follow-up'}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>

        <div className="mt-10 rounded-2xl border border-blue-200 bg-blue-50/60 p-6 text-center">
          <h2 className="text-base font-bold text-navy-900">{locale === 'ar' ? 'لم تجد تخصصك؟' : 'Can’t find your specialty?'}</h2>
          <p className="mx-auto mt-1 max-w-lg text-xs leading-6 text-slate-500">
            {locale === 'ar' ? 'أرسل لنا طلبك وسنساعدك في الوصول إلى الطبيب المناسب.' : 'Send us a request and we will help you find the right doctor.'}
          </p>
          <Link href="/contact" className="mt-4 inline-flex h-10 items-center rounded-xl bg-navy-800 px-4 text-xs font-bold text-white">
            {locale === 'ar' ? 'تواصل معنا' : 'Contact us'}
          </Link>
        </div>
      </section>
    </>
  );
}
