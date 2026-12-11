import Link from 'next/link';
import {
  Wallet, TrendingUp, TrendingDown, CircleDollarSign, ReceiptText, Download, Plus,
  ArrowLeft, ArrowRight, CheckCircle2, Clock, AlertCircle, CreditCard, Banknote, PieChart,
} from 'lucide-react';
import { getLocale } from '@/lib/i18n';
import { organizationInvoices, organizationStats } from '@/lib/demo-data';
import { formatDate, formatMoney } from '@/lib/format';
import { cn } from '@nabd/ui-web';

const months = [
  { label: 'يوليو', revenue: 310, expense: 190 },
  { label: 'أغسطس', revenue: 355, expense: 205 },
  { label: 'سبتمبر', revenue: 340, expense: 198 },
  { label: 'أكتوبر', revenue: 410, expense: 240 },
  { label: 'نوفمبر', revenue: 440, expense: 255 },
  { label: 'ديسمبر', revenue: 184, expense: 96 },
];

const expenses = [
  { name: 'رواتب وأجور', value: 52, amount: 620000, tone: 'bg-navy-800' },
  { name: 'إيجار وفروع', value: 22, amount: 262000, tone: 'bg-blue-500' },
  { name: 'مستلزمات طبية', value: 14, amount: 167000, tone: 'bg-emerald-500' },
  { name: 'تشغيل ومنصة', value: 8, amount: 95000, tone: 'bg-amber-400' },
  { name: 'أخرى', value: 4, amount: 48000, tone: 'bg-slate-300' },
];

