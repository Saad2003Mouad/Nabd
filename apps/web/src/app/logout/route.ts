import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { SESSION_COOKIE } from '@nabd/auth';

export const dynamic = 'force-dynamic';

/**
 * Sign-out is POST-only on purpose.
 *
 * It used to be a GET route linked from the portal sidebar. Next.js prefetches
 * links when they enter the viewport, so the browser called `/logout` in the
 * background, revoked the session, and the next navigation looked like a
 * random redirect back to `/login`. POST requests are never prefetched.
 */
export async function POST(request: Request) {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) {
    const base = (process.env.NABD_API_URL || 'http://localhost:4000').replace(/\/+$/, '');
    await fetch(`${base}/api/v1/auth/logout`, {
      method: 'POST',
      headers: { cookie: `${SESSION_COOKIE}=${encodeURIComponent(token)}` },
      cache: 'no-store',
    }).catch(() => null);
  }

  // 303 turns the POST into a normal GET of the home page.
  const response = NextResponse.redirect(new URL('/', request.url), 303);
  response.cookies.set(SESSION_COOKIE, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NABD_ENV === 'production' || process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  });
  return response;
}
