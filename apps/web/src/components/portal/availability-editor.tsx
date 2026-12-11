'use client';

import { useState } from 'react';
import { Clock4, Plus, Trash2, Copy, AlertTriangle, CheckCircle2, Save } from 'lucide-react';
import type { Locale } from '@/lib/i18n';

const dayLabels = [
  { ar: 'الأحد', en: 'Sunday' },
  { ar: 'الاثنين', en: 'Monday' },
  { ar: 'الثلاثاء', en: 'Tuesday' },
  { ar: 'الأربعاء', en: 'Wednesday' },
  { ar: 'الخميس', en: 'Thursday' },
  { ar: 'الجمعة', en: 'Friday' },
  { ar: 'السبت', en: 'Saturday' },
];

type Slot = { start: string; end: string; duration: number };

const initial: Record<number, Slot[]> = {
  0: [{ start: '09:00', end: '13:00', duration: 30 }],
  1: [{ start: '09:00', end: '13:00', duration: 30 }, { start: '16:00', end: '20:00', duration: 30 }],
  2: [{ start: '09:00', end: '13:00', duration: 30 }],
  3: [{ start: '09:00', end: '13:00', duration: 30 }, { start: '16:00', end: '20:00', duration: 30 }],
  4: [{ start: '09:00', end: '12:00', duration: 30 }],
  5: [],
  6: [{ start: '10:00', end: '14:00', duration: 30 }],
};

