import Image from 'next/image';
import Link from 'next/link';
import { cn } from '@nabd/ui-web';

/**
 * The approved NABD artwork, rendered from the transparent PNG master.
 * Prefer this over re-drawing the mark in SVG so every surface stays identical.
 */
export function LogoMark({
  className,
  priority = false,
  sizes = '(max-width: 768px) 44px, 64px',
}: {
  className?: string;
  priority?: boolean;
  sizes?: string;
}) {
  return (
    <Image
      src="/brand/nabd-mark.png"
      alt=""
      width={931}
      height={693}
      priority={priority}
      sizes={sizes}
      className={cn('h-full w-full object-contain', className)}
    />
  );
}

export function Logo({
  href = '/',
  className,
  markOnly = false,
  inverted = false,
  size = 38,
  label,
}: {
  href?: string;
  className?: string;
  markOnly?: boolean;
  inverted?: boolean;
  /** Rendered height of the artwork in CSS pixels. */
  size?: number;
  label?: string;
}) {
  if (markOnly) {
    return (
      <Link
        href={href}
        aria-label="NABD | نبض"
        className={cn('group inline-flex shrink-0 items-center transition-transform duration-300 hover:scale-[1.04]', className)}
      >
        <span style={{ height: size, width: size }} className="relative block">
          <LogoMark priority />
        </span>
      </Link>
    );
  }

  return (
    <Link
      href={href}
      aria-label={label ?? 'NABD | نبض'}
      className={cn(
        'group inline-flex shrink-0 items-center transition-opacity duration-300 hover:opacity-90',
        className,
      )}
    >
      <Image
        src={inverted ? '/brand/nabd-logo-light.png' : '/brand/nabd-logo.png'}
        alt="NABD | نبض"
        width={1098}
        height={381}
        priority
        sizes="(max-width: 768px) 140px, 180px"
        style={{ height: size, width: 'auto' }}
        className="object-contain"
      />
    </Link>
  );
}
