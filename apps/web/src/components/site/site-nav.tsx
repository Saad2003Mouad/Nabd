'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@nabd/ui-web';

export function SiteNav({
  links,
  inverted = false,
}: {
  links: Array<{ href: string; label: string }>;
  inverted?: boolean;
}) {
  const pathname = usePathname();

  return (
    <nav className="hidden items-center gap-0.5 xl:flex" aria-label="Main">
      {links.map((link) => {
        const active =
          pathname === link.href ||
          (link.href !== '/' && pathname.startsWith(`${link.href}/`)) ||
          (link.href === '/doctors' && pathname.startsWith('/doctors'));
        return (
          <Link
            key={link.href}
            href={link.href}
            data-active={active}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'relative rounded-full px-2.5 py-2 text-[12.5px] font-semibold transition-all duration-200',
              inverted
                ? active
                  ? 'bg-white/[0.08] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
                  : 'text-blue-100/60 hover:bg-white/[0.05] hover:text-white'
                : active
                  ? 'bg-navy-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-navy-900',
            )}
          >
            {link.label}
            {active && inverted && (
              <span className="absolute -bottom-px left-1/2 h-[2px] w-4 -translate-x-1/2 rounded-full bg-gradient-to-r from-blue-300 to-red-400" aria-hidden />
            )}
          </Link>
        );
      })}
    </nav>
  );
}
