import { listDoctors } from '@nabd/core';
import { handleError, ok } from '@/lib/http';

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const page = Math.max(1, Number(url.searchParams.get('page') || 1) || 1);
    const pageSize = Math.min(50, Math.max(1, Number(url.searchParams.get('pageSize') || 12) || 12));
    const result = await listDoctors({
      q: url.searchParams.get('q') || undefined,
      specialty: url.searchParams.get('specialty') || undefined,
      organizationId: url.searchParams.get('organizationId') || undefined,
      page,
      pageSize,
    });
    return ok(result);
  } catch (error) {
    return handleError(error);
  }
}
