'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, Loader2, X } from 'lucide-react';
import { cn } from '@nabd/ui-web';
import type { Locale } from '@/lib/i18n';

export type AdminAction = {
  label: string;
  labelEn?: string;
  payload: Record<string, unknown>;
  tone?: 'approve' | 'reject' | 'neutral';
  confirm?: string;
  confirmEn?: string;
  promptNote?: boolean;
  promptLabel?: string;
  promptLabelEn?: string;
};

export function AdminActions({
  locale,
  endpoint,
  actions,
  note,
}: {
  locale: Locale;
  endpoint: string;
  actions: AdminAction[];
  note?: string;
}) {
  const router = useRouter();
  const ar = locale === 'ar';
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  async function run(action: AdminAction) {
    const confirmText = ar ? action.confirm : action.confirmEn ?? action.confirm;
    if (confirmText && !window.confirm(confirmText)) return;
    let payload = action.payload;
    if (action.promptNote) {
      const input = window.prompt(ar ? action.promptLabel ?? 'ملاحظة (اختياري)' : action.promptLabelEn ?? 'Note (optional)', '');
      if (input === null) return;
      if (input.trim()) payload = { ...payload, note: input.trim() };
    }
    setBusy(action.label);
    setError('');
    try {
      const response = await fetch(endpoint, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(body?.error?.message || (ar ? 'تعذر تنفيذ الإجراء.' : 'Could not run the action.'));
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : ar ? 'تعذر تنفيذ الإجراء.' : 'Could not run the action.');
    } finally {
      setBusy('');
    }
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex flex-wrap items-center justify-end gap-1.5">
        {actions.map((action) => {
          const tone = action.tone ?? 'neutral';
          return (
            <button
              key={action.label}
              type="button"
              onClick={() => run(action)}
              disabled={Boolean(busy)}
              className={cn(
                'inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 text-[9px] font-bold disabled:opacity-50',
                tone === 'approve' && 'border-emerald-200 bg-emerald-50 text-emerald-700',
                tone === 'reject' && 'border-rose-200 bg-rose-50 text-rose-700',
                tone === 'neutral' && 'border-slate-200 bg-white text-slate-600',
              )}
            >
              {busy === action.label ? <Loader2 className="h-3 w-3 animate-spin" /> : tone === 'reject' ? <X className="h-3 w-3" /> : <Check className="h-3 w-3" />}
              {ar ? action.label : action.labelEn ?? action.label}
            </button>
          );
        })}
      </div>
      {error ? <p className="text-[9px] text-rose-600">{error}</p> : null}
      {note ? <p className="text-[8px] text-slate-400">{note}</p> : null}
    </div>
  );
}
