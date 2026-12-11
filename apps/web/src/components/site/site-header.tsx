import Link from 'next/link';
import { Search, ShieldCheck } from 'lucide-react';
import { getDictionary, getLocale } from '@/lib/i18n';
import { Logo } from '@/components/brand/logo';
import { LocaleSwitcher } from './locale-switcher';
import { MobileMenu } from './mobile-menu';

export async function SiteHeader() {
  const locale = await getLocale();
  const t = getDictionary(locale);

  const links = [
    { href: '/organizations', label: t.nav.organizations },
    { href: '/doctors', label: t.nav.doctors },
    { href: '/specialties', label: t.nav.specialties },
    { href: '/for-organizations', label: t.nav.forOrganizations },
    { href: '/for-doctors', label: t.nav.forDoctors },
    { href: '/about', label: t.nav.about },
  ];

  return (
    <header className="sticky top-0 z-50 border-b border-slate-200/80 bg-white/95 backdrop-blur">
      <div className="hidden border-b border-slate-100 bg-navy-900 text-white lg:block">
        <div className="mx-auto flex h-8 max-w-7xl items-center justify-between px-6 text-[11px]">
          <p className="flex items-center gap-2 text-blue-100/90">
            <ShieldCheck className="h-3.5 w-3.5" />
            منصة صحية رقمية موحدة — خصوصية المريض أولًا
          </p>
          <div className="flex items-center gap-4 text-blue-100/80">
            <span>اليمن · العربية</span>
            <LocaleSwitcher locale={locale} className="border-white/15 bg-white/10" />
          </div>
        </div>
      </div>

      <div className="relative mx-auto flex h-[72px] max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <Logo priority />

        <nav className="hidden items-center gap-1 lg:flex">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="rounded-lg px-3 py-2 text-[13px] font-semibold text-slate-600 transition hover:bg-slate-50 hover:text-navy-900"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-2 lg:flex">
          <form action="/doctors" className="relative hidden xl:block">
            <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              name="q"
              placeholder={t.common.searchPlaceholder}
              className="h-10 w-56 rounded-xl border border-slate-200 bg-slate-50/70 pr-9 pl-3 text-xs outline-none transition focus:border-blue-400 focus:bg-white focus:ring-4 focus:ring-blue-500/10"
            />
          </form>
          <Link
            href="/login"
            className="rounded-xl px-3 py-2 text-[13px] font-semibold text-navy-800 transition hover:bg-slate-50"
          >
            {t.nav.login}
          </Link>
          <Link
            href="/join"
            className="rounded-xl bg-navy-800 px-4 py-2.5 text-[13px] font-semibold text-white shadow-sm transition hover:bg-navy-900"
          >
            {t.nav.join}
          </Link>
        </div>

        <div className="flex items-center gap-2 lg:hidden">
          <LocaleSwitcher locale={locale} />
          <MobileMenu links={links} loginLabel={t.nav.login} joinLabel={t.nav.join} />
        </div>
      </div>
    </header>
  );
}
