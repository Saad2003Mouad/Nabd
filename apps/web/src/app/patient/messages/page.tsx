import { Search, Paperclip, Send, ShieldCheck, CheckCheck } from 'lucide-react';
import { getLocale } from '@/lib/i18n';
import { messages } from '@/lib/demo-data';
import { localizeMessage } from '@/lib/demo-i18n';

export default async function PatientMessagesPage() {
  const locale = await getLocale();
  const t = (ar: string, en: string) => (locale === 'ar' ? ar : en);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-navy-900">{locale === 'ar' ? 'الرسائل' : 'Messages'}</h1>
        <p className="mt-1 text-xs text-slate-500">{locale === 'ar' ? 'تواصل آمن مع طبيبك ومؤسستك. لا تشارك معلومات حساسة خارج القنوات المعتمدة.' : 'Secure messaging with your doctor and organization. Do not share sensitive information outside approved channels.'}</p>
      </div>

      <div className="grid overflow-hidden rounded-2xl border border-slate-200 bg-white lg:grid-cols-[320px_1fr]">
        <aside className="border-e border-slate-100">
          <div className="border-b border-slate-100 p-3">
            <div className="relative">
              <Search className="pointer-events-none absolute start-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input placeholder={locale === 'ar' ? 'بحث في المحادثات…' : 'Search conversations…'} className="h-9 w-full rounded-xl bg-slate-50 ps-8 pe-3 text-[11px] outline-none" />
            </div>
          </div>
          <div className="divide-y divide-slate-100">
            {messages.map((message, index) => {
              const view = localizeMessage(message, locale);
              return (
              <button key={message.id} type="button" className={`flex w-full items-start gap-2.5 px-4 py-3 text-start transition ${index === 0 ? 'bg-blue-50/60' : 'hover:bg-slate-50'}`}>
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-100 text-[11px] font-bold text-navy-800">{view.avatar}</span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-[11px] font-bold text-navy-900">{view.from}</p>
                    <span className="shrink-0 text-[8px] text-slate-400">{view.time}</span>
                  </div>
                  <p className="mt-0.5 line-clamp-2 text-[10px] leading-5 text-slate-500">{view.preview}</p>
                </div>
                {message.unread && <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-500" />}
              </button>
              );
            })}
          </div>
          <div className="p-3">
            <div className="flex items-start gap-2 rounded-xl bg-emerald-50 px-3 py-2">
              <ShieldCheck className="mt-0.5 h-3.5 w-3.5 text-emerald-600" />
              <p className="text-[9px] leading-4 text-emerald-800">{locale === 'ar' ? 'المحادثات مشفرة وتخضع لسياسة الخصوصية.' : 'Conversations are encrypted and governed by the privacy policy.'}</p>
            </div>
          </div>
        </aside>

        <section className="flex min-h-[520px] flex-col">
          <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-100 text-[11px] font-bold text-navy-800">{t('س', 'S')}</span>
            <div>
              <p className="text-xs font-bold text-navy-900">{t('د. سارة العبسي', 'Dr. Sara Alabsi')}</p>
              <p className="text-[9px] text-emerald-600">● {locale === 'ar' ? 'متصل الآن' : 'Online now'}</p>
            </div>
            <span className="ms-auto rounded-full bg-slate-50 px-2 py-0.5 text-[8px] font-semibold text-slate-500">{locale === 'ar' ? 'استشارة طب أسرة' : 'Family medicine'}</span>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto bg-slate-50/40 p-5">
            <div className="flex justify-center">
              <span className="rounded-full bg-white px-3 py-1 text-[8px] text-slate-400 ring-1 ring-slate-100">{locale === 'ar' ? 'اليوم' : 'Today'}</span>
            </div>
            <Message side="in" text={locale === 'ar' ? 'صباح الخير أمل، اطلعت على نتائج تحاليلك الأخيرة. الهيموغلوبين والسكر ضمن المعدل الطبيعي.' : 'Good morning Amal. I reviewed your recent labs — hemoglobin and glucose are within normal range.'} time={t('10:18 ص', '10:18 AM')} />
            <Message side="in" text={locale === 'ar' ? 'هل لديك أي أعراض جديدة منذ آخر زيارة؟ دوخة، خفقان، أو صداع؟' : 'Any new symptoms since your last visit? Dizziness, palpitations, or headache?'} time={t('10:20 ص', '10:20 AM')} />
            <Message side="out" text={locale === 'ar' ? 'صباح النور دكتورة. لا، الحمد لله. فقط بعض التعب بعد العمل.' : 'Good morning, doctor. No, thank God. Just some fatigue after work.'} time={t('10:22 ص', '10:22 AM')} />
            <Message side="in" text={locale === 'ar' ? 'جيد. استمري على الدواء بنفس الجرعة وسجلّي الضغط مرتين يوميًا هذا الأسبوع. سنراجعه في موعدك اليوم.' : 'Good. Continue the same dose and log your blood pressure twice daily this week. We will review it at today’s appointment.'} time={t('10:24 ص', '10:24 AM')} />
            <div className="flex justify-end">
              <span className="flex items-center gap-1 text-[8px] text-slate-400">
                <CheckCheck className="h-3 w-3 text-blue-500" /> {locale === 'ar' ? 'تم القراءة' : 'Read'} · {t('10:24 ص', '10:24 AM')}
              </span>
            </div>
          </div>

          <div className="border-t border-slate-100 p-3">
            <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white p-1.5">
              <button type="button" className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-50" aria-label="Attach"><Paperclip className="h-4 w-4" /></button>
              <input placeholder={locale === 'ar' ? 'اكتب رسالتك…' : 'Write a message…'} className="h-8 flex-1 bg-transparent text-[11px] outline-none" />
              <button type="button" className="flex h-8 w-8 items-center justify-center rounded-lg bg-navy-800 text-white hover:bg-navy-900" aria-label="Send"><Send className="h-3.5 w-3.5" /></button>
            </div>
            <p className="mt-1.5 text-center text-[8px] text-slate-400">{locale === 'ar' ? 'لا ترسل معلومات طارئة. في الحالات الحرجة اتصل بالطوارئ.' : 'Do not send emergencies. For urgent cases, call emergency services.'}</p>
          </div>
        </section>
      </div>
    </div>
  );
}

function Message({ side, text, time }: { side: 'in' | 'out'; text: string; time: string }) {
  return (
    <div className={`flex ${side === 'out' ? 'justify-end' : 'justify-start'}`}>
      <div className={`max-w-[80%] rounded-2xl px-3.5 py-2.5 text-[11px] leading-6 ${side === 'out' ? 'bg-navy-800 text-white' : 'bg-white text-slate-700 shadow-sm ring-1 ring-slate-100'}`}>
        <p>{text}</p>
        <p className={`mt-1 text-[8px] ${side === 'out' ? 'text-blue-200' : 'text-slate-400'}`}>{time}</p>
      </div>
    </div>
  );
}
