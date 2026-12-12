import { prisma } from '@nabd/db';
import { formatDateInZone } from '@nabd/core';
import { getLocale } from '@/lib/i18n';
import { requireOrg } from '@/lib/portal';
import { OrgAds, type AdRow } from '@/components/portal/org-ads';
import { PageHeader } from '@/components/portal/ui';

export default async function OrgAdsPage() {
  const locale = await getLocale();
  const ar = locale === 'ar';
  const { organization } = await requireOrg('/org/ads');

  const campaigns = await prisma.adCampaign.findMany({
    where: { organizationId: organization.id },
    orderBy: { createdAt: 'desc' },
    include: {
      creatives: { orderBy: { createdAt: 'desc' }, take: 1 },
      _count: { select: { impressions: true, clicks: true } },
    },
  });

  const rows: AdRow[] = campaigns.map((campaign) => {
    const targeting = campaign.targeting && typeof campaign.targeting === 'object' && !Array.isArray(campaign.targeting)
      ? (campaign.targeting as Record<string, unknown>)
      : {};
    return {
      id: campaign.id,
      name: campaign.name,
      status: campaign.status,
      budget: Number(campaign.budget ?? 0),
      spent: Number(campaign.spent ?? 0),
      currency: organization.currency,
      startsAtLabel: campaign.startsAt ? formatDateInZone(campaign.startsAt, organization.timezone, locale) : '—',
      endsAtLabel: campaign.endsAt ? formatDateInZone(campaign.endsAt, organization.timezone, locale) : '—',
      impressions: campaign._count.impressions,
      clicks: campaign._count.clicks,
      title: campaign.creatives[0]?.title ?? null,
      body: campaign.creatives[0]?.body ?? null,
      city: typeof targeting.city === 'string' ? targeting.city : null,
    };
  });

  return (
    <div className="space-y-5">
      <PageHeader
        title={ar ? 'الإعلانات والوصول' : 'Ads & reach'}
        subtitle={
          ar
            ? `${organization.name} — حملات ممولة تُراجع قبل النشر وتُوسم دائمًا كإعلان.`
            : `${organization.name} — sponsored campaigns reviewed before publishing and always labelled as ads.`
        }
      />
      <OrgAds locale={locale} initial={rows} />
    </div>
  );
}
