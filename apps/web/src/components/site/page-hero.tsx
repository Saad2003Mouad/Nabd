import type { ReactNode } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@nabd/ui-web';
import type { Locale } from '@/lib/i18n';
import { LogoMark } from '@/components/brand/logo';

/**
 * Shared hero for all public marketing pages. Keeps the identity consistent:
 * light premium canvas, a faint logo watermark, and a red pulse marker.
 */
export function PageHero({
  locale,
  eyebrow,
  title,
  description,
  breadcrumb,
  children,
  aside,
  className,
}: {
  locale: Locale;
  eyebrow: string;
  title: ReactNode;
  description?: ReactNode;
  breadcrumb?: Array<{ href: string; label: string }>;
  children?: ReactNode;
  aside?: ReactNode;
  className?: string;
}) {
  const ar = locale === 'ar';
  const Chevron = ar ? ChevronLeft : ChevronRight;

  return (
    <section className={cn('relative', className)}>
      {/* Soft accents live inside their own clipped layer so the section itself
          stays open at the bottom and merges into the next one. */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
        <div className="absolute -start-32 -top-40 h-[460px] w-[460px] rounded-full bg-blue-300/20 blur-[100px] animate-aurora" />
        <div className="absolute -end-24 top-6 h-[360px] w-[360px] rounded-full bg-red-300/10 blur-[100px] animate-float-slow" />
      </div>

      {/* The full brand mark spans the boundary with the next section: its top
          sits in the hero, its bottom flows into the section below, and it is
          never clipped by the hero's edge. Kept behind all page content. */}
      <div
        className={cn(
          'pointer-events-none absolute bottom-[-118px] -z-10 hidden opacity-[0.07] animate-pulse-soft lg:block',
          aside ? 'left-1/2 h-[260px] w-[350px] -translate-x-1/2' : 'end-4 h-[250px] w-[336px] xl:end-10',
        )}
        aria-hidden
      >
        <LogoMark sizes="350px" />
      </div>

      <div className="relative mx-auto max-w-[1360px] px-6 py-10 sm:py-14">
        {breadcrumb?.length ? (
          <nav aria-label={ar ? 'مسار التنقل' : 'Breadcrumb'} className="mb-6 flex flex-wrap items-center gap-1.5 text-[10px] font-semibold text-slate-400">
            <Link href="/" className="transition hover:text-navy-900">
              {ar ? 'الرئيسية' : 'Home'}
            </Link>
            {breadcrumb.map((item) => (
              <span key={item.href} className="inline-flex items-center gap-1.5">
                <Chevron className="h-3 w-3 text-slate-300" />
                <Link href={item.href} className="transition hover:text-navy-900">
                  {item.label}
                </Link>
              </span>
            ))}
          </nav>
        ) : null}

        <div className={cn('grid gap-8', aside ? 'lg:grid-cols-[1.12fr_0.88fr] lg:items-end' : '')}>
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-line bg-white/80 px-3.5 py-1.5 text-[10px] font-bold text-blue-700 shadow-sm backdrop-blur">
              <span className="relative flex h-1.5 w-1.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-400 opacity-60" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-red-500" />
              </span>
              {eyebrow}
            </span>
            <h1 className="display-xl title-gradient mt-5 max-w-3xl text-balance text-[clamp(2.35rem,5vw,4.25rem)]">
              {title}
            </h1>
            {description ? (
              <p className="mt-4 max-w-2xl text-pretty text-sm leading-8 text-slate-600 sm:text-[15px]">{description}</p>
            ) : null}
            {children}
          </div>
          {aside ? <div className="w-full">{aside}</div> : null}
        </div>
      </div>
    </section>
  );
}
