import { cache } from 'react';
import { cookies } from 'next/headers';
import { getSessionFromRequest, SESSION_COOKIE, type AuthenticatedUser } from '@nabd/auth';

/**
 * Reads the NABD session for server components.
 *
 * `cache` deduplicates the lookup between a portal layout and its page, so a
 * single navigation performs one session query instead of two. Database
 * failures are allowed to bubble up to the error boundary: treating them as
 * "no session" silently signed users out and sent them back to `/login`.
 */
export const getPortalUser = cache(async (): Promise<AuthenticatedUser | null> => {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const request = new Request('http://localhost/', {
    headers: { cookie: `${SESSION_COOKIE}=${encodeURIComponent(token)}` },
  });
  return getSessionFromRequest(request);
});
