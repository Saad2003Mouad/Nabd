import { listOrganizations } from '@nabd/core';
import { handleError, ok } from '@/lib/http';

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const page = Math.max(1, Number(url.searchParams.get('page') || 1) || 1);
    const pageSize = Math.min(50, Math.max(1, Number(url.searchParams.get('pageSize') || 12) || 12));
    const result = await listOrganizations({
      q: url.searchParams.get('q') || undefined,
      type: url.searchParams.get('type') || undefined,
      countryCode: url.searchParams.get('countryCode') || undefined,
      city: url.searchParams.get('city') || undefined,
      page,
      pageSize,
    });
    return ok(result);
  } catch (error) {
    return handleError(error);
  }
}
