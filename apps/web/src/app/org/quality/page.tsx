import Link from 'next/link';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  FlaskConical,
  Info,
  Pill,
  ShieldCheck,
  Stethoscope,
  Users,
} from 'lucide-react';
import { formatDateInZone, loadQualitySafety } from '@nabd/core';
import { getLocale } from '@/lib/i18n';
import { can, requireOrg } from '@/lib/portal';
import { EmptyState, PageHeader, Panel, StatCard } from '@/components/portal/ui';

const PERIODS = [7, 30, 90, 365] as const;

const STATUS_STYLE = {
  good: { chip: 'bg-emerald-50 text-emerald-700 ring-emerald-100', bar: 'bg-emerald-500', icon: CheckCircle2 },
  watch: { chip: 'bg-amber-50 text-amber-700 ring-amber-100', bar: 'bg-amber-500', icon: AlertTriangle },
  gap: { chip: 'bg-rose-50 text-rose-700 ring-rose-100', bar: 'bg-rose-500', icon: AlertTriangle },
  'no-data': { chip: 'bg-slate-100 text-slate-500 ring-slate-200', bar: 'bg-slate-300', icon: Info },
} as const;

const STATUS_LABEL = {
  good: { ar: 'ضمن الهدف', en: 'On target' },
  watch: { ar: 'يحتاج متابعة', en: 'Needs attention' },
  gap: { ar: 'فجوة', en: 'Gap' },
  'no-data': { ar: 'لا بيانات', en: 'No data' },
} as const;

const SEVERITY_STYLE = {
  high: 'border-rose-200 bg-rose-50/70 text-rose-900',
  medium: 'border-amber-200 bg-amber-50/70 text-amber-900',
  low: 'border-slate-200 bg-slate-50 text-slate-700',
} as const;

const SEVERITY_LABEL = {
  high: { ar: 'أولوية عالية', en: 'High priority' },
  medium: { ar: 'أولوية متوسطة', en: 'Medium priority' },
  low: { ar: 'أولوية منخفضة', en: 'Low priority' },
} as const;

