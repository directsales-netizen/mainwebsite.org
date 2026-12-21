import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { hashPassword } from '../src/lib/security/password.ts';
import { verifyCredentials, resolveAdminLogin } from '../src/lib/admin/auth.ts';
import {
  handleForgotPassword,
  handleResetPassword,
  FORGOT_PASSWORD_GENERIC_MESSAGE,
} from '../src/lib/admin/passwordReset.ts';
import {
  d1UpsertAdminPasswordHash,
  d1GetAdminPasswordOverride,
  hashResetToken,
  generateResetToken,
} from '../src/lib/admin/passwordResetStore.ts';

const ADMIN = 'owner@example.test';
const POLICY = { minLength: 8, requireNumber: false, requireSymbol: false, requireUppercase: false };
const ORIGIN = 'https://premiumtechnoir.org';

process.env.ADMIN_EMAIL = ADMIN;

/** Minimal D1-compatible adapter over node:sqlite, matching D1 result shapes ({ meta: { changes } }). */
function createSqliteD1() {
  const db = new DatabaseSync(':memory:');
  return {
    raw: db,
    prepare(query) {
      let params = [];
      const stmt = {
        bind(...values) {
          params = values;
          return stmt;
        },
        async run() {
          const r = db.prepare(query).run(...params);
          return { success: true, meta: { changes: Number(r.changes) } };
        },
        async first() {
          return db.prepare(query).get(...params) ?? null;
        },
        async all() {
          return { results: db.prepare(query).all(...params) };
        },
      };
      return stmt;
    },
  };
}

function mailbox() {
  const sent = [];
  return {
    sent,
    send: async (to, token, origin) => {
      sent.push({ to, token, origin });
      return { sent: true };
    },
  };
}

function tokenRows(db) {
  return db.raw.prepare('SELECT * FROM admin_password_reset_tokens').all();
}

// ---- D1 password override ---------------------------------------------------

test('D1 override hash takes precedence over ADMIN_PASSWORD_HASH; old env password stops working', async () => {
  const db = createSqliteD1();
  process.env.ADMIN_PASSWORD_HASH = hashPassword('env-password-1');
  assert.equal(await verifyCredentials(ADMIN, 'env-password-1', db), true);

  await d1UpsertAdminPasswordHash(db, '  OWNER@Example.Test ', hashPassword('new-reset-password'), new Date().toISOString());
  assert.equal(await verifyCredentials(ADMIN, 'new-reset-password', db), true);
  assert.equal(await verifyCredentials('OWNER@example.test', 'new-reset-password', db), true);
  assert.equal(await verifyCredentials(ADMIN, 'env-password-1', db), false);
  assert.equal(await verifyCredentials('someone@example.test', 'new-reset-password', db), false);
});

test('falls back to ADMIN_PASSWORD_HASH when no D1 row exists, D1 is unbound, or the override lookup fails', async () => {
  process.env.ADMIN_PASSWORD_HASH = hashPassword('env-password-1');
  const empty = createSqliteD1();
  assert.equal(await verifyCredentials(ADMIN, 'env-password-1', empty), true);
  assert.equal(await d1GetAdminPasswordOverride(empty, ADMIN), null);

  assert.equal(await verifyCredentials(ADMIN, 'env-password-1', null), true);

  const broken = { prepare() { throw new Error('no such table'); } };
  assert.equal(await verifyCredentials(ADMIN, 'env-password-1', broken), true);

  // No D1 binding in the unit-test runtime: resolveAdminLogin uses the env hash.
  const resolved = await resolveAdminLogin(ADMIN, 'env-password-1');
  assert.equal(resolved?.role, 'SuperAdmin');
  assert.equal(await resolveAdminLogin(ADMIN, 'wrong'), null);
});

// ---- forgot password ----------------------------------------------------------

