import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import {
  findCustomerAccountByEmail,
  createCustomerAccount,
  markEmailVerified,
  findOrCreateVerifiedCustomerAccount,
  setStripeCustomerId,
  resolveCustomerBackend,
  CustomerEmailTakenError,
} from '../src/lib/customer/store.ts';
import { registerCustomer, authenticateCustomer } from '../src/lib/customer/auth.ts';
import { createVerificationToken, consumeVerificationToken } from '../src/lib/customer/emailVerification.ts';
import { createMagicLinkToken, consumeMagicLinkToken } from '../src/lib/customer/magicLink.ts';
import { hashCustomerToken } from '../src/lib/customer/d1Store.ts';
import { decideOAuthCompletion, loginErrorMessage } from '../src/lib/auth/oauthCompletion.ts';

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

/** Makes getCloudflareContext({ async: true }) resolve to a context whose env has BOOKING_DB. */
function bindD1(db) {
  globalThis[Symbol.for('__cloudflare-context__')] = { env: { BOOKING_DB: db }, cf: undefined, ctx: {} };
}
function unbindD1() {
  delete globalThis[Symbol.for('__cloudflare-context__')];
}

function rows(db) {
  return db.raw.prepare('SELECT * FROM customer_accounts ORDER BY email').all();
}

// ---- Backend selection --------------------------------------------------------

test('backend prefers D1 when BOOKING_DB is bound, memory otherwise (non-production)', async () => {
  unbindD1();
  assert.equal((await resolveCustomerBackend()).kind, 'memory');
  const db = createSqliteD1();
  bindD1(db);
  try {
    const backend = await resolveCustomerBackend();
    assert.equal(backend.kind, 'd1');
    assert.equal(backend.db, db);
  } finally {
    unbindD1();
  }
});

// ---- D1 customer account CRUD -------------------------------------------------

test('D1: create, read, verify, stripe id (CRUD) with normalized email', async () => {
  const db = createSqliteD1();
  bindD1(db);
  try {
    const created = await createCustomerAccount({ email: '  Buyer@Example.Test ', passwordHash: 'hash-1', name: 'Buyer' });
    assert.equal(created.email, 'buyer@example.test');
    assert.equal(created.emailVerified, false);

    const found = await findCustomerAccountByEmail('BUYER@example.test');
    assert.ok(found);
    assert.equal(found.id, created.id);
    assert.equal(found.passwordHash, 'hash-1');
    assert.equal(found.name, 'Buyer');
    assert.equal(found.emailVerified, false);

    assert.equal(await findCustomerAccountByEmail('nobody@example.test'), null);

    await markEmailVerified('buyer@example.test');
    assert.equal((await findCustomerAccountByEmail('buyer@example.test')).emailVerified, true);

    await setStripeCustomerId('buyer@example.test', 'cus_test_123');
    const after = await findCustomerAccountByEmail('buyer@example.test');
    assert.equal(after.stripeCustomerId, 'cus_test_123');
    assert.equal(after.emailVerified, true);

    assert.equal(rows(db).length, 1);
  } finally {
    unbindD1();
  }
});

test('D1: register + password login round trip', async () => {
  const db = createSqliteD1();
  bindD1(db);
  try {
    const reg = await registerCustomer('login@example.test', 'correct-horse-1', 'Login User');
    assert.equal(reg.ok, true);
    const ok = await authenticateCustomer('LOGIN@example.test', 'correct-horse-1');
    assert.ok(ok);
    assert.equal(ok.email, 'login@example.test');
    assert.equal(await authenticateCustomer('login@example.test', 'wrong-password'), null);
  } finally {
    unbindD1();
  }
});

// ---- Duplicate email ------------------------------------------------------------

