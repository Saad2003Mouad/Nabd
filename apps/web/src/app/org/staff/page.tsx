import { getLocale } from '@/lib/i18n';
import { OrgStaff } from '@/components/portal/org-staff';

export default async function OrgStaffPage() {
  const locale = await getLocale();
  return <OrgStaff locale={locale} />;
}