export default async function OrgFinancePage() {
  const locale = await getLocale();
  const Arrow = locale === 'ar' ? ArrowLeft : ArrowRight;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-navy-900">{locale === 'ar' ? 'المالية' : 'Finance'}</h1>
          <p className="mt-1 text-xs text-slate-500">
            {locale === 'ar' ? 'الإيرادات، المصروفات، الفواتير، والتسويات — جميع المبالغ بالريال اليمني.' : 'Revenue, expenses, invoices, and settlements — all amounts in YER.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-xs font-bold text-navy-800">
            <Download className="h-4 w-4" /> {locale === 'ar' ? 'تصدير كشف' : 'Export statement'}
          </button>
          <button type="button" className="inline-flex h-10 items-center gap-2 rounded-xl bg-navy-800 px-4 text-xs font-bold text-white">
            <Plus className="h-4 w-4" /> {locale === 'ar' ? 'فاتورة جديدة' : 'New invoice'}
          </button>
        </div>
      </div>

      <div className="rounded-xl border border-blue-200 bg-blue-50/60 px-4 py-2.5 text-[10px] text-blue-800">
        <CreditCard className="mb-0.5 me-1 inline h-3.5 w-3.5" />
        {locale === 'ar' ? 'بوابة الدفع الإلكتروني غير مفعّلة بعد. تُسجَّل المدفوعات يدويًا (نقدًا/تحويلًا) وتظهر هنا.' : 'The online payment gateway is not enabled yet. Payments are recorded manually (cash/transfer) and appear here.'}
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: locale === 'ar' ? 'إيراد الشهر' : 'Monthly revenue', value: formatMoney(organizationStats.revenueMonth, 'YER', locale), icon: Wallet, tone: 'bg-navy-800 text-white', trend: '+8.4%', up: true },
          { label: locale === 'ar' ? 'مصروفات الشهر' : 'Monthly expenses', value: formatMoney(1192000, 'YER', locale), icon: ReceiptText, tone: 'bg-slate-100 text-slate-600', trend: '+3.1%', up: true },
          { label: locale === 'ar' ? 'صافي الربح' : 'Net profit', value: formatMoney(648000, 'YER', locale), icon: TrendingUp, tone: 'bg-emerald-50 text-emerald-600', trend: '+11.2%', up: true },
          { label: locale === 'ar' ? 'فواتير معلقة' : 'Pending invoices', value: `${organizationStats.pendingInvoices}`, icon: Clock, tone: 'bg-amber-50 text-amber-600', trend: '-2', up: false },
        ].map((stat) => (
          <div key={stat.label} className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between">
              <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${stat.tone}`}><stat.icon className="h-4.5 w-4.5" /></span>
              <span className={cn('flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[8px] font-bold', stat.up ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-600')}>
                {stat.up ? <TrendingUp className="h-2.5 w-2.5" /> : <TrendingDown className="h-2.5 w-2.5" />} {stat.trend}
              </span>
            </div>
            <p className="mt-3 truncate text-base font-extrabold text-navy-900">{stat.value}</p>
            <p className="text-[9px] text-slate-400">{stat.label}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.3fr_0.7fr]">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-navy-900">{locale === 'ar' ? 'الإيراد مقابل المصروف' : 'Revenue vs. expenses'}</h2>
              <p className="text-[9px] text-slate-400">{locale === 'ar' ? 'آخر 6 أشهر · بالألف ر.ي' : 'Last 6 months · thousands YER'}</p>
            </div>
            <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[8px] font-bold text-emerald-700">{locale === 'ar' ? 'هامش 35%' : '35% margin'}</span>
          </div>
          <div className="mt-5 flex h-48 items-end gap-4">
            {months.map((month, index) => (
              <div key={month.label} className="flex flex-1 flex-col items-center gap-1.5">
                <div className="flex w-full items-end justify-center gap-1" style={{ height: '100%' }}>
                  <div className="w-1/2 rounded-t-lg bg-navy-800" style={{ height: `${(month.revenue / 440) * 100}%` }} title={`${month.revenue}k`} />
                  <div className="w-1/3 rounded-t-lg bg-blue-200" style={{ height: `${(month.expense / 440) * 100}%` }} title={`${month.expense}k`} />
                </div>
                <span className={cn('text-[8px]', index === months.length - 1 ? 'font-bold text-navy-900' : 'text-slate-400')}>{month.label}</span>
              </div>
            ))}
          </div>
          <div className="mt-3 flex items-center gap-4 border-t border-slate-100 pt-3 text-[9px] text-slate-400">
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-navy-800" /> {locale === 'ar' ? 'الإيراد' : 'Revenue'}</span>
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-blue-200" /> {locale === 'ar' ? 'المصروف' : 'Expenses'}</span>
            <Link href="/org/reports" className="ms-auto flex items-center gap-1 font-bold text-blue-600">{locale === 'ar' ? 'التقرير المالي' : 'Financial report'} <Arrow className="h-3 w-3" /></Link>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="flex items-center gap-1.5 text-sm font-bold text-navy-900"><PieChart className="h-4 w-4 text-blue-500" /> {locale === 'ar' ? 'توزيع المصروفات' : 'Expense breakdown'}</h2>
          <div className="mt-3 flex h-2.5 overflow-hidden rounded-full">
            {expenses.map((expense) => <div key={expense.name} className={expense.tone} style={{ width: `${expense.value}%` }} />)}
          </div>
          <div className="mt-3 space-y-2">
            {expenses.map((expense) => (
              <div key={expense.name} className="flex items-center gap-2 text-[9px]">
                <span className={cn('h-2 w-2 rounded-full', expense.tone)} />
                <span className="flex-1 text-slate-500">{expense.name}</span>
                <span className="font-semibold text-navy-900">{formatMoney(expense.amount, 'YER', locale)}</span>
                <span className="w-8 text-end text-slate-400">{expense.value}%</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.35fr_0.65fr]">
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
            <h2 className="text-sm font-bold text-navy-900">{locale === 'ar' ? 'أحدث الفواتير' : 'Latest invoices'}</h2>
            <div className="flex gap-1 text-[8px] font-bold">
              <span className="rounded-full bg-navy-800 px-2.5 py-1 text-white">{locale === 'ar' ? 'الكل' : 'All'}</span>
              <span className="rounded-full bg-slate-50 px-2.5 py-1 text-slate-500">{locale === 'ar' ? 'غير مدفوعة' : 'Unpaid'}</span>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-start text-[11px]">
              <thead className="bg-slate-50/70 text-[8px] uppercase tracking-wide text-slate-400">
                <tr>
                  <th className="px-4 py-2.5 text-start font-semibold">{locale === 'ar' ? 'الفاتورة' : 'Invoice'}</th>
                  <th className="px-4 py-2.5 text-start font-semibold">{locale === 'ar' ? 'المريض' : 'Patient'}</th>
                  <th className="px-4 py-2.5 text-start font-semibold">{locale === 'ar' ? 'التاريخ' : 'Date'}</th>
                  <th className="px-4 py-2.5 text-start font-semibold">{locale === 'ar' ? 'الإجمالي' : 'Total'}</th>
                  <th className="px-4 py-2.5 text-start font-semibold">{locale === 'ar' ? 'المدفوع' : 'Paid'}</th>
                  <th className="px-4 py-2.5 text-start font-semibold">{locale === 'ar' ? 'الحالة' : 'Status'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {organizationInvoices.map((invoice) => (
                  <tr key={invoice.id} className="transition hover:bg-slate-50/50">
                    <td className="px-4 py-3 font-mono text-[9px] font-semibold text-blue-600">{invoice.number}</td>
                    <td className="px-4 py-3 font-semibold text-navy-900">{invoice.patient}</td>
                    <td className="px-4 py-3 text-[10px] text-slate-500">{formatDate(invoice.date, locale, { day: '2-digit', month: 'short' })}</td>
                    <td className="px-4 py-3 font-bold text-navy-900">{formatMoney(invoice.total, 'YER', locale)}</td>
                    <td className="px-4 py-3 text-slate-500">{formatMoney(invoice.paid, 'YER', locale)}</td>
                    <td className="px-4 py-3">
                      <span className={cn('rounded-full px-2 py-0.5 text-[8px] font-bold',
                        invoice.status === 'مدفوعة' ? 'bg-emerald-50 text-emerald-700' :
                        invoice.status === 'جزئية' ? 'bg-amber-50 text-amber-700' : 'bg-red-50 text-red-600')}>{invoice.status}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <h2 className="flex items-center gap-1.5 text-xs font-bold text-navy-900"><Banknote className="h-4 w-4 text-emerald-500" /> {locale === 'ar' ? 'التسوية القادمة' : 'Next settlement'}</h2>
            <p className="mt-2 text-xl font-extrabold text-navy-900">{formatMoney(412000, 'YER', locale)}</p>
            <p className="text-[9px] text-slate-400">{locale === 'ar' ? 'صافي المستحقات بعد عمولة المنصة (4%)' : 'Net payable after platform fee (4%)'}</p>
            <div className="mt-3 space-y-1.5 text-[9px]">
              <div className="flex justify-between rounded-lg bg-slate-50 px-2.5 py-1.5"><span className="text-slate-500">{locale === 'ar' ? 'إجمالي التحصيل' : 'Gross collected'}</span><span className="font-bold text-navy-900">{formatMoney(429167, 'YER', locale)}</span></div>
              <div className="flex justify-between rounded-lg bg-slate-50 px-2.5 py-1.5"><span className="text-slate-500">{locale === 'ar' ? 'عمولة المنصة' : 'Platform fee'}</span><span className="font-bold text-red-500">-{formatMoney(17167, 'YER', locale)}</span></div>
              <div className="flex justify-between rounded-lg bg-emerald-50 px-2.5 py-1.5"><span className="text-emerald-700">{locale === 'ar' ? 'الصافي' : 'Net'}</span><span className="font-bold text-emerald-700">{formatMoney(412000, 'YER', locale)}</span></div>
            </div>
            <button type="button" className="mt-3 w-full rounded-xl bg-navy-800 py-2 text-[10px] font-bold text-white hover:bg-navy-900">{locale === 'ar' ? 'طلب تسوية' : 'Request settlement'}</button>
          </div>

          <div className="flex items-start gap-2 rounded-2xl border border-amber-200 bg-amber-50 p-3.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <p className="text-[9px] leading-4 text-amber-900">{locale === 'ar' ? '3 فواتير تجاوزت 30 يومًا دون سداد. أرسل تذكيرًا أو راجع سياسة التحصيل.' : '3 invoices are over 30 days overdue. Send a reminder or review the collection policy.'}</p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <h2 className="text-xs font-bold text-navy-900">{locale === 'ar' ? 'سجل المدفوعات' : 'Payment log'}</h2>
            <div className="mt-2 space-y-1.5">
              {[
                { label: 'NBD-INV-1027', value: 5000, time: 'اليوم 10:12' },
                { label: 'NBD-INV-1024', value: 8000, time: 'أمس 12:40' },
                { label: 'NBD-INV-1021', value: 15000, time: 'قبل يومين 16:05' },
              ].map((payment) => (
                <div key={payment.label} className="flex items-center gap-2 rounded-lg bg-slate-50 px-2.5 py-1.5 text-[9px]">
                  <CheckCircle2 className="h-3 w-3 text-emerald-500" />
                  <span className="flex-1 font-mono text-slate-500">{payment.label}</span>
                  <span className="font-bold text-navy-900">{formatMoney(payment.value, 'YER', locale)}</span>
                  <span className="text-slate-400">{payment.time}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
