import test from 'node:test';
import assert from 'node:assert/strict';
import {
  hashPassword,
  signSessionToken,
  validateDisplayNameInput,
  validateEmailInput,
  validatePasswordInput,
  verifyPassword,
  verifySessionToken,
} from './auth';

test('hashPassword and verifyPassword validate matching passwords and reject wrong ones', () => {
  const { salt, hash } = hashPassword('RahasiaKuat123!');
  assert.equal(verifyPassword('RahasiaKuat123!', salt, hash), true);
  assert.equal(verifyPassword('SalahPassword123', salt, hash), false);
});

test('signSessionToken and verifySessionToken reject tampered and expired tokens', () => {
  const secret = 'test-secret-key-at-least-32-bytes-long';
  const now = 1_700_000_000_000;
  const token = signSessionToken({ userId: 'u-1', email: 'andi@example.com' }, secret, now);

  const verified = verifySessionToken(token, secret, now + 1000);
  assert.equal(verified?.userId, 'u-1');
  assert.equal(verified?.email, 'andi@example.com');

  // Tampered payload
  const tampered = `x${token.slice(1)}`;
  assert.equal(verifySessionToken(tampered, secret, now + 1000), null);

  // Wrong secret
  assert.equal(verifySessionToken(token, 'wrong-secret', now + 1000), null);

  // Expired token (> 7 days)
  assert.equal(verifySessionToken(token, secret, now + 8 * 24 * 60 * 60 * 1000), null);
});

test('auth validators reject malformed email, short password, and blank name', () => {
  assert.ok(validateEmailInput('bukan-email') !== null);
  assert.equal(validateEmailInput('siti@kampus.ac.id'), null);

  assert.ok(validatePasswordInput('1234567') !== null);
  assert.equal(validatePasswordInput('amansekali123'), null);

  assert.ok(validateDisplayNameInput(' ') !== null);
  assert.equal(validateDisplayNameInput('Siti Rahma'), null);
});
