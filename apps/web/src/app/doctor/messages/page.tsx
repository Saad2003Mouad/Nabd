import { Search, Paperclip, Send, ShieldCheck, CheckCheck, UserRound } from 'lucide-react';
import { getLocale } from '@/lib/i18n';

const threads = [
  { id: 't1', from: 'أمل محمد الحميري', role: 'مريضة · NBD-10428', preview: 'شكرًا دكتورة، سأبدأ بتسجيل الضغط من اليوم.', time: '10:26 ص', unread: false, avatar: 'أ' },
  { id: 't2', from: 'خالد صالح الشرعبي', role: 'مريض · NBD-10290', preview: 'هل أستمر على نفس جرعة الميتفورمين؟', time: '9:40 ص', unread: true, avatar: 'خ' },
  { id: 't3', from: 'هدى علي العزي', role: 'مريضة · NBD-10502', preview: 'الصداع تحسن بعد الدواء، لكنه عاد أمس.', time: 'أمس', unread: true, avatar: 'ه' },
  { id: 't4', from: 'مركز نبض الطبي', role: 'إدارة المؤسسة', preview: 'تذكير: اجتماع الأطباء الأسبوعي الخميس 12:00.', time: 'أمس', unread: false, avatar: 'ن' },
  { id: 't5', from: 'د. يوسف الريمي', role: 'زميل — باطنة', preview: 'أرسلت لك نتيجة تحليل المريض عبدالله المطري.', time: 'قبل يومين', unread: false, avatar: 'ي' },
];

