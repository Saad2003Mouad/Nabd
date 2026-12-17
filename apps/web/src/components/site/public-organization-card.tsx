import Link from 'next/link';
import { ArrowUpRight, BadgeCheck, Building2, FlaskConical, MapPin, ScanLine, Stethoscope } from 'lucide-react';
import type { PublishedOrganizationCardData } from '@/lib/organizations';
import type { Locale } from '@/lib/i18n';

export const ORGANIZATION_TYPE_LABELS: Record<string, { ar: string; en: string; accent: string }> = {
  CLINIC: { ar: 'عيادة', en: 'Clinic', accent: 'from-blue-50 to-sky-100' },
  HOSPITAL: { ar: 'مستشفى', en: 'Hospital', accent: 'from-emerald-50 to-teal-100' },
  MEDICAL_CENTER: { ar: 'مركز طبي', en: 'Medical center', accent: 'from-indigo-50 to-blue-100' },
  LABORATORY: { ar: 'مختبر', en: 'Laboratory', accent: 'from-violet-50 to-purple-100' },
  IMAGING_CENTER: { ar: 'مركز أشعة', en: 'Imaging center', accent: 'from-amber-50 to-orange-100' },
  PHARMACY: { ar: 'صيدلية', en: 'Pharmacy', accent: 'from-teal-50 to-emerald-100' },
  REHAB_CENTER: { ar: 'مركز تأهيل', en: 'Rehabilitation center', accent: 'from-rose-50 to-pink-100' },
  MENTAL_HEALTH_CENTER: { ar: 'مركز صحة نفسية', en: 'Mental health center', accent: 'from-sky-50 to-indigo-100' },
  OTHER: { ar: 'مؤسسة صحية', en: 'Healthcare organization', accent: 'from-slate-50 to-slate-100' },
};

const TYPE_ICONS: Record<string, typeof Building2> = {
  CLINIC: Stethoscope,
  HOSPITAL: Building2,
  MEDICAL_CENTER: Building2,
  LABORATORY: FlaskConical,
  IMAGING_CENTER: ScanLine,
};

export function organizationTypeLabel(type: string, locale: Locale) {
  const copy = ORGANIZATION_TYPE_LABELS[type] ?? ORGANIZATION_TYPE_LABELS.OTHER;
  return locale === 'ar' ? copy.ar : copy.en;
}

export function PublicOrganizationCard({
  organization,
  locale,
}: {
  organization: PublishedOrganizationCardData;
  locale: Locale;
}) {
  const ar = locale === 'ar';
  const Icon = TYPE_ICONS[organization.type] ?? Building2;
  const accent = (ORGANIZATION_TYPE_LABELS[organization.type] ?? ORGANIZATION_TYPE_LABELS.OTHER).accent;

  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-[24px] border border-line bg-white shadow-card transition-all duration-300 hover:-translate-y-1 hover:border-blue-200 hover:shadow-float">
      <div className={`relative h-28 overflow-hidden bg-gradient-to-br ${accent}`}>
        <div className="relative flex h-full items-start justify-between p-4">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/85 text-navy-800 shadow-sm ring-1 ring-white/80 backdrop-blur">
            <Icon className="h-5 w-5" />
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-white/85 px-2 py-1 text-[9px] font-bold text-emerald-700 shadow-sm backdrop-blur">
            <BadgeCheck className="h-3 w-3" />
            {ar ? 'معتمدة ومنشورة' : 'Approved & published'}
          </span>
        </div>
        <span className="absolute bottom-3 start-4 rounded-full bg-navy-900/75 px-2.5 py-1 text-[9px] font-bold text-white backdrop-blur">
          {organizationTypeLabel(organization.type, locale)}
        </span>
      </div>

      <div className="flex flex-1 flex-col p-4">
        <h3 className="truncate text-[14px] font-bold text-navy-900">
          <Link href={`/organizations/${organization.slug}`} className="after:absolute after:inset-0">
            {organization.name}
          </Link>
        </h3>
        <p className="mt-1 flex items-center gap-1 text-[10px] text-slate-500">
          <MapPin className="h-3 w-3 text-blue-500" />
          {organization.city || (ar ? 'المدينة غير محددة' : 'City not set')}
        </p>

        {organization.description ? (
          <p className="mt-2 line-clamp-2 text-[11px] leading-6 text-slate-500">{organization.description}</p>
        ) : null}

        <div className="mt-3 flex flex-wrap gap-1.5">
          <span className="rounded-full bg-sand-50 px-2 py-0.5 text-[9px] font-semibold text-slate-500">
            {organization.branchCount} {ar ? (organization.branchCount === 1 ? 'فرع' : 'فروع') : organization.branchCount === 1 ? 'branch' : 'branches'}
          </span>
          <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[9px] font-semibold text-blue-700">
            {organization.serviceCount} {ar ? 'خدمة قابلة للحجز' : 'bookable services'}
          </span>
          <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[9px] font-semibold text-emerald-700">
            {organization.doctorCount} {ar ? 'طبيب متاح' : 'bookable doctors'}
          </span>
        </div>

        <div className="mt-auto flex items-center justify-between gap-2 border-t border-line/80 pt-3 text-[10px] text-slate-400">
          <span className="font-semibold text-slate-500">{ar ? 'عرض الخدمات والأطباء' : 'View services & doctors'}</span>
          <ArrowUpRight className="h-3.5 w-3.5 text-slate-300 transition group-hover:text-navy-900 rtl:-scale-x-100" />
        </div>
      </div>
    </article>
  );
}
