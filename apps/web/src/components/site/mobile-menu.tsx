'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { ArrowLeft, ArrowRight, Menu, UserRound, X } from 'lucide-react';
import { cn } from '@nabd/ui-web';
import type { Locale } from '@/lib/i18n';

export function MobileMenu({
  links,
  loginLabel,
  locale,
}: {
  links: Array<{ href: string; label: string }>;
  loginLabel: string;
  locale: Locale;
}) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const Arrow = locale === 'ar' ? ArrowLeft : ArrowRight;

  return (
    <div className="xl:hidden">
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
          <nav className="grid gap-0.5">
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

          <div className="mt-4 grid grid-cols-2 gap-2 border-t border-white/10 pt-4">
            <Link
              href="/login"
              onClick={() => setOpen(false)}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.04] px-3 py-3 text-sm font-semibold text-white"
            >
              <UserRound className="h-4 w-4 opacity-70" />
              {loginLabel}
            </Link>
            <Link
              href="/join"
              onClick={() => setOpen(false)}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-white px-3 py-3 text-sm font-bold text-navy-950 shadow-sm"
            >
              {locale === 'ar' ? 'إنشاء حساب' : 'Create account'}
              <Arrow className="h-4 w-4 text-red-600" />
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
