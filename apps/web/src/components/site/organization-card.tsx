import Link from 'next/link';
import { Star, BadgeCheck, MapPin, Building2, Stethoscope, FlaskConical, ScanLine, ArrowUpRight } from 'lucide-react';
import { cn } from '@nabd/ui-web';
import type { DemoOrganization } from '@/lib/demo-data';
import { localizeOrganization } from '@/lib/demo-i18n';
import type { Locale } from '@/lib/i18n';

const typeIcon = {
  CLINIC: Stethoscope,
  HOSPITAL: Building2,
  MEDICAL_CENTER: Building2,
  LABORATORY: FlaskConical,
  IMAGING_CENTER: ScanLine,
} as const;

export function OrganizationCard({
  organization,
  locale,
  compact = false,
}: {
  organization: DemoOrganization;
  locale: Locale;
  compact?: boolean;
}) {
  const Icon = typeIcon[organization.type] ?? Building2;
  const view = localizeOrganization(organization, locale);

  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-[24px] border border-line bg-white shadow-card transition-all duration-300 hover:-translate-y-1 hover:border-blue-200 hover:shadow-float">
      <div className={cn('relative overflow-hidden bg-gradient-to-br', organization.accent, compact ? 'h-24' : 'h-28')}>
        <div className="nabd-grid pointer-events-none absolute inset-0 opacity-40" aria-hidden />
        <div className="relative flex h-full items-start justify-between p-4">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/85 text-navy-800 shadow-sm ring-1 ring-white/80 backdrop-blur">
            <Icon className="h-5 w-5" />
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-white/85 px-2 py-1 text-[9px] font-bold text-amber-600 shadow-sm backdrop-blur">
            <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
            {organization.rating.toFixed(1)}
            <span className="font-normal text-slate-400">({organization.reviews})</span>
          </span>
        </div>
        <span className="absolute bottom-3 start-4 rounded-full bg-navy-900/75 px-2.5 py-1 text-[9px] font-bold text-white backdrop-blur">
          {view.typeLabel}
        </span>
      </div>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="truncate text-[14px] font-bold text-navy-900">
              <Link href={`/organizations/${organization.slug}`} className="after:absolute after:inset-0">
                {view.name}
              </Link>
            </h3>
            <p className="mt-1 flex items-center gap-1 text-[10px] text-slate-500">
              <MapPin className="h-3 w-3 text-blue-500" /> {view.area} · {view.city}
            </p>
          </div>
          {organization.verified ? (
            <BadgeCheck className="h-4 w-4 shrink-0 text-emerald-500" aria-label={locale === 'ar' ? 'معتمد' : 'Verified'} />
          ) : (
            <span className="shrink-0 rounded-full bg-amber-50 px-2 py-0.5 text-[8px] font-bold text-amber-700">
              {locale === 'ar' ? 'قيد الاعتماد' : 'Pending'}
            </span>
          )}
        </div>

        {!compact && <p className="mt-2 line-clamp-2 text-[11px] leading-6 text-slate-500">{view.description}</p>}

        {!compact && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {view.tags.slice(0, 3).map((tag) => (
              <span key={tag} className="rounded-full bg-sand-50 px-2 py-0.5 text-[9px] font-semibold text-slate-500">
                {tag}
              </span>
            ))}
          </div>
        )}

        <div className="mt-auto flex items-center justify-between gap-2 border-t border-line/80 pt-3 text-[10px] text-slate-400">
          <span>
            {organization.doctors} {locale === 'ar' ? 'طبيبًا' : 'doctors'} · {organization.services} {locale === 'ar' ? 'خدمة' : 'services'}
          </span>
          <ArrowUpRight className="h-3.5 w-3.5 text-slate-300 transition group-hover:text-navy-900 rtl:-scale-x-100" />
        </div>
      </div>
    </article>
  );
}
