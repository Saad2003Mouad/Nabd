import {
  Users, Search, Download, ShieldCheck, UserRound, Building2, Stethoscope, Clock,
  MoreHorizontal, Filter, KeyRound, UserX, CheckCircle2,
} from 'lucide-react';
import { getLocale } from '@/lib/i18n';
import { cn } from '@nabd/ui-web';

const users = [
  { id: 'u1', name: 'أمل محمد الحميري', email: 'amal@nabd.demo', role: 'PATIENT', org: 'مستقل', mfa: true, status: 'ACTIVE', lastActive: 'الآن' },
  { id: 'u2', name: 'د. سارة العبسي', email: 'sara@nabd.demo', role: 'DOCTOR', org: 'مركز نبض الطبي', mfa: true, status: 'ACTIVE', lastActive: 'قبل 5 دقائق' },
  { id: 'u3', name: 'د. أحمد الحداد', email: 'ahmed@nabd.demo', role: 'DOCTOR', org: 'مستشفى راحة', mfa: true, status: 'ACTIVE', lastActive: 'قبل 20 دقيقة' },
  { id: 'u4', name: 'أ. محمد الأهدل', email: 'mohammed@nabd.demo', role: 'ORG_ADMIN', org: 'مركز نبض الطبي', mfa: true, status: 'ACTIVE', lastActive: 'قبل 12 دقيقة' },
  { id: 'u5', name: 'أ. رنا الحكيمي', email: 'rana@nabd.demo', role: 'RECEPTIONIST', org: 'مركز نبض الطبي', mfa: false, status: 'ACTIVE', lastActive: 'قبل 3 دقائق' },
  { id: 'u6', name: 'سالم الإداري', email: 'admin@nabd.demo', role: 'SUPER_ADMIN', org: 'NABD', mfa: true, status: 'ACTIVE', lastActive: 'الآن' },
  { id: 'u7', name: 'أ. نجلاء السقاف', email: 'najla@nabd.demo', role: 'NURSE', org: 'مركز نبض الطبي', mfa: false, status: 'INVITED', lastActive: '—' },
  { id: 'u8', name: 'أ. سامي القباطي', email: 'sami@nabd.demo', role: 'ACCOUNTANT', org: 'مركز نبض الطبي', mfa: true, status: 'SUSPENDED', lastActive: 'أمس' },
];

const roleMeta: Record<string, { ar: string; en: string; tone: string }> = {
  PATIENT: { ar: 'مريض', en: 'Patient', tone: 'bg-blue-50 text-blue-700' },
  DOCTOR: { ar: 'طبيب', en: 'Doctor', tone: 'bg-emerald-50 text-emerald-700' },
  ORG_ADMIN: { ar: 'مدير مؤسسة', en: 'Org admin', tone: 'bg-amber-50 text-amber-700' },
  RECEPTIONIST: { ar: 'استقبال', en: 'Receptionist', tone: 'bg-slate-100 text-slate-600' },
  NURSE: { ar: 'ممرض', en: 'Nurse', tone: 'bg-slate-100 text-slate-600' },
  ACCOUNTANT: { ar: 'محاسب', en: 'Accountant', tone: 'bg-slate-100 text-slate-600' },
  SUPER_ADMIN: { ar: 'مشرف المنصة', en: 'Super admin', tone: 'bg-navy-800 text-white' },
};

