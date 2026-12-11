'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { ArrowLeft, ArrowRight, Menu, Search, X } from 'lucide-react';
import { cn } from '@nabd/ui-web';
import type { Locale } from '@/lib/i18n';

export function MobileMenu({
  links,
  loginLabel,
  joinLabel,
  locale,
}: {
  links: Array<{ href: string; label: string }>;
  loginLabel: string;
  joinLabel: string;
  locale: Locale;
}) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const Arrow = locale === 'ar' ? ArrowLeft : ArrowRight;

  return (
    <div className="lg:hidden">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-white/[0.07] text-white transition hover:bg-white/15"
        aria-label={locale === 'ar' ? 'القائمة' : 'Menu'}
        aria-expanded={open}
      >
        {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
      </button>

      {open && (
        <div className="absolute inset-x-0 top-full max-h-[calc(100vh-72px)] overflow-y-auto border-b border-white/10 bg-[#071b27]/98 p-4 shadow-2xl backdrop-blur-xl">
          <form action="/doctors" className="relative">
            <Search className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-blue-100/40" />
            <input
              name="q"
              type="search"
              placeholder={locale === 'ar' ? 'ابحث عن طبيب أو تخصص…' : 'Search doctors or specialties…'}
              className="h-11 w-full rounded-xl border border-white/10 bg-white/[0.06] ps-10 pe-3 text-sm text-white outline-none placeholder:text-blue-100/35 focus:border-blue-300/50 focus:ring-4 focus:ring-blue-400/10"
            />
          </form>

          <nav className="mt-3 grid gap-0.5">
            {links.map((link) => {
              const active = pathname === link.href || (link.href !== '/' && pathname.startsWith(`${link.href}/`));
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setOpen(false)}
                  className={cn(
                    'flex items-center justify-between rounded-xl px-3 py-3 text-sm font-semibold transition',
                    active ? 'bg-white/10 text-white' : 'text-blue-100/65 hover:bg-white/[0.06] hover:text-white',
                  )}
                >
                  {link.label}
                  <Arrow className="h-4 w-4 text-blue-100/30" />
                </Link>
              );
            })}
          </nav>

          <div className="mt-3 grid grid-cols-2 gap-2 border-t border-white/10 pt-3">
            <Link
              href="/login"
              onClick={() => setOpen(false)}
              className="rounded-xl border border-white/15 bg-white/[0.04] px-3 py-2.5 text-center text-sm font-semibold text-white"
            >
              {loginLabel}
            </Link>
            <Link
              href="/join"
              onClick={() => setOpen(false)}
              className="rounded-xl bg-white px-3 py-2.5 text-center text-sm font-semibold text-navy-900"
            >
              {joinLabel}
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
