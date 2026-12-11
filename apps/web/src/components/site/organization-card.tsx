import Link from 'next/link';
import { Star, BadgeCheck, MapPin, Building2, Stethoscope, FlaskConical, ScanLine } from 'lucide-react';
import { cn } from '@nabd/ui-web';
import type { DemoOrganization } from '@/lib/demo-data';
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
  const name = locale === 'ar' ? organization.name : organization.nameEn;

  return (
    <article className="card-hover group relative overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className={cn('flex items-center justify-center bg-gradient-to-br', organization.accent, compact ? 'h-24' : 'h-32')}>
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/80 text-navy-800 shadow-sm ring-1 ring-white/80 backdrop-blur">
          <Icon className="h-7 w-7" />
        </div>
      </div>
      <div className="p-5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="truncate text-sm font-bold text-navy-900">
              <Link href={`/organizations/${organization.slug}`} className="after:absolute after:inset-0">
                {name}
              </Link>
            </h3>
            <p className="mt-0.5 text-[11px] text-slate-500">{organization.typeLabel}</p>
          </div>
          {organization.verified ? (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[9px] font-bold text-emerald-700 ring-1 ring-emerald-100">
              <BadgeCheck className="h-3 w-3" /> {locale === 'ar' ? 'معتمد' : 'Verified'}
            </span>
          ) : (
            <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[9px] font-bold text-amber-700 ring-1 ring-amber-100">
              {locale === 'ar' ? 'قيد الاعتماد' : 'Pending'}
            </span>
          )}
        </div>
        <p className="mt-2 flex items-center gap-1 text-[11px] text-slate-500">
          <MapPin className="h-3 w-3 text-blue-500" /> {organization.area} · {organization.city}
        </p>
        {!compact && <p className="mt-2 line-clamp-2 text-xs leading-6 text-slate-500">{organization.description}</p>}
        <div className="mt-3 flex items-center gap-3 text-[11px]">
          <span className="flex items-center gap-1 font-semibold text-amber-600">
            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" /> {organization.rating.toFixed(1)}
            <span className="font-normal text-slate-400">({organization.reviews})</span>
          </span>
          <span className="text-slate-400">{organization.doctors} {locale === 'ar' ? 'طبيبًا' : 'doctors'}</span>
          <span className="text-slate-400">{organization.services} {locale === 'ar' ? 'خدمة' : 'services'}</span>
        </div>
        {!compact && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {organization.tags.slice(0, 3).map((tag) => (
              <span key={tag} className="rounded-full bg-slate-50 px-2 py-0.5 text-[10px] font-semibold text-slate-500 ring-1 ring-slate-100">
                {tag}
              </span>
            ))}
          </div>
        )}
      </div>
    </article>
  );
}
