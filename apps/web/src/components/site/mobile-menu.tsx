'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Menu, X } from 'lucide-react';

export function MobileMenu({
  links,
  loginLabel,
  joinLabel,
}: {
  links: Array<{ href: string; label: string }>;
  loginLabel: string;
  joinLabel: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="lg:hidden">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-navy-800"
        aria-label="القائمة"
        aria-expanded={open}
      >
        {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
      </button>
      {open && (
        <div className="absolute inset-x-0 top-full border-b border-slate-200 bg-white p-4 shadow-lg">
          <nav className="grid gap-1">
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setOpen(false)}
                className="rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50 hover:text-navy-900"
              >
                {link.label}
              </Link>
            ))}
          </nav>
          <div className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-100 pt-3">
            <Link href="/login" onClick={() => setOpen(false)} className="rounded-xl border border-slate-200 px-3 py-2.5 text-center text-sm font-semibold text-navy-800">
              {loginLabel}
            </Link>
            <Link href="/join" onClick={() => setOpen(false)} className="rounded-xl bg-navy-800 px-3 py-2.5 text-center text-sm font-semibold text-white">
              {joinLabel}
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