export default async function AdminUsersPage() {
  const locale = await getLocale();

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-navy-900">{locale === 'ar' ? 'المستخدمون' : 'Users'}</h1>
          <p className="mt-1 text-xs text-slate-500">
            {locale === 'ar' ? 'حسابات المرضى والأطباء والموظفين — الأدوار والجلسات وحالة الأمان.' : 'Patient, doctor, and staff accounts — roles, sessions, and security posture.'}
          </p>
        </div>
        <button type="button" className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-xs font-bold text-navy-800">
          <Download className="h-4 w-4" /> {locale === 'ar' ? 'تصدير' : 'Export'}
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: locale === 'ar' ? 'إجمالي المستخدمين' : 'Total users', value: '18,420', icon: Users, tone: 'bg-blue-50 text-blue-600' },
          { label: locale === 'ar' ? 'مرضى' : 'Patients', value: '17,804', icon: UserRound, tone: 'bg-emerald-50 text-emerald-600' },
          { label: locale === 'ar' ? 'أطباء' : 'Doctors', value: '312', icon: Stethoscope, tone: 'bg-navy-800 text-white' },
          { label: locale === 'ar' ? 'مصادقة ثنائية' : 'MFA enabled', value: '64%', icon: ShieldCheck, tone: 'bg-amber-50 text-amber-600' },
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
            <input placeholder={locale === 'ar' ? 'الاسم أو البريد أو المؤسسة…' : 'Name, email, or organization…'} className="h-9 w-full rounded-xl bg-slate-50 ps-8 pe-3 text-[10px] outline-none focus:bg-white focus:ring-2 focus:ring-blue-500/10" />
          </div>
          <div className="flex gap-1 overflow-x-auto">
            <span className="shrink-0 rounded-full bg-navy-800 px-3 py-1.5 text-[9px] font-bold text-white">{locale === 'ar' ? 'الكل' : 'All'}</span>
            <span className="shrink-0 rounded-full bg-slate-50 px-3 py-1.5 text-[9px] font-bold text-slate-500">{locale === 'ar' ? 'مرضى' : 'Patients'}</span>
            <span className="shrink-0 rounded-full bg-slate-50 px-3 py-1.5 text-[9px] font-bold text-slate-500">{locale === 'ar' ? 'أطباء' : 'Doctors'}</span>
            <span className="shrink-0 rounded-full bg-slate-50 px-3 py-1.5 text-[9px] font-bold text-slate-500">{locale === 'ar' ? 'موظفون' : 'Staff'}</span>
          </div>
          <button type="button" className="ms-auto inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 px-3 text-[9px] font-bold text-slate-500"><Filter className="h-3.5 w-3.5" /> {locale === 'ar' ? 'فلاتر' : 'Filters'}</button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-start text-[11px]">
            <thead className="bg-slate-50/70 text-[8px] uppercase tracking-wide text-slate-400">
              <tr>
                <th className="px-4 py-2.5 text-start font-semibold">{locale === 'ar' ? 'المستخدم' : 'User'}</th>
                <th className="px-4 py-2.5 text-start font-semibold">{locale === 'ar' ? 'الدور' : 'Role'}</th>
                <th className="px-4 py-2.5 text-start font-semibold">{locale === 'ar' ? 'المؤسسة' : 'Organization'}</th>
                <th className="px-4 py-2.5 text-start font-semibold">MFA</th>
                <th className="px-4 py-2.5 text-start font-semibold">{locale === 'ar' ? 'آخر نشاط' : 'Last active'}</th>
                <th className="px-4 py-2.5 text-start font-semibold">{locale === 'ar' ? 'الحالة' : 'Status'}</th>
                <th className="px-4 py-2.5" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((user) => {
                const role = roleMeta[user.role];
                return (
                  <tr key={user.id} className="transition hover:bg-slate-50/50">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-50 text-[10px] font-bold text-navy-800">{user.name.replace('د. ', '').replace('أ. ', '').charAt(0)}</span>
                        <div>
                          <p className="font-bold text-navy-900">{user.name}</p>
                          <p className="text-[8px] text-slate-400" dir="ltr">{user.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3"><span className={cn('rounded-full px-2 py-0.5 text-[8px] font-bold', role.tone)}>{locale === 'ar' ? role.ar : role.en}</span></td>
                    <td className="px-4 py-3"><span className="flex items-center gap-1 text-slate-500"><Building2 className="h-3 w-3" /> {user.org}</span></td>
                    <td className="px-4 py-3">
                      {user.mfa
                        ? <span className="flex items-center gap-1 text-[9px] font-semibold text-emerald-600"><ShieldCheck className="h-3 w-3" /> {locale === 'ar' ? 'مفعّل' : 'On'}</span>
                        : <span className="flex items-center gap-1 text-[9px] text-slate-400"><KeyRound className="h-3 w-3" /> {locale === 'ar' ? 'غير مفعّل' : 'Off'}</span>}
                    </td>
                    <td className="px-4 py-3 text-slate-500">{user.lastActive}</td>
                    <td className="px-4 py-3">
                      <span className={cn('rounded-full px-2 py-0.5 text-[8px] font-bold',
                        user.status === 'ACTIVE' ? 'bg-emerald-50 text-emerald-700' :
                        user.status === 'INVITED' ? 'bg-amber-50 text-amber-700' : 'bg-red-50 text-red-600')}>
                        {user.status === 'ACTIVE' ? (locale === 'ar' ? 'نشط' : 'Active') : user.status === 'INVITED' ? (locale === 'ar' ? 'مدعو' : 'Invited') : (locale === 'ar' ? 'موقوف' : 'Suspended')}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end">
                        <button type="button" className="rounded-lg p-1 text-slate-400 hover:bg-slate-100" aria-label="Actions"><MoreHorizontal className="h-4 w-4" /></button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {[
          { title: locale === 'ar' ? 'فرض المصادقة الثنائية' : 'Enforce MFA', body: locale === 'ar' ? 'يمكن فرضها على حسابات المؤسسات والمسؤولين فقط.' : 'Can be enforced for organization and admin accounts only.', icon: KeyRound, tone: 'text-blue-600 bg-blue-50' },
          { title: locale === 'ar' ? 'تعليق الحساب' : 'Suspend account', body: locale === 'ar' ? 'يوقف الوصول فورًا مع الاحتفاظ بالسجلات.' : 'Revokes access instantly while retaining logs.', icon: UserX, tone: 'text-red-600 bg-red-50' },
          { title: locale === 'ar' ? 'سجل الوصول' : 'Access log', body: locale === 'ar' ? 'كل تسجيل دخول وفتح سجل قابل للتدقيق.' : 'Every login and record open is auditable.', icon: ShieldCheck, tone: 'text-emerald-600 bg-emerald-50' },
        ].map((card) => (
          <div key={card.title} className="rounded-2xl border border-slate-200 bg-white p-4">
            <span className={`flex h-8 w-8 items-center justify-center rounded-lg ${card.tone}`}><card.icon className="h-4 w-4" /></span>
            <h2 className="mt-2 text-[11px] font-bold text-navy-900">{card.title}</h2>
            <p className="mt-0.5 text-[9px] leading-4 text-slate-400">{card.body}</p>
          </div>
        ))}
      </div>

      <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-[9px] text-slate-400">
        <Clock className="h-3.5 w-3.5 text-blue-500" />
        {locale === 'ar' ? 'بيانات المستخدمين هنا تجريبية. لا يتم عرض بيانات مرضى حقيقية في نسخة العرض.' : 'User data here is fictional. No real patient data is shown in the demo build.'}
        <span className="ms-auto flex items-center gap-1"><CheckCircle2 className="h-3 w-3 text-emerald-500" /> {locale === 'ar' ? 'البيانات التجريبية مفصولة عن الإنتاج' : 'Demo data isolated from production'}</span>
      </div>
    </div>
  );
}
