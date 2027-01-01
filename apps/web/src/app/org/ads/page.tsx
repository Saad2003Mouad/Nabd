import { forbidden } from 'next/navigation';
import { requireOrg } from '@/lib/portal';

// Advertising is managed exclusively by the platform administration.
// Organization members cannot read or mutate ad campaigns.
export default async function OrgAdsPage() {
  await requireOrg('/org/ads');
  forbidden();
}
