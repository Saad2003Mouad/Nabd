import { z } from 'zod';
import { getSessionFromRequest, hasSessionCredential } from '@nabd/auth';
import { clientIp, enforceRateLimit, fail, handleError, ok, readJson } from '@/lib/http';
import { AI_SURFACES } from '@/lib/ai/config';
import { runAiChat } from '@/lib/ai/orchestrator';

export const maxDuration = 60;

const historyTurnSchema = z.object({
  role: z.enum(['user', 'assistant']),
  content: z.string().trim().min(1).max(2_000),
});

const chatSchema = z.object({
  message: z.string().trim().min(1, 'اكتب سؤالك أولًا').max(2_000),
  surface: z.enum(AI_SURFACES as [string, ...string[]]).optional(),
  locale: z.enum(['ar', 'en']).optional(),
  // Legacy client hint; accepted for compatibility but never trusted. External
  // PHI use is authorized only by a server-stored consent record.
  patientDataConsent: z.boolean().optional(),
  history: z.array(historyTurnSchema).max(12).optional(),
});

export async function POST(request: Request) {
  try {
    let user = null;
    const credentialPresent = hasSessionCredential(request);
    if (credentialPresent) {
      try {
        user = await getSessionFromRequest(request);
      } catch (error) {
        // A broken or unreachable session store must never silently downgrade
        // an authenticated request to the anonymous public assistant.
        console.error('[ai] session lookup failed', error instanceof Error ? error.message : error);
        return fail(503, 'AUTH_UNAVAILABLE', 'تعذر التحقق من الجلسة الآن. أعد المحاولة بعد قليل.');
      }
      if (!user) {
        return fail(401, 'UNAUTHENTICATED', 'انتهت الجلسة أو أنها غير صالحة. سجّل الدخول مرة أخرى.');
      }
    }

    const ip = clientIp(request);
    if (user) {
      await enforceRateLimit({ key: `ai:user:${user.id}`, limit: 30, windowMs: 60_000 });
    } else {
      await enforceRateLimit({ key: `ai:ip:${ip ?? 'unknown'}`, limit: 12, windowMs: 60_000 });
    }

    const input = chatSchema.parse(await readJson(request));
    const result = await runAiChat({
      user,
      requestedSurface: input.surface as (typeof AI_SURFACES)[number] | undefined,
      locale: input.locale,
      message: input.message,
      history: input.history,
      request,
    });

    return ok(result);
  } catch (error) {
    return handleError(error);
  }
}
