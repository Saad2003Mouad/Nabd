'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  KeyRound,
  Loader2,
  Lock,
  RefreshCw,
  Save,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { cn } from '@nabd/ui-web';
import type { Locale } from '@/lib/i18n';

type PermissionMeta = {
  key: string;
  module: string;
  nameAr: string;
  nameEn: string;
  description: string;
  sensitivity: 'STANDARD' | 'ELEVATED' | 'CRITICAL';
};

type RoleRow = {
  id: string;
  key: string;
  name: string;
  nameAr: string;
  nameEn: string;
  isSystem: boolean;
  permissions: string[];
  editable: boolean;
};

type PlatformUserRow = {
  id: string;
  name: string;
  email: string;
  status: string;
  platformRole: string | null;
  roleNameAr: string | null;
  grants: string[];
  denies: string[];
  effectivePermissions: string[];
  isSelf: boolean;
  editable: boolean;
};

type Payload = {
  permissions: PermissionMeta[];
  roles: RoleRow[];
  users: PlatformUserRow[];
  actor: { id: string; platformRole: string | null; permissions: string[] };
};

const MODULE_LABELS: Record<string, { ar: string; en: string }> = {
  platform: { ar: 'إدارة المنصة', en: 'Platform administration' },
  organizations: { ar: 'المؤسسات', en: 'Organizations' },
  doctors: { ar: 'الأطباء', en: 'Doctors' },
  users: { ar: 'المستخدمون', en: 'Users' },
  billing: { ar: 'الفوترة', en: 'Billing' },
  ads: { ar: 'الإعلانات', en: 'Advertising' },
  settings: { ar: 'الإعدادات', en: 'Settings' },
  support: { ar: 'الدعم', en: 'Support' },
  knowledge: { ar: 'المعرفة السريرية', en: 'Clinical knowledge' },
  articles: { ar: 'المقالات', en: 'Articles' },
  notifications: { ar: 'الإشعارات', en: 'Notifications' },
  media: { ar: 'الوسائط', en: 'Media' },
  security: { ar: 'الأمان', en: 'Security' },
  audit: { ar: 'التدقيق', en: 'Audit' },
};

const SENSITIVITY_STYLES: Record<string, string> = {
  STANDARD: 'bg-slate-100 text-slate-600',
  ELEVATED: 'bg-amber-50 text-amber-700',
  CRITICAL: 'bg-rose-50 text-rose-700',
};

