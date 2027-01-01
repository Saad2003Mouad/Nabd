'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Link2,
  Loader2,
  MailPlus,
  Pencil,
  Power,
  RefreshCw,
  Save,
  ShieldCheck,
  Trash2,
  UserCog,
  UserPlus,
  Users,
  X,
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

type OrgRole = {
  id: string;
  key: string;
  name: string;
  nameAr: string;
  nameEn: string;
  isSystem: boolean;
  isOwnerRole: boolean;
  permissions: string[];
  assignable?: boolean;
};

type Member = {
  id: string;
  userId: string;
  status: 'ACTIVE' | 'INVITED' | 'SUSPENDED' | 'ENDED';
  title: string | null;
  employeeCode: string | null;
  invitedAt: string | null;
  inviteExpiresAt: string | null;
  joinedAt: string | null;
  endedAt: string | null;
  createdAt: string;
  isSelf: boolean;
  isOwner: boolean;
  canModify: boolean;
  canEditAccess: boolean;
  user: { id: string; name: string; email: string; phone: string | null; status: string };
  roles: OrgRole[];
  roleKeys: string[];
  grants: string[];
  denies: string[];
  effectivePermissions: string[];
};

type Payload = {
  members: Member[];
  roles: OrgRole[];
  permissions: PermissionMeta[];
  actor: {
    membershipId: string;
    userId: string;
    isOwner: boolean;
    permissions: string[];
    canWrite: boolean;
    canManagePermissions: boolean;
  };
};

const STATUS_STYLES: Record<string, string> = {
  ACTIVE: 'bg-emerald-50 text-emerald-700',
  INVITED: 'bg-amber-50 text-amber-700',
  SUSPENDED: 'bg-rose-50 text-rose-700',
  ENDED: 'bg-slate-100 text-slate-600',
};

const STATUS_LABELS: Record<string, { ar: string; en: string }> = {
  ACTIVE: { ar: 'نشط', en: 'Active' },
  INVITED: { ar: 'دعوة معلقة', en: 'Invited' },
  SUSPENDED: { ar: 'موقوف', en: 'Suspended' },
  ENDED: { ar: 'مؤرشف', en: 'Archived' },
};

const SENSITIVITY_STYLES: Record<string, string> = {
  STANDARD: 'bg-slate-100 text-slate-600',
  ELEVATED: 'bg-amber-50 text-amber-700',
  CRITICAL: 'bg-rose-50 text-rose-700',
};

type OverrideDraft = Record<string, 'ALLOW' | 'DENY' | ''>;

function draftFromOverrides(grants: string[], denies: string[], permissions: PermissionMeta[]): OverrideDraft {
  const draft: OverrideDraft = {};
  for (const permission of permissions) {
    draft[permission.key] = grants.includes(permission.key)
      ? 'ALLOW'
      : denies.includes(permission.key)
        ? 'DENY'
        : '';
  }
  return draft;
}

