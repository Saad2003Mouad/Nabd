'use client';

import { useState } from 'react';
import { ChevronDown, Paperclip } from 'lucide-react';
import { SecureFileManager } from './secure-file-manager';

export function LabOrderReports({
  locale,
  orderId,
  canWrite,
}: {
  locale: 'ar' | 'en';
  orderId: string;
  canWrite: boolean;
}) {
  const ar = locale === 'ar';
  const [open, setOpen] = useState(false);

  return (
    <div className="mt-3 border-t border-slate-100 pt-3">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="inline-flex min-h-9 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-[10px] font-bold text-navy-800"
      >
        <Paperclip className="h-3.5 w-3.5 text-blue-600" />
        {ar ? 'تقارير وملفات المختبر' : 'Lab reports & files'}
        <ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open ? (
        <div className="mt-3">
          <SecureFileManager
            locale={locale}
            endpoint={`/api/v1/org/lab-orders/${orderId}/reports`}
            title={ar ? 'ملفات طلب التحليل' : 'Files for this lab order'}
            accept=".pdf,.jpg,.jpeg,.png,.webp,.txt,.csv,.json,.xml,.md,.doc,.docx"
            canUpload={canWrite}
            canDelete={canWrite}
          />
        </div>
      ) : null}
    </div>
  );
}
