'use client';

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceArea,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

export type DayMetricPoint = {
  key: string;
  label: string;
  count: number;
};

export function OperationsBarChart({
  data,
  locale,
  seriesLabel,
}: {
  data: DayMetricPoint[];
  locale: 'ar' | 'en';
  seriesLabel: string;
}) {
  const ar = locale === 'ar';
  if (!data.length) {
    return (
      <p className="py-10 text-center text-xs text-slate-600">
        {ar ? 'لا توجد بيانات زمنية كافية للرسم البياني.' : 'Not enough time-series data to plot.'}
      </p>
    );
  }

  return (
    <div className="space-y-3">
      <div className="h-52 w-full" dir="ltr">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2eaf1" vertical={false} />
            <XAxis dataKey="label" tick={{ fill: '#405668', fontSize: 11 }} axisLine={false} tickLine={false} />
            <YAxis allowDecimals={false} tick={{ fill: '#405668', fontSize: 11 }} axisLine={false} tickLine={false} />
            <Tooltip
              formatter={(value: unknown) => [String(value ?? 0), seriesLabel]}
              contentStyle={{
                borderRadius: '12px',
                borderColor: '#dbe7f1',
                fontSize: '12px',
                boxShadow: '0 8px 24px -10px rgba(10,33,53,0.16)',
              }}
            />
            <Bar dataKey="count" name={seriesLabel} fill="#0782c4" radius={[8, 8, 0, 0]} maxBarSize={38} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <details className="text-[11px] text-slate-600">
        <summary className="cursor-pointer font-semibold text-navy-800 hover:underline">
          {ar ? 'عرض جدول القيم (دعم قارئات الشاشة)' : 'View accessible data table'}
        </summary>
        <div className="mt-2 overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full text-start text-[11px]">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="px-3 py-1.5 text-start">{ar ? 'اليوم' : 'Day'}</th>
                <th className="px-3 py-1.5 text-start">{seriesLabel}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.map((row) => (
                <tr key={row.key}>
                  <td className="px-3 py-1.5 font-semibold text-navy-900">{row.label}</td>
                  <td className="px-3 py-1.5 tabular-nums text-slate-700">{row.count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}

export function LabTrendChart({
  points,
  unit,
  range,
  testName,
  locale,
}: {
  points: Array<{ value: number; raw: string; at: string; organization?: string | null }>;
  unit?: string | null;
  range?: { low?: number; high?: number } | null;
  testName: string;
  locale: 'ar' | 'en';
}) {
  const ar = locale === 'ar';
  if (points.length < 2) return null;
  const chartData = points.map((p) => ({
    date: p.at.slice(5, 10),
    fullDate: p.at.slice(0, 10),
    value: p.value,
    raw: p.raw,
    organization: p.organization || '',
  }));

  const hasBand = range && typeof range.low === 'number' && typeof range.high === 'number';

  return (
    <div className="mt-2 rounded-xl border border-slate-100 bg-slate-50/70 p-2.5">
      <div className="mb-1 flex items-center justify-between text-[10px] text-slate-600">
        <span className="font-bold text-navy-900">{testName}</span>
        <span>{unit ? `${ar ? 'الوحدة:' : 'Unit:'} ${unit}` : ar ? 'بدون وحدة' : 'No unit'}</span>
      </div>
      <div className="h-32 w-full" dir="ltr">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chartData} margin={{ top: 6, right: 8, left: -18, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2eaf1" />
            <XAxis dataKey="date" tick={{ fill: '#405668', fontSize: 10 }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fill: '#405668', fontSize: 10 }} axisLine={false} tickLine={false} domain={['auto', 'auto']} />
            {hasBand ? (
              <ReferenceArea y1={range.low!} y2={range.high!} fill="#0e9f7a" fillOpacity={0.1} strokeOpacity={0.25} />
            ) : null}
            <Tooltip
              formatter={(value: unknown) => [`${value}${unit ? ` ${unit}` : ''}`, testName]}
              contentStyle={{ borderRadius: '10px', borderColor: '#dbe7f1', fontSize: '11px' }}
            />
            <Area type="monotone" dataKey="value" stroke="#0782c4" strokeWidth={2} fill="#0782c4" fillOpacity={0.12} dot={{ r: 3, fill: '#0a2a43' }} isAnimationActive={false} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
