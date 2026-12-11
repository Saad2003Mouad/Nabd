import Link from 'next/link';
import { ArrowLeft, ArrowRight, MapPin, ShieldCheck } from 'lucide-react';
import { getDictionary, getLocale } from '@/lib/i18n';
import { Logo } from '@/components/brand/logo';
import { LocaleSwitcher } from './locale-switcher';

export async function SiteFooter() {
  const locale = await getLocale();
  const t = getDictionary(locale);
  const year = new Date().getFullYear();
  const Arrow = locale === 'ar' ? ArrowLeft : ArrowRight;

  const columns = [
    {
      title: locale === 'ar' ? 'الرعاية' : 'Care',
      links: [
        { href: '/organizations', label: t.nav.organizations },
        { href: '/doctors', label: t.nav.doctors },
        { href: '/specialties', label: t.nav.specialties },
        { href: '/patient/book', label: locale === 'ar' ? 'حجز موعد' : 'Book appointment' },
      ],
    },
    {
      title: locale === 'ar' ? 'المنصة' : 'Platform',
      links: [
        { href: '/for-organizations', label: t.nav.forOrganizations },
        { href: '/for-doctors', label: t.nav.forDoctors },
        { href: '/about', label: t.nav.about },
        { href: '/login', label: t.nav.login },
      ],
    },
    {
      title: locale === 'ar' ? 'الثقة والأمان' : 'Trust & safety',
      links: [
        { href: '/legal/privacy', label: locale === 'ar' ? 'سياسة الخصوصية' : 'Privacy policy' },
        { href: '/legal/terms', label: locale === 'ar' ? 'شروط الاستخدام' : 'Terms of use' },
        { href: '/legal/patient-rights', label: locale === 'ar' ? 'حقوق المريض' : 'Patient rights' },
        { href: '/status', label: locale === 'ar' ? 'حالة المنصة' : 'Platform status' },
      ],
    },
  ];

  return (
    <footer className="relative overflow-hidden bg-navy-900 text-white">
      <div className="nabd-grid-dark pointer-events-none absolute inset-0 opacity-60" aria-hidden />
      <div className="pointer-events-none absolute -left-32 top-0 h-96 w-96 rounded-full bg-blue-500/15 blur-3xl" aria-hidden />
      <div className="pointer-events-none absolute -right-24 bottom-0 h-80 w-80 rounded-full bg-red-400/10 blur-3xl" aria-hidden />

      <div className="relative mx-auto max-w-[1320px] px-6 pt-14">
        <div className="flex flex-col gap-8 border-b border-white/10 pb-12 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="eyebrow !text-blue-200">{locale === 'ar' ? 'نبضك يبدأ من هنا' : 'Your pulse starts here'}</p>
            <h2 className="display-xl mt-3 max-w-xl text-4xl text-white sm:text-5xl">
              {locale === 'ar' ? 'رعاية أوضح. حياة أهدأ.' : 'Clearer care. Calmer life.'}
            </h2>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/patient/book"
              className="group inline-flex h-12 items-center gap-2 rounded-full bg-white px-5 text-sm font-bold text-navy-900 transition hover:bg-blue-50"
            >
              {locale === 'ar' ? 'احجز موعدك' : 'Book your visit'}
              <Arrow className="h-4 w-4 transition-transform duration-200 group-hover:-translate-x-0.5 rtl:group-hover:translate-x-0.5" />
            </Link>
            <Link
              href="/join"
              className="inline-flex h-12 items-center rounded-full border border-white/20 px-5 text-sm font-bold text-white transition hover:bg-white/10"
            >
              {locale === 'ar' ? 'أنشئ حسابك' : 'Create an account'}
            </Link>
          </div>
        </div>

        <div className="grid gap-10 py-12 lg:grid-cols-[1.5fr_repeat(3,1fr)]">
          <div>
            <Logo inverted />
            <p className="mt-5 max-w-sm text-[13px] leading-7 text-blue-100/70">
              {locale === 'ar'
                ? 'نبض منصة صحية رقمية عالمية تربط المرضى بالأطباء والمؤسسات الصحية، مع سجل طبي موحد وخصوصية محمية بالتصميم.'
                : 'NABD is a global digital health platform connecting patients with doctors and organizations, built around a unified record and privacy by design.'}
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-3 text-[11px] text-blue-100/60">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-blue-300" />
                {locale === 'ar' ? 'صنعاء · اليمن — منصة عالمية' : 'Sana’a · Yemen — global platform'}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 px-2.5 py-1">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-300" />
                {locale === 'ar' ? 'نسخة تجريبية للعرض' : 'Demo build'}
              </span>
            </div>
          </div>

          {columns.map((column) => (
            <div key={column.title}>
              <h3 className="text-[10px] font-bold uppercase tracking-[0.18em] text-blue-200/80 rtl:tracking-normal">{column.title}</h3>
              <ul className="mt-4 grid gap-3">
                {column.links.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} className="text-[13px] text-blue-100/70 transition hover:text-white">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="relative mt-2 select-none overflow-hidden" aria-hidden>
          <p className="font-latin text-[19vw] font-semibold leading-[0.72] tracking-[0.08em] text-white/[0.05] sm:text-[15vw] lg:text-[13rem]">
            NABD
          </p>
        </div>

        <div className="relative flex flex-col items-start justify-between gap-4 border-t border-white/10 py-5 text-[10px] text-blue-100/50 sm:flex-row sm:items-center">
          <p>© {year} NABD | نَبْض. {locale === 'ar' ? 'جميع الحقوق محفوظة.' : 'All rights reserved.'}</p>
          <div className="flex flex-wrap items-center gap-4">
            <p className="flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
              {locale === 'ar' ? 'بيانات عرض وهمية — لا تُستخدم بيانات مرضى حقيقية' : 'Fictional demo data — no real patient data'}
            </p>
            <LocaleSwitcher locale={locale} inverted />
          </div>
        </div>
      </div>
    </footer>
  );
}
