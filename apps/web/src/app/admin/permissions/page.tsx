import { getLocale } from '@/lib/i18n';
import { requireAdmin } from '@/lib/portal';
import { AdminPermissionsConsole } from '@/components/portal/admin-permissions-console';
import { PageHeader } from '@/components/portal/ui';

export default async function AdminPermissionsPage() {
  const locale = await getLocale();
  const ar = locale === 'ar';
  await requireAdmin('/admin/permissions', 'platform:permissions');
  return (
    <div className="space-y-5">
      <PageHeader
        title={ar ? 'الصلاحيات والأدوار' : 'Permissions & roles'}
        subtitle={
          ar
            ? 'إدارة صلاحيات أدوار المنصة والاستثناءات الصريحة للمستخدمين ضمن سقف التفويض، مع تدقيق كامل لكل تغيير.'
            : 'Manage platform role permissions and explicit user overrides within delegation limits, with a full audit trail.'
        }
      />
      <AdminPermissionsConsole locale={locale} />
    </div>
  );
}
