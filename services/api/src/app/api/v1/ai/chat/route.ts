import { z } from 'zod';
import { getSessionFromRequest } from '@nabd/auth';
import { clientIp, handleError, ok, rateLimit, readJson } from '@/lib/http';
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
  patientDataConsent: z.boolean().optional().default(false),
  history: z.array(historyTurnSchema).max(12).optional(),
});

export async function POST(request: Request) {
  try {
    let user = null;
    try {
      user = await getSessionFromRequest(request);
    } catch (error) {
      console.warn('[ai] session lookup failed; continuing as public', error);
    }

    const ip = clientIp(request);
    if (user) {
      rateLimit(`ai:user:${user.id}`, 30, 60_000);
    } else {
      rateLimit(`ai:ip:${ip ?? 'unknown'}`, 12, 60_000);
    }

    const input = chatSchema.parse(await readJson(request));
    const result = await runAiChat({
      user,
      requestedSurface: input.surface as (typeof AI_SURFACES)[number] | undefined,
      locale: input.locale,
      patientDataConsent: input.patientDataConsent,
      message: input.message,
      history: input.history,
      request,
    });

    return ok(result);
  } catch (error) {
    return handleError(error);
  }
}
