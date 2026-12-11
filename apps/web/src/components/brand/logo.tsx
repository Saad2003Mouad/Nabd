import Link from 'next/link';
import { cn } from '@nabd/ui-web';

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" role="img" aria-label="NABD" className={cn('h-full w-full', className)}>
      <defs>
        <linearGradient id="nabd-mark-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#1F638C" />
          <stop offset="1" stopColor="#102C45" />
        </linearGradient>
      </defs>
      <rect width="48" height="48" rx="13" fill="url(#nabd-mark-bg)" />
      <path
        d="M24 37.8C12 30.2 9.4 21.9 12.7 17.6c2.5-3.1 7.9-2.9 11.3 2 3.4-4.9 8.8-5.1 11.3-2 3.3 4.3.7 12.6-11.3 20.2Z"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="2.3"
        strokeLinejoin="round"
      />
      <path
        d="M10.2 24.4h8.3l2.5-5.5 3.9 11.2 2.7-5.7h10.2"
        fill="none"
        stroke="#E0665E"
        strokeWidth="2.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="38.6" cy="10.4" r="2.1" fill="#69A9CE" />
    </svg>
  );
}

export function Logo({
  href = '/',
  className,
  markOnly = false,
  inverted = false,
}: {
  href?: string;
  className?: string;
  markOnly?: boolean;
  inverted?: boolean;
}) {
  return (
    <Link href={href} className={cn('group inline-flex items-center gap-2.5', className)} aria-label="NABD | نَبْض">
      <span className="relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-[13px] shadow-sm ring-1 ring-black/5 transition-transform duration-300 group-hover:-rotate-3 group-hover:scale-105">
        <LogoMark />
      </span>
      {!markOnly && (
        <span className="flex flex-col leading-none">
          <span
            className={cn(
              'font-latin text-[17px] font-semibold tracking-[0.26em]',
              inverted ? 'text-white' : 'text-navy-900',
            )}
          >
            NABD
          </span>
          <span
            className={cn(
              'mt-1 text-[10px] font-semibold tracking-[0.32em]',
              inverted ? 'text-blue-200' : 'text-slate-500',
            )}
          >
            نَبْض
          </span>
        </span>
      )}
    </Link>
  );
}
