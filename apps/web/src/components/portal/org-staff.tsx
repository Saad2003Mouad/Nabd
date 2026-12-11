'use client';

import { useState } from 'react';
import {
  UserCog, UserPlus, Search, ShieldCheck, X, Mail, Check, Clock, MoreHorizontal,
  KeyRound, Users, Stethoscope, Briefcase, ChevronDown,
} from 'lucide-react';
import { cn } from '@nabd/ui-web';
import type { Locale } from '@/lib/i18n';
import { organizationStaff } from '@/lib/demo-data';

type Staff = { id: string; name: string; role: string; email: string; status: string; lastActive: string };

const roleOptions = [
  { ar: 'مالك المؤسسة', en: 'Owner', key: 'OWNER' },
  { ar: 'مدير العمليات', en: 'Operations manager', key: 'MANAGER' },
  { ar: 'طبيب', en: 'Doctor', key: 'DOCTOR' },
  { ar: 'استقبال', en: 'Receptionist', key: 'RECEPTION' },
  { ar: 'محاسب', en: 'Accountant', key: 'ACCOUNTANT' },
  { ar: 'ممرض', en: 'Nurse', key: 'NURSE' },
];

const permissions = [
  { label: { ar: 'المواعيد', en: 'Appointments' }, owner: true, manager: true, doctor: true, reception: true, accountant: false },
  { label: { ar: 'السجلات الطبية', en: 'Medical records' }, owner: true, manager: false, doctor: true, reception: false, accountant: false },
  { label: { ar: 'المرضى', en: 'Patients' }, owner: true, manager: true, doctor: true, reception: true, accountant: false },
  { label: { ar: 'الموظفون', en: 'Staff' }, owner: true, manager: true, doctor: false, reception: false, accountant: false },
  { label: { ar: 'المالية', en: 'Finance' }, owner: true, manager: true, doctor: false, reception: false, accountant: true },
  { label: { ar: 'الإعدادات', en: 'Settings' }, owner: true, manager: false, doctor: false, reception: false, accountant: false },
];

