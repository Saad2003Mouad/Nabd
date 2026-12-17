import { prisma } from '@nabd/db';
import { handleError, ok } from '@/lib/http';

/**
 * Approved organizations with active branches, used by doctor onboarding and
 * doctor portals when requesting affiliation. Only public directory fields are
 * returned; no internal staffing or contact data is exposed.
 */
export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const q = url.searchParams.get('q')?.trim() ?? '';
    const organizations = await prisma.organization.findMany({
      where: {
        status: 'APPROVED',
        ...(q
          ? {
              OR: [
                { name: { contains: q, mode: 'insensitive' } },
                { city: { contains: q, mode: 'insensitive' } },
                { slug: { contains: q, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      orderBy: [{ name: 'asc' }],
      take: 25,
      select: {
        id: true,
        slug: true,
        name: true,
        type: true,
        city: true,
        countryCode: true,
        branches: {
          where: { isActive: true },
          orderBy: [{ isPrimary: 'desc' }, { name: 'asc' }],
          select: { id: true, name: true, city: true, address: true },
        },
      },
    });
    return ok({
      items: organizations.filter((organization) => organization.branches.length > 0),
    });
  } catch (error) {
    return handleError(error);
  }
}
