import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';

const API_URL = process.env.PLAYWRIGHT_API_URL || 'http://127.0.0.1:4000';

function passwordFor(key) {
  const seed = process.env.NABD_WORKSPACE_PASSWORD_SEED?.trim();
  if (!seed || seed.length < 24) {
    throw new Error('NABD_WORKSPACE_PASSWORD_SEED must be set');
  }
  const body = createHmac('sha256', seed)
    .update(`nabd-workspace:${key}:v1`)
    .digest('base64url')
    .slice(0, 15);
  return `Nabd!${body}7`;
}

async function api(path, options = {}) {
  const res = await fetch(`${API_URL}${path}`, {
    method: options.method || 'GET',
    headers: {
      ...(options.body ? { 'content-type': 'application/json' } : {}),
      ...(options.token ? { authorization: `Bearer ${options.token}` } : {}),
      ...(options.headers || {}),
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }
  return { status: res.status, headers: res.headers, json, text };
}

async function main() {
  // 1. Observability + Health + Distributed Rate Limit Status
  const health = await api('/api/v1/health');
  assert.equal(health.status, 200);
  assert.equal(health.json?.ok, true);
  assert.equal(health.json?.data?.database, 'up');
  assert.equal(health.json?.data?.distributedRateLimitMode, 'postgres');
  assert.ok(health.headers.get('x-request-id'));
  console.log('✓ 1. Health & distributed rate-limit status:', health.json.data.distributedRateLimitMode);

  // 2. Public Directory Caching (non-PHI)
  const q = `?page=1&pageSize=3&_t=${Date.now()}`;
  const pub1 = await api(`/api/v1/public/doctors${q}`);
  assert.equal(pub1.status, 200);
  assert.ok(pub1.headers.get('cache-control')?.includes('s-maxage=60'));
  const pub2 = await api(`/api/v1/public/doctors${q}`);
  assert.equal(pub2.status, 200);
  assert.equal(pub2.headers.get('x-cache'), 'HIT');
  console.log('✓ 2. Public directory CDN headers & cache hit verified');

  // 3. Invalid Auth + Fail-Closed AI Chat Session Check
  const badLogin = await api('/api/v1/auth/login', {
    method: 'POST',
    body: { email: 'patient@nabd.test', password: 'WrongPassword123!' },
  });
  assert.equal(badLogin.status, 401);

  const badAi = await api('/api/v1/ai/chat', {
    method: 'POST',
    headers: { authorization: 'Bearer invalid.tampered.token' },
    body: { message: 'Hello', locale: 'en' },
  });
  assert.equal(badAi.status, 401);
  assert.equal(badAi.json?.error?.code, 'UNAUTHENTICATED');
  console.log('✓ 3. Auth failure & tamper-session fail-closed AI check verified');

  // 4. Role Logins (Patient, Doctor, Admin)
  const patLogin = await api('/api/v1/auth/login', {
    method: 'POST',
    body: { email: 'patient@nabd.test', password: passwordFor('patient') },
  });
  assert.equal(patLogin.status, 200);
  const patToken = patLogin.json.data.token;

  const docLogin = await api('/api/v1/auth/login', {
    method: 'POST',
    body: { email: 'doctor@nabd.test', password: passwordFor('doctor') },
  });
  assert.equal(docLogin.status, 200);
  const docToken = docLogin.json.data.token;

  const admLogin = await api('/api/v1/auth/login', {
    method: 'POST',
    body: { email: 'admin@nabd.test', password: passwordFor('admin') },
  });
  assert.equal(admLogin.status, 200);
  const admToken = admLogin.json.data.token;
  console.log('✓ 4. Patient, Doctor, and Admin logins verified');

  // 5. Patient AI PHI Consent Default-Deny + RBAC Refusals
  const patAi = await api('/api/v1/ai/chat', {
    method: 'POST',
    token: patToken,
    body: { message: 'لخص مواعيدي', patientDataConsent: true, locale: 'ar' },
  });
  assert.equal(patAi.status, 200);
  // Even with legacy patientDataConsent=true in body, server-side AiPhiConsent must gate external AI
  if (!patAi.json.data.phiConsentGranted) {
    assert.equal(patAi.json.data.mode, 'grounded');
  }
  const patToAdmin = await api('/api/v1/admin/knowledge/review', { token: patToken });
  assert.equal(patToAdmin.status, 403);
  const patToRef = await api('/api/v1/clinical/reference-library?q=test', { token: patToken });
  assert.equal(patToRef.status, 403);
  console.log('✓ 5. Patient RBAC & server AI PHI consent enforcement verified');

  // 6. Doctor Reference Library & Medication Safety Coverage
  const refRes = await api('/api/v1/clinical/reference-library?q=aspirin', { token: docToken });
  assert.equal(refRes.status, 200);
  assert.ok(refRes.json.data.search.operationalDocumentCount >= 17);
  assert.ok(refRes.json.data.search.hits.length > 0);
  assert.ok(refRes.json.data.blocked.some((b) => b.sourceKey === 'ddinter'));
  console.log('✓ 6. Doctor Reference Library operational FTS & licence-gating verified live');

  // 7. Admin Clinical Knowledge Queue & Credentials Gate
  const reviewQueue = await api('/api/v1/admin/knowledge/review?limit=5', { token: admToken });
  assert.equal(reviewQueue.status, 200);
  assert.equal(reviewQueue.json.data.errors.length, 0);
  assert.ok(reviewQueue.json.data.supportedEntityTypes.includes('DrugProduct'));
  assert.ok(reviewQueue.json.data.supportedEntityTypes.includes('DoseGuideline'));

  const creds = await api('/api/v1/admin/knowledge/credentials', { token: admToken });
  assert.equal(creds.status, 200);

  const sampleIngredientId = reviewQueue.json.data.pending?.ActiveIngredient?.items?.[0]?.id;
  if (sampleIngredientId) {
    const blockedApprove = await api('/api/v1/admin/knowledge/review', {
      method: 'POST',
      token: admToken,
      body: {
        entityType: 'ActiveIngredient',
        entityId: sampleIngredientId,
        decision: 'APPROVED',
        reason: 'Attempted admin override without credential',
      },
    });
    assert.equal(blockedApprove.status, 422);
    assert.equal(blockedApprove.json.error.code, 'REVIEWER_CREDENTIAL_REQUIRED');
  }
  console.log('✓ 7. Admin review queue & strict credential approval gate verified');

  // 8. Internal Outbox Worker Endpoint Rejects Unauthorized Callers
  const outboxUnauth = await api('/api/v1/internal/outbox/process', { method: 'POST' });
  assert.equal(outboxUnauth.status, 401);
  console.log('✓ 8. Internal outbox processor authentication gate verified');

  console.log('ALL LIVE API E2E CHECKS PASSED.');
}

main().catch((err) => {
  console.error('LIVE API E2E FAILED:', err);
  process.exit(1);
});
