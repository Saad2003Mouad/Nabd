'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { BellRing, Loader2, Megaphone, Send, X } from 'lucide-react';

type Campaign = {
  id: string;
  title: string;
  body: string;
  audience: string;
  status: string;
  recipientCount: number;
  createdCount: number;
  createdAt: string;
};

const statusLabels: Record<string, { ar: string; en: string }> = {
  DRAFT: { ar: 'مسودة', en: 'Draft' }, QUEUED: { ar: 'في قائمة الإرسال', en: 'Queued' }, SENDING: { ar: 'جارٍ الإرسال', en: 'Sending' }, COMPLETED: { ar: 'مكتمل', en: 'Completed' }, CANCELLED: { ar: 'متوقف', en: 'Cancelled' }, FAILED: { ar: 'تعذر الإرسال', en: 'Failed' },
};

export function AdminNotificationCampaigns({ locale, campaigns }: { locale: 'ar' | 'en'; campaigns: Campaign[] }) {
  const ar = locale === 'ar';
  const router = useRouter();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [audience, setAudience] = useState('ALL_ACTIVE');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  async function parse(response: Response) {
    const payload = await response.json().catch(() => null);
    if (!response.ok) throw new Error(payload?.error?.message ?? (ar ? 'تعذر تنفيذ الطلب.' : 'The request could not be completed.'));
    return payload?.data;
  }

  async function processCampaign(id: string) {
    setBusyId(id); setBusy(true); setNotice(''); setError('');
    try {
      const campaign = campaigns.find((item) => item.id === id);
      if (campaign?.status === 'DRAFT' || campaign?.status === 'FAILED') {
        await parse(await fetch(`/api/v1/admin/notification-campaigns/${id}`, { method: 'PATCH', credentials: 'include', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'QUEUE' }) }));
      }
      let data: { campaign: Campaign; done: boolean } | null = null;
      for (let batch = 0; batch < 8; batch += 1) {
        data = await parse(await fetch(`/api/v1/admin/notification-campaigns/${id}/process`, { method: 'POST', credentials: 'include' })) as { campaign: Campaign; done: boolean };
        router.refresh();
        if (data.done) break;
      }
      setNotice(data?.done
        ? (ar ? `اكتمل الإرسال داخل التطبيق إلى ${data.campaign.createdCount.toLocaleString('ar')} حساب.` : `In-app delivery completed for ${data.campaign.createdCount.toLocaleString('en')} accounts.`)
        : (ar ? 'أُرسلت الدفعة الحالية. اضغط «استكمال الإرسال» لمعالجة الدفعة التالية.' : 'The current batch was sent. Select “Continue sending” for the next batch.'));
      router.refresh();
    } catch (caught) { setError(caught instanceof Error ? caught.message : ar ? 'تعذر إرسال الحملة.' : 'Could not send the campaign.'); }
    finally { setBusy(false); setBusyId(null); }
  }

  async function createAndSend(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(''); setNotice('');
    try {
      const data = await parse(await fetch('/api/v1/admin/notification-campaigns', { method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ title, body, audience }) }));
      setTitle(''); setBody(''); router.refresh();
      await parse(await fetch(`/api/v1/admin/notification-campaigns/${data.campaign.id}`, { method: 'PATCH', credentials: 'include', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'QUEUE' }) }));
      await processCampaign(data.campaign.id);
    } catch (caught) { setError(caught instanceof Error ? caught.message : ar ? 'تعذر إنشاء الحملة.' : 'Could not create the campaign.'); }
    finally { setBusy(false); }
  }

  async function cancel(id: string) {
    setBusyId(id); setBusy(true); setError(''); setNotice('');
    try {
      await parse(await fetch(`/api/v1/admin/notification-campaigns/${id}`, { method: 'PATCH', credentials: 'include', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'CANCEL' }) }));
      setNotice(ar ? 'تم إيقاف الحملة.' : 'Campaign cancelled.'); router.refresh();
    } catch (caught) { setError(caught instanceof Error ? caught.message : ar ? 'تعذر إيقاف الحملة.' : 'Could not cancel the campaign.'); }
    finally { setBusy(false); setBusyId(null); }
  }

  const inputClass = 'h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs outline-none focus:border-red-400';
  return <div className="space-y-5">
    <form onSubmit={createAndSend} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
      <div className="flex items-center gap-2"><Megaphone className="h-4 w-4 text-red-600" /><h2 className="text-sm font-extrabold text-navy-950">{ar ? 'إرسال إعلان عام للمستخدمين' : 'Send a platform announcement'}</h2></div>
      <div className="grid gap-3 sm:grid-cols-[1fr_220px]">
        <label className="space-y-1 text-[10px] font-bold text-slate-500">{ar ? 'عنوان الإشعار' : 'Notification title'}<input required minLength={3} maxLength={140} value={title} onChange={(e) => setTitle(e.target.value)} className={inputClass} /></label>
        <label className="space-y-1 text-[10px] font-bold text-slate-500">{ar ? 'المستلمون' : 'Audience'}<select value={audience} onChange={(e) => setAudience(e.target.value)} className={inputClass}><option value="ALL_ACTIVE">{ar ? 'كل الحسابات النشطة' : 'All active accounts'}</option><option value="PATIENTS">{ar ? 'حسابات المرضى' : 'Patient accounts'}</option><option value="DOCTORS">{ar ? 'حسابات الأطباء' : 'Doctor accounts'}</option></select></label>
      </div>
      <label className="block space-y-1 text-[10px] font-bold text-slate-500">{ar ? 'نص الإشعار' : 'Message'}<textarea required minLength={5} maxLength={1000} rows={4} value={body} onChange={(e) => setBody(e.target.value)} className="w-full rounded-xl border border-slate-200 p-3 text-xs leading-6 outline-none focus:border-red-400" /></label>
      <div className="flex items-start gap-2 rounded-xl border border-blue-100 bg-blue-50 p-3 text-[10px] leading-5 text-blue-900"><BellRing className="mt-0.5 h-3.5 w-3.5 shrink-0" /><p>{ar ? 'يُرسل إلى مركز الإشعارات داخل التطبيق فقط، ويحترم تعطيل المستخدم لهذه القناة. لا تضع معلومات صحية أو شخصية في رسالة عامة. البريد وSMS والدفع للأجهزة غير مفعّلة بعد.' : 'Delivered to the in-app notification center only, honoring channel opt-outs. Do not include personal or health information in a broadcast. Email, SMS, and push are not configured yet.'}</p></div>
      {notice ? <p role="status" className="rounded-lg bg-emerald-50 p-2 text-xs text-emerald-800">{notice}</p> : null}{error ? <p role="alert" className="rounded-lg bg-red-50 p-2 text-xs text-red-800">{error}</p> : null}
      <button disabled={busy} className="inline-flex h-10 items-center gap-2 rounded-xl bg-navy-900 px-4 text-xs font-bold text-white disabled:opacity-60">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}{ar ? 'إنشاء وإرسال' : 'Create and send'}</button>
    </form>

    <section className="space-y-3">
      <h2 className="text-sm font-extrabold text-navy-950">{ar ? 'سجل الحملات' : 'Campaign history'}</h2>
      {campaigns.length ? campaigns.map((campaign) => <article key={campaign.id} className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><p className="font-bold text-navy-950">{campaign.title}</p><span className="rounded-full bg-slate-100 px-2 py-1 text-[9px] font-bold">{statusLabels[campaign.status]?.[ar ? 'ar' : 'en'] ?? campaign.status}</span></div><p className="mt-1 line-clamp-2 text-[10px] leading-5 text-slate-500">{campaign.body}</p><p className="mt-1 text-[9px] text-slate-400">{campaign.audience === 'PATIENTS' ? (ar ? 'المرضى' : 'Patients') : campaign.audience === 'DOCTORS' ? (ar ? 'الأطباء' : 'Doctors') : (ar ? 'كل النشطين' : 'All active')} · {campaign.createdCount.toLocaleString(ar ? 'ar' : 'en')} {ar ? 'تم تسليمهم' : 'delivered'} · {new Date(campaign.createdAt).toLocaleDateString(ar ? 'ar' : 'en')}</p></div>
        <div className="flex shrink-0 flex-wrap gap-2">{['DRAFT', 'FAILED', 'QUEUED', 'SENDING'].includes(campaign.status) ? <button disabled={busy} onClick={() => processCampaign(campaign.id)} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-700 px-3 text-[10px] font-bold text-white disabled:opacity-50">{busyId === campaign.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}{campaign.status === 'DRAFT' || campaign.status === 'FAILED' ? (ar ? 'إرسال' : 'Send') : (ar ? 'استكمال الإرسال' : 'Continue sending')}</button> : null}{['QUEUED', 'SENDING'].includes(campaign.status) ? <button disabled={busy} onClick={() => cancel(campaign.id)} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-[10px] font-bold text-slate-600 disabled:opacity-50"><X className="h-3.5 w-3.5" />{ar ? 'إيقاف' : 'Cancel'}</button> : null}</div>
      </article>) : <p className="rounded-xl border border-dashed border-slate-300 bg-white p-5 text-center text-xs text-slate-500">{ar ? 'لا توجد حملات حتى الآن.' : 'No campaigns yet.'}</p>}
    </section>
  </div>;
}
