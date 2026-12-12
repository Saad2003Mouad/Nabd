import { Building2, Mail, ShieldCheck, Stethoscope, UserCog, Users } from 'lucide-react';
import { prisma } from '@nabd/db';
import { listOrganizationStaff } from '@nabd/core';
import { formatDate } from '@/lib/format';
import { getLocale } from '@/lib/i18n';
import { requireOrg } from '@/lib/portal';
import { EmptyState, PageHeader, Panel, StatCard, StatusBadge } from '@/components/portal/ui';

const ROLE_LABELS: Record<string, { ar: string; en: string }> = {
  ORG_OWNER: { ar: 'مالك المؤسسة', en: 'Organization owner' },
  ORG_ADMIN: { ar: 'مدير المؤسسة', en: 'Organization admin' },
  DOCTOR: { ar: 'طبيب', en: 'Doctor' },
  RECEPTIONIST: { ar: 'استقبال', en: 'Receptionist' },
  NURSE: { ar: 'تمريض', en: 'Nurse' },
  ACCOUNTANT: { ar: 'محاسب', en: 'Accountant' },
  LAB_TECH: { ar: 'فني مختبر', en: 'Lab technician' },
  RADIOLOGIST: { ar: 'أخصائي أشعة', en: 'Radiologist' },
  PHARMACIST: { ar: 'صيدلي', en: 'Pharmacist' },
};

export default async function OrgStaffPage() {
  const locale = await getLocale();
  const ar = locale === 'ar';
  const { organization } = await requireOrg('/org/staff');

  const [staff, doctors, branches] = await Promise.all([
    listOrganizationStaff(organization.id),
    prisma.doctorOrganization.findMany({
      where: { organizationId: organization.id, status: 'ACTIVE' },
      orderBy: { createdAt: 'asc' },
      include: {
        doctorProfile: { include: { user: { select: { name: true, email: true, phone: true } } } },
        branch: { select: { name: true } },
      },
    }),
    prisma.organizationBranch.count({ where: { organizationId: organization.id, isActive: true } }),
  ]);

  const active = staff.filter((item) => item.status === 'ACTIVE').length;
  const invited = staff.filter((item) => item.status === 'INVITED').length;

  return (
    <div className="space-y-5">
      <PageHeader
        title={ar ? 'فريق المؤسسة' : 'Organization team'}
        subtitle={ar ? 'الأعضاء والصلاحيات والأطباء المرتبطون بكل فرع.' : 'Members, permissions, and the doctors linked to each branch.'}
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label={ar ? 'موظف نشط' : 'Active staff'} value={active} tone="emerald" icon={<Users className="h-4 w-4" />} />
        <StatCard label={ar ? 'دعوات معلقة' : 'Pending invites'} value={invited} tone={invited ? 'amber' : 'slate'} icon={<UserCog className="h-4 w-4" />} />
        <StatCard label={ar ? 'أطباء' : 'Doctors'} value={doctors.length} tone="blue" icon={<Stethoscope className="h-4 w-4" />} />
        <StatCard label={ar ? 'فروع' : 'Branches'} value={branches} tone="violet" icon={<Building2 className="h-4 w-4" />} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title={ar ? `الأطباء (${doctors.length})` : `Doctors (${doctors.length})`}>
          {doctors.length ? (
            <div className="space-y-2">
              {doctors.map((link) => (
                <div key={link.id} className="rounded-xl border border-slate-100 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-[11px] font-bold text-navy-900">{link.doctorProfile.user.name}</p>
                      <p className="mt-0.5 flex items-center gap-1 text-[9px] text-slate-500"><Mail className="h-3 w-3" />{link.doctorProfile.user.email}</p>
                    </div>
                    <StatusBadge status={link.doctorProfile.verificationStatus} locale={locale} />
                  </div>
                  <p className="mt-1.5 flex flex-wrap items-center gap-x-2 text-[9px] text-slate-500">
                    <span className="inline-flex items-center gap-1"><Building2 className="h-3 w-3" />{link.branch?.name ?? (ar ? 'كل الفروع' : 'All branches')}</span>
                    <span>{link.employmentType?.replaceAll('_', ' ') ?? ''}</span>
                    {link.consultationFee ? <span className="font-bold text-navy-700">{Number(link.consultationFee)} YER</span> : null}
                  </p>
                </div>
              ))}
            </div>
          ) : <EmptyState icon={<Stethoscope className="h-5 w-5" />} title={ar ? 'لا أطباء مرتبطون' : 'No linked doctors'} />}
        </Panel>

        <Panel title={ar ? `الأعضاء (${staff.length})` : `Members (${staff.length})`}>
          {staff.length ? (
            <div className="space-y-2">
              {staff.map((member) => (
                <div key={member.id} className="rounded-xl border border-slate-100 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-[11px] font-bold text-navy-900">{member.user.name}</p>
                      <p className="mt-0.5 text-[9px] text-slate-500">{member.title ?? member.user.email}</p>
                    </div>
                    <StatusBadge status={member.status} locale={locale} />
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {member.roles.map((role) => (
                      <span key={role.role.key} className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2 py-0.5 text-[8px] font-bold text-blue-700">
                        <ShieldCheck className="h-2.5 w-2.5" />{ROLE_LABELS[role.role.key]?.[locale] ?? role.role.name}
                      </span>
                    ))}
                  </div>
                  <p className="mt-1.5 text-[8px] text-slate-400">
                    {member.joinedAt ? `${ar ? 'انضم' : 'Joined'} ${formatDate(member.joinedAt, locale)}` : member.invitedAt ? `${ar ? 'دُعي' : 'Invited'} ${formatDate(member.invitedAt, locale)}` : ''}
                  </p>
                </div>
              ))}
            </div>
          ) : <EmptyState icon={<Users className="h-5 w-5" />} title={ar ? 'لا أعضاء' : 'No members'} />}
        </Panel>
      </div>

      <div className="flex items-start gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-[10px] leading-5 text-slate-500">
        <UserCog className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-500" />
        {ar
          ? 'إدارة الفريق تعرض الأعضاء الحقيقيين والصلاحيات الممنوحة. إضافة عضو جديد تتطلب حسابًا مسجلًا ودعوة مقبولة، ولا تُنشأ كلمات مرور تلقائيًا.'
          : 'Team management shows real members and granted permissions. Adding a member requires an existing account and an accepted invitation; no passwords are generated automatically.'}
      </div>
    </div>
  );
}
