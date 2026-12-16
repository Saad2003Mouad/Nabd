import Link from 'next/link';
import { ArrowLeft, ArrowRight, HeartPulse, MapPin, ShieldAlert } from 'lucide-react';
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
        { href: '/articles', label: locale === 'ar' ? 'مقالات صحية' : 'Health articles' },
        { href: '/patient/book', label: locale === 'ar' ? 'حجز موعد' : 'Book appointment' },
      ],
    },
    {
      title: locale === 'ar' ? 'المنصة' : 'Platform',
      links: [
        { href: '/for-organizations', label: t.nav.forOrganizations },
        { href: '/for-doctors', label: t.nav.forDoctors },
        { href: '/download', label: locale === 'ar' ? 'تحميل تطبيق نبض' : 'Download the NABD app' },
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
    <footer className="relative isolate overflow-hidden bg-[#04121f] text-white">
      <div className="pointer-events-none absolute inset-0 animate-aurora bg-[radial-gradient(900px_520px_at_18%_-10%,rgba(15,155,224,0.18),transparent_60%),radial-gradient(760px_480px_at_92%_8%,rgba(217,31,53,0.1),transparent_62%)]" aria-hidden />

      {/* The pulse that closes every page. */}
      <svg
        className="relative block h-10 w-full text-blue-400/40"
        viewBox="0 0 1440 40"
        fill="none"
        preserveAspectRatio="none"
        aria-hidden
      >
        <path d="M0 22h300l14-2 10 12 12-28 12 22 8-4h416l16-2 10 10 12-24 12 18 8-2h608" stroke="currentColor" strokeWidth="1.2" />
        <path d="M0 22h300l14-2 10 12 12-28 12 22 8-4h416l16-2 10 10 12-24 12 18 8-2h608" stroke="#d91f35" strokeOpacity="0.35" strokeWidth="1.2" className="ecg-line" />
      </svg>

      <div className="relative mx-auto max-w-[1360px] px-6">
        <div className="grid gap-8 border-b border-white/10 py-12 lg:grid-cols-[1.15fr_0.85fr] lg:items-center">
          <div>
            <p className="eyebrow !text-blue-300">{locale === 'ar' ? 'نبضك يبدأ من هنا' : 'Your pulse starts here'}</p>
            <h2 className="display-xl title-gradient-light mt-3 max-w-xl text-[clamp(2rem,4vw,3.4rem)]">
              {locale === 'ar' ? 'رعاية أوضح. حياة أهدأ.' : 'Clearer care. Calmer life.'}
            </h2>
            <p className="mt-3 max-w-lg text-[13px] leading-7 text-blue-100/60">
              {locale === 'ar'
                ? 'احجز موعدك، تابع سجلك، وشارك بياناتك بموافقتك — من الويب أو من تطبيق نبض.'
                : 'Book your visit, follow your record, and share data on your terms — on the web or in the NABD app.'}
            </p>
          </div>
          <div className="flex flex-wrap gap-2 lg:justify-end">
            <Link
              href="/patient/book"
              className="group inline-flex h-12 items-center gap-2 rounded-full bg-white px-5 text-sm font-bold text-navy-900 shadow-[0_18px_50px_-24px_rgba(255,255,255,0.6)] transition hover:bg-blue-50"
            >
              {locale === 'ar' ? 'احجز موعدك' : 'Book your visit'}
              <Arrow className="h-4 w-4 transition-transform duration-200 group-hover:-translate-x-0.5 rtl:group-hover:translate-x-0.5" />
            </Link>
            <Link
              href="/join"
              className="inline-flex h-12 items-center rounded-full border border-white/15 bg-white/[0.04] px-5 text-sm font-bold text-white backdrop-blur transition hover:border-white/30 hover:bg-white/10"
            >
              {locale === 'ar' ? 'أنشئ حسابك' : 'Create an account'}
            </Link>
          </div>
        </div>

        <div className="grid gap-10 py-12 lg:grid-cols-[1.5fr_repeat(3,1fr)]">
          <div>
            <Logo inverted size={42} />
            <p className="mt-5 max-w-sm text-[13px] leading-7 text-blue-100/60">
              {locale === 'ar'
                ? 'نبض منصة صحية رقمية تساعد المرضى ومقدمي الرعاية والمؤسسات على إدارة رحلة الرعاية بوضوح وخصوصية.'
                : 'NABD is a digital health platform that helps patients, care teams, and organizations manage care with clarity and privacy.'}
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-3 text-[11px] text-blue-100/55">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5">
                <MapPin className="h-3.5 w-3.5 text-blue-300" />
                {locale === 'ar' ? 'صنعاء · اليمن' : 'Sana’a · Yemen'}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5">
                <HeartPulse className="h-3.5 w-3.5 text-red-400" />
                {locale === 'ar' ? 'عربي أولًا' : 'Arabic-first'}
              </span>
            </div>
          </div>

          {columns.map((column) => (
            <div key={column.title}>
              <h3 className="text-[10px] font-bold uppercase tracking-[0.18em] text-blue-200/75 rtl:tracking-normal">{column.title}</h3>
              <ul className="mt-4 grid gap-3">
                {column.links.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} className="link-sweep text-[13px] text-blue-100/60 transition hover:text-white">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="relative mb-6 flex items-start gap-3 rounded-2xl border border-amber-300/15 bg-amber-300/[0.06] px-4 py-3 text-[10.5px] leading-6 text-amber-100/70">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-300/80" />
          <p>
            {locale === 'ar'
              ? 'نبض منصة رقمية لتنظيم الرعاية، وليست بديلًا عن الطبيب المختص أو خدمات الطوارئ. في الحالات الطارئة، اتصل بخدمات الطوارئ المحلية فورًا.'
              : 'NABD is a digital platform for organizing care. It is not a substitute for a licensed clinician or emergency services. In an emergency, contact local emergency services immediately.'}
          </p>
        </div>

        <div className="relative select-none overflow-hidden" aria-hidden>
          <p className="font-latin text-[20vw] font-semibold leading-[0.68] tracking-[0.06em] text-white/[0.035] sm:text-[15vw] lg:text-[12.5rem]">
            NABD
          </p>
        </div>

        <div className="relative flex flex-col items-start justify-between gap-4 border-t border-white/10 py-5 text-[10px] text-blue-100/45 sm:flex-row sm:items-center">
          <p>© {year} NABD | نَبْض. {locale === 'ar' ? 'جميع الحقوق محفوظة.' : 'All rights reserved.'}</p>
          <div className="flex flex-wrap items-center gap-4">
            <LocaleSwitcher locale={locale} inverted />
            <span className="hidden h-3 w-px bg-white/15 sm:block" aria-hidden />
            <span className="font-latin tracking-[0.18em]">DIGITAL CARE · ONE PULSE</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
