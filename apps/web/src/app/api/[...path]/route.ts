import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/**
 * Same-origin proxy for the API service.
 *
 * The repository is designed to run as one Vercel project with two services,
 * where the platform routes /api/* straight to the API service. When the two
 * apps are deployed as separate Vercel projects instead, this route forwards
 * /api/* to NABD_API_URL so the browser keeps a single origin, cookies still
 * work, and no CORS configuration is needed.
 */

const HOP_BY_HOP = new Set([
  'connection',
  'expect',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
]);

function apiBaseUrl() {
  const raw = (process.env.NABD_API_URL || 'http://localhost:4000').trim();
  return raw.replace(/\/+$/, '');
}

function forwardedHeaders(request: Request) {
  const headers = new Headers(request.headers);
  headers.delete('host');
  headers.delete('content-length');
  // The proxy handles decompression; a stale encoding header would corrupt the
  // relayed body for the browser.
  headers.delete('accept-encoding');
  for (const name of HOP_BY_HOP) headers.delete(name);
  return headers;
}

async function proxy(request: Request, context: { params: Promise<{ path?: string[] }> }) {
  const { path } = await context.params;
  const incoming = new URL(request.url);
  const suffix = (path ?? []).map(encodeURIComponent).join('/');
  const target = `${apiBaseUrl()}/api/${suffix}${incoming.search}`;

  let upstream: Response;
  try {
    upstream = await fetch(target, {
      method: request.method,
      headers: forwardedHeaders(request),
      body:
        request.method === 'GET' || request.method === 'HEAD'
          ? undefined
          : await request.arrayBuffer(),
      redirect: 'manual',
      cache: 'no-store',
    });
  } catch (error) {
    const cause = error instanceof Error && error.cause instanceof Error ? ` (${error.cause.message})` : '';
    console.error('[web] API proxy failed', error instanceof Error ? `${error.message}${cause}` : error);
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: 'API_UNREACHABLE',
          message: 'The API service is unreachable. Check NABD_API_URL.',
        },
      },
      { status: 502, headers: { 'cache-control': 'no-store' } },
    );
  }

  const headers = new Headers(upstream.headers);
  headers.delete('content-encoding');
  headers.delete('content-length');
  for (const name of HOP_BY_HOP) headers.delete(name);

  const setCookies = upstream.headers.getSetCookie?.() ?? [];
  headers.delete('set-cookie');

  // Buffer the upstream body. Streaming it ties the API connection to the
  // browser response and leaves keep-alive sockets in a bad state after long
  // AI calls, which shows up as intermittent "fetch failed" 502s.
  const body = await upstream.arrayBuffer();

  const response = new NextResponse(body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers,
  });
  for (const cookie of setCookies) response.headers.append('set-cookie', cookie);
  return response;
}

export {
  proxy as GET,
  proxy as HEAD,
  proxy as POST,
  proxy as PUT,
  proxy as PATCH,
  proxy as DELETE,
  proxy as OPTIONS,
};
