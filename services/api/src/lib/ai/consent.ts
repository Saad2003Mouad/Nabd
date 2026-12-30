import { prisma } from '@nabd/db';
import { AI_PHI_CONSENT_TTL_DAYS, AI_PHI_CONSENT_VERSION } from './config';

export type AiPhiConsentScope = 'CHAT' | 'DOCUMENTATION';

export type AiPhiConsentRecord = {
  id: string;
  grantedAt: Date | string;
  expiresAt: Date | string | null;
  consentVersion: string;
};

/**
 * Read the user's active external-AI PHI consent from the server store.
 * Fails closed (returns null) on any database error or missing/mismatched
 * policy version so external PHI processing defaults to denied.
 */
export async function getActiveAiPhiConsent(
  userId: string,
  scope: AiPhiConsentScope,
  options: { now?: Date; db?: any } = {},
): Promise<AiPhiConsentRecord | null> {
  if (!userId) return null;
  const db = options.db ?? prisma;
  if (!db?.aiPhiConsent?.findFirst) return null;
  try {
    const now = options.now ?? new Date();
    const record = await db.aiPhiConsent.findFirst({
      where: {
        userId,
        scope,
        status: 'ACTIVE',
        consentVersion: AI_PHI_CONSENT_VERSION,
        revokedAt: null,
        grantedAt: { lte: now },
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
      },
      orderBy: { grantedAt: 'desc' },
      select: { id: true, grantedAt: true, expiresAt: true, consentVersion: true },
    });
    return record ?? null;
  } catch (error) {
    console.error(
      '[ai] PHI consent lookup failed; failing closed',
      error instanceof Error ? error.message : error,
    );
    return null;
  }
}

export async function hasActiveAiPhiConsent(
  userId: string,
  scope: AiPhiConsentScope,
  options: { now?: Date; db?: any } = {},
): Promise<boolean> {
  return Boolean(await getActiveAiPhiConsent(userId, scope, options));
}

/**
 * Record explicit consent. Previous active grants for the same scope are
 * revoked in the same transaction so there is never more than one live grant.
 */
export async function grantAiPhiConsent(input: {
  userId: string;
  scope: AiPhiConsentScope;
  ip?: string | null;
  userAgent?: string | null;
  db?: any;
}) {
  const db = input.db ?? prisma;
  const now = new Date();
  const expiresAt = new Date(now.getTime() + AI_PHI_CONSENT_TTL_DAYS * 24 * 60 * 60_000);
  const execute = async (tx: any) => {
    await tx.aiPhiConsent.updateMany({
      where: { userId: input.userId, scope: input.scope, status: 'ACTIVE' },
      data: { status: 'REVOKED', revokedAt: now },
    });
    return tx.aiPhiConsent.create({
      data: {
        userId: input.userId,
        scope: input.scope,
        status: 'ACTIVE',
        consentVersion: AI_PHI_CONSENT_VERSION,
        grantedAt: now,
        expiresAt,
        ip: input.ip ?? null,
        userAgent: input.userAgent ? input.userAgent.slice(0, 500) : null,
      },
    });
  };
  return typeof db.$transaction === 'function'
    ? db.$transaction(execute)
    : execute(db);
}

export async function revokeAiPhiConsent(input: {
  userId: string;
  scope: AiPhiConsentScope;
  db?: any;
}) {
  const db = input.db ?? prisma;
  const now = new Date();
  return db.aiPhiConsent.updateMany({
    where: { userId: input.userId, scope: input.scope, status: 'ACTIVE' },
    data: { status: 'REVOKED', revokedAt: now },
  });
}
