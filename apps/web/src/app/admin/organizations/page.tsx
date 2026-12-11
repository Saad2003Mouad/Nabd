import { getLocale } from '@/lib/i18n';
import { AdminOrganizations } from '@/components/portal/admin-organizations';

export default async function AdminOrganizationsPage() {
  const locale = await getLocale();
  return <AdminOrganizations locale={locale} />;
}
