import { Building2, Mail, Stethoscope } from 'lucide-react';
import { prisma } from '@nabd/db';
import { getLocale } from '@/lib/i18n';
import { requireOrg } from '@/lib/portal';
import { EmptyState, PageHeader, Panel, StatusBadge } from '@/components/portal/ui';
import { OrgStaffManager } from '@/components/portal/org-staff-manager';

export default async function OrgStaffPage() {
  const locale = await getLocale();
  const ar = locale === 'ar';
  const { organization } = await requireOrg('/org/staff', 'staff:read');

  const [doctors, branches] = await Promise.all([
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

  return (
    <div className="space-y-5">
      <PageHeader
        title={ar ? 'فريق المؤسسة' : 'Organization team'}
        subtitle={ar ? 'إدارة الأعضاء والدعوات والأدوار والصلاحيات ضمن سقف تفويضك.' : 'Manage members, invitations, roles, and permissions within your delegation authority.'}
      />

      <OrgStaffManager locale={locale} />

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

        <Panel title={ar ? 'الفروع' : 'Branches'}>
          <p className="text-3xl font-extrabold text-navy-900">{branches}</p>
          <p className="mt-1 text-[10px] text-slate-500">
            {ar ? 'فرع نشط مسجل لهذه المؤسسة.' : 'active branches registered for this organization.'}
          </p>
        </Panel>
      </div>
    </div>
  );
}
