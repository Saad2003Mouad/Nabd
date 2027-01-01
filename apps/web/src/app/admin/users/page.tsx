import { Search, UserRound, Users } from 'lucide-react';
import { prisma } from '@nabd/db';
import { hasPlatformPermission } from '@nabd/auth';
import { formatDateInZone } from '@nabd/core';
import { getLocale } from '@/lib/i18n';
import { requireAdmin } from '@/lib/portal';
import { AdminActions } from '@/components/portal/admin-action';
import { EmptyState, PageHeader, Panel, StatCard } from '@/components/portal/ui';

type SearchParams = Record<string, string | string[] | undefined>;
function first(value: string | string[] | undefined) { return Array.isArray(value) ? value[0] : value; }
const statusText: Record<string, { ar: string; en: string }> = { ACTIVE: { ar: 'نشط', en: 'Active' }, SUSPENDED: { ar: 'موقوف', en: 'Suspended' }, INVITED: { ar: 'مدعو', en: 'Invited' }, PENDING: { ar: 'بانتظار التحقق', en: 'Pending' } };

export default async function AdminUsersPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const locale = await getLocale();
  const ar = locale === 'ar';
  const admin = await requireAdmin('/admin/users', 'users:read');
  const params = await searchParams;
  const query = (first(params.q) ?? '').trim().slice(0, 100);
  const where = query ? { OR: [{ name: { contains: query, mode: 'insensitive' as const } }, { email: { contains: query, mode: 'insensitive' as const } }, { phone: { contains: query } }] } : {};
  const [users, total, active, suspended] = await Promise.all([
    prisma.user.findMany({ where, orderBy: { createdAt: 'desc' }, take: 100, select: {
      id: true, name: true, email: true, phone: true, status: true, platformRole: true, lastLoginAt: true, createdAt: true,
      patientProfile: { select: { id: true } }, doctorProfile: { select: { id: true } },
      memberships: { where: { status: 'ACTIVE' }, select: { organization: { select: { id: true, name: true } }, roles: { select: { role: { select: { key: true, name: true } } } } } },
      sessions: { where: { expiresAt: { gt: new Date() }, revokedAt: null }, select: { id: true } },
    } }),
    prisma.user.count(), prisma.user.count({ where: { status: 'ACTIVE' } }), prisma.user.count({ where: { status: 'SUSPENDED' } }),
  ]);
  const canManage = hasPlatformPermission(admin, 'users:manage');

  return <div className="space-y-5">
    <PageHeader title={ar ? 'حسابات المستخدمين' : 'User accounts'} subtitle={ar ? 'حسابات المنصة والأدوار والعضويات والجلسات السارية.' : 'Platform accounts, roles, organization memberships, and unexpired sessions.'} />
    <div className="grid gap-3 sm:grid-cols-3"><StatCard label={ar ? 'إجمالي الحسابات' : 'Total accounts'} value={total} tone="blue" icon={<Users className="h-4 w-4" />} /><StatCard label={ar ? 'نشطة' : 'Active'} value={active} tone="emerald" /><StatCard label={ar ? 'موقوفة' : 'Suspended'} value={suspended} tone="rose" /></div>
    <Panel>
      <form action="/admin/users" className="mb-4 flex gap-2"><label className="relative flex-1"><Search className="absolute start-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" /><input name="q" defaultValue={query} placeholder={ar ? 'ابحث بالاسم أو البريد أو الهاتف' : 'Search name, email, or phone'} className="h-10 w-full rounded-xl border border-slate-200 ps-9 pe-3 text-[10px] outline-none focus:border-blue-400" /></label><button className="rounded-xl bg-navy-900 px-4 text-[10px] font-bold text-white">{ar ? 'بحث' : 'Search'}</button></form>
      {users.length ? <div className="overflow-x-auto"><table className="w-full min-w-[950px] text-start text-[10px]"><thead className="border-b border-slate-100 text-[9px] text-slate-400"><tr><th className="px-2 py-3 text-start">{ar ? 'الحساب' : 'Account'}</th><th className="px-2 py-3 text-start">{ar ? 'الصفة والأدوار' : 'Identity and roles'}</th><th className="px-2 py-3 text-start">{ar ? 'المؤسسات' : 'Organizations'}</th><th className="px-2 py-3 text-start">{ar ? 'الجلسات السارية' : 'Live sessions'}</th><th className="px-2 py-3 text-start">{ar ? 'آخر دخول' : 'Last login'}</th><th className="px-2 py-3 text-start">{ar ? 'الحالة' : 'Status'}</th><th className="px-2 py-3" /></tr></thead>
        <tbody className="divide-y divide-slate-100">{users.map((user) => {
          const status = statusText[user.status] ?? statusText.PENDING;
          const identity = user.platformRole ? user.platformRole.replaceAll('_', ' ') : user.doctorProfile ? (ar ? 'طبيب' : 'Doctor') : user.patientProfile ? (ar ? 'مريض' : 'Patient') : (ar ? 'عضو فريق' : 'Team member');
          const roles = [...new Set(user.memberships.flatMap((membership) => membership.roles.map((item) => item.role.name || item.role.key)))];
          return <tr key={user.id}><td className="px-2 py-3"><p className="font-bold text-navy-900">{user.name}</p><p className="mt-1 text-[9px] text-slate-400" dir="ltr">{user.email}{user.phone ? ` · ${user.phone}` : ''}</p></td><td className="px-2 py-3"><p className="text-slate-700">{identity}</p><p className="mt-1 text-[9px] text-slate-400">{roles.join('، ') || '—'}</p></td><td className="max-w-[230px] px-2 py-3 text-slate-600">{user.memberships.length ? user.memberships.map((membership) => <span key={membership.organization.id} className="me-1 inline-block">{membership.organization.name}</span>) : '—'}</td><td className="px-2 py-3 text-slate-600">{user.sessions.length}</td><td className="px-2 py-3 text-slate-500">{user.lastLoginAt ? formatDateInZone(user.lastLoginAt, 'Asia/Aden', locale) : '—'}</td><td className="px-2 py-3"><span className="rounded-full bg-slate-100 px-2 py-1 text-[9px]">{ar ? status.ar : status.en}</span></td><td className="px-2 py-3">{canManage && user.id !== admin.id && ['ACTIVE', 'SUSPENDED'].includes(user.status) ? <AdminActions locale={locale} endpoint={`/api/v1/admin/users/${user.id}`} actions={user.status === 'ACTIVE' ? [{ label: ar ? 'إيقاف' : 'Suspend', labelEn: 'Suspend', payload: { action: 'SUSPEND' }, tone: 'reject', confirm: ar ? 'سيتم إلغاء جلسات هذا الحساب. هل تريد المتابعة؟' : 'This will revoke the account sessions. Continue?' }] : [{ label: ar ? 'إعادة التفعيل' : 'Activate', labelEn: 'Activate', payload: { action: 'ACTIVATE' }, tone: 'approve' }]} /> : null}</td></tr>;
        })}</tbody></table></div> : <EmptyState icon={<UserRound className="h-5 w-5" />} title={ar ? 'لا توجد حسابات مطابقة' : 'No matching accounts'} body={ar ? 'تظهر هنا الحسابات المسجلة في المنصة.' : 'Accounts registered on the platform will appear here.'} />}
    </Panel>
    {users.length === 100 ? <p className="text-[9px] text-slate-400">{ar ? 'يعرض أحدث 100 حساب.' : 'Showing the latest 100 accounts.'}</p> : null}
    <p className="text-[10px] leading-5 text-slate-600">{ar ? 'يمكن إدارة والتحقق من عوامل TOTP MFA من صفحة الأمان والامتثال.' : 'Manage and enroll TOTP MFA factors in Security & compliance.'}</p>
  </div>;
}