export function OrgStaff({ locale }: { locale: Locale }) {
  const [staff, setStaff] = useState<Staff[]>(organizationStaff);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', role: 'RECEPTION' });

  const filtered = staff.filter((member) => !query.trim() || `${member.name} ${member.email} ${member.role}`.includes(query.trim()));

  function invite(event: React.FormEvent) {
    event.preventDefault();
    const role = roleOptions.find((item) => item.key === form.role);
    if (!form.name.trim() || !form.email.trim()) return;
    setStaff((current) => [
      ...current,
      { id: `s_${Date.now()}`, name: form.name, role: locale === 'ar' ? role?.ar ?? '' : role?.en ?? '', email: form.email, status: 'INVITED', lastActive: '—' },
    ]);
    setOpen(false);
    setForm({ name: '', email: '', role: 'RECEPTION' });
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-navy-900">{locale === 'ar' ? 'الموظفون والأدوار' : 'Staff & roles'}</h1>
          <p className="mt-1 text-xs text-slate-500">
            {locale === 'ar' ? 'أضف فريقك وامنح كل شخص أقل صلاحية يحتاجها فقط.' : 'Add your team and grant each person the least privilege they need.'}
          </p>
        </div>
        <button type="button" onClick={() => setOpen(true)} className="inline-flex h-10 items-center gap-2 rounded-xl bg-navy-800 px-4 text-xs font-bold text-white hover:bg-navy-900">
          <UserPlus className="h-4 w-4" /> {locale === 'ar' ? 'دعوة موظف' : 'Invite staff'}
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: locale === 'ar' ? 'إجمالي الفريق' : 'Team size', value: staff.length, icon: Users, tone: 'bg-slate-100 text-slate-600' },
          { label: locale === 'ar' ? 'أطباء' : 'Doctors', value: 9, icon: Stethoscope, tone: 'bg-blue-50 text-blue-600' },
          { label: locale === 'ar' ? 'إداريون' : 'Administrative', value: 4, icon: Briefcase, tone: 'bg-amber-50 text-amber-600' },
          { label: locale === 'ar' ? 'دعوات معلقة' : 'Pending invites', value: staff.filter((member) => member.status === 'INVITED').length, icon: Mail, tone: 'bg-emerald-50 text-emerald-600' },
        ].map((stat) => (
          <div key={stat.label} className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4">
            <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${stat.tone}`}><stat.icon className="h-4.5 w-4.5" /></span>
            <div><p className="text-lg font-extrabold text-navy-900">{stat.value}</p><p className="text-[9px] text-slate-400">{stat.label}</p></div>
          </div>
        ))}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 p-3">
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute start-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={locale === 'ar' ? 'ابحث بالاسم أو البريد…' : 'Search name or email…'} className="h-9 w-full rounded-xl bg-slate-50 ps-8 pe-3 text-[10px] outline-none focus:bg-white focus:ring-2 focus:ring-blue-500/10" />
          </div>
          <span className="ms-auto flex items-center gap-1 text-[9px] text-slate-400"><KeyRound className="h-3 w-3" /> {locale === 'ar' ? 'الصلاحيات تُطبَّق على مستوى المؤسسة' : 'Permissions apply at organization level'}</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-start text-[11px]">
            <thead className="bg-slate-50/70 text-[8px] uppercase tracking-wide text-slate-400">
              <tr>
                <th className="px-4 py-2.5 text-start font-semibold">{locale === 'ar' ? 'الموظف' : 'Staff member'}</th>
                <th className="px-4 py-2.5 text-start font-semibold">{locale === 'ar' ? 'الدور' : 'Role'}</th>
                <th className="hidden px-4 py-2.5 text-start font-semibold sm:table-cell">{locale === 'ar' ? 'البريد' : 'Email'}</th>
                <th className="px-4 py-2.5 text-start font-semibold">{locale === 'ar' ? 'آخر نشاط' : 'Last active'}</th>
                <th className="px-4 py-2.5 text-start font-semibold">{locale === 'ar' ? 'الحالة' : 'Status'}</th>
                <th className="px-4 py-2.5" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((member) => (
                <tr key={member.id} className="transition hover:bg-slate-50/60">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-50 text-[10px] font-bold text-navy-800">{member.name.replace('د. ', '').replace('أ. ', '').charAt(0)}</span>
                      <p className="font-bold text-navy-900">{member.name}</p>
                    </div>
                  </td>
                  <td className="px-4 py-3"><span className="rounded-full bg-slate-100 px-2 py-0.5 text-[8px] font-bold text-slate-600">{member.role}</span></td>
                  <td className="hidden px-4 py-3 text-slate-500 sm:table-cell" dir="ltr">{member.email}</td>
                  <td className="px-4 py-3 text-slate-500">{member.lastActive}</td>
                  <td className="px-4 py-3">
                    <span className={cn('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[8px] font-bold', member.status === 'ACTIVE' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700')}>
                      {member.status === 'ACTIVE' ? <Check className="h-2.5 w-2.5" /> : <Clock className="h-2.5 w-2.5" />}
                      {member.status === 'ACTIVE' ? (locale === 'ar' ? 'نشط' : 'Active') : (locale === 'ar' ? 'مدعو' : 'Invited')}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-end">
                    <button type="button" className="rounded-lg p-1 text-slate-400 hover:bg-slate-100" aria-label="Actions"><MoreHorizontal className="h-4 w-4" /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <div className="rounded-2xl border border-slate-200 bg-white">
          <div className="border-b border-slate-100 px-5 py-3.5">
            <h2 className="flex items-center gap-1.5 text-sm font-bold text-navy-900"><ShieldCheck className="h-4 w-4 text-emerald-500" /> {locale === 'ar' ? 'مصفوفة الصلاحيات' : 'Permission matrix'}</h2>
            <p className="mt-0.5 text-[9px] text-slate-400">{locale === 'ar' ? 'ملخص مبسط — الأدوار التفصيلية قابلة للتخصيص.' : 'A simplified view — granular roles are customizable.'}</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-[10px]">
              <thead className="bg-slate-50/70 text-[8px] text-slate-400">
                <tr>
                  <th className="px-4 py-2 text-start font-semibold">{locale === 'ar' ? 'الصلاحية' : 'Permission'}</th>
                  {[['Owner', 'المالك'], ['Manager', 'المدير'], ['Doctor', 'الطبيب'], ['Reception', 'الاستقبال'], ['Finance', 'المالية']].map(([, label]) => (
                    <th key={label} className="px-2 py-2 text-center font-semibold">{label}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {permissions.map((permission) => (
                  <tr key={permission.label.en}>
                    <td className="px-4 py-2.5 font-semibold text-navy-900">{locale === 'ar' ? permission.label.ar : permission.label.en}</td>
                    {[permission.owner, permission.manager, permission.doctor, permission.reception, permission.accountant].map((value, index) => (
                      <td key={index} className="px-2 py-2.5 text-center">
                        {value
                          ? <Check className="mx-auto h-3.5 w-3.5 text-emerald-500" />
                          : <span className="text-slate-200">—</span>}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <h2 className="text-xs font-bold text-navy-900">{locale === 'ar' ? 'حوكمة الوصول' : 'Access governance'}</h2>
            <ul className="mt-2 grid gap-2 text-[9px] leading-4 text-slate-500">
              <li className="flex gap-2"><Check className="mt-0.5 h-3 w-3 shrink-0 text-emerald-500" /> {locale === 'ar' ? 'أقل صلاحية ممكنة لكل دور.' : 'Least privilege for every role.'}</li>
              <li className="flex gap-2"><Check className="mt-0.5 h-3 w-3 shrink-0 text-emerald-500" /> {locale === 'ar' ? 'سجل تدقيق لكل تغيير صلاحيات.' : 'Audit log for every permission change.'}</li>
              <li className="flex gap-2"><Check className="mt-0.5 h-3 w-3 shrink-0 text-emerald-500" /> {locale === 'ar' ? 'إلغاء الوصول فورًا عند إنهاء الخدمة.' : 'Instant revocation when employment ends.'}</li>
            </ul>
          </div>
          <div className="flex items-start gap-2 rounded-2xl border border-amber-200 bg-amber-50 p-4">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <p className="text-[9px] leading-4 text-amber-900">
              {locale === 'ar' ? 'لا يمكن حذف المالك الوحيد للمؤسسة. عيّن مالكًا آخر قبل تغيير الدور.' : 'The sole organization owner cannot be removed. Assign another owner before changing the role.'}
            </p>
          </div>
        </div>
      </div>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button type="button" className="absolute inset-0 bg-navy-950/50 backdrop-blur-sm" onClick={() => setOpen(false)} aria-label="Close" />
          <form onSubmit={invite} className="relative w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-navy-900">{locale === 'ar' ? 'دعوة موظف' : 'Invite a staff member'}</h2>
              <button type="button" onClick={() => setOpen(false)} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100" aria-label="Close"><X className="h-4 w-4" /></button>
            </div>
            <p className="mt-1 rounded-lg bg-amber-50 px-2.5 py-1.5 text-[9px] font-semibold text-amber-700">{locale === 'ar' ? 'عرض تجريبي — لن تُرسل دعوة فعلية.' : 'Demo preview — no real invitation is sent.'}</p>
            <label className="mt-3 grid gap-1 text-[10px] font-semibold text-slate-600">
              {locale === 'ar' ? 'الاسم الكامل' : 'Full name'}
              <input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required className="h-9 rounded-xl border border-slate-200 px-2.5 text-xs font-normal outline-none focus:border-blue-400" />
            </label>
            <label className="mt-2 grid gap-1 text-[10px] font-semibold text-slate-600">
              {locale === 'ar' ? 'البريد الإلكتروني' : 'Email'}
              <input type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} required dir="ltr" className="h-9 rounded-xl border border-slate-200 px-2.5 text-xs font-normal outline-none focus:border-blue-400" />
            </label>
            <label className="mt-2 grid gap-1 text-[10px] font-semibold text-slate-600">
              {locale === 'ar' ? 'الدور' : 'Role'}
              <select value={form.role} onChange={(event) => setForm({ ...form, role: event.target.value })} className="h-9 rounded-xl border border-slate-200 px-2 text-xs font-normal">
                {roleOptions.map((role) => <option key={role.key} value={role.key}>{locale === 'ar' ? role.ar : role.en}</option>)}
              </select>
            </label>
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setOpen(false)} className="h-9 rounded-xl border border-slate-200 px-3 text-[11px] font-bold text-slate-500">{locale === 'ar' ? 'إلغاء' : 'Cancel'}</button>
              <button type="submit" className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-navy-800 px-4 text-[11px] font-bold text-white"><UserPlus className="h-3.5 w-3.5" /> {locale === 'ar' ? 'إرسال الدعوة' : 'Send invite'}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
