import { prisma } from '@nabd/db';
import { processDueOutboxEvents } from '@nabd/core';
import { fail, handleError, ok } from '@/lib/http';

export const runtime = 'nodejs';

/**
 * Trigger due outbox processing (notification fanout, retryable OCR queue,
 * and knowledge reindexing). Protected strictly by NABD_CRON_SECRET so public
 * callers cannot trigger internal queue workers.
 */
export async function POST(request: Request) {
  try {
    const secret = process.env.NABD_CRON_SECRET?.trim();
    const provided =
      request.headers.get('x-cron-secret')?.trim()
      || request.headers.get('authorization')?.replace(/^Bearer\s+/i, '').trim()
      || '';
    if (!secret || provided !== secret) {
      return fail(401, 'UNAUTHORIZED', 'مفتاح التشغيل الداخلي مفقود أو غير صالح');
    }

    const url = new URL(request.url);
    const limit = Math.min(Math.max(Number(url.searchParams.get('limit') ?? 25), 1), 100);
    const summary = await processDueOutboxEvents(prisma, { limit });
    return ok(summary);
  } catch (error) {
    return handleError(error);
  }
}
