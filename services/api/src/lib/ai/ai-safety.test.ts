import assert from 'node:assert/strict';
import test from 'node:test';
import { hasSessionCredential } from '@nabd/auth';
import { AI_PHI_CONSENT_VERSION, externalAiAllowed, getAiConfig } from './config';
import { getActiveAiPhiConsent, grantAiPhiConsent, hasActiveAiPhiConsent, revokeAiPhiConsent } from './consent';

function withEnv(values: Record<string, string | undefined>, run: () => void) {
  const previous = new Map<string, string | undefined>();
  for (const [key, value] of Object.entries(values)) {
    previous.set(key, process.env[key]);
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  try {
    run();
  } finally {
    for (const [key, value] of previous) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
}

test('external AI is default-deny for authenticated PHI without server consent', () => {
  withEnv(
    {
      NABD_FEATURE_AI: 'true',
      NABD_AI_API_KEY: 'test-key',
      NABD_AI_PHI_ALLOWED: 'false',
    },
    () => {
      assert.equal(getAiConfig().phiAllowed, false);
      assert.equal(externalAiAllowed('public'), true);
      for (const surface of ['patient', 'doctor', 'org', 'admin'] as const) {
        assert.equal(externalAiAllowed(surface, false), false);
        // Even a truthy consent flag cannot override the operator PHI switch.
        assert.equal(externalAiAllowed(surface, true), false);
      }
      assert.equal(externalAiAllowed('public', false), true);
    },
  );
  withEnv(
    {
      NABD_FEATURE_AI: 'true',
      NABD_AI_API_KEY: 'test-key',
      NABD_AI_PHI_ALLOWED: 'true',
    },
    () => {
      assert.equal(externalAiAllowed('patient', false), false);
      assert.equal(externalAiAllowed('doctor', false), false);
      assert.equal(externalAiAllowed('org', false), false);
      assert.equal(externalAiAllowed('admin', false), false);
      assert.equal(externalAiAllowed('patient', true), true);
      assert.equal(externalAiAllowed('doctor', true), true);
    },
  );
  withEnv({ NABD_FEATURE_AI: 'false', NABD_AI_API_KEY: 'test-key', NABD_AI_PHI_ALLOWED: 'true' }, () => {
    assert.equal(externalAiAllowed('public', true), false);
    assert.equal(externalAiAllowed('patient', true), false);
  });
});

test('server PHI consent lookup filters by user, scope, active status, version and expiry', async () => {
  let captured: Record<string, any> | null = null;
  const now = new Date('2026-12-29T10:00:00.000Z');
  const db = {
    aiPhiConsent: {
      findFirst: async (query: Record<string, any>) => {
        captured = query;
        return { id: 'consent-1', grantedAt: now, expiresAt: null, consentVersion: AI_PHI_CONSENT_VERSION };
      },
    },
  };
  const consent = await getActiveAiPhiConsent('user-1', 'CHAT', { now, db });
  assert.ok(consent);
  const query = captured as Record<string, any> | null;
  assert.ok(query);
  assert.equal(query.where.userId, 'user-1');
  assert.equal(query.where.scope, 'CHAT');
  assert.equal(query.where.status, 'ACTIVE');
  assert.equal(query.where.consentVersion, AI_PHI_CONSENT_VERSION);
  assert.equal(query.where.revokedAt, null);
  assert.deepEqual(query.where.grantedAt, { lte: now });
  assert.deepEqual(query.where.OR, [{ expiresAt: null }, { expiresAt: { gt: now } }]);
});

test('server PHI consent fails closed on database errors and missing identifiers', async () => {
  const failingDb = {
    aiPhiConsent: {
      findFirst: async () => {
        throw new Error('database unavailable');
      },
    },
  };
  assert.equal(await hasActiveAiPhiConsent('user-1', 'CHAT', { db: failingDb }), false);
  assert.equal(await hasActiveAiPhiConsent('', 'CHAT', { db: failingDb }), false);
  assert.equal(await hasActiveAiPhiConsent('user-1', 'DOCUMENTATION', { db: {} }), false);
});

test('granting consent revokes previous active grants and records a versioned expiry', async () => {
  const now = new Date();
  const calls: Array<{ op: string; data: any; where?: any }> = [];
  const tx = {
    aiPhiConsent: {
      updateMany: async (args: any) => {
        calls.push({ op: 'updateMany', data: args.data, where: args.where });
        return { count: 1 };
      },
      create: async (args: any) => {
        calls.push({ op: 'create', data: args.data });
        return { id: 'new-consent', ...args.data };
      },
    },
  };
  const db = {
    ...tx,
    $transaction: async (fn: (client: any) => Promise<any>) => fn(tx),
  };
  const record = await grantAiPhiConsent({ userId: 'user-1', scope: 'CHAT', ip: '127.0.0.1', userAgent: 'test', db });
  assert.equal(record.id, 'new-consent');
  assert.equal(calls[0].op, 'updateMany');
  assert.equal(calls[0].where.status, 'ACTIVE');
  assert.equal(calls[0].data.status, 'REVOKED');
  assert.equal(calls[1].op, 'create');
  assert.equal(calls[1].data.userId, 'user-1');
  assert.equal(calls[1].data.scope, 'CHAT');
  assert.equal(calls[1].data.status, 'ACTIVE');
  assert.equal(calls[1].data.consentVersion, AI_PHI_CONSENT_VERSION);
  assert.ok(calls[1].data.expiresAt instanceof Date);
  assert.ok(calls[1].data.expiresAt.getTime() > now.getTime());
  assert.equal(calls[1].data.userAgent, 'test');
});

test('revoking consent marks only the active scope grant as revoked', async () => {
  let captured: any = null;
  const db = {
    aiPhiConsent: {
      updateMany: async (args: any) => {
        captured = args;
        return { count: 1 };
      },
    },
  };
  const result = await revokeAiPhiConsent({ userId: 'user-1', scope: 'DOCUMENTATION', db });
  assert.equal(result.count, 1);
  assert.equal(captured.where.userId, 'user-1');
  assert.equal(captured.where.scope, 'DOCUMENTATION');
  assert.equal(captured.where.status, 'ACTIVE');
  assert.equal(captured.data.status, 'REVOKED');
  assert.ok(captured.data.revokedAt instanceof Date);
});

test('detects explicit session credentials so failed sessions cannot downgrade to public', () => {
  assert.equal(hasSessionCredential(new Request('http://localhost/api/v1/ai/chat')), false);
  assert.equal(
    hasSessionCredential(new Request('http://localhost/api/v1/ai/chat', { headers: { authorization: 'Bearer abc' } })),
    true,
  );
  assert.equal(
    hasSessionCredential(new Request('http://localhost/api/v1/ai/chat', { headers: { cookie: 'ther=1; nabd_session=token' } })),
    true,
  );
});