export function AvailabilityEditor({ locale }: { locale: Locale }) {
  const [schedule, setSchedule] = useState(initial);
  const [saved, setSaved] = useState(false);
  const [org, setOrg] = useState('nabd');

  function update(day: number, index: number, patch: Partial<Slot>) {
    setSchedule((current) => ({
      ...current,
      [day]: current[day].map((slot, slotIndex) => (slotIndex === index ? { ...slot, ...patch } : slot)),
    }));
    setSaved(false);
  }

  function add(day: number) {
    setSchedule((current) => ({ ...current, [day]: [...current[day], { start: '09:00', end: '13:00', duration: 30 }] }));
    setSaved(false);
  }

  function remove(day: number, index: number) {
    setSchedule((current) => ({ ...current, [day]: current[day].filter((_, slotIndex) => slotIndex !== index) }));
    setSaved(false);
  }

  function copyToAll(day: number) {
    setSchedule((current) => {
      const template = current[day];
      return Object.fromEntries(Object.keys(current).map((key) => [key, template.map((slot) => ({ ...slot }))]));
    });
    setSaved(false);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-navy-900">{locale === 'ar' ? 'أوقات العمل' : 'Availability'}</h1>
          <p className="mt-1 text-xs text-slate-500">{locale === 'ar' ? 'حدد أوقاتك لكل مؤسسة. يُمنع النظام أي تعارض تلقائيًا.' : 'Set your hours per organization. The system blocks conflicts automatically.'}</p>
        </div>
        <button
          type="button"
          onClick={() => setSaved(true)}
          className="inline-flex h-10 items-center gap-2 rounded-xl bg-navy-800 px-4 text-xs font-bold text-white hover:bg-navy-900"
        >
          <Save className="h-4 w-4" /> {locale === 'ar' ? 'حفظ الأوقات' : 'Save hours'}
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        {[
          { key: 'nabd', name: 'مركز نبض الطبي', branch: 'الفرع الرئيسي' },
          { key: 'raha', name: 'مستشفى راحة', branch: 'المبنى الرئيسي' },
          { key: 'salam', name: 'عيادة السلام', branch: 'فرع المنصورة' },
        ].map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => { setOrg(item.key); setSaved(false); }}
            className={`rounded-xl border px-3.5 py-2 text-start text-[10px] transition ${org === item.key ? 'border-navy-800 bg-navy-800 text-white' : 'border-slate-200 bg-white text-slate-600 hover:border-blue-300'}`}
          >
            <span className="block font-bold">{item.name}</span>
            <span className={`text-[8px] ${org === item.key ? 'text-blue-200' : 'text-slate-400'}`}>{item.branch}</span>
          </button>
        ))}
      </div>

      {saved && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-[10px] font-semibold text-emerald-700">
          <CheckCircle2 className="h-3.5 w-3.5" /> {locale === 'ar' ? 'تم حفظ الأوقات (تجريبيًا).' : 'Hours saved (demo only).'}
        </div>
      )}

      <div className="grid gap-3 lg:grid-cols-[1fr_300px]">
        <div className="space-y-2">
          {dayLabels.map((day, index) => (
            <div key={day.en} className="rounded-2xl border border-slate-200 bg-white p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-50 text-[10px] font-bold text-slate-500">{index + 1}</span>
                  <p className="text-xs font-bold text-navy-900">{locale === 'ar' ? day.ar : day.en}</p>
                  {schedule[index].length === 0 && <span className="rounded-full bg-slate-50 px-2 py-0.5 text-[8px] font-semibold text-slate-400">{locale === 'ar' ? 'إجازة' : 'Off'}</span>}
                </div>
                <div className="flex gap-1.5">
                  <button type="button" onClick={() => copyToAll(index)} className="inline-flex h-7 items-center gap-1 rounded-lg border border-slate-200 px-2 text-[8px] font-bold text-slate-500 hover:bg-slate-50">
                    <Copy className="h-3 w-3" /> {locale === 'ar' ? 'نسخ للكل' : 'Copy all'}
                  </button>
                  <button type="button" onClick={() => add(index)} className="inline-flex h-7 items-center gap-1 rounded-lg bg-blue-50 px-2 text-[8px] font-bold text-blue-700 hover:bg-blue-100">
                    <Plus className="h-3 w-3" /> {locale === 'ar' ? 'إضافة' : 'Add'}
                  </button>
                </div>
              </div>

              {schedule[index].length > 0 && (
                <div className="mt-2.5 space-y-2">
                  {schedule[index].map((slot, slotIndex) => (
                    <div key={slotIndex} className="flex flex-wrap items-center gap-2 rounded-xl bg-slate-50 p-2">
                      <Clock4 className="h-3.5 w-3.5 text-slate-400" />
                      <input type="time" value={slot.start} onChange={(event) => update(index, slotIndex, { start: event.target.value })} className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-[10px]" />
                      <span className="text-[9px] text-slate-400">—</span>
                      <input type="time" value={slot.end} onChange={(event) => update(index, slotIndex, { end: event.target.value })} className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-[10px]" />
                      <select value={slot.duration} onChange={(event) => update(index, slotIndex, { duration: Number(event.target.value) })} className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-[10px]">
                        <option value={15}>15 {locale === 'ar' ? 'د' : 'min'}</option>
                        <option value={20}>20 {locale === 'ar' ? 'د' : 'min'}</option>
                        <option value={30}>30 {locale === 'ar' ? 'د' : 'min'}</option>
                        <option value={45}>45 {locale === 'ar' ? 'د' : 'min'}</option>
                      </select>
                      <button type="button" onClick={() => remove(index, slotIndex)} className="ms-auto inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-500" aria-label="Remove">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>

        <aside className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <h2 className="text-xs font-bold text-navy-900">{locale === 'ar' ? 'ملخص السعة' : 'Capacity summary'}</h2>
            <div className="mt-3 space-y-2 text-[10px]">
              <div className="flex justify-between"><span className="text-slate-400">{locale === 'ar' ? 'ساعات أسبوعية' : 'Weekly hours'}</span><span className="font-bold text-navy-900">34</span></div>
              <div className="flex justify-between"><span className="text-slate-400">{locale === 'ar' ? 'مواعيد ممكنة' : 'Slots'}</span><span className="font-bold text-navy-900">68</span></div>
              <div className="flex justify-between"><span className="text-slate-400">{locale === 'ar' ? 'محجوزة' : 'Booked'}</span><span className="font-bold text-blue-600">38</span></div>
              <div className="flex justify-between"><span className="text-slate-400">{locale === 'ar' ? 'متاحة' : 'Available'}</span><span className="font-bold text-emerald-600">30</span></div>
            </div>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100">
              <div className="h-full w-[56%] rounded-full bg-blue-500" />
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <h2 className="text-xs font-bold text-navy-900">{locale === 'ar' ? 'قواعد الحجز' : 'Booking rules'}</h2>
            <div className="mt-2 grid gap-1.5">
              {[
                { label: locale === 'ar' ? 'أقصى حجز مسبق' : 'Max advance', value: locale === 'ar' ? '60 يومًا' : '60 days' },
                { label: locale === 'ar' ? 'أقل إشعار' : 'Min notice', value: locale === 'ar' ? 'ساعتان' : '2 hours' },
                { label: locale === 'ar' ? 'فاصل بين الزيارات' : 'Buffer', value: locale === 'ar' ? '5 دقائق' : '5 minutes' },
                { label: locale === 'ar' ? 'إلغاء مجاني' : 'Free cancel', value: locale === 'ar' ? '24 ساعة' : '24 hours' },
              ].map((rule) => (
                <div key={rule.label} className="flex items-center justify-between rounded-lg bg-slate-50 px-2.5 py-2 text-[9px]">
                  <span className="text-slate-500">{rule.label}</span>
                  <span className="font-bold text-navy-900">{rule.value}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-start gap-2 rounded-2xl border border-amber-200 bg-amber-50 p-3.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <p className="text-[9px] leading-4 text-amber-900">
              {locale === 'ar' ? 'تعديل الأوقات يؤثر على الحجوزات الجديدة فقط. المواعيد المؤكدة تبقى كما هي.' : 'Editing hours affects new bookings only. Confirmed appointments remain unchanged.'}
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
