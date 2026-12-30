'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Banknote, CreditCard, FileText, Loader2, Plus, ReceiptText, Wallet, X } from 'lucide-react';
import { cn } from '@nabd/ui-web';
import type { Locale } from '@/lib/i18n';
import { StatusBadge } from './ui';

export type InvoiceRow = {
  id: string;
  number: string;
  status: string;
  patientName: string;
  fileNumber: string;
  total: number;
  paid: number;
  currency: string;
  issuedAtLabel: string;
  dueAtLabel: string | null;
  items: Array<{ id: string; description: string; quantity: number; unitPrice: number }>;
  payments: Array<{ id: string; amount: number; method: string; paidAtLabel: string }>;
};

export type InvoicePatient = { id: string; name: string; fileNumber: string };

export function OrgFinance({
  locale,
  invoices,
  patients,
}: {
  locale: Locale;
  invoices: InvoiceRow[];
  patients: InvoicePatient[];
}) {
  const router = useRouter();
  const ar = locale === 'ar';
  const [openInvoice, setOpenInvoice] = useState(false);
  const [payFor, setPayFor] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({ patientId: patients[0]?.id ?? '', description: '', amount: '', dueAt: '' });
  const [payment, setPayment] = useState({ amount: '', method: 'CASH', reference: '' });

  const money = (value: number, currency: string) =>
    new Intl.NumberFormat(ar ? 'ar-YE' : 'en-US', { style: 'currency', currency, numberingSystem: 'latn', maximumFractionDigits: 0 }).format(value);

  const totals = invoices.reduce(
    (acc, invoice) => {
      acc.billed += invoice.total;
      acc.paid += invoice.paid;
      acc.outstanding += Math.max(0, invoice.total - invoice.paid);
      return acc;
    },
    { billed: 0, paid: 0, outstanding: 0 },
  );

  async function createInvoice(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError('');
    try {
      const response = await fetch('/api/v1/org/invoices', {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          organizationPatientId: form.patientId,
          items: [{ description: form.description.trim(), quantity: 1, unitPrice: Number(form.amount) }],
          ...(form.dueAt ? { dueAt: new Date(`${form.dueAt}T12:00:00`).toISOString() } : {}),
        }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(body?.error?.message || (ar ? 'تعذر إنشاء الفاتورة.' : 'Could not create the invoice.'));
      setOpenInvoice(false);
      setForm({ patientId: patients[0]?.id ?? '', description: '', amount: '', dueAt: '' });
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : ar ? 'تعذر إنشاء الفاتورة.' : 'Could not create the invoice.');
    } finally {
      setLoading(false);
    }
  }

  async function recordPayment(event: React.FormEvent, invoice: InvoiceRow) {
    event.preventDefault();
    setLoading(true);
    setError('');
    try {
      const response = await fetch(`/api/v1/org/invoices/${invoice.id}/payments`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          amount: Number(payment.amount),
          method: payment.method,
          ...(payment.reference.trim() ? { reference: payment.reference.trim() } : {}),
        }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(body?.error?.message || (ar ? 'تعذر تسجيل الدفعة.' : 'Could not record the payment.'));
      setPayFor(null);
      setPayment({ amount: '', method: 'CASH', reference: '' });
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : ar ? 'تعذر تسجيل الدفعة.' : 'Could not record the payment.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        {[
          { label: ar ? 'إجمالي الفواتير' : 'Total billed', value: totals.billed, icon: ReceiptText, tone: 'bg-blue-50 text-blue-600' },
          { label: ar ? 'المحصّل' : 'Collected', value: totals.paid, icon: Wallet, tone: 'bg-emerald-50 text-emerald-600' },
          { label: ar ? 'المتبقي' : 'Outstanding', value: totals.outstanding, icon: Banknote, tone: 'bg-amber-50 text-amber-600' },
        ].map((stat) => (
          <div key={stat.label} className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4">
            <span className={`grid h-9 w-9 place-items-center rounded-xl ${stat.tone}`}><stat.icon className="h-4 w-4" /></span>
            <div><p className="text-lg font-extrabold text-navy-900">{money(stat.value, invoices[0]?.currency ?? 'YER')}</p><p className="text-[9px] text-slate-400">{stat.label}</p></div>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[9px] text-slate-400">{ar ? 'كل الفواتير والمدفوعات مسجلة يدويًا من فريق المؤسسة. لا توجد بوابة دفع إلكتروني.' : 'All invoices and payments are recorded manually by the organization team. There is no online payment gateway.'}</p>
        <button type="button" onClick={() => setOpenInvoice((value) => !value)} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-navy-900 px-4 text-[10px] font-bold text-white">
          <Plus className="h-3.5 w-3.5" /> {ar ? 'فاتورة يدوية' : 'Manual invoice'}
        </button>
      </div>

      {error ? <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[10px] text-rose-700">{error}</p> : null}

      {openInvoice ? (
        <form onSubmit={createInvoice} className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-4">
          <label className="grid gap-1 text-[9px] font-bold text-slate-500">
            {ar ? 'المريض' : 'Patient'}
            <select required value={form.patientId} onChange={(event) => setForm({ ...form, patientId: event.target.value })} className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-semibold text-navy-900 outline-none focus:border-blue-400">
              {patients.map((patient) => <option key={patient.id} value={patient.id}>{patient.name} · {patient.fileNumber}</option>)}
            </select>
          </label>
          <label className="grid gap-1 text-[9px] font-bold text-slate-500">
            {ar ? 'البند' : 'Line item'}
            <input required maxLength={200} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} placeholder={ar ? 'استشارة طبية' : 'Medical consultation'} className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-normal text-navy-900 outline-none focus:border-blue-400" />
          </label>
          <label className="grid gap-1 text-[9px] font-bold text-slate-500">
            {ar ? 'المبلغ' : 'Amount'}
            <input type="number" min={0} step="0.01" required value={form.amount} onChange={(event) => setForm({ ...form, amount: event.target.value })} className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-normal text-navy-900 outline-none focus:border-blue-400" />
          </label>
          <label className="grid gap-1 text-[9px] font-bold text-slate-500">
            {ar ? 'تاريخ الاستحقاق (اختياري)' : 'Due date (optional)'}
            <input type="date" value={form.dueAt} onChange={(event) => setForm({ ...form, dueAt: event.target.value })} className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-normal text-navy-900 outline-none focus:border-blue-400" />
          </label>
          <div className="flex items-end sm:col-span-2 lg:col-span-4">
            <button type="submit" disabled={loading || !patients.length} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-600 px-4 text-[10px] font-bold text-white disabled:opacity-60">
              {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileText className="h-3.5 w-3.5" />}
              {ar ? 'إصدار الفاتورة' : 'Issue invoice'}
            </button>
          </div>
        </form>
      ) : null}

      <div className="space-y-2">
        {invoices.map((invoice) => {
          const remaining = Math.max(0, invoice.total - invoice.paid);
          return (
            <article key={invoice.id} className="rounded-2xl border border-slate-200 bg-white p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="flex items-center gap-2 text-[12px] font-extrabold text-navy-900"><ReceiptText className="h-4 w-4 text-blue-500" />{invoice.number}</p>
                  <p className="mt-0.5 text-[9px] text-slate-500">{invoice.patientName} · {invoice.fileNumber} · {invoice.issuedAtLabel}</p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={invoice.status} locale={locale} />
                  <span className={cn('rounded-full px-2 py-0.5 text-[8px] font-bold', 'bg-slate-100 text-slate-500')}>{ar ? 'يدوي' : 'Manual'}</span>
                </div>
              </div>

              <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_auto]">
                <div className="space-y-1">
                  {invoice.items.map((item) => (
                    <p key={item.id} className="flex justify-between rounded-lg bg-slate-50 px-2.5 py-1.5 text-[9px]">
                      <span className="text-slate-600">{item.description}</span>
                      <span className="font-bold text-navy-800">{money(item.quantity * item.unitPrice, invoice.currency)}</span>
                    </p>
                  ))}
                  {invoice.payments.length ? (
                    <p className="pt-1 text-[8px] text-emerald-600">
                      {ar ? 'مدفوعات: ' : 'Payments: '}{invoice.payments.map((item) => `${item.method} ${money(item.amount, invoice.currency)}`).join(' · ')}
                    </p>
                  ) : null}
                </div>
                <div className="rounded-xl bg-slate-50 px-3 py-2 text-end">
                  <p className="text-[8px] text-slate-400">{ar ? 'الإجمالي' : 'Total'}</p>
                  <p className="text-sm font-extrabold text-navy-900">{money(invoice.total, invoice.currency)}</p>
                  <p className="mt-0.5 text-[8px] text-slate-500">{ar ? 'المدفوع' : 'Paid'}: {money(invoice.paid, invoice.currency)}</p>
                  <p className={cn('text-[8px] font-bold', remaining ? 'text-amber-600' : 'text-emerald-600')}>{ar ? 'المتبقي' : 'Remaining'}: {money(remaining, invoice.currency)}</p>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-[8px] text-slate-400">{invoice.dueAtLabel ? `${ar ? 'الاستحقاق' : 'Due'} ${invoice.dueAtLabel}` : ''}</p>
                  <a
                    href={`/api/v1/org/invoices/${invoice.id}/pdf`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-[9px] font-bold text-navy-800 transition hover:border-blue-300 hover:text-blue-700"
                  >
                    <FileText className="h-3 w-3" /> {ar ? 'تنزيل PDF' : 'Download PDF'}
                  </a>
                </div>
                {remaining > 0 ? (
                  <button type="button" onClick={() => { setPayFor(payFor === invoice.id ? null : invoice.id); setPayment({ amount: String(remaining), method: 'CASH', reference: '' }); }} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 text-[9px] font-bold text-emerald-700">
                    <CreditCard className="h-3 w-3" /> {ar ? 'تسجيل دفعة' : 'Record payment'}
                  </button>
                ) : <span className="text-[9px] font-bold text-emerald-600">{ar ? 'مسددة بالكامل' : 'Fully paid'}</span>}
              </div>

              {payFor === invoice.id ? (
                <form onSubmit={(event) => recordPayment(event, invoice)} className="mt-2 grid gap-2 rounded-xl border border-emerald-100 bg-emerald-50/40 p-3 sm:grid-cols-[120px_1fr_1fr_auto]">
                  <label className="grid gap-1 text-[8px] font-bold text-slate-500">
                    {ar ? 'المبلغ' : 'Amount'}
                    <input type="number" min={0.01} max={remaining} step="0.01" required value={payment.amount} onChange={(event) => setPayment({ ...payment, amount: event.target.value })} className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-[10px] text-navy-900 outline-none focus:border-emerald-400" />
                  </label>
                  <label className="grid gap-1 text-[8px] font-bold text-slate-500">
                    {ar ? 'الطريقة' : 'Method'}
                    <select value={payment.method} onChange={(event) => setPayment({ ...payment, method: event.target.value })} className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-[10px] font-semibold text-navy-900 outline-none focus:border-emerald-400">
                      <option value="CASH">{ar ? 'نقدًا' : 'Cash'}</option>
                      <option value="CARD">{ar ? 'بطاقة' : 'Card'}</option>
                      <option value="BANK_TRANSFER">{ar ? 'حوالة بنكية' : 'Bank transfer'}</option>
                      <option value="WALLET">{ar ? 'محفظة إلكترونية' : 'Mobile wallet'}</option>
                      <option value="OTHER">{ar ? 'أخرى (تأمين/تحويل يدوي)' : 'Other (insurance/manual)'}</option>
                    </select>
                  </label>
                  <label className="grid gap-1 text-[8px] font-bold text-slate-500">
                    {ar ? 'مرجع (اختياري)' : 'Reference (optional)'}
                    <input value={payment.reference} onChange={(event) => setPayment({ ...payment, reference: event.target.value })} className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-[10px] text-navy-900 outline-none focus:border-emerald-400" />
                  </label>
                  <div className="flex items-end gap-1">
                    <button type="submit" disabled={loading} className="inline-flex h-8 items-center gap-1 rounded-lg bg-emerald-600 px-3 text-[9px] font-bold text-white disabled:opacity-60">
                      {loading ? <Loader2 className="h-3 w-3 animate-spin" /> : <Banknote className="h-3 w-3" />}{ar ? 'تسجيل' : 'Save'}
                    </button>
                    <button type="button" onClick={() => setPayFor(null)} className="grid h-8 w-8 place-items-center rounded-lg border border-slate-200 bg-white text-slate-400"><X className="h-3 w-3" /></button>
                  </div>
                </form>
              ) : null}
            </article>
          );
        })}
      </div>

      {!invoices.length ? <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-10 text-center text-[10px] text-slate-500">{ar ? 'لا فواتير بعد.' : 'No invoices yet.'}</p> : null}
    </div>
  );
}
