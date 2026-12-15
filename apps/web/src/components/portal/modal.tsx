'use client';

import { useEffect, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { cn } from '@nabd/ui-web';

/**
 * Shared accessible modal shell for clinical actions. Keeps a sticky header,
 * closes on Escape, and locks background scrolling while open.
 */
export function PortalModal({
  title,
  subtitle,
  icon,
  locale,
  onClose,
  children,
  width = 'max-w-2xl',
}: {
  title: string;
  subtitle?: string;
  icon?: ReactNode;
  locale: 'ar' | 'en';
  onClose: () => void;
  children: ReactNode;
  width?: string;
}) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previous;
    };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-navy-950/60 p-2 backdrop-blur-sm sm:p-4" role="dialog" aria-modal="true">
      <div className={cn('flex max-h-[94vh] w-full flex-col overflow-hidden rounded-2xl bg-white shadow-2xl', width)}>
        <div className="flex items-start justify-between gap-3 border-b border-white/10 bg-navy-900 px-4 py-3 text-white">
          <div className="min-w-0">
            <p className="flex items-center gap-2 text-sm font-extrabold">
              {icon}
              <span className="truncate">{title}</span>
            </p>
            {subtitle ? <p className="mt-0.5 text-[10px] leading-5 text-blue-100/80">{subtitle}</p> : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 rounded-lg bg-white/10 p-1.5 text-white/80 hover:bg-white/20"
            aria-label={locale === 'ar' ? 'إغلاق' : 'Close'}
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="overflow-y-auto p-4">{children}</div>
      </div>
    </div>
  );
}
