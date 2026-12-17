import { prisma, type OrganizationType, type Prisma } from '@nabd/db';

/**
 * Public organization directory only lists organizations that NABD approved
 * and that the organization itself chose to publish. Counts shown on cards
 * reflect real branch rows, active bookable services, and verified actively
 * affiliated doctors with at least one authorized bookable service.
 */
export type PublishedOrganizationCardData = {
  id: string;
  slug: string;
  name: string;
  type: string;
  city: string | null;
  countryCode: string | null;
  description: string | null;
  branchCount: number;
  serviceCount: number;
  doctorCount: number;
};

const publicOrganizationWhere = {
  status: 'APPROVED',
  isPublished: true,
} as const;

export async function listPublishedOrganizations(input: {
  q?: string;
  type?: string;
  city?: string;
}): Promise<PublishedOrganizationCardData[]> {
  const where: Prisma.OrganizationWhereInput = {
    ...publicOrganizationWhere,
    ...(input.type ? { type: input.type as OrganizationType } : {}),
    ...(input.city ? { city: { equals: input.city, mode: 'insensitive' } } : {}),
    ...(input.q
      ? {
          OR: [
            { name: { contains: input.q, mode: 'insensitive' } },
            { description: { contains: input.q, mode: 'insensitive' } },
            { city: { contains: input.q, mode: 'insensitive' } },
            {
              services: {
                some: {
                  isActive: true,
                  isBookable: true,
                  name: { contains: input.q, mode: 'insensitive' },
                },
              },
            },
          ],
        }
      : {}),
  };

  const rows = await prisma.organization.findMany({
    where,
    orderBy: [{ approvedAt: 'desc' }, { name: 'asc' }],
    select: {
      id: true,
      slug: true,
      name: true,
      type: true,
      city: true,
      countryCode: true,
      description: true,
      _count: {
        select: {
          branches: { where: { isActive: true } },
          services: { where: { isActive: true, isBookable: true } },
          doctorOrganizations: {
            where: {
              status: 'ACTIVE',
              branchId: { not: null },
              branch: { isActive: true },
              doctorProfile: { verificationStatus: 'VERIFIED' },
              authorizedServices: {
                some: { isActive: true, service: { isActive: true, isBookable: true } },
              },
            },
          },
        },
      },
    },
  });

  return rows.map((row) => ({
    id: row.id,
    slug: row.slug,
    name: row.name,
    type: row.type,
    city: row.city,
    countryCode: row.countryCode,
    description: row.description,
    branchCount: row._count.branches,
    serviceCount: row._count.services,
    doctorCount: row._count.doctorOrganizations,
  }));
}

export async function listPublishedOrganizationCities(): Promise<string[]> {
  const rows = await prisma.organization.findMany({
    where: { ...publicOrganizationWhere, city: { not: null } },
    distinct: ['city'],
    orderBy: { city: 'asc' },
    select: { city: true },
  });
  return rows.map((row) => row.city).filter((city): city is string => Boolean(city));
}

export async function getPublishedOrganizationBySlug(slug: string) {
  return prisma.organization.findFirst({
    where: { slug, ...publicOrganizationWhere },
    include: {
      branches: {
        where: { isActive: true },
        orderBy: [{ isPrimary: 'desc' }, { name: 'asc' }],
      },
      departments: {
        where: { isActive: true },
        orderBy: { name: 'asc' },
        select: { id: true, name: true, code: true, description: true },
      },
      services: {
        where: { isActive: true, isBookable: true },
        orderBy: { name: 'asc' },
        include: { department: { select: { id: true, name: true } } },
      },
    },
  });
}