export function OrgStaffManager({ locale }: { locale: Locale }) {
  const ar = locale === 'ar';
  const [data, setData] = useState<Payload | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [inviteLink, setInviteLink] = useState('');
  const [copied, setCopied] = useState(false);

  const [showAdd, setShowAdd] = useState(false);
  const [addForm, setAddForm] = useState({
    email: '',
    name: '',
    title: '',
    roleKeys: [] as string[],
  });
  const [addOverrides, setAddOverrides] = useState<OverrideDraft>({});
  const [adding, setAdding] = useState(false);

  const [editingId, setEditingId] = useState('');
  const [editRoleKeys, setEditRoleKeys] = useState<string[]>([]);
  const [editOverrides, setEditOverrides] = useState<OverrideDraft>({});
  const [savingEdit, setSavingEdit] = useState('');
  const [busyAction, setBusyAction] = useState('');

  const showNotice = useCallback((message: string) => {
    setNotice(message);
    setError('');
    window.setTimeout(() => setNotice(''), 5000);
  }, []);

  const load = useCallback(
    async (quiet = false) => {
      if (quiet) setRefreshing(true);
      else setLoading(true);
      try {
        const response = await fetch('/api/v1/org/staff', { credentials: 'include', cache: 'no-store' });
        const body = await response.json().catch(() => null);
        if (!response.ok) {
          throw new Error(body?.error?.message || (ar ? 'تعذر تحميل فريق المؤسسة.' : 'Could not load the organization team.'));
        }
        const payload = body.data as Payload;
        setData(payload);
        setAddOverrides((current) =>
          Object.keys(current).length
            ? current
            : draftFromOverrides([], [], payload.permissions),
        );
        setError('');
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : ar ? 'تعذر تحميل فريق المؤسسة.' : 'Could not load the organization team.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [ar],
  );

  useEffect(() => {
    void load();
  }, [load]);

  const permissionLabel = useCallback(
    (permission: PermissionMeta) => (ar ? permission.nameAr : permission.nameEn),
    [ar],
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

  const editingMember = useMemo(
    () => data?.members.find((member) => member.id === editingId) ?? null,
    [data, editingId],
  );

  const counts = useMemo(() => {
    const members = data?.members ?? [];
    return {
      active: members.filter((member) => member.status === 'ACTIVE').length,
      invited: members.filter((member) => member.status === 'INVITED').length,
      suspended: members.filter((member) => member.status === 'SUSPENDED').length,
    };
  }, [data]);

  async function copyText(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setError(ar ? 'تعذر النسخ التلقائي؛ انسخ الرابط يدويًا.' : 'Automatic copy failed; please copy the link manually.');
    }
  }

  function roleAssignable(role: OrgRole) {
    if (!data) return false;
    if (role.isOwnerRole && !data.actor.isOwner) return false;
    return role.assignable !== false;
  }

  async function submitAdd(event: React.FormEvent) {
    event.preventDefault();
    if (!data) return;
    setAdding(true);
    setError('');
    try {
      const grants = Object.entries(addOverrides)
        .filter(([, value]) => value === 'ALLOW')
        .map(([key]) => key);
      const denies = Object.entries(addOverrides)
        .filter(([, value]) => value === 'DENY')
        .map(([key]) => key);
      const response = await fetch('/api/v1/org/staff', {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          email: addForm.email.trim(),
          name: addForm.name.trim() || undefined,
          title: addForm.title.trim() || undefined,
          roleKeys: addForm.roleKeys,
          ...(data.actor.canManagePermissions ? { grants, denies } : {}),
        }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(body?.error?.message || (ar ? 'تعذر إضافة العضو.' : 'Could not add the member.'));
      const result = body.data;
      setShowAdd(false);
      setAddForm({ email: '', name: '', title: '', roleKeys: [] });
      setAddOverrides(draftFromOverrides([], [], data.permissions));
      setInviteLink(result.inviteUrl ?? '');
      if (result.joinedNow) {
        showNotice(ar ? 'تمت إضافة المستخدم النشط إلى المؤسسة مباشرة.' : 'Existing active user joined the organization immediately.');
      } else {
        showNotice(ar ? 'تم إنشاء الدعوة. شارك الرابط لمرة واحدة مع العضو.' : 'Invitation created. Share the one-time link with the member.');
      }
      await load(true);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : ar ? 'تعذر إضافة العضو.' : 'Could not add the member.');
    } finally {
      setAdding(false);
    }
  }

  function openEditor(member: Member) {
    if (!data) return;
    setEditingId(member.id);
    setEditRoleKeys([...member.roleKeys]);
    setEditOverrides(draftFromOverrides(member.grants, member.denies, data.permissions));
  }

  async function patchMember(member: Member, payload: Record<string, unknown>, confirmText?: string) {
    if (confirmText && !window.confirm(confirmText)) return false;
    setError('');
    try {
      const response = await fetch(`/api/v1/org/staff/${encodeURIComponent(member.id)}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(body?.error?.message || (ar ? 'تعذر تنفيذ الإجراء.' : 'Could not perform the action.'));
      if (body.data?.inviteUrl) {
        setInviteLink(body.data.inviteUrl);
        showNotice(ar ? 'تم إصدار رابط دعوة جديد. الرابط السابق لم يعد صالحًا.' : 'A new invite link was issued. The previous link is no longer valid.');
      }
      await load(true);
      return true;
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : ar ? 'تعذر تنفيذ الإجراء.' : 'Could not perform the action.');
      return false;
    }
  }

  async function saveRoles(member: Member) {
    const confirmText = ar
      ? 'تأكيد تغيير أدوار هذا العضو؟ سيُطبّق التغيير فورًا ويُسجّل في سجل التدقيق.'
      : 'Change this member’s roles? The change applies immediately and is written to the audit log.';
    setSavingEdit('roles');
    const ok = await patchMember(member, { action: 'SET_ROLES', roleKeys: editRoleKeys }, confirmText);
    setSavingEdit('');
    if (ok) showNotice(ar ? 'تم تحديث الأدوار.' : 'Roles updated.');
  }

  async function saveOverrides(member: Member) {
    const grants = Object.entries(editOverrides).filter(([, value]) => value === 'ALLOW').map(([key]) => key);
    const denies = Object.entries(editOverrides).filter(([, value]) => value === 'DENY').map(([key]) => key);
    const confirmText = ar
      ? 'تأكيد تخصيص صلاحيات هذا العضو؟ سيُطبّق التغيير فورًا ويُسجّل في سجل التدقيق.'
      : 'Customize this member’s permissions? The change applies immediately and is written to the audit log.';
    setSavingEdit('overrides');
    const ok = await patchMember(member, { action: 'SET_OVERRIDES', grants, denies }, confirmText);
    setSavingEdit('');
    if (ok) showNotice(ar ? 'تم تحديث الاستثناءات.' : 'Overrides updated.');
  }

  async function runStatusAction(member: Member, action: 'SUSPEND' | 'REACTIVATE' | 'END' | 'RESEND_INVITE') {
    const confirmations: Record<typeof action, string> = {
      SUSPEND: ar ? 'إيقاف العضو مؤقتًا؟ سيفقد الوصول إلى المؤسسة فورًا.' : 'Suspend this member? Organization access is revoked immediately.',
      REACTIVATE: ar ? 'إعادة تفعيل العضو؟' : 'Reactivate this member?',
      END: ar ? 'أرشفة عضوية العضو؟ لن يفقد السجل التاريخي لكنه سيفقد الوصول.' : 'Archive this membership? History is preserved but access ends.',
      RESEND_INVITE: ar ? 'إصدار رابط دعوة جديد سيلغي الرابط السابق. متابعة؟' : 'Reissuing the invite link invalidates the previous link. Continue?',
    };
    setBusyAction(`${member.id}:${action}`);
    const ok = await patchMember(member, { action }, confirmations[action]);
    setBusyAction('');
    if (ok) {
      showNotice(
        action === 'SUSPEND'
          ? ar ? 'تم إيقاف العضو.' : 'Member suspended.'
          : action === 'REACTIVATE'
            ? ar ? 'تمت إعادة تفعيل العضو.' : 'Member reactivated.'
            : action === 'END'
              ? ar ? 'تمت أرشفة العضوية.' : 'Membership archived.'
              : ar ? 'تم إصدار رابط الدعوة.' : 'Invite link issued.',
      );
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white p-10 text-xs text-slate-500">
        <Loader2 className="me-2 h-4 w-4 animate-spin" /> {ar ? 'جارٍ تحميل الفريق والصلاحيات…' : 'Loading team and permissions…'}
      </div>
    );
  }

  if (!data) {
    return (
      <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-700">
        {error || (ar ? 'تعذر تحميل فريق المؤسسة.' : 'Could not load the organization team.')}
        <button type="button" onClick={() => void load()} className="ms-3 underline">
          {ar ? 'إعادة المحاولة' : 'Retry'}
        </button>
      </div>
    );
  }

  const canAdd = data.actor.canWrite;
  const canManageAccess = data.actor.canManagePermissions;
  const moduleLabel = (module: string) => {
    const labels: Record<string, { ar: string; en: string }> = {
      organization: { ar: 'المؤسسة', en: 'Organization' },
      patients: { ar: 'المرضى', en: 'Patients' },
      appointments: { ar: 'المواعيد', en: 'Appointments' },
      queue: { ar: 'قائمة الانتظار', en: 'Queue' },
      clinical: { ar: 'السجل السريري', en: 'Clinical' },
      prescriptions: { ar: 'الوصفات', en: 'Prescriptions' },
      labs: { ar: 'المختبر', en: 'Labs' },
      imaging: { ar: 'الأشعة', en: 'Imaging' },
      inventory: { ar: 'المخزون', en: 'Inventory' },
      finance: { ar: 'المالية', en: 'Finance' },
      staff: { ar: 'فريق المؤسسة', en: 'Team' },
      settings: { ar: 'الإعدادات', en: 'Settings' },
      reports: { ar: 'التقارير', en: 'Reports' },
      audit: { ar: 'التدقيق', en: 'Audit' },
      emergency: { ar: 'الوصول الطارئ', en: 'Emergency access' },
    };
    return labels[module]?.[ar ? 'ar' : 'en'] ?? module;
  };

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
      {inviteLink ? (
        <div className="rounded-xl border border-blue-200 bg-blue-50 p-3">
          <div className="flex items-start justify-between gap-2">
            <p className="flex items-center gap-1.5 text-[11px] font-bold text-blue-800">
              <Link2 className="h-3.5 w-3.5" />
              {ar ? 'رابط قبول الدعوة (يظهر الآن فقط)' : 'Invite acceptance link (shown only now)'}
            </p>
            <button type="button" onClick={() => setInviteLink('')} className="text-blue-600 hover:text-blue-800" aria-label={ar ? 'إغلاق' : 'Close'}>
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-2 flex flex-col gap-2 sm:flex-row">
            <input
              readOnly
              value={inviteLink}
              onFocus={(event) => event.currentTarget.select()}
              className="min-w-0 flex-1 rounded-lg border border-blue-200 bg-white px-2.5 py-2 font-mono text-[10px] text-slate-700"
              dir="ltr"
            />
            <button
              type="button"
              onClick={() => void copyText(inviteLink)}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-[11px] font-bold text-white hover:bg-blue-700"
            >
              <Copy className="h-3.5 w-3.5" />
              {copied ? (ar ? 'تم النسخ' : 'Copied') : (ar ? 'نسخ الرابط' : 'Copy link')}
            </button>
          </div>
          <p className="mt-1.5 text-[10px] text-blue-700/80">
            {ar
              ? 'لا نخزن الرابط بصيغة مقروءة. لإعادة إرساله لاحقًا استخدم زر إعادة إصدار الدعوة.'
              : 'We do not store the link in readable form. Use reissue invite later to generate a new link.'}
          </p>
        </div>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">{ar ? 'أعضاء نشطون' : 'Active members'}</p>
          <p className="mt-1 text-2xl font-extrabold text-navy-900">{counts.active}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">{ar ? 'دعوات معلقة' : 'Pending invites'}</p>
          <p className="mt-1 text-2xl font-extrabold text-navy-900">{counts.invited}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">{ar ? 'موقوفون' : 'Suspended'}</p>
          <p className="mt-1 text-2xl font-extrabold text-navy-900">{counts.suspended}</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[11px] text-slate-500">
          {ar
            ? 'الأدوار تمنح صلاحيات أساسية، والاستثناءات تسمح بمنح أو منع صلاحية محددة ضمن سقف تفويضك.'
            : 'Roles grant base permissions; overrides allow or deny a specific permission within your delegation ceiling.'}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void load(true)}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-[11px] font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            {refreshing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
            {ar ? 'تحديث' : 'Refresh'}
          </button>
          {canAdd ? (
            <button
              type="button"
              onClick={() => setShowAdd((current) => !current)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3 py-2 text-[11px] font-bold text-white hover:bg-blue-700"
            >
              {showAdd ? <X className="h-3.5 w-3.5" /> : <UserPlus className="h-3.5 w-3.5" />}
              {ar ? 'إضافة موظف / دعوة' : 'Add staff / invite'}
            </button>
          ) : null}
        </div>
      </div>

      {!canAdd ? (
        <div className="flex items-start gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-[11px] text-slate-500">
          <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-500" />
          {ar
            ? 'لديك صلاحية عرض الفريق فقط. إضافة الأعضاء أو تعديل الأدوار تتطلب صلاحيات إدارة الفريق.'
            : 'You have read-only team access. Adding members and changing roles requires team-management permissions.'}
        </div>
      ) : null}

      {showAdd && canAdd ? (
        <form onSubmit={submitAdd} className="space-y-4 rounded-2xl border border-blue-200 bg-white p-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-sm font-bold text-navy-900">
              <MailPlus className="h-4 w-4 text-blue-600" />
              {ar ? 'إضافة عضو إلى فريق المؤسسة' : 'Add a member to the organization'}
            </h2>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <label className="block">
              <span className="mb-1 block text-[10px] font-bold text-slate-600">{ar ? 'البريد الإلكتروني *' : 'Email *'}</span>
              <input
                required
                type="email"
                dir="ltr"
                value={addForm.email}
                onChange={(event) => setAddForm((current) => ({ ...current, email: event.target.value }))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-800 outline-none focus:border-blue-400"
                placeholder="name@example.com"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-[10px] font-bold text-slate-600">{ar ? 'الاسم (للدعوات الجديدة)' : 'Name (for new invites)'}</span>
              <input
                value={addForm.name}
                onChange={(event) => setAddForm((current) => ({ ...current, name: event.target.value }))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-800 outline-none focus:border-blue-400"
                maxLength={120}
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-[10px] font-bold text-slate-600">{ar ? 'المسمى الوظيفي' : 'Job title'}</span>
              <input
                value={addForm.title}
                onChange={(event) => setAddForm((current) => ({ ...current, title: event.target.value }))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-800 outline-none focus:border-blue-400"
                maxLength={120}
              />
            </label>
          </div>
          <p className="text-[10px] text-slate-500">
            {ar
              ? 'إذا كان البريد لحساب نشط فسيُضاف العضو مباشرة. إذا لم يكن مسجلًا فستنشأ دعوة برابط لمرة واحدة وبكلمة مرور يختارها العضو بنفسه.'
              : 'If the email belongs to an active account the member joins immediately. Otherwise a one-time invite link is created and the member chooses their own password.'}
          </p>

          <div>
            <p className="mb-2 text-[10px] font-bold text-slate-600">{ar ? 'الأدوار *' : 'Roles *'}</p>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {data.roles.map((role) => {
                const allowed = roleAssignable(role);
                const checked = addForm.roleKeys.includes(role.key);
                return (
                  <label
                    key={role.key}
                    className={cn(
                      'flex cursor-pointer items-start gap-2 rounded-xl border p-2.5 text-[11px]',
                      checked ? 'border-blue-300 bg-blue-50/60' : 'border-slate-200 bg-white',
                      !allowed && 'cursor-not-allowed opacity-50',
                    )}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={!allowed}
                      onChange={(event) =>
                        setAddForm((current) => ({
                          ...current,
                          roleKeys: event.target.checked
                            ? [...new Set([...current.roleKeys, role.key])]
                            : current.roleKeys.filter((key) => key !== role.key),
                        }))
                      }
                      className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600"
                    />
                    <span>
                      <span className="block font-bold text-navy-900">{ar ? role.nameAr : role.nameEn}</span>
                      <span className="mt-0.5 block text-[9px] text-slate-500">
                        {role.permissions.length} {ar ? 'صلاحية' : 'permissions'}
                        {!allowed ? (ar ? ' · خارج نطاق تفويضك' : ' · outside your authority') : ''}
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>
          </div>

          {canManageAccess ? (
            <details className="rounded-xl border border-slate-200 bg-slate-50/60 p-3">
              <summary className="cursor-pointer text-[11px] font-bold text-slate-700">
                {ar ? 'تخصيص صلاحيات إضافية (اختياري)' : 'Customize permissions (optional)'}
              </summary>
              <p className="mt-1 text-[10px] text-slate-500">
                {ar
                  ? 'الوراثة تعني استخدام صلاحيات الأدوار المختارة. المنح الصريح يتطلب أن تمتلك الصلاحية نفسها.'
                  : 'Inherit uses the selected roles. Explicit allow requires that you hold the permission yourself.'}
              </p>
              <div className="mt-3 max-h-72 space-y-3 overflow-y-auto pe-1">
                {permissionsByModule.map(([module, permissions]) => (
                  <div key={module}>
                    <p className="mb-1.5 text-[10px] font-bold text-slate-500">{moduleLabel(module)}</p>
                    <div className="space-y-1.5">
                      {permissions.map((permission) => {
                        const actorHolds = data.actor.permissions.includes(permission.key);
                        return (
                          <div key={permission.key} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-100 bg-white px-2.5 py-1.5">
                            <span className="min-w-0 flex-1">
                              <span className="block text-[10px] font-bold text-navy-900">{permissionLabel(permission)}</span>
                              <span className="font-mono text-[8px] text-slate-400">{permission.key}</span>
                            </span>
                            <select
                              aria-label={permissionLabel(permission)}
                              value={addOverrides[permission.key] ?? ''}
                              onChange={(event) =>
                                setAddOverrides((current) => ({
                                  ...current,
                                  [permission.key]: event.target.value as 'ALLOW' | 'DENY' | '',
                                }))
                              }
                              className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[10px] font-bold text-slate-700"
                            >
                              <option value="">{ar ? 'وراثة' : 'Inherit'}</option>
                              <option value="ALLOW" disabled={!actorHolds}>{ar ? 'منح صريح' : 'Allow'}</option>
                              <option value="DENY">{ar ? 'منع صريح' : 'Deny'}</option>
                            </select>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </details>
          ) : null}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="rounded-xl border border-slate-200 px-3 py-2 text-[11px] font-bold text-slate-600 hover:bg-slate-50"
            >
              {ar ? 'إلغاء' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={adding || addForm.roleKeys.length === 0}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-[11px] font-bold text-white hover:bg-blue-700 disabled:opacity-60"
            >
              {adding ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <UserPlus className="h-3.5 w-3.5" />}
              {ar ? 'إضافة / إرسال دعوة' : 'Add / send invite'}
            </button>
          </div>
        </form>
      ) : null}

      <div className="space-y-3">
        {data.members.map((member) => {
          const isEditing = editingId === member.id;
          const busyPrefix = `${member.id}:`;
          return (
            <div key={member.id} className="rounded-2xl border border-slate-200 bg-white p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-bold text-navy-900">{member.user.name}</p>
                    <span className={cn('rounded-full px-2 py-0.5 text-[9px] font-bold', STATUS_STYLES[member.status])}>
                      {STATUS_LABELS[member.status]?.[ar ? 'ar' : 'en'] ?? member.status}
                    </span>
                    {member.isSelf ? (
                      <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[9px] font-bold text-blue-700">{ar ? 'أنت' : 'You'}</span>
                    ) : null}
                    {member.isOwner ? (
                      <span className="rounded-full bg-violet-50 px-2 py-0.5 text-[9px] font-bold text-violet-700">{ar ? 'مالك' : 'Owner'}</span>
                    ) : null}
                  </div>
                  <p className="mt-0.5 break-all text-[10px] text-slate-500" dir="ltr">{member.user.email}</p>
                  <p className="mt-0.5 text-[10px] text-slate-500">
                    {member.title ?? (ar ? 'بدون مسمى' : 'No title')}
                    {member.joinedAt
                      ? ` · ${ar ? 'انضم' : 'Joined'} ${new Date(member.joinedAt).toLocaleDateString(ar ? 'ar-YE' : 'en-US')}`
                      : member.invitedAt
                        ? ` · ${ar ? 'دُعي' : 'Invited'} ${new Date(member.invitedAt).toLocaleDateString(ar ? 'ar-YE' : 'en-US')}`
                        : ''}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {member.roles.map((role) => (
                      <span key={role.key} className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2 py-0.5 text-[9px] font-bold text-blue-700">
                        <ShieldCheck className="h-2.5 w-2.5" />
                        {ar ? role.nameAr : role.nameEn}
                      </span>
                    ))}
                    {member.grants.length ? (
                      <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[9px] font-bold text-emerald-700">
                        {ar ? `منح +${member.grants.length}` : `+${member.grants.length} allowed`}
                      </span>
                    ) : null}
                    {member.denies.length ? (
                      <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[9px] font-bold text-rose-700">
                        {ar ? `منع −${member.denies.length}` : `−${member.denies.length} denied`}
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-1.5 text-[9px] text-slate-400">
                    {ar
                      ? `${member.effectivePermissions.length} صلاحية فعلية`
                      : `${member.effectivePermissions.length} effective permissions`}
                    {!member.canModify && !member.isSelf
                      ? ar ? ' · خارج نطاق تعديلك' : ' · outside your edit authority'
                      : ''}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {member.status === 'INVITED' && data.actor.canWrite && member.canModify ? (
                    <button
                      type="button"
                      onClick={() => void runStatusAction(member, 'RESEND_INVITE')}
                      disabled={busyAction === `${member.id}:RESEND_INVITE`}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-[10px] font-bold text-blue-700 hover:bg-blue-100 disabled:opacity-50"
                    >
                      {busyAction === `${member.id}:RESEND_INVITE` ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Link2 className="h-3.5 w-3.5" />}
                      {ar ? 'إصدار رابط الدعوة' : 'Issue invite link'}
                    </button>
                  ) : null}

                  {canManageAccess && member.canEditAccess ? (
                    <button
                      type="button"
                      onClick={() => (isEditing ? setEditingId('') : openEditor(member))}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-[10px] font-bold text-slate-700 hover:bg-slate-50"
                    >
                      {isEditing ? <X className="h-3.5 w-3.5" /> : <Pencil className="h-3.5 w-3.5" />}
                      {ar ? 'الأدوار والصلاحيات' : 'Roles & permissions'}
                    </button>
                  ) : null}

                  {data.actor.canWrite && !member.isSelf && member.canModify ? (
                    <>
                      {member.status === 'ACTIVE' ? (
                        <button
                          type="button"
                          onClick={() => void runStatusAction(member, 'SUSPEND')}
                          disabled={busyAction.startsWith(busyPrefix)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[10px] font-bold text-amber-700 hover:bg-amber-100 disabled:opacity-50"
                        >
                          {busyAction === `${member.id}:SUSPEND` ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Power className="h-3.5 w-3.5" />}
                          {ar ? 'إيقاف مؤقت' : 'Suspend'}
                        </button>
                      ) : null}
                      {member.status === 'SUSPENDED' || member.status === 'ENDED' ? (
                        <button
                          type="button"
                          onClick={() => void runStatusAction(member, 'REACTIVATE')}
                          disabled={busyAction.startsWith(busyPrefix)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-[10px] font-bold text-emerald-700 hover:bg-emerald-100 disabled:opacity-50"
                        >
                          {busyAction === `${member.id}:REACTIVATE` ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Power className="h-3.5 w-3.5" />}
                          {ar ? 'إعادة تفعيل' : 'Reactivate'}
                        </button>
                      ) : null}
                      {member.status !== 'ENDED' ? (
                        <button
                          type="button"
                          onClick={() => void runStatusAction(member, 'END')}
                          disabled={busyAction.startsWith(busyPrefix)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3 py-2 text-[10px] font-bold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                        >
                          {busyAction === `${member.id}:END` ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                          {ar ? 'أرشفة العضوية' : 'Archive'}
                        </button>
                      ) : null}
                    </>
                  ) : null}
                </div>
              </div>

              {isEditing && canManageAccess && member.canEditAccess ? (
                <div className="mt-4 space-y-4 rounded-xl border border-slate-200 bg-slate-50/60 p-3">
                  <div>
                    <p className="mb-2 flex items-center gap-1.5 text-[11px] font-bold text-slate-700">
                      <UserCog className="h-3.5 w-3.5" />
                      {ar ? 'أدوار العضو' : 'Member roles'}
                    </p>
                    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                      {data.roles.map((role) => {
                        const allowed = roleAssignable(role);
                        const checked = editRoleKeys.includes(role.key);
                        return (
                          <label
                            key={role.key}
                            className={cn(
                              'flex cursor-pointer items-start gap-2 rounded-lg border bg-white p-2 text-[10px]',
                              checked ? 'border-blue-300' : 'border-slate-200',
                              !allowed && 'cursor-not-allowed opacity-50',
                            )}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              disabled={!allowed}
                              onChange={(event) =>
                                setEditRoleKeys((current) =>
                                  event.target.checked
                                    ? [...new Set([...current, role.key])]
                                    : current.filter((key) => key !== role.key),
                                )
                              }
                              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600"
                            />
                            <span>
                              <span className="block font-bold text-navy-900">{ar ? role.nameAr : role.nameEn}</span>
                              <span className="text-[9px] text-slate-500">{role.permissions.length} {ar ? 'صلاحية' : 'permissions'}</span>
                            </span>
                          </label>
                        );
                      })}
                    </div>
                    <div className="mt-2 flex justify-end">
                      <button
                        type="button"
                        onClick={() => void saveRoles(member)}
                        disabled={savingEdit === 'roles' || editRoleKeys.length === 0}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3 py-2 text-[10px] font-bold text-white hover:bg-blue-700 disabled:opacity-50"
                      >
                        {savingEdit === 'roles' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                        {ar ? 'حفظ الأدوار' : 'Save roles'}
                      </button>
                    </div>
                  </div>

                  <div className="border-t border-slate-200 pt-3">
                    <p className="mb-1 text-[11px] font-bold text-slate-700">{ar ? 'استثناءات الصلاحيات' : 'Permission overrides'}</p>
                    <div className="max-h-72 space-y-3 overflow-y-auto pe-1">
                      {permissionsByModule.map(([module, permissions]) => (
                        <div key={module}>
                          <p className="mb-1.5 text-[10px] font-bold text-slate-500">{moduleLabel(module)}</p>
                          <div className="space-y-1.5">
                            {permissions.map((permission) => {
                              const actorHolds = data.actor.permissions.includes(permission.key);
                              return (
                                <div key={permission.key} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-100 bg-white px-2.5 py-1.5">
                                  <span className="min-w-0 flex-1">
                                    <span className="block text-[10px] font-bold text-navy-900">{permissionLabel(permission)}</span>
                                    <span className="font-mono text-[8px] text-slate-400">{permission.key}</span>
                                  </span>
                                  <select
                                    aria-label={permissionLabel(permission)}
                                    value={editOverrides[permission.key] ?? ''}
                                    onChange={(event) =>
                                      setEditOverrides((current) => ({
                                        ...current,
                                        [permission.key]: event.target.value as 'ALLOW' | 'DENY' | '',
                                      }))
                                    }
                                    className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[10px] font-bold text-slate-700"
                                  >
                                    <option value="">{ar ? 'وراثة من الأدوار' : 'Inherit from roles'}</option>
                                    <option value="ALLOW" disabled={!actorHolds}>{ar ? 'منح صريح' : 'Explicit allow'}</option>
                                    <option value="DENY">{ar ? 'منع صريح' : 'Explicit deny'}</option>
                                  </select>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                    <div className="mt-2 flex justify-end">
                      <button
                        type="button"
                        onClick={() => void saveOverrides(member)}
                        disabled={savingEdit === 'overrides'}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3 py-2 text-[10px] font-bold text-white hover:bg-blue-700 disabled:opacity-50"
                      >
                        {savingEdit === 'overrides' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                        {ar ? 'حفظ الاستثناءات' : 'Save overrides'}
                      </button>
                    </div>
                  </div>
                </div>
              ) : null}
            </div>
          );
        })}
        {data.members.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
            <Users className="mx-auto mb-2 h-6 w-6 text-slate-300" />
            {ar ? 'لا يوجد أعضاء بعد.' : 'No members yet.'}
          </div>
        ) : null}
      </div>
    </div>
  );
}