export default async function OrgQualityPage({
  searchParams,
}: {
  searchParams: Promise<{ days?: string | string[] }>;
}) {
  const locale = await getLocale();
  const ar = locale === 'ar';
  const { membership, organization } = await requireOrg('/org/quality', 'clinical:read');

  if (!can(membership, 'clinical:read')) {
    return (
      <div className="space-y-5">
        <PageHeader title={ar ? 'ذكاء الجودة والسلامة' : 'Quality & safety intelligence'} />
        <Panel>
          <EmptyState
            icon={<ShieldCheck className="h-5 w-5" />}
            title={ar ? 'تحتاج صلاحية سريرية' : 'Clinical permission required'}
            body={ar
              ? 'هذه الصفحة تعرض فجوات قد تتضمن أسماء مرضى، لذا تتطلب صلاحية قراءة سريرية.'
              : 'This page can include patient names in its gap list, so it requires clinical read permission.'}
          />
        </Panel>
      </div>
    );
  }

  const params = await searchParams;
  const requested = Number(Array.isArray(params.days) ? params.days[0] : params.days);
  const periodDays = PERIODS.includes(requested as (typeof PERIODS)[number]) ? requested : 30;
  const snapshot = await loadQualitySafety(organization.id, periodDays);

  return (
    <div className="space-y-5">
      <PageHeader
        title={ar ? 'ذكاء الجودة والسلامة' : 'Quality & safety intelligence'}
        subtitle={ar
          ? `${organization.name} · آخر ${periodDays} يومًا. مؤشرات إجرائية محسوبة من السجلات الفعلية، بدون درجة مركبة.`
          : `${organization.name} · last ${periodDays} days. Process indicators computed from recorded activity, without a composite score.`}
        action={
          <div className="flex flex-wrap items-center gap-1.5">
            {PERIODS.map((days) => (
              <Link
                key={days}
                href={`/org/quality?days=${days}`}
                prefetch={false}
                className={`rounded-lg border px-2.5 py-1.5 text-[9px] font-bold ${
                  days === periodDays
                    ? 'border-navy-900 bg-navy-900 text-white'
                    : 'border-slate-200 bg-white text-slate-500 hover:border-slate-300'
                }`}
              >
                {days === 365 ? (ar ? 'سنة' : '1y') : `${days} ${ar ? 'يوم' : 'd'}`}
              </Link>
            ))}
          </div>
        }
      />

      <div className="rounded-2xl border border-blue-100 bg-blue-50/60 p-3.5 text-[9px] leading-5 text-blue-900">
        <p className="flex items-center gap-1.5 font-bold">
          <Info className="h-3.5 w-3.5" />
          {ar ? 'كيف نقرأ هذه المؤشرات' : 'How to read these indicators'}
        </p>
        <p className="mt-1">
          {ar
            ? 'كل مؤشر يوضح البسط والمقام والهدف والحدود. هذه ليست درجة جودة مركبة، ولا تقيس صحة التشخيص أو ملاءمة العلاج. غياب المتابعة في NABD لا يثبت عدم حدوثها خارج النظام.'
            : 'Each indicator shows its numerator, denominator, target, and limitations. This is not a composite quality score and does not measure diagnostic accuracy or treatment appropriateness. Missing follow-up in NABD does not prove it did not happen elsewhere.'}
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard label={ar ? 'زيارات موقعة' : 'Signed encounters'} value={snapshot.counts.signedEncounters} icon={<Stethoscope className="h-4 w-4" />} tone="blue" hint={ar ? 'خلال الفترة المحددة' : 'Within the selected period'} />
        <StatCard label={ar ? 'مرضى على دواء نشط' : 'Patients on active medicine'} value={snapshot.counts.patientsOnActiveMedication} icon={<Users className="h-4 w-4" />} tone="violet" hint={ar ? 'المقام في مؤشر الحساسية' : 'Allergy indicator denominator'} />
        <StatCard label={ar ? 'نتائج مختبر غير طبيعية' : 'Abnormal lab results'} value={snapshot.counts.abnormalLabResults} icon={<FlaskConical className="h-4 w-4" />} tone={snapshot.counts.abnormalLabResults ? 'amber' : 'slate'} hint={ar ? 'خلال الفترة المحددة' : 'Within the selected period'} />
        <StatCard label={ar ? 'وصفات صادرة' : 'Issued prescriptions'} value={snapshot.counts.issuedPrescriptions} icon={<Pill className="h-4 w-4" />} tone="blue" hint={ar ? 'صادرة أو مصروفة' : 'Issued or dispensed'} />
        <StatCard label={ar ? 'حالات وصول طارئ' : 'Break-glass events'} value={snapshot.counts.breakGlassEvents} icon={<ShieldCheck className="h-4 w-4" />} tone={snapshot.counts.breakGlassEvents ? 'amber' : 'emerald'} hint={ar ? 'تحتاج مراجعة إدارية' : 'Require admin review'} />
      </div>

      <Panel title={ar ? 'المؤشرات' : 'Indicators'}>
        <div className="grid gap-3 lg:grid-cols-2 xl:grid-cols-3">
          {snapshot.indicators.map((indicator) => {
            const style = STATUS_STYLE[indicator.status];
            const Icon = style.icon;
            const percent = indicator.rate === null ? 0 : Math.round(indicator.rate * 100);
            return (
              <div key={indicator.key} className="rounded-xl border border-slate-200 bg-white p-3">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-[10px] font-extrabold leading-5 text-navy-900">{indicator.title[locale]}</p>
                  <span className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[8px] font-bold ring-1 ${style.chip}`}>
                    <Icon className="h-3 w-3" />
                    {STATUS_LABEL[indicator.status][locale]}
                  </span>
                </div>
                <div className="mt-2 flex items-end justify-between gap-2">
                  <p className="text-2xl font-extrabold tabular-nums text-navy-900">{indicator.rate === null ? '—' : `${percent}%`}</p>
                  <p className="text-[8px] font-bold tabular-nums text-slate-400">{indicator.numerator} / {indicator.denominator}</p>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100">
                  <div className={`h-full rounded-full ${style.bar}`} style={{ width: `${percent}%` }} />
                </div>
                <p className="mt-1.5 text-[8px] text-slate-400">
                  {ar ? `الهدف ${Math.round(indicator.target * 100)}%` : `Target ${Math.round(indicator.target * 100)}%`}
                </p>
                <p className="mt-2 text-[9px] leading-5 text-slate-500">{indicator.description[locale]}</p>
                <p className="mt-1.5 rounded-lg bg-slate-50 px-2 py-1.5 text-[8px] leading-4 text-slate-500">{indicator.limitation[locale]}</p>
              </div>
            );
          })}
        </div>
      </Panel>

      <Panel
        title={ar ? 'الفجوات المفتوحة' : 'Open gaps'}
        action={<span className="rounded-full bg-slate-100 px-2 py-0.5 text-[8px] font-bold text-slate-500">{snapshot.gaps.length}</span>}
      >
        {snapshot.gaps.length ? (
          <div className="space-y-2">
            {snapshot.gaps.map((gap) => (
              <Link
                key={gap.id}
                href={gap.href}
                prefetch={false}
                className={`block rounded-xl border p-2.5 transition hover:brightness-[0.99] ${SEVERITY_STYLE[gap.severity]}`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-[10px] font-extrabold">{gap.patientName} <span className="font-mono text-[8px] font-normal opacity-70">{gap.fileNumber}</span></p>
                    <p className="mt-0.5 text-[9px] leading-5">{gap.detail[locale]}</p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <span className="rounded-full bg-white/70 px-2 py-0.5 text-[8px] font-bold">{SEVERITY_LABEL[gap.severity][locale]}</span>
                    <span className="text-[8px] opacity-70">{formatDateInZone(new Date(gap.occurredAt), organization.timezone, locale)}</span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <EmptyState
            icon={<ClipboardCheck className="h-5 w-5" />}
            title={ar ? 'لا فجوات ضمن هذه الفترة' : 'No gaps in this period'}
            body={ar
              ? 'هذا لا يعني اكتمال الجودة؛ قد تكون السجلات قليلة أو غير كافية للحكم.'
              : 'This does not mean quality is complete; records may be too few to judge.'}
          />
        )}
      </Panel>

      <Panel title={ar ? 'حدود المنهجية' : 'Methodology limits'}>
        <ul className="space-y-1.5">
          {snapshot.limitations.map((limitation) => (
            <li key={limitation.en} className="flex items-start gap-1.5 text-[9px] leading-5 text-slate-500">
              <Info className="mt-0.5 h-3 w-3 shrink-0 text-slate-400" />
              {limitation[locale]}
            </li>
          ))}
        </ul>
      </Panel>
    </div>
  );
}
