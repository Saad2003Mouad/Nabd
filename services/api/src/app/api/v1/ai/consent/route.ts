import { z } from 'zod';
import { writeAudit } from '@nabd/core';
import {
  AI_PHI_CONSENT_TTL_DAYS,
  AI_PHI_CONSENT_VERSION,
  getAiConfig,
} from '@/lib/ai/config';
import {
  getActiveAiPhiConsent,
  grantAiPhiConsent,
  revokeAiPhiConsent,
  type AiPhiConsentScope,
} from '@/lib/ai/consent';
import { clientIp, fail, handleError, ok, readJson } from '@/lib/http';
import { requireActiveUser } from '@/lib/storage/authorization';

const scopeSchema = z.enum(['CHAT', 'DOCUMENTATION']);
const grantSchema = z.object({
  scope: scopeSchema,
  accepted: z.literal(true),
});

async function scopeStatus(userId: string, scope: AiPhiConsentScope) {
  const consent = await getActiveAiPhiConsent(userId, scope);
  return {
    scope,
    granted: Boolean(consent),
    grantedAt: consent?.grantedAt ?? null,
    expiresAt: consent?.expiresAt ?? null,
    consentVersion: consent?.consentVersion ?? AI_PHI_CONSENT_VERSION,
  };
}

export async function GET(request: Request) {
  try {
    const user = await requireActiveUser(request);
    const url = new URL(request.url);
    const requestedScope = url.searchParams.get('scope');
    const parsedScope = requestedScope ? scopeSchema.safeParse(requestedScope) : null;
    if (requestedScope && !parsedScope?.success) {
      return fail(422, 'VALIDATION_ERROR', 'نطاق الموافقة غير صالح');
    }
    const config = getAiConfig();
    if (parsedScope?.success) {
      return ok({
        phiAllowed: config.phiAllowed,
        ttlDays: AI_PHI_CONSENT_TTL_DAYS,
        ...(await scopeStatus(user.id, parsedScope.data)),
      });
    }
    return ok({
      phiAllowed: config.phiAllowed,
      consentVersion: AI_PHI_CONSENT_VERSION,
      ttlDays: AI_PHI_CONSENT_TTL_DAYS,
      scopes: {
        CHAT: await scopeStatus(user.id, 'CHAT'),
        DOCUMENTATION: await scopeStatus(user.id, 'DOCUMENTATION'),
      },
    });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireActiveUser(request);
    const input = grantSchema.parse(await readJson(request));
    const record = await grantAiPhiConsent({
      userId: user.id,
      scope: input.scope,
      ip: clientIp(request),
      userAgent: request.headers.get('user-agent'),
    });
    await writeAudit({
      actorUserId: user.id,
      action: 'ai.phi_consent_granted',
      entity: 'AiPhiConsent',
      entityId: record.id,
      metadata: {
        scope: input.scope,
        consentVersion: record.consentVersion,
        expiresAt: record.expiresAt?.toISOString() ?? null,
      },
      ip: clientIp(request),
      userAgent: request.headers.get('user-agent'),
    });
    return ok(
      {
        scope: input.scope,
        granted: true,
        grantedAt: record.grantedAt,
        expiresAt: record.expiresAt,
        consentVersion: record.consentVersion,
      },
      { status: 201 },
    );
  } catch (error) {
    return handleError(error);
  }
}

/** Revoke the active external-AI PHI consent for a scope. */
export async function DELETE(request: Request) {
  try {
    const user = await requireActiveUser(request);
    const url = new URL(request.url);
    let scopeValue: string | null = url.searchParams.get('scope');
    if (!scopeValue) {
      try {
        const body = (await request.json()) as { scope?: unknown };
        if (typeof body?.scope === 'string') scopeValue = body.scope;
      } catch {
        // fall through to validation failure
      }
    }
    const parsed = scopeSchema.safeParse(scopeValue);
    if (!parsed.success) {
      return fail(422, 'VALIDATION_ERROR', 'حدد نطاق الموافقة المراد سحبها');
    }
    const result = await revokeAiPhiConsent({ userId: user.id, scope: parsed.data });
    await writeAudit({
      actorUserId: user.id,
      action: 'ai.phi_consent_revoked',
      entity: 'AiPhiConsent',
      metadata: { scope: parsed.data, revokedCount: result?.count ?? 0 },
      ip: clientIp(request),
      userAgent: request.headers.get('user-agent'),
    });
    return ok({ scope: parsed.data, granted: false, revokedCount: result?.count ?? 0 });
  } catch (error) {
    return handleError(error);
  }
}
