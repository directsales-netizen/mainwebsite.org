import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { setCustomerD1ForTests } from '../src/lib/customer/d1AccountStore.ts';
import { registerCustomer, authenticateCustomer } from '../src/lib/customer/auth.ts';
import { findCustomerAccountByEmail, markEmailVerified, findOrCreateVerifiedCustomerAccount } from '../src/lib/customer/store.ts';
import {
  createVerificationToken,
  consumeVerificationToken,
  countRecentVerificationTokens,
  VERIFICATION_TOKEN_TTL_MS,
} from '../src/lib/customer/emailVerification.ts';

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

let d1;
beforeEach(() => {
  d1 = createSqliteD1();
  setCustomerD1ForTests(d1);
});

test('d1: registration persists the account and rejects a duplicate email', async () => {
  const first = await registerCustomer('New.Customer@Example.com', 'correct horse', 'New Customer');
  assert.equal(first.ok, true);
  assert.equal(first.account.email, 'new.customer@example.com');
  assert.equal(first.account.emailVerified, false);

  const stored = await findCustomerAccountByEmail('new.customer@example.com');
  assert.equal(stored.name, 'New Customer');

  const again = await registerCustomer('new.customer@example.com', 'another pass', 'Someone Else');
  assert.deepEqual(again, { ok: false, error: 'email-taken' });

  assert.equal((await authenticateCustomer('new.customer@example.com', 'correct horse')).email, 'new.customer@example.com');
  assert.equal(await authenticateCustomer('new.customer@example.com', 'wrong'), null);
});

test('d1: verification token is single use and marks the account verified', async () => {
  await registerCustomer('verify@example.com', 'password1', 'Verify Me');
  const token = await createVerificationToken('verify@example.com');
  assert.match(token, /^[A-Za-z0-9_-]{43}$/);

  // Only the hash is stored.
  const rows = d1.raw.prepare('SELECT token_hash FROM customer_email_verification_tokens').all();
  assert.equal(rows.length, 1);
  assert.notEqual(rows[0].token_hash, token);

  const email = await consumeVerificationToken(token);
  assert.equal(email, 'verify@example.com');
  assert.equal(await consumeVerificationToken(token), null);

  await markEmailVerified(email);
  assert.equal((await findCustomerAccountByEmail('verify@example.com')).emailVerified, true);
});

test('d1: expired, malformed, and unknown tokens are rejected', async () => {
  const now = Date.now();
  const token = await createVerificationToken('late@example.com', now);
  assert.equal(await consumeVerificationToken(token, now + VERIFICATION_TOKEN_TTL_MS + 1), null);
  assert.equal(await consumeVerificationToken('not-a-token'), null);
  assert.equal(await consumeVerificationToken('A'.repeat(43)), null);
});

test('d1: recent verification emails are counted per address', async () => {
  await createVerificationToken('count@example.com');
  await createVerificationToken('count@example.com');
  await createVerificationToken('other@example.com');
  assert.equal(await countRecentVerificationTokens('COUNT@example.com'), 2);
});

test('d1: OAuth sign-in verifies an existing password account', async () => {
  await registerCustomer('oauth@example.com', 'password1', 'OAuth Person');
  const { account, created } = await findOrCreateVerifiedCustomerAccount({ email: 'oauth@example.com', name: 'x', provider: 'google' });
  assert.equal(created, false);
  assert.equal(account.emailVerified, true);
  assert.equal((await findCustomerAccountByEmail('oauth@example.com')).emailVerified, true);
});