test('D1: duplicate email is rejected and never overwrites the existing account', async () => {
  const db = createSqliteD1();
  bindD1(db);
  try {
    await createCustomerAccount({ email: 'dup@example.test', passwordHash: 'original-hash', name: 'Original' });
    await assert.rejects(
      () => createCustomerAccount({ email: 'DUP@example.test', passwordHash: 'attacker-hash', name: 'Other' }),
      (err) => err instanceof CustomerEmailTakenError
    );
    const again = await registerCustomer('Dup@example.test', 'another-password', 'Other');
    assert.deepEqual(again, { ok: false, error: 'email-taken' });

    const stored = await findCustomerAccountByEmail('dup@example.test');
    assert.equal(stored.passwordHash, 'original-hash');
    assert.equal(stored.name, 'Original');
    assert.equal(rows(db).length, 1);
  } finally {
    unbindD1();
  }
});

test('memory backend: duplicate email is rejected too', async () => {
  unbindD1();
  await createCustomerAccount({ email: 'mem-dup@example.test', passwordHash: 'h', name: 'M' });
  await assert.rejects(() => createCustomerAccount({ email: 'mem-dup@example.test', passwordHash: 'h2', name: 'M2' }), CustomerEmailTakenError);
});

// ---- findOrCreateVerifiedCustomerAccount -----------------------------------------

test('D1: findOrCreateVerifiedCustomerAccount creates a new verified Google account', async () => {
  const db = createSqliteD1();
  bindD1(db);
  try {
    const { account, created } = await findOrCreateVerifiedCustomerAccount({ email: 'New.Google@example.test', name: 'New Google', provider: 'google' });
    assert.equal(created, true);
    assert.equal(account.email, 'new.google@example.test');
    assert.equal(account.emailVerified, true);
    assert.equal(account.authProvider, 'google');
    assert.equal(account.passwordHash, '');
    // Google-only accounts cannot log in with a password.
    assert.equal(await authenticateCustomer('new.google@example.test', ''), null);
  } finally {
    unbindD1();
  }
});

test('D1: findOrCreateVerifiedCustomerAccount reuses an existing email and marks it verified', async () => {
  const db = createSqliteD1();
  bindD1(db);
  try {
    const original = await createCustomerAccount({ email: 'existing@example.test', passwordHash: 'pw-hash', name: 'Existing' });
    const { account, created } = await findOrCreateVerifiedCustomerAccount({ email: 'EXISTING@example.test', name: 'Google Name', provider: 'google' });
    assert.equal(created, false);
    assert.equal(account.id, original.id);
    assert.equal(account.emailVerified, true);
    // Existing password is preserved.
    assert.equal(account.passwordHash, 'pw-hash');
    assert.equal(rows(db).length, 1);

    const second = await findOrCreateVerifiedCustomerAccount({ email: 'existing@example.test', name: '', provider: 'google' });
    assert.equal(second.created, false);
    assert.equal(rows(db).length, 1);
  } finally {
    unbindD1();
  }
});

test('D1: findOrCreateVerifiedCustomerAccount defaults the name from the email', async () => {
  const db = createSqliteD1();
  bindD1(db);
  try {
    const { account } = await findOrCreateVerifiedCustomerAccount({ email: 'noname@example.test', name: '', provider: 'email' });
    assert.equal(account.name, 'noname');
    assert.equal(account.authProvider, 'email');
  } finally {
    unbindD1();
  }
});

// ---- One-time tokens -------------------------------------------------------------

test('D1: email verification tokens persist hashed, are single-use, and verify the account', async () => {
  const db = createSqliteD1();
  bindD1(db);
  try {
    await createCustomerAccount({ email: 'verify@example.test', passwordHash: 'h', name: 'V' });
    const token = await createVerificationToken('Verify@example.test');
    const stored = db.raw.prepare("SELECT * FROM customer_auth_tokens WHERE kind = 'email_verification'").all();
    assert.equal(stored.length, 1);
    assert.equal(stored[0].token_hash, await hashCustomerToken(token));
    assert.notEqual(stored[0].token_hash, token);

    assert.equal(await consumeVerificationToken('not-a-token'), null);
    assert.equal(await consumeVerificationToken(token), 'verify@example.test');
    assert.equal(await consumeVerificationToken(token), null, 'second redemption must fail');
    await markEmailVerified('verify@example.test');
    assert.equal((await findCustomerAccountByEmail('verify@example.test')).emailVerified, true);
  } finally {
    unbindD1();
  }
});

