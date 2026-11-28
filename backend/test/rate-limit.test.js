import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createLoginLimiter } from '../src/auth/rate-limit.js';

test('el limitador bloquea tras el número máximo de fallos y expira', () => {
  const limiter = createLoginLimiter({ maxAttempts: 3, windowMs: 1000, blockMs: 5000 });
  const start = 1_000_000;

  assert.deepEqual(limiter.check('ip|a@b.com', start), { allowed: true, retryAfterSeconds: 0 });

  limiter.registerFailure('ip|a@b.com', start);
  limiter.registerFailure('ip|a@b.com', start + 10);
  const third = limiter.registerFailure('ip|a@b.com', start + 20);

  assert.equal(third.blocked, true);
  const blocked = limiter.check('ip|a@b.com', start + 30);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSeconds > 0);

  assert.equal(limiter.check('ip|a@b.com', start + 6000).allowed, true);
});

test('un inicio correcto limpia los fallos y las claves son independientes', () => {
  const limiter = createLoginLimiter({ maxAttempts: 2, windowMs: 1000, blockMs: 1000 });

  limiter.registerFailure('ip|uno', 10);
  limiter.reset('ip|uno');
  assert.equal(limiter.check('ip|uno', 20).allowed, true);

  limiter.registerFailure('ip|dos', 30);
  limiter.registerFailure('ip|dos', 31);
  assert.equal(limiter.check('ip|dos', 32).allowed, false);
  assert.equal(limiter.check('ip|tres', 32).allowed, true);
});
