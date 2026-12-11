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
            className={cn(
              'link-sweep rounded-full px-3.5 py-2 text-[13px] font-semibold transition-colors duration-200',
              inverted
                ? active
                  ? 'text-white'
                  : 'text-blue-100/65 hover:text-white'
                : active
                  ? 'text-navy-900'
                  : 'text-slate-600 hover:text-navy-900',
            )}
          >
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}
