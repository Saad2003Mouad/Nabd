import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock4,
  FlaskConical,
  Info,
  ShieldAlert,
  Stethoscope,
  UserRound,
} from 'lucide-react';
import { formatDateInZone, formatTimeInZone, loadHospitalFlow, zonedDateKey, zonedDayRange } from '@nabd/core';
import { getLocale } from '@/lib/i18n';
import { can, requireOrg } from '@/lib/portal';
import { EmptyState, PageHeader, Panel, StatCard } from '@/components/portal/ui';

const severityStyles = {
  high: 'border-rose-200 bg-rose-50 text-rose-900',
  moderate: 'border-amber-200 bg-amber-50 text-amber-900',
  low: 'border-blue-200 bg-blue-50 text-blue-900',
  info: 'border-slate-200 bg-slate-50 text-slate-700',
} as const;

const severityIcons = {
  high: ShieldAlert,
  moderate: AlertTriangle,
  low: Info,
  info: Info,
} as const;

export default async function OrgFlowPage() {
  const locale = await getLocale();
  const ar = locale === 'ar';
  const { membership, organization } = await requireOrg('/org/flow', 'reports:read');

  if (!can(membership, 'reports:read')) {
    return (
      <div className="space-y-5">
        <PageHeader title={ar ? 'ذكاء تدفق المستشفى' : 'Hospital flow intelligence'} />
        <Panel>
          <EmptyState
            icon={<Activity className="h-5 w-5" />}
            title={ar ? 'تحتاج صلاحية التقارير' : 'Reports permission required'}
            body={ar
              ? 'ذكاء التدفق متاح لمالك المؤسسة أو مديرها أو من يملك صلاحية قراءة التقارير.'
              : 'Flow intelligence is available to the organization owner, administrator, or anyone with reports:read.'}
          />
        </Panel>
      </div>
    );
  }

  const now = new Date();
  const dateKey = zonedDateKey(now, organization.timezone);
  const { start, end } = zonedDayRange(dateKey, organization.timezone);
  const snapshot = await loadHospitalFlow(organization.id, {
    dateKey,
    dayStart: start,
    dayEnd: end,
    timeZone: organization.timezone,
    now,
  });

  const maxHourly = Math.max(1, ...snapshot.hourlyLoad.map((item) => item.total));
  const hasFlowData = snapshot.totals.appointments > 0;

  return (
    <div className="space-y-5">
      <PageHeader
        title={ar ? 'ذكاء تدفق المستشفى' : 'Hospital flow intelligence'}
        subtitle={ar
          ? `${organization.name} · ${formatDateInZone(now, organization.timezone, locale)}. مؤشرات تشغيلية محسوبة من المواعيد والتوثيق والمختبر والأشعة.`
          : `${organization.name} · ${formatDateInZone(now, organization.timezone, locale)}. Operational metrics computed from appointments, documentation, labs, and imaging.`}
      />

      <div className="rounded-2xl border border-blue-100 bg-blue-50/60 p-3.5 text-[9px] leading-5 text-blue-900">
        <p className="flex items-center gap-1.5 font-bold"><Info className="h-3.5 w-3.5" />{ar ? 'كيف نقرأ هذه الصفحة' : 'How to read this page'}</p>
        <p className="mt-1">
          {ar
            ? 'هذه مؤشرات تدفق العمليات وليست تقييمًا لجودة الرعاية أو التشخيص. كل رقم محسوب من سجلات المؤسسة، وعند نقص التسجيل يكون المؤشر ناقصًا لا تقديريًا.'
            : 'These are operational flow metrics, not a judgment of care quality or diagnosis. Every number is calculated from organization records; missing check-ins or status updates make a metric incomplete, not estimated.'}
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard label={ar ? 'مواعيد اليوم' : "Today's appointments"} value={snapshot.totals.appointments} hint={ar ? `${snapshot.totals.due} مستحق حتى الآن` : `${snapshot.totals.due} due so far`} icon={<Clock4 className="h-4 w-4" />} />
        <StatCard label={ar ? 'بانتظار بدء الزيارة' : 'Waiting past slot'} value={snapshot.backlog.count} hint={ar ? `أطول تأخير ${snapshot.backlog.longestOverdueMinutes} دقيقة` : `Longest delay ${snapshot.backlog.longestOverdueMinutes} min`} tone={snapshot.backlog.count ? 'amber' : 'emerald'} icon={<UserRound className="h-4 w-4" />} />
        <StatCard label={ar ? 'متوسط التأخير' : 'Average delay'} value={`${snapshot.backlog.averageOverdueMinutes} ${ar ? 'د' : 'min'}`} hint={ar ? 'للحالات المنتظرة حاليًا' : 'For currently waiting patients'} tone={snapshot.backlog.averageOverdueMinutes >= 30 ? 'rose' : 'blue'} />
        <StatCard label={ar ? 'نسبة عدم الحضور' : 'No-show rate'} value={snapshot.rates.noShowRate === null ? '—' : `${snapshot.rates.noShowRate}%`} hint={ar ? `${snapshot.totals.noShow} من ${snapshot.totals.due}` : `${snapshot.totals.noShow} of ${snapshot.totals.due}`} tone={snapshot.rates.noShowRate !== null && snapshot.rates.noShowRate >= 20 ? 'amber' : 'blue'} />
        <StatCard label={ar ? 'وسيط زمن المختبر' : 'Median lab turnaround'} value={snapshot.labs.medianTurnaroundMinutes === null ? '—' : `${snapshot.labs.medianTurnaroundMinutes} ${ar ? 'د' : 'min'}`} hint={ar ? `${snapshot.labs.completedToday} نتيجة مكتملة اليوم` : `${snapshot.labs.completedToday} results completed today`} tone={snapshot.labs.medianTurnaroundMinutes !== null && snapshot.labs.medianTurnaroundMinutes >= 240 ? 'amber' : 'violet'} icon={<FlaskConical className="h-4 w-4" />} />
        <StatCard label={ar ? 'زيارات غير موقعة' : 'Unsigned encounters'} value={snapshot.documentation.unsigned} hint={ar ? `${snapshot.documentation.signedToday} موقعة اليوم` : `${snapshot.documentation.signedToday} signed today`} tone={snapshot.documentation.unsigned ? 'amber' : 'emerald'} icon={<Stethoscope className="h-4 w-4" />} />
      </div>

      <Panel title={ar ? 'التنبيهات التشغيلية' : 'Operational signals'}>
        {snapshot.insights.length ? (
          <div className="grid gap-2.5 md:grid-cols-2">
            {snapshot.insights.map((insight) => {
              const Icon = severityIcons[insight.severity];
              return (
                <div key={insight.code} className={`rounded-xl border p-3 ${severityStyles[insight.severity]}`}>
                  <div className="flex items-start justify-between gap-2">
                    <p className="flex items-center gap-1.5 text-[10px] font-extrabold"><Icon className="h-3.5 w-3.5" />{insight.title[locale]}</p>
                    {insight.metric ? <span className="rounded-full bg-white/70 px-2 py-0.5 text-[8px] font-bold">{insight.metric[locale]}</span> : null}
                  </div>
                  <p className="mt-1.5 text-[9px] leading-5">{insight.detail[locale]}</p>
                  <p className="mt-1.5 flex items-start gap-1 text-[9px] font-semibold leading-5"><CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0" />{insight.action[locale]}</p>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="py-4 text-center text-[10px] text-slate-400">{ar ? 'لا تنبيهات تشغيلية الآن.' : 'No operational signals right now.'}</p>
        )}
      </Panel>

      {hasFlowData ? (
        <>
          <div className="grid gap-4 lg:grid-cols-2">
            <Panel title={ar ? 'التحميل حسب الساعة' : 'Hourly load'}>
              {snapshot.hourlyLoad.length ? (
                <div className="space-y-2">
                  {snapshot.hourlyLoad.map((item) => (
                    <div key={item.hour} className="flex items-center gap-2">
                      <span className="w-12 shrink-0 font-mono text-[9px] text-slate-500">{item.label}</span>
                      <div className="h-4 flex-1 overflow-hidden rounded-full bg-slate-100">
                        <div className="h-full rounded-full bg-blue-500/80" style={{ width: `${Math.max(5, (item.total / maxHourly) * 100)}%` }} />
                      </div>
                      <span className="w-16 shrink-0 text-end text-[9px] font-bold text-navy-800">{item.total} <span className="font-normal text-slate-400">/ {item.completed}</span></span>
                    </div>
                  ))}
                  <p className="mt-1 text-[8px] text-slate-400">{ar ? 'الإجمالي / المكتمل في كل ساعة.' : 'Total / completed in each hour.'}</p>
                </div>
              ) : <p className="py-4 text-center text-[10px] text-slate-400">{ar ? 'لا مواعيد اليوم.' : 'No appointments today.'}</p>}
            </Panel>

            <Panel title={ar ? 'التحميل حسب الطبيب' : 'Doctor load'}>
              {snapshot.doctorLoad.length ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-start text-[9px]">
                    <thead className="text-[8px] uppercase tracking-wide text-slate-400">
                      <tr>
                        <th className="py-1.5 text-start">{ar ? 'الطبيب' : 'Doctor'}</th>
                        <th className="px-1.5 py-1.5 text-center">{ar ? 'الكل' : 'Total'}</th>
                        <th className="px-1.5 py-1.5 text-center">{ar ? 'مكتمل' : 'Done'}</th>
                        <th className="px-1.5 py-1.5 text-center">{ar ? 'منتظر' : 'Waiting'}</th>
                        <th className="px-1.5 py-1.5 text-center">{ar ? 'جارٍ' : 'In room'}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {snapshot.doctorLoad.map((doctor) => (
                        <tr key={doctor.id} className="border-t border-slate-100">
                          <td className="max-w-40 truncate py-2 font-semibold text-navy-900">{doctor.label}</td>
                          <td className="px-1.5 py-2 text-center">{doctor.total}</td>
                          <td className="px-1.5 py-2 text-center text-emerald-600">{doctor.completed}</td>
                          <td className="px-1.5 py-2 text-center text-amber-600">{doctor.waiting}</td>
                          <td className="px-1.5 py-2 text-center text-violet-600">{doctor.inProgress}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : <p className="py-4 text-center text-[10px] text-slate-400">{ar ? 'لا بيانات أطباء.' : 'No doctor data.'}</p>}
            </Panel>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Panel title={ar ? 'قائمة الانتظار المتأخرة' : 'Overdue waiting list'}>
              {snapshot.backlog.patients.length ? (
                <div className="space-y-2">
                  {snapshot.backlog.patients.map((patient) => (
                    <div key={patient.id} className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 p-2.5">
                      <div className="min-w-0">
                        <p className="truncate text-[9px] font-bold text-navy-900">{patient.doctorName}</p>
                        <p className="text-[8px] text-slate-400">{patient.branchName}</p>
                      </div>
                      <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[9px] font-bold text-amber-700">+{patient.overdueMinutes} {ar ? 'د' : 'min'}</span>
                    </div>
                  ))}
                </div>
              ) : <p className="py-4 text-center text-[10px] text-emerald-600">{ar ? 'لا حالات متأخرة الآن.' : 'No overdue patients right now.'}</p>}
            </Panel>

            <Panel title={ar ? 'المختبر والأشعة' : 'Labs and imaging'}>
              <div className="grid grid-cols-2 gap-3 text-[9px]">
                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="font-extrabold text-navy-900">{ar ? 'المختبر' : 'Laboratory'}</p>
                  <p className="mt-1.5 text-slate-500">{ar ? 'طلبات اليوم' : 'Ordered today'}: <b className="text-navy-800">{snapshot.labs.orderedToday}</b></p>
                  <p className="text-slate-500">{ar ? 'بانتظار النتيجة' : 'Pending'}: <b className="text-amber-700">{snapshot.labs.pending}</b></p>
                  <p className="text-slate-500">{ar ? 'متأخرة +24 س' : 'Delayed +24h'}: <b className="text-rose-700">{snapshot.labs.delayedPending}</b></p>
                  <p className="text-slate-500">{ar ? 'نتائج حرجة' : 'Critical results'}: <b className="text-rose-700">{snapshot.labs.criticalResults}</b></p>
                </div>
                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="font-extrabold text-navy-900">{ar ? 'الأشعة' : 'Imaging'}</p>
                  <p className="mt-1.5 text-slate-500">{ar ? 'طلبات اليوم' : 'Ordered today'}: <b className="text-navy-800">{snapshot.imaging.orderedToday}</b></p>
                  <p className="text-slate-500">{ar ? 'بانتظار التقرير' : 'Pending'}: <b className="text-amber-700">{snapshot.imaging.pending}</b></p>
                  <p className="text-slate-500">{ar ? 'متأخرة +48 س' : 'Delayed +48h'}: <b className="text-rose-700">{snapshot.imaging.delayedPending}</b></p>
                  <p className="text-slate-500">{ar ? 'وسيط الزمن' : 'Median TAT'}: <b className="text-navy-800">{snapshot.imaging.medianTurnaroundMinutes === null ? '—' : `${snapshot.imaging.medianTurnaroundMinutes} ${ar ? 'د' : 'min'}`}</b></p>
                </div>
              </div>
            </Panel>
          </div>
        </>
      ) : (
        <Panel>
          <EmptyState
            icon={<Activity className="h-5 w-5" />}
            title={ar ? 'لا تدفق مسجل اليوم' : 'No flow recorded today'}
            body={ar ? 'ستظهر المؤشرات عندما تُسجَّل مواعيد أو طلبات مختبر أو زيارات لهذا اليوم.' : 'Metrics appear when appointments, lab orders, or encounters are recorded today.'}
          />
        </Panel>
      )}

      <Panel title={ar ? 'التعريفات والحدود' : 'Definitions and limits'}>
        <div className="grid gap-3 md:grid-cols-2">
          <div>
            <p className="text-[9px] font-bold text-slate-500">{ar ? 'التعريفات' : 'Definitions'}</p>
            <ul className="mt-1.5 space-y-1.5">
              {snapshot.definitions.map((definition, index) => (
                <li key={index} className="rounded-lg bg-slate-50 px-2.5 py-1.5 text-[9px] leading-5 text-slate-600">{definition[locale]}</li>
              ))}
            </ul>
          </div>
          <div>
            <p className="text-[9px] font-bold text-slate-500">{ar ? 'حدود النسخة الحالية' : 'Current limitations'}</p>
            <ul className="mt-1.5 space-y-1.5">
              {snapshot.limitations.map((limitation, index) => (
                <li key={index} className="rounded-lg bg-amber-50/60 px-2.5 py-1.5 text-[9px] leading-5 text-amber-900">{limitation[locale]}</li>
              ))}
            </ul>
            <p className="mt-2 text-[8px] text-slate-400">{ar ? 'آخر حساب' : 'Generated'} {formatTimeInZone(snapshot.generatedAt, organization.timezone, locale)} · v{snapshot.version}</p>
          </div>
        </div>
      </Panel>
    </div>
  );
}
