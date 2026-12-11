import { cookies } from 'next/headers';
import { getSessionFromRequest, SESSION_COOKIE } from '@nabd/auth';

/**
 * Reads the NABD session for server components.
 * Falls back to `null` when the database or session service is unavailable
 * so that the demo shell can still render. Portal layouts decide how to
 * handle the demo fallback and always label it clearly.
 */
export async function getPortalUser() {
  try {
    const store = await cookies();
    const token = store.get(SESSION_COOKIE)?.value;
    if (!token) return null;
    const request = new Request('http://localhost/', {
      headers: { cookie: `${SESSION_COOKIE}=${encodeURIComponent(token)}` },
    });
    return await getSessionFromRequest(request);
  } catch {
    return null;
  }
}
