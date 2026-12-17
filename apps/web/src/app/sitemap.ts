import type { MetadataRoute } from 'next';
import { prisma } from '@nabd/db';
import { listBookableDoctors } from '@/lib/booking';
import { listPublishedOrganizations } from '@/lib/organizations';
import { SITE_URL } from '@/lib/site';

export const revalidate = 3600;

const staticRoutes: Array<{ path: string; priority: number; changeFrequency: MetadataRoute.Sitemap[number]['changeFrequency'] }> = [
  { path: '/', priority: 1, changeFrequency: 'weekly' },
  { path: '/doctors', priority: 0.9, changeFrequency: 'daily' },
  { path: '/specialties', priority: 0.8, changeFrequency: 'weekly' },
  { path: '/organizations', priority: 0.8, changeFrequency: 'weekly' },
  { path: '/services', priority: 0.8, changeFrequency: 'monthly' },
  { path: '/articles', priority: 0.8, changeFrequency: 'daily' },
  { path: '/download', priority: 0.7, changeFrequency: 'monthly' },
  { path: '/about', priority: 0.6, changeFrequency: 'monthly' },
  { path: '/pricing', priority: 0.5, changeFrequency: 'monthly' },
  { path: '/join', priority: 0.5, changeFrequency: 'monthly' },
  { path: '/legal/privacy', priority: 0.4, changeFrequency: 'yearly' },
  { path: '/legal/terms', priority: 0.4, changeFrequency: 'yearly' },
  { path: '/legal/patient-rights', priority: 0.4, changeFrequency: 'yearly' },
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();

  let articles: Array<{ slug: string; updatedAt: Date }> = [];
  try {
    articles = await prisma.healthArticle.findMany({
      where: { status: 'PUBLISHED' },
      select: { slug: true, updatedAt: true },
      orderBy: { updatedAt: 'desc' },
      take: 500,
    });
  } catch {
    articles = [];
  }

  let doctors: Array<{ id: string }> = [];
  let organizations: Array<{ slug: string }> = [];
  try {
    [doctors, organizations] = await Promise.all([
      listBookableDoctors(),
      listPublishedOrganizations({}),
    ]);
  } catch {
    doctors = [];
    organizations = [];
  }

  return [
    ...staticRoutes.map((route) => ({
      url: `${SITE_URL}${route.path}`,
      lastModified: now,
      changeFrequency: route.changeFrequency,
      priority: route.priority,
    })),
    ...doctors.map((doctor) => ({
      url: `${SITE_URL}/doctors/${doctor.id}`,
      lastModified: now,
      changeFrequency: 'weekly' as const,
      priority: 0.6,
    })),
    ...organizations.map((organization) => ({
      url: `${SITE_URL}/organizations/${organization.slug}`,
      lastModified: now,
      changeFrequency: 'weekly' as const,
      priority: 0.6,
    })),
    ...articles.map((article) => ({
      url: `${SITE_URL}/articles/${article.slug}`,
      lastModified: article.updatedAt,
      changeFrequency: 'monthly' as const,
      priority: 0.6,
    })),
  ];
}
