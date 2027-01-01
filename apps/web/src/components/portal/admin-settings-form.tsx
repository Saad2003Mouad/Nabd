'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, Loader2, Save } from 'lucide-react';

type SettingRow = { key: string; value: unknown };

const LABELS: Record<string, { ar: string; en: string }> = {
  'features.ai': { ar: 'ميزة المساعد الذكي', en: 'AI assistant feature' },
  'features.payments': { ar: 'المدفوعات الإلكترونية', en: 'Online payments' },
  'features.secure_storage': { ar: 'التخزين الآمن للملفات', en: 'Secure file storage' },
  'features.telemedicine': { ar: 'الاستشارات عن بُعد', en: 'Telemedicine' },
  'platform.default_locale': { ar: 'اللغة الافتراضية', en: 'Default locale' },
  'platform.default_currency': { ar: 'العملة الافتراضية', en: 'Default currency' },
};

const EDITABLE_BOOLEANS = ['features.ai', 'features.secure_storage', 'features.telemedicine', 'features.payments'];

function initialString(value: unknown, fallback = '') {
  if (typeof value === 'string') return value;
  if (typeof value === 'boolean' || typeof value === 'number') return String(value);
  return fallback;
}

export function AdminSettingsForm({ locale, settings }: { locale: 'ar' | 'en'; settings: SettingRow[] }) {
  const ar = locale === 'ar';
  const router = useRouter();
  const [drafts, setDrafts] = useState<Record<string, string>>(() =>
    Object.fromEntries(settings.map((setting) => [setting.key, initialString(setting.value)])),
  );
  const [busyKey, setBusyKey] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function save(key: string) {
    const raw = drafts[key] ?? '';
    let value: boolean | string | number = raw;
    if (EDITABLE_BOOLEANS.includes(key)) value = raw === 'true';
    if (key === 'platform.default_currency') {
      const normalized = raw.trim().toUpperCase();
      if (!/^[A-Z]{3}$/.test(normalized)) {
        setError(ar ? 'رمز العملة يجب أن يتكون من 3 أحرف لاتينية.' : 'Currency code must be 3 Latin letters.');
        return;
      }
      value = normalized;
      setDrafts((current) => ({ ...current, [key]: normalized }));
    }
    setBusyKey(key);
    setMessage('');
    setError('');
    try {
      const response = await fetch('/api/v1/admin/settings', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ key, value }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(body?.error?.message || (ar ? 'تعذر حفظ الإعداد.' : 'Could not save the setting.'));
      setMessage(ar ? 'تم حفظ الإعداد وتسجيله في سجل التدقيق.' : 'Setting saved and written to the audit log.');
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : ar ? 'تعذر حفظ الإعداد.' : 'Could not save the setting.');
    } finally {
      setBusyKey('');
    }
  }

  return (
    <div className="space-y-3">
      {message ? <p role="status" className="flex items-start gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-[9px] text-emerald-800"><Check className="mt-0.5 h-3 w-3 shrink-0" />{message}</p> : null}
      {error ? <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[9px] text-rose-700">{error}</p> : null}
      <div className="divide-y divide-slate-100">
        {settings.map((setting) => {
          const label = LABELS[setting.key];
          const editable =
            EDITABLE_BOOLEANS.includes(setting.key) ||
            setting.key === 'platform.default_locale' ||
            setting.key === 'platform.default_currency';
          const value = drafts[setting.key] ?? initialString(setting.value);
          const paymentsBlocked = setting.key === 'features.payments';
          return (
            <div key={setting.key} className="grid gap-2 py-2.5 first:pt-0 last:pb-0 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
              <div className="min-w-0">
                <p className="text-[10px] font-semibold text-navy-900">{label ? (ar ? label.ar : label.en) : setting.key}</p>
                <p className="mt-0.5 font-mono text-[8px] text-slate-400" dir="ltr">{setting.key}</p>
              </div>
              {editable ? (
                <div className="flex flex-wrap items-center gap-1.5">
                  {EDITABLE_BOOLEANS.includes(setting.key) ? (
                    <select
                      value={value}
                      onChange={(event) => setDrafts((current) => ({ ...current, [setting.key]: event.target.value }))}
                      disabled={paymentsBlocked}
                      className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-[10px] font-semibold text-navy-900 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400"
                    >
                      <option value="false">{ar ? 'معطّل (محفوظ)' : 'Disabled (stored)'}</option>
                      <option value="true" disabled={paymentsBlocked}>{ar ? 'مفعّل (محفوظ)' : 'Enabled (stored)'}</option>
                    </select>
                  ) : setting.key === 'platform.default_locale' ? (
                    <select
                      value={value}
                      onChange={(event) => setDrafts((current) => ({ ...current, [setting.key]: event.target.value }))}
                      className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-[10px] font-semibold text-navy-900"
                    >
                      <option value="ar">العربية (ar)</option>
                      <option value="en">English (en)</option>
                    </select>
                  ) : (
                    <input
                      dir="ltr"
                      maxLength={3}
                      value={value}
                      onChange={(event) => setDrafts((current) => ({ ...current, [setting.key]: event.target.value }))}
                      className="h-8 w-20 rounded-lg border border-slate-200 bg-white px-2 font-mono text-[10px] uppercase text-navy-900"
                    />
                  )}
                  <button
                    type="button"
                    onClick={() => void save(setting.key)}
                    disabled={Boolean(busyKey) || paymentsBlocked}
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-[9px] font-bold text-navy-800 disabled:opacity-50"
                  >
                    {busyKey === setting.key ? <Loader2 className="h-3 w-3 animate-spin" /> : <Save className="h-3 w-3" />}
                    {ar ? 'حفظ' : 'Save'}
                  </button>
                  {paymentsBlocked ? (
                    <span className="text-[8px] text-amber-700">{ar ? 'لا توجد بوابة دفع مكتملة' : 'No payment gateway configured'}</span>
                  ) : null}
                </div>
              ) : (
                <code className="max-w-full break-all rounded bg-slate-50 px-2 py-1 text-[9px] text-slate-700" dir="ltr">{JSON.stringify(setting.value)}</code>
              )}
            </div>
          );
        })}
      </div>
      <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[9px] leading-5 text-amber-900">
        {ar
          ? 'هذه القيم تُحفظ في قاعدة البيانات وتُسجَّل في التدقيق، لكنها لا تغيّر مفاتيح النشر ولا تفعّل الخدمات تلقائيًا؛ تفعيل الميزات الفعلي يعتمد على إعدادات الخدمة والربط التقني.'
          : 'These values are stored in the database and audited, but they do not change deployment secrets or activate services automatically. Actual feature activation depends on service configuration and technical integration.'}
      </p>
    </div>
  );
}