test('forgot-password returns the identical generic response for wrong email vs ADMIN_EMAIL, and emails only ADMIN_EMAIL', async () => {
  const db = createSqliteD1();
  const box = mailbox();
  const deps = { db, sendResetEmail: box.send };

  const wrong = await handleForgotPassword({ email: 'intruder@example.test', ip: '1.2.3.0', origin: ORIGIN }, deps);
  assert.equal(wrong.status, 200);
  assert.equal(box.sent.length, 0);

  const missing = await handleForgotPassword({ email: undefined, ip: '1.2.3.0', origin: ORIGIN }, deps);
  assert.deepEqual(missing, wrong);

  const right = await handleForgotPassword({ email: ' Owner@Example.Test ', ip: '1.2.3.0', origin: ORIGIN }, deps);
  assert.equal(right.status, 200);
  assert.deepEqual(right, wrong);
  assert.equal(right.body.message, FORGOT_PASSWORD_GENERIC_MESSAGE);

  assert.equal(box.sent.length, 1);
  assert.equal(box.sent[0].to, ADMIN);
  assert.equal(box.sent[0].origin, ORIGIN);

  const rows = tokenRows(db);
  assert.equal(rows.length, 1);
  const raw = box.sent[0].token;
  assert.match(raw, /^[A-Za-z0-9_-]{43}$/);
  assert.notEqual(rows[0].token_hash, raw);
  assert.equal(rows[0].token_hash, createHash('sha256').update(raw).digest('hex'));
  assert.equal(rows[0].token_hash, await hashResetToken(raw));
  assert.equal(Number(rows[0].expires_at) - Number(rows[0].created_at), 15 * 60 * 1000);
  assert.equal(rows[0].used_at, null);
  assert.ok(!JSON.stringify(right.body).includes(raw));
});

test('forgot-password with no D1 bound still returns the generic response and sends nothing', async () => {
  const box = mailbox();
  const r = await handleForgotPassword({ email: ADMIN, ip: null, origin: ORIGIN }, { db: null, sendResetEmail: box.send });
  assert.equal(r.status, 200);
  assert.equal(r.body.message, FORGOT_PASSWORD_GENERIC_MESSAGE);
  assert.equal(box.sent.length, 0);
});

test('forgot-password invalidates the token when the email could not be sent', async () => {
  const db = createSqliteD1();
  const r = await handleForgotPassword(
    { email: ADMIN, ip: null, origin: ORIGIN },
    { db, sendResetEmail: async () => ({ sent: false, reason: 'not-configured' }) }
  );
  assert.equal(r.body.message, FORGOT_PASSWORD_GENERIC_MESSAGE);
  const rows = tokenRows(db);
  assert.equal(rows.length, 1);
  assert.notEqual(rows[0].used_at, null);
});

test('forgot-password is rate limited per IP and globally, still with the generic response', async () => {
  const db = createSqliteD1();
  const box = mailbox();
  const deps = { db, sendResetEmail: box.send };
  let t = Date.now();
  const now = () => t;

  for (let i = 0; i < 3; i++) {
    const r = await handleForgotPassword({ email: ADMIN, ip: '9.9.9.0', origin: ORIGIN }, { ...deps, now });
    assert.equal(r.body.message, FORGOT_PASSWORD_GENERIC_MESSAGE);
  }
  assert.equal(box.sent.length, 3);
  const blocked = await handleForgotPassword({ email: ADMIN, ip: '9.9.9.0', origin: ORIGIN }, { ...deps, now });
  assert.equal(blocked.status, 200);
  assert.equal(blocked.body.message, FORGOT_PASSWORD_GENERIC_MESSAGE);
  assert.equal(box.sent.length, 3);

  // Other IPs can still request until the global cap (5/hour) is reached.
  await handleForgotPassword({ email: ADMIN, ip: '8.8.8.0', origin: ORIGIN }, { ...deps, now });
  await handleForgotPassword({ email: ADMIN, ip: '7.7.7.0', origin: ORIGIN }, { ...deps, now });
  assert.equal(box.sent.length, 5);
  await handleForgotPassword({ email: ADMIN, ip: '6.6.6.0', origin: ORIGIN }, { ...deps, now });
  assert.equal(box.sent.length, 5);

  // After the window passes, requests are allowed again.
  t += 61 * 60 * 1000;
  await handleForgotPassword({ email: ADMIN, ip: '9.9.9.0', origin: ORIGIN }, { ...deps, now });
  assert.equal(box.sent.length, 6);
});

// ---- reset password -----------------------------------------------------------

async function issueToken(db, box, now) {
  await handleForgotPassword({ email: ADMIN, ip: null, origin: ORIGIN }, { db, sendResetEmail: box.send, now });
  return box.sent[box.sent.length - 1].token;
}

