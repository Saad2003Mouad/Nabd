import assert from 'node:assert/strict';
import test from 'node:test';
import { redactMeta } from './observability';

test('redactMeta removes credentials and patient identifiers recursively', () => {
  const output = redactMeta({
    userId: 'user_1',
    password: 'plain-text',
    nested: {
      accessToken: 'abc',
      cookie: 'nabd_session=xyz',
      email: 'patient@example.com',
      safe: 'kept',
    },
    list: [{ apiKey: 'secret-key' }, { count: 2 }],
  }) as Record<string, any>;

  assert.equal(output.userId, 'user_1');
  assert.equal(output.password, '[REDACTED]');
  assert.equal(output.nested.accessToken, '[REDACTED]');
  assert.equal(output.nested.cookie, '[REDACTED]');
  assert.equal(output.nested.email, '[REDACTED]');
  assert.equal(output.nested.safe, 'kept');
  assert.equal(output.list[0].apiKey, '[REDACTED]');
  assert.equal(output.list[1].count, 2);
});

test('redactMeta bounds long strings, deep nesting, and large arrays', () => {
  const long = redactMeta('x'.repeat(3000));
  assert.equal(typeof long, 'string');
  assert.ok((long as string).endsWith('…'));
  assert.ok((long as string).length <= 2001);

  let deep: unknown = 'leaf';
  for (let index = 0; index < 8; index += 1) deep = { level: deep, token: 'never-print' };
  const bounded = redactMeta(deep);
  assert.equal(typeof bounded, 'object');

  const many = redactMeta(Array.from({ length: 120 }, (_, index) => index)) as unknown[];
  assert.equal(many.length, 50);
});

test('redactMeta normalizes errors without exposing stack traces', () => {
  const error = new Error('database failure');
  const output = redactMeta({ error }) as { error: { name: string; message: string } };
  assert.deepEqual(output.error, { name: 'Error', message: 'database failure' });
});