export function AdminPermissionsConsole({ locale }: { locale: Locale }) {
  const ar = locale === 'ar';
  const [data, setData] = useState<Payload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [activeRoleKey, setActiveRoleKey] = useState('');
  const [roleDrafts, setRoleDrafts] = useState<Record<string, string[]>>({});
  const [savingRole, setSavingRole] = useState('');
  const [selectedUserId, setSelectedUserId] = useState('');
  const [userDraft, setUserDraft] = useState<Record<string, 'ALLOW' | 'DENY' | ''>>({});
  const [savingUser, setSavingUser] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const applyPayload = useCallback((payload: Payload) => {
    setData(payload);
    const drafts: Record<string, string[]> = {};
    for (const role of payload.roles) drafts[role.key] = [...role.permissions];
    setRoleDrafts(drafts);
    setActiveRoleKey((current) => {
      if (current && payload.roles.some((role) => role.key === current)) return current;
      return payload.roles[0]?.key ?? '';
    });
    setSelectedUserId((current) => {
      if (current && payload.users.some((user) => user.id === current)) return current;
      return payload.users[0]?.id ?? '';
    });
  }, []);

  const load = useCallback(
    async (quiet = false) => {
      if (quiet) setRefreshing(true);
      else setLoading(true);
      setError('');
      try {
        const response = await fetch('/api/v1/admin/permissions', { credentials: 'include', cache: 'no-store' });
        const body = await response.json().catch(() => null);
        if (!response.ok) throw new Error(body?.error?.message || (ar ? 'تعذر تحميل الصلاحيات.' : 'Could not load permissions.'));
        applyPayload(body.data as Payload);
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : ar ? 'تعذر تحميل الصلاحيات.' : 'Could not load permissions.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [ar, applyPayload],
  );

  useEffect(() => {
    void load();
  }, [load]);

  const role = useMemo(
    () => data?.roles.find((item) => item.key === activeRoleKey) ?? null,
    [data, activeRoleKey],
  );

  const selectedUser = useMemo(
    () => data?.users.find((item) => item.id === selectedUserId) ?? null,
    [data, selectedUserId],
  );

  const permissionsByModule = useMemo(() => {
    const groups = new Map<string, PermissionMeta[]>();
    for (const permission of data?.permissions ?? []) {
      const list = groups.get(permission.module) ?? [];
      list.push(permission);
      groups.set(permission.module, list);
    }
    return Array.from(groups.entries());
  }, [data]);

  function noticeWith(message: string) {
    setNotice(message);
    setError('');
    window.setTimeout(() => setNotice(''), 4000);
  }

  async function saveRole() {
    if (!role || !data) return;
    setSavingRole(role.key);
    setError('');
    try {
      const permissions = roleDrafts[role.key] ?? [];
      const response = await fetch(`/api/v1/admin/permissions/roles/${encodeURIComponent(role.key)}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ permissions }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(body?.error?.message || (ar ? 'تعذر حفظ صلاحيات الدور.' : 'Could not save role permissions.'));
      await load(true);
      noticeWith(ar ? 'تم حفظ صلاحيات الدور وتسجيل التغيير في سجل التدقيق.' : 'Role permissions saved and written to the audit log.');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : ar ? 'تعذر حفظ صلاحيات الدور.' : 'Could not save role permissions.');
    } finally {
      setSavingRole('');
    }
  }

  function selectUser(user: PlatformUserRow) {
    setSelectedUserId(user.id);
    const draft: Record<string, 'ALLOW' | 'DENY' | ''> = {};
    for (const permission of data?.permissions ?? []) {
      if (user.grants.includes(permission.key)) draft[permission.key] = 'ALLOW';
      else if (user.denies.includes(permission.key)) draft[permission.key] = 'DENY';
      else draft[permission.key] = '';
    }
    setUserDraft(draft);
  }

  useEffect(() => {
    if (!selectedUser || !data) return;
    const draft: Record<string, 'ALLOW' | 'DENY' | ''> = {};
    for (const permission of data.permissions) {
      if (selectedUser.grants.includes(permission.key)) draft[permission.key] = 'ALLOW';
      else if (selectedUser.denies.includes(permission.key)) draft[permission.key] = 'DENY';
      else draft[permission.key] = '';
    }
    setUserDraft(draft);
  }, [selectedUser, data]);

  async function saveUser() {
    if (!selectedUser) return;
    setSavingUser(selectedUser.id);
    setError('');
    try {
      const grants = Object.entries(userDraft).filter(([, value]) => value === 'ALLOW').map(([key]) => key);
      const denies = Object.entries(userDraft).filter(([, value]) => value === 'DENY').map(([key]) => key);
      const response = await fetch(`/api/v1/admin/permissions/users/${encodeURIComponent(selectedUser.id)}`, {
        method: 'PUT',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ grants, denies }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(body?.error?.message || (ar ? 'تعذر حفظ استثناءات المستخدم.' : 'Could not save user overrides.'));
      await load(true);
      noticeWith(ar ? 'تم حفظ استثناءات المستخدم وتسجيل التغيير في سجل التدقيق.' : 'User overrides saved and written to the audit log.');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : ar ? 'تعذر حفظ استثناءات المستخدم.' : 'Could not save user overrides.');
    } finally {
      setSavingUser('');
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white p-10 text-xs text-slate-500">
        <Loader2 className="me-2 h-4 w-4 animate-spin" /> {ar ? 'جارٍ تحميل مصفوفة الصلاحيات…' : 'Loading permission matrix…'}
      </div>
    );
  }

  if (!data) {
    return (
      <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-700">
        {error || (ar ? 'تعذر تحميل الصلاحيات.' : 'Could not load permissions.')}
        <button type="button" onClick={() => void load()} className="ms-3 underline">
          {ar ? 'إعادة المحاولة' : 'Retry'}
        </button>
      </div>
    );
  }

  const moduleLabel = (module: string) => MODULE_LABELS[module]?.[ar ? 'ar' : 'en'] ?? module;
  const permissionLabel = (permission: PermissionMeta) => (ar ? permission.nameAr : permission.nameEn);

  return (
    <div className="space-y-5">
      {error ? (
        <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-700">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      ) : null}
      {notice ? (
        <div role="status" className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs text-emerald-700">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3">
        <div className="flex items-center gap-2 text-xs text-slate-600">
          <ShieldCheck className="h-4 w-4 text-blue-600" />
          {ar
            ? 'كل تغيير هنا يُطبّق فورًا على الخادم، يُقيَّد بسقف تفويضك، ويُسجَّل في سجل التدقيق.'
            : 'Every change here applies immediately on the server, stays within your delegation ceiling, and is written to the audit log.'}
        </div>
        <button
          type="button"
          onClick={() => void load(true)}
          disabled={refreshing}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-[11px] font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
        >
          {refreshing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
          {ar ? 'تحديث' : 'Refresh'}
        </button>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white">
        <div className="border-b border-slate-100 px-4 py-3">
          <h2 className="flex items-center gap-2 text-sm font-bold text-navy-900">
            <KeyRound className="h-4 w-4 text-blue-600" />
            {ar ? 'صلاحيات أدوار المنصة' : 'Platform role permissions'}
          </h2>
          <p className="mt-1 text-[11px] leading-5 text-slate-500">
            {ar
              ? 'اختر الدور ثم فعّل أو ألغِ الصلاحيات المسموح بها ضمن نطاق تفويضك.'
              : 'Choose a role, then enable or revoke permissions within your delegation authority.'}
          </p>
        </div>

        <div className="flex flex-wrap gap-2 border-b border-slate-100 px-4 py-3">
          {data.roles.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setActiveRoleKey(item.key)}
              className={cn(
                'rounded-xl border px-3 py-2 text-start text-[11px] font-bold transition',
                activeRoleKey === item.key
                  ? 'border-blue-300 bg-blue-50 text-blue-700'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50',
              )}
            >
              <span className="block">{ar ? item.nameAr : item.nameEn}</span>
              <span className="mt-0.5 block text-[9px] font-medium text-slate-400">
                {item.permissions.length} {ar ? 'صلاحية' : 'permissions'}
              </span>
            </button>
          ))}
        </div>

        {role ? (
          <div className="space-y-4 p-4">
            {!role.editable ? (
              <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-[11px] text-amber-800">
                <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                {ar
                  ? 'هذا الدور يتضمن صلاحيات خارج نطاق تفويضك الحالي، لذا لا يمكنك تعديله.'
                  : 'This role includes permissions outside your current delegation authority, so it is read-only for you.'}
              </div>
            ) : null}

            <div className="grid gap-3 lg:grid-cols-2">
              {permissionsByModule.map(([module, permissions]) => (
                <div key={module} className="rounded-xl border border-slate-100 p-3">
                  <p className="mb-2 text-[10px] font-bold uppercase tracking-wide text-slate-500">
                    {moduleLabel(module)}
                  </p>
                  <div className="space-y-2">
                    {permissions.map((permission) => {
                      const draft = roleDrafts[role.key] ?? [];
                      const checked = draft.includes(permission.key);
                      const actorCanGrant = data.actor.permissions.includes(permission.key);
                      const disabled = !role.editable || (!checked && !actorCanGrant);
                      return (
                        <label
                          key={permission.key}
                          className={cn(
                            'flex cursor-pointer items-start gap-2 rounded-lg border px-2.5 py-2 transition',
                            checked ? 'border-blue-200 bg-blue-50/60' : 'border-slate-100 bg-white hover:bg-slate-50',
                            disabled && 'cursor-not-allowed opacity-60',
                          )}
                        >
                          <input
                            type="checkbox"
                            className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600"
                            checked={checked}
                            disabled={disabled}
                            onChange={(event) => {
                              const next = event.target.checked
                                ? [...new Set([...draft, permission.key])]
                                : draft.filter((key) => key !== permission.key);
                              setRoleDrafts((current) => ({ ...current, [role.key]: next }));
                            }}
                          />
                          <span className="min-w-0 flex-1">
                            <span className="flex flex-wrap items-center gap-1.5">
                              <span className="text-[11px] font-bold text-navy-900">{permissionLabel(permission)}</span>
                              <span className={cn('rounded-full px-1.5 py-0.5 text-[8px] font-bold', SENSITIVITY_STYLES[permission.sensitivity])}>
                                {permission.sensitivity}
                              </span>
                            </span>
                            <span className="mt-0.5 block break-all font-mono text-[9px] text-slate-400">{permission.key}</span>
                            <span className="mt-0.5 block text-[10px] leading-4 text-slate-500">{permission.description}</span>
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            {role.editable ? (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => void saveRole()}
                  disabled={savingRole === role.key}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-blue-700 disabled:opacity-60"
                >
                  {savingRole === role.key ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  {ar ? 'حفظ صلاحيات الدور' : 'Save role permissions'}
                </button>
              </div>
            ) : null}
          </div>
        ) : null}
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white">
        <div className="border-b border-slate-100 px-4 py-3">
          <h2 className="flex items-center gap-2 text-sm font-bold text-navy-900">
            <Users className="h-4 w-4 text-blue-600" />
            {ar ? 'استثناءات مستخدمي المنصة' : 'Platform user overrides'}
          </h2>
          <p className="mt-1 text-[11px] leading-5 text-slate-500">
            {ar
              ? 'المنح والمنع الصريحان يُطبّقان فوق صلاحيات الدور. المنع يتقدّم دائمًا عند التعارض.'
              : 'Explicit grants and denies layer on top of role permissions. Deny always wins on conflict.'}
          </p>
        </div>

        <div className="grid gap-4 p-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)]">
          <div className="space-y-2">
            {data.users.map((user) => (
              <button
                key={user.id}
                type="button"
                onClick={() => selectUser(user)}
                className={cn(
                  'w-full rounded-xl border p-3 text-start transition',
                  selectedUserId === user.id
                    ? 'border-blue-300 bg-blue-50/70'
                    : 'border-slate-100 bg-white hover:bg-slate-50',
                )}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[12px] font-bold text-navy-900">{user.name}</span>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[9px] font-bold text-slate-600">
                    {user.roleNameAr ?? user.platformRole}
                  </span>
                </div>
                <p className="mt-0.5 text-[10px] text-slate-500">{user.email}</p>
                <p className="mt-1 text-[9px] text-slate-400">
                  {user.effectivePermissions.length} {ar ? 'صلاحية فعلية' : 'effective permissions'}
                  {user.isSelf ? (ar ? ' · حسابك' : ' · you') : ''}
                  {!user.editable ? (ar ? ' · خارج نطاق التفويض' : ' · outside delegation') : ''}
                </p>
              </button>
            ))}
          </div>

          <div className="rounded-xl border border-slate-100 p-4">
            {selectedUser ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-navy-900">{selectedUser.name}</p>
                    <p className="text-[10px] text-slate-500">
                      {selectedUser.email} · {selectedUser.roleNameAr ?? selectedUser.platformRole}
                    </p>
                  </div>
                  <span className="inline-flex flex-wrap gap-1">
                    {selectedUser.grants.length ? (
                      <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[9px] font-bold text-emerald-700">
                        +{selectedUser.grants.length}
                      </span>
                    ) : null}
                    {selectedUser.denies.length ? (
                      <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[9px] font-bold text-rose-700">
                        −{selectedUser.denies.length}
                      </span>
                    ) : null}
                  </span>
                </div>

                {!selectedUser.editable ? (
                  <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-[11px] text-amber-800">
                    <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    {ar
                      ? 'صلاحيات هذا المستخدم تتجاوز نطاق تفويضك الحالي، لذا التعديل مقفل.'
                      : 'This user currently holds permissions beyond your delegation authority, so editing is locked.'}
                  </div>
                ) : null}

                <div className="max-h-[30rem] space-y-2 overflow-y-auto pe-1">
                  {data.permissions.map((permission) => {
                    const value = userDraft[permission.key] ?? '';
                    const actorCanGrant = data.actor.permissions.includes(permission.key);
                    return (
                      <div
                        key={permission.key}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-100 px-2.5 py-2"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="text-[11px] font-bold text-navy-900">{permissionLabel(permission)}</p>
                          <p className="font-mono text-[9px] text-slate-400">{permission.key}</p>
                        </div>
                        <select
                          aria-label={`${permissionLabel(permission)} override`}
                          value={value}
                          disabled={!selectedUser.editable}
                          onChange={(event) =>
                            setUserDraft((current) => ({
                              ...current,
                              [permission.key]: event.target.value as 'ALLOW' | 'DENY' | '',
                            }))
                          }
                          className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[10px] font-bold text-slate-700 disabled:opacity-60"
                        >
                          <option value="">{ar ? 'وراثة من الدور' : 'Inherit from role'}</option>
                          <option value="ALLOW" disabled={!actorCanGrant}>
                            {ar ? 'منح صريح' : 'Explicit allow'}
                          </option>
                          <option value="DENY">{ar ? 'منع صريح' : 'Explicit deny'}</option>
                        </select>
                      </div>
                    );
                  })}
                </div>

                {selectedUser.editable ? (
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => void saveUser()}
                      disabled={savingUser === selectedUser.id}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-blue-700 disabled:opacity-60"
                    >
                      {savingUser === selectedUser.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                      {ar ? 'حفظ استثناءات المستخدم' : 'Save user overrides'}
                    </button>
                  </div>
                ) : null}
              </div>
            ) : (
              <p className="text-xs text-slate-500">{ar ? 'اختر مستخدمًا لعرض استثناءاته.' : 'Select a user to inspect overrides.'}</p>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