export default async function DoctorMessagesPage() {
  const locale = await getLocale();

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-navy-900">{locale === 'ar' ? 'الرسائل' : 'Messages'}</h1>
        <p className="mt-1 text-xs text-slate-500">{locale === 'ar' ? 'رسائل المرضى والزملاء داخل المؤسسة. الردود السريرية تُسجَّل في ملف المريض عند الحاجة.' : 'Patient and colleague messages within the organization. Clinical replies can be attached to the chart.'}</p>
      </div>

      <div className="grid overflow-hidden rounded-2xl border border-slate-200 bg-white lg:grid-cols-[340px_1fr]">
        <aside className="border-e border-slate-100">
          <div className="border-b border-slate-100 p-3">
            <div className="relative">
              <Search className="pointer-events-none absolute start-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input placeholder={locale === 'ar' ? 'بحث في الرسائل…' : 'Search messages…'} className="h-9 w-full rounded-xl bg-slate-50 ps-8 pe-3 text-[11px] outline-none" />
            </div>
            <div className="mt-2 flex gap-1">
              <span className="rounded-full bg-navy-800 px-2.5 py-1 text-[8px] font-bold text-white">{locale === 'ar' ? 'الكل' : 'All'}</span>
              <span className="rounded-full bg-slate-50 px-2.5 py-1 text-[8px] font-bold text-slate-500">{locale === 'ar' ? 'مرضى' : 'Patients'}</span>
              <span className="rounded-full bg-slate-50 px-2.5 py-1 text-[8px] font-bold text-slate-500">{locale === 'ar' ? 'زملاء' : 'Colleagues'}</span>
            </div>
          </div>
          <div className="divide-y divide-slate-100">
            {threads.map((thread, index) => (
              <button key={thread.id} type="button" className={`flex w-full items-start gap-2.5 px-4 py-3 text-start transition ${index === 0 ? 'bg-blue-50/60' : 'hover:bg-slate-50'}`}>
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-100 text-[11px] font-bold text-navy-800">{thread.avatar}</span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-[11px] font-bold text-navy-900">{thread.from}</p>
                    <span className="shrink-0 text-[8px] text-slate-400">{thread.time}</span>
                  </div>
                  <p className="truncate text-[8px] text-slate-400">{thread.role}</p>
                  <p className="mt-0.5 line-clamp-2 text-[10px] leading-5 text-slate-500">{thread.preview}</p>
                </div>
                {thread.unread && <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-500" />}
              </button>
            ))}
          </div>
        </aside>

        <section className="flex min-h-[540px] flex-col">
          <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-100 text-[11px] font-bold text-navy-800">أ</span>
            <div>
              <p className="text-xs font-bold text-navy-900">أمل محمد الحميري</p>
              <p className="text-[9px] text-slate-400">NBD-10428 · {locale === 'ar' ? 'مريضة نشطة' : 'Active patient'}</p>
            </div>
            <a href="/doctor/patients/amal" className="ms-auto inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 text-[9px] font-bold text-navy-800 hover:bg-slate-50">
              <UserRound className="h-3 w-3" /> {locale === 'ar' ? 'فتح الملف' : 'Open chart'}
            </a>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto bg-slate-50/40 p-5">
            <div className="flex justify-center"><span className="rounded-full bg-white px-3 py-1 text-[8px] text-slate-400 ring-1 ring-slate-100">{locale === 'ar' ? 'اليوم' : 'Today'}</span></div>
            <Bubble side="in" text={locale === 'ar' ? 'صباح الخير دكتورة، قمت بتسجيل الضغط صباح اليوم 130/84.' : 'Good morning doctor, I logged my pressure this morning: 130/84.'} time="9:55 ص" />
            <Bubble side="out" text={locale === 'ar' ? 'ممتاز، هذا ضمن المعدل المقبول. استمري على نفس الجرعة.' : 'Excellent, that is within the acceptable range. Continue the same dose.'} time="10:05 ص" />
            <Bubble side="in" text={locale === 'ar' ? 'هل أحتاج تحليلًا جديدًا قبل الموعد؟' : 'Do I need a new lab test before the appointment?'} time="10:12 ص" />
            <Bubble side="out" text={locale === 'ar' ? 'لا حاجة الآن. سنجري تقييمًا شاملًا في موعدك اليوم 4:30 م.' : 'Not right now. We will do a full review at your appointment today at 4:30 PM.'} time="10:20 ص" />
            <Bubble side="in" text={locale === 'ar' ? 'شكرًا دكتورة، سأبدأ بتسجيل الضغط من اليوم.' : 'Thank you doctor, I will start logging my pressure today.'} time="10:26 ص" />
            <div className="flex justify-start">
              <span className="flex items-center gap-1 text-[8px] text-slate-400"><CheckCheck className="h-3 w-3 text-blue-500" /> {locale === 'ar' ? 'تم القراءة' : 'Read'} · 10:26 ص</span>
            </div>
          </div>

          <div className="border-t border-slate-100 p-3">
            <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white p-1.5">
              <button type="button" className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-50" aria-label="Attach"><Paperclip className="h-4 w-4" /></button>
              <input placeholder={locale === 'ar' ? 'اكتب ردًا سريريًا…' : 'Write a clinical reply…'} className="h-8 flex-1 bg-transparent text-[11px] outline-none" />
              <button type="button" className="flex h-8 w-8 items-center justify-center rounded-lg bg-navy-800 text-white hover:bg-navy-900" aria-label="Send"><Send className="h-3.5 w-3.5" /></button>
            </div>
            <div className="mt-1.5 flex items-center justify-center gap-1.5 text-[8px] text-slate-400">
              <ShieldCheck className="h-3 w-3 text-emerald-500" />
              {locale === 'ar' ? 'الرسائل الطبية محفوظة في سجل المريض وقابلة للتدقيق.' : 'Clinical messages are stored in the patient record and auditable.'}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

function Bubble({ side, text, time }: { side: 'in' | 'out'; text: string; time: string }) {
  return (
    <div className={`flex ${side === 'out' ? 'justify-end' : 'justify-start'}`}>
      <div className={`max-w-[80%] rounded-2xl px-3.5 py-2.5 text-[11px] leading-6 ${side === 'out' ? 'bg-navy-800 text-white' : 'bg-white text-slate-700 shadow-sm ring-1 ring-slate-100'}`}>
        <p>{text}</p>
        <p className={`mt-1 text-[8px] ${side === 'out' ? 'text-blue-200' : 'text-slate-400'}`}>{time}</p>
      </div>
    </div>
  );
}
