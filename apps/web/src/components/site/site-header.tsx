import Link from 'next/link';
import { ArrowLeft, ArrowRight, UserRound } from 'lucide-react';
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
    { href: '/doctors', label: t.nav.doctors },
    { href: '/specialties', label: t.nav.specialties },
    { href: '/organizations', label: t.nav.organizations },
    { href: '/for-organizations', label: t.nav.forOrganizations },
    { href: '/for-doctors', label: t.nav.forDoctors },
    { href: '/download', label: locale === 'ar' ? 'تطبيق نبض' : 'NABD app' },
    { href: '/about', label: t.nav.about },
  ];

  return (
    <header className="sticky top-0 z-50 bg-[#04121f]/92 text-white shadow-[0_1px_0_rgba(255,255,255,0.06),0_18px_50px_-30px_rgba(2,10,18,0.8)] backdrop-blur-2xl supports-[backdrop-filter]:bg-[#04121f]/82">
      <div className="pointer-events-none absolute inset-x-0 -top-24 h-40 bg-[radial-gradient(60%_100%_at_50%_100%,rgba(15,155,224,0.22),transparent_70%)]" aria-hidden />
      <div className="relative mx-auto flex h-[72px] max-w-[1360px] items-center justify-between gap-3 px-4 sm:px-6">
        <Logo inverted size={locale === 'ar' ? 36 : 34} className="-ms-1" />

        <SiteNav links={links} inverted />

        <div className="hidden items-center gap-2 xl:flex">
          <LocaleSwitcher locale={locale} inverted />
          <span className="mx-0.5 h-5 w-px bg-white/10" aria-hidden />
          <Link
            href="/login"
            className="inline-flex h-10 items-center gap-1.5 rounded-full px-3 text-[12.5px] font-semibold text-blue-100/75 transition hover:bg-white/8 hover:text-white"
          >
            <UserRound className="h-3.5 w-3.5 opacity-70" />
            {t.nav.login}
          </Link>
          <Link
            href="/join"
            className="group btn-shine inline-flex h-10 items-center gap-1.5 rounded-full bg-white px-4 text-[12.5px] font-bold text-navy-950 shadow-[0_10px_28px_-14px_rgba(255,255,255,0.55)] ring-1 ring-white/60 transition hover:bg-blue-50"
          >
            {locale === 'ar' ? 'إنشاء حساب' : 'Create account'}
            <Arrow className="h-3.5 w-3.5 text-red-600 transition-transform duration-200 group-hover:-translate-x-0.5 rtl:group-hover:translate-x-0.5" />
          </Link>
        </div>

        <div className="flex items-center gap-2 xl:hidden">
          <LocaleSwitcher locale={locale} inverted />
          <MobileMenu links={links} loginLabel={t.nav.login} locale={locale} />
        </div>

        <ScrollProgress />
      </div>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-[linear-gradient(90deg,transparent,rgba(53,183,244,0.45),rgba(217,31,53,0.35),transparent)]" aria-hidden />
    </header>
  );
}