test('valid reset token updates the D1 hash, is single-use, and invalidates other outstanding tokens', async () => {
  const db = createSqliteD1();
  const box = mailbox();
  process.env.ADMIN_PASSWORD_HASH = hashPassword('env-password-1');

  const first = await issueToken(db, box, undefined);
  const second = await issueToken(db, box, undefined);
  assert.notEqual(first, second);

  const weak = await handleResetPassword({ token: second, password: 'short' }, { db, passwordPolicy: POLICY });
  assert.equal(weak.status, 400);
  const mismatch = await handleResetPassword(
    { token: second, password: 'a-brand-new-password', confirmPassword: 'different-password' },
    { db, passwordPolicy: POLICY }
  );
  assert.equal(mismatch.status, 400);

  const ok = await handleResetPassword(
    { token: second, password: 'a-brand-new-password', confirmPassword: 'a-brand-new-password' },
    { db, passwordPolicy: POLICY }
  );
  assert.equal(ok.status, 200);
  assert.equal(ok.body.ok, true);
  assert.ok(!JSON.stringify(ok.body).includes(second));

  assert.equal(await verifyCredentials(ADMIN, 'a-brand-new-password', db), true);
  assert.equal(await verifyCredentials(ADMIN, 'env-password-1', db), false);

  const replay = await handleResetPassword({ token: second, password: 'another-new-password' }, { db, passwordPolicy: POLICY });
  assert.equal(replay.status, 400);

  const other = await handleResetPassword({ token: first, password: 'another-new-password' }, { db, passwordPolicy: POLICY });
  assert.equal(other.status, 400);
  assert.equal(await verifyCredentials(ADMIN, 'a-brand-new-password', db), true);
});

test('expired reset token (after 15 minutes) fails and leaves the password unchanged', async () => {
  const db = createSqliteD1();
  const box = mailbox();
  process.env.ADMIN_PASSWORD_HASH = hashPassword('env-password-1');
  let t = Date.now();
  const token = await issueToken(db, box, () => t);

  t += 15 * 60 * 1000 + 1;
  const r = await handleResetPassword({ token, password: 'a-brand-new-password' }, { db, passwordPolicy: POLICY, now: () => t });
  assert.equal(r.status, 400);
  assert.equal(await verifyCredentials(ADMIN, 'env-password-1', db), true);
});

test('token just inside 15 minutes succeeds', async () => {
  const db = createSqliteD1();
  const box = mailbox();
  let t = Date.now();
  const token = await issueToken(db, box, () => t);
  t += 15 * 60 * 1000 - 1000;
  const r = await handleResetPassword({ token, password: 'a-brand-new-password' }, { db, passwordPolicy: POLICY, now: () => t });
  assert.equal(r.status, 200);
});

test('invalid, malformed, or unknown tokens fail', async () => {
  const db = createSqliteD1();
  for (const token of [undefined, '', 'abc', generateResetToken(), '<script>', 12345]) {
    const r = await handleResetPassword({ token, password: 'a-brand-new-password' }, { db, passwordPolicy: POLICY });
    assert.equal(r.status, 400, String(token));
  }
  const r = await handleResetPassword({ token: generateResetToken(), password: 'a-brand-new-password' }, { db: null, passwordPolicy: POLICY });
  assert.equal(r.status, 503);
});

// ---- wiring -------------------------------------------------------------------

test('migration 0004 is additive and proxy exposes the reset paths publicly', () => {
  const sql = readFileSync(new URL('../migrations/booking/0004_admin_password_reset.sql', import.meta.url), 'utf8');
  assert.match(sql, /CREATE TABLE IF NOT EXISTS admin_credentials/);
  assert.match(sql, /CREATE TABLE IF NOT EXISTS admin_password_reset_tokens/);
  const statements = sql.split('\n').filter((l) => !l.trim().startsWith('--')).join('\n');
  assert.doesNotMatch(statements, /\b(DROP|ALTER|DELETE)\b/i);

  const proxy = readFileSync(new URL('../src/proxy.ts', import.meta.url), 'utf8');
  for (const p of ['/admin/reset-password', '/api/admin/forgot-password', '/api/admin/reset-password']) {
    assert.ok(proxy.includes("'" + p + "'"), p);
  }

  for (const route of ['../src/app/api/admin/forgot-password/route.ts', '../src/app/api/admin/reset-password/route.ts']) {
    const src = readFileSync(new URL(route, import.meta.url), 'utf8');
    assert.match(src, /isSameOriginRequest\(request\)/);
  }
});
