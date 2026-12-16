import Link from 'next/link';
import { ArrowLeft, ArrowRight, Search } from 'lucide-react';
import { getDictionary, getLocale } from '@/lib/i18n';
import { Logo } from '@/components/brand/logo';
import { LocaleSwitcher } from './locale-switcher';
import { MobileMenu } from './mobile-menu';
import { SiteNav } from './site-nav';
import { ScrollProgress } from './scroll-progress';

export async function SiteHeader() {
  const locale = await getLocale();
  const t = getDictionary(locale);
  const Arrow = locale === 'ar' ? ArrowLeft : ArrowRight;

  const links = [
    { href: '/organizations', label: t.nav.organizations },
    { href: '/doctors', label: t.nav.doctors },
    { href: '/specialties', label: t.nav.specialties },
    { href: '/articles', label: locale === 'ar' ? 'مقالات صحية' : 'Health articles' },
    { href: '/for-organizations', label: t.nav.forOrganizations },
    { href: '/for-doctors', label: t.nav.forDoctors },
    { href: '/download', label: locale === 'ar' ? 'تطبيق نبض' : 'NABD app' },
    { href: '/about', label: t.nav.about },
  ];

  return (
    <header className="sticky top-0 z-50 border-b border-white/10 bg-[#061923]/85 text-white backdrop-blur-xl supports-[backdrop-filter]:bg-[#061923]/70">
      <div className="relative mx-auto flex h-[72px] max-w-[1320px] items-center justify-between gap-4 px-4 sm:px-6">
        <Logo inverted />

        <SiteNav links={links} inverted />

        <div className="hidden items-center gap-2 xl:flex">
          <LocaleSwitcher locale={locale} inverted />
          <form action="/doctors" className="relative hidden xl:block">
            <Search className="pointer-events-none absolute start-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-blue-100/35" />
            <input
              name="q"
              placeholder={locale === 'ar' ? 'ابحث عن طبيب…' : 'Find a doctor…'}
              className="h-9 w-44 rounded-full border border-white/10 bg-white/[0.06] ps-9 pe-3 text-[11px] text-white outline-none transition placeholder:text-blue-100/30 focus:w-52 focus:border-blue-300/40 focus:bg-white/10 focus:ring-4 focus:ring-blue-400/10"
            />
          </form>
          <Link
            href="/login"
            className="rounded-full px-3.5 py-2 text-[13px] font-semibold text-blue-100/75 transition hover:bg-white/10 hover:text-white"
          >
            {t.nav.login}
          </Link>
          <Link
            href="/join"
            className="group btn-shine inline-flex h-10 items-center gap-1.5 rounded-full bg-white px-4 text-[13px] font-bold text-navy-900 shadow-sm transition hover:bg-blue-50"
          >
            {locale === 'ar' ? 'ابدأ الآن' : 'Get started'}
            <Arrow className="h-3.5 w-3.5 transition-transform duration-200 group-hover:-translate-x-0.5 rtl:group-hover:translate-x-0.5" />
          </Link>
        </div>

        <div className="flex items-center gap-2 xl:hidden">
          <LocaleSwitcher locale={locale} inverted />
          <MobileMenu links={links} loginLabel={t.nav.login} joinLabel={t.nav.join} locale={locale} />
        </div>

        <ScrollProgress />
      </div>
    </header>
  );
}
