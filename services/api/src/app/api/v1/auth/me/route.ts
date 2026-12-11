import { getSessionFromRequest, requireSession } from '@nabd/auth';
import { handleError, ok } from '@/lib/http';

export async function GET(request: Request) {
  try {
    const user = await requireSession(request);
    return ok({ user });
  } catch (error) {
    return handleError(error);
  }
}
