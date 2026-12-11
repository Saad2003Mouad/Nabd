import Image from 'next/image';
import Link from 'next/link';
import { cn } from '@nabd/ui-web';

export function Logo({
  href = '/',
  className,
  priority = false,
  markOnly = false,
  inverted = false,
}: {
  href?: string;
  className?: string;
  priority?: boolean;
  markOnly?: boolean;
  inverted?: boolean;
}) {
  return (
    <Link href={href} className={cn('inline-flex items-center gap-2.5', className)} aria-label="NABD | نَبْض">
      <span className="relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white ring-1 ring-slate-200/70">
        <Image
          src="/brand/logo-mark.png"
          alt=""
          width={40}
          height={40}
          priority={priority}
          className="h-9 w-9 object-contain"
        />
      </span>
      {!markOnly && (
        <span className="flex flex-col leading-none">
          <span className={cn('text-xl font-extrabold tracking-tight', inverted ? 'text-white' : 'text-navy-900')}>
            NABD
          </span>
          <span className={cn('mt-0.5 text-[11px] font-semibold tracking-[0.18em]', inverted ? 'text-blue-200' : 'text-slate-500')}>
            نَبْض
          </span>
        </span>
      )}
    </Link>
  );
}
