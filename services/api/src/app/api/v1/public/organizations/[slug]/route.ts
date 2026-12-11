import { getOrganizationBySlug } from '@nabd/core';
import { fail, handleError, ok } from '@/lib/http';

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const { slug } = await params;
    const organization = await getOrganizationBySlug(slug);
    if (!organization) return fail(404, 'NOT_FOUND', 'المؤسسة غير موجودة');
    return ok(organization);
  } catch (error) {
    return handleError(error);
  }
}