test('D1: magic-link tokens persist hashed, are single-use, and cannot be redeemed as verification tokens', async () => {
  const db = createSqliteD1();
  bindD1(db);
  try {
    const token = await createMagicLinkToken('Magic@example.test', 'Magic User');
    const stored = db.raw.prepare("SELECT * FROM customer_auth_tokens WHERE kind = 'magic_link'").all();
    assert.equal(stored.length, 1);
    assert.notEqual(stored[0].token_hash, token);
    assert.ok(stored[0].expires_at - stored[0].created_at <= 15 * 60 * 1000);

    assert.equal(await consumeVerificationToken(token), null, 'kind mismatch must fail');
    assert.deepEqual(await consumeMagicLinkToken(token), { email: 'magic@example.test', name: 'Magic User' });
    assert.equal(await consumeMagicLinkToken(token), null);
  } finally {
    unbindD1();
  }
});

test('D1: expired tokens are rejected', async () => {
  const db = createSqliteD1();
  bindD1(db);
  try {
    const token = await createMagicLinkToken('expired@example.test', '');
    db.raw.prepare('UPDATE customer_auth_tokens SET expires_at = ?').run(Date.now() - 1);
    assert.equal(await consumeMagicLinkToken(token), null);
  } finally {
    unbindD1();
  }
});

test('migration 0005 defines the same customer tables the app creates lazily', () => {
  const sql = readFileSync(new URL('../migrations/booking/0005_customer_accounts.sql', import.meta.url), 'utf8');
  assert.match(sql, /CREATE TABLE IF NOT EXISTS customer_accounts/);
  assert.match(sql, /CREATE TABLE IF NOT EXISTS customer_auth_tokens/);
});

// ---- OAuth provider / error logic ---------------------------------------------------

test('OAuth completion accepts a Google session with email_verified === true', () => {
  assert.deepEqual(
    decideOAuthCompletion({ email: 'g@example.test', oauthProvider: 'google', googleEmailVerified: true }),
    { ok: true, provider: 'google', email: 'g@example.test' }
  );
});

test('OAuth completion rejects Google when email is not verified or the flag is missing', () => {
  assert.deepEqual(decideOAuthCompletion({ email: 'g@example.test', oauthProvider: 'google', googleEmailVerified: false }), { ok: false, reason: 'email-not-verified' });
  assert.deepEqual(decideOAuthCompletion({ email: 'g@example.test', oauthProvider: 'google' }), { ok: false, reason: 'email-not-verified' });
});

test('OAuth completion rejects missing session/email and non-Google or unknown providers', () => {
  assert.deepEqual(decideOAuthCompletion(null), { ok: false, reason: 'no-session' });
  assert.deepEqual(decideOAuthCompletion({ email: '', oauthProvider: 'google', googleEmailVerified: true }), { ok: false, reason: 'no-session' });
  assert.deepEqual(decideOAuthCompletion({ email: 'a@example.test', oauthProvider: 'apple', googleEmailVerified: true }), { ok: false, reason: 'provider-not-allowed' });
  assert.deepEqual(decideOAuthCompletion({ email: 'a@example.test', oauthProvider: 'microsoft-entra-id', googleEmailVerified: true }), { ok: false, reason: 'provider-not-allowed' });
  // A session without a recorded provider fails closed (no default to Google).
  assert.deepEqual(decideOAuthCompletion({ email: 'a@example.test', googleEmailVerified: true }), { ok: false, reason: 'provider-not-allowed' });
});

test('login error messages cover OAuth failures, expired links, and unknown codes', () => {
  assert.equal(loginErrorMessage(undefined), null);
  assert.equal(loginErrorMessage(''), null);
  assert.match(loginErrorMessage('oauth'), /Google/);
  assert.match(loginErrorMessage('AccessDenied'), /Google/);
  assert.match(loginErrorMessage('Configuration'), /not available/);
  assert.match(loginErrorMessage('expired-link'), /expired/);
  assert.match(loginErrorMessage('something-else'), /Something went wrong/);
  assert.match(loginErrorMessage(['oauth', 'x']), /Google/);
});
