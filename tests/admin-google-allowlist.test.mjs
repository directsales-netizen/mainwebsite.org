import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { parseAdminEmailAllowlist, isAllowlistedAdminEmail } from '../src/lib/admin/allowlist.ts';
import { decideAdminGoogleLogin } from '../src/lib/admin/googleAuth.ts';
import { decideOAuthCompletion } from '../src/lib/auth/oauthCompletion.ts';
import {
  d1InsertVisitorRequest,
  d1ListVisitorRequests,
} from '../src/lib/admin/d1Requests.ts';
import { d1ListCustomerAccounts, d1InsertCustomerAccount } from '../src/lib/customer/d1Store.ts';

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

test('ADMIN_EMAILS parses a comma-separated allowlist and ADMIN_EMAIL fallback', () => {
  assert.deepEqual(
    parseAdminEmailAllowlist(' DirectSales@PremiumTechNoir.org, cludicate.dannie@gmail.com ', ''),
    ['directsales@premiumtechnoir.org', 'cludicate.dannie@gmail.com']
  );
  assert.deepEqual(parseAdminEmailAllowlist('', 'Admin@Example.test'), ['admin@example.test']);
  assert.equal(isAllowlistedAdminEmail('DIRECTSALES@premiumtechnoir.org', ['directsales@premiumtechnoir.org']), true);
  assert.equal(isAllowlistedAdminEmail('buyer@example.test', ['directsales@premiumtechnoir.org']), false);
});

test('Google admin login requires a verified allowlisted email', () => {
  const allowlist = ['directsales@premiumtechnoir.org'];
  assert.deepEqual(
    decideAdminGoogleLogin(
      { user: { email: 'directsales@premiumtechnoir.org' }, oauthProvider: 'google', googleEmailVerified: true },
      allowlist
    ),
    { ok: true, email: 'directsales@premiumtechnoir.org', role: 'SuperAdmin' }
  );
  assert.equal(
    decideAdminGoogleLogin(
      { user: { email: 'buyer@example.test' }, oauthProvider: 'google', googleEmailVerified: true },
      allowlist
    ).ok,
    false
  );
  assert.equal(
    decideAdminGoogleLogin(
      { user: { email: 'directsales@premiumtechnoir.org' }, oauthProvider: 'google', googleEmailVerified: false },
      allowlist
    ).reason,
    'email-not-verified'
  );
  assert.equal(decideAdminGoogleLogin({ user: { email: 'directsales@premiumtechnoir.org' } }, []).reason, 'allowlist-empty');
});

test('OAuth completion reads Auth.js session.user.email', () => {
  assert.deepEqual(
    decideOAuthCompletion({ user: { email: 'g@example.test' }, oauthProvider: 'google', googleEmailVerified: true }),
    { ok: true, provider: 'google', email: 'g@example.test' }
  );
});

test('visitor requests persist in D1 newest first', async () => {
  const db = createSqliteD1();
  await d1InsertVisitorRequest(db, {
    id: 'REQ-00001',
    kind: 'general_inquiry',
    priority: 'normal',
    status: 'new',
    source: '/support/contact',
    message: 'Need a quote',
    read: false,
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
    deliveries: [],
    email: 'a@example.test',
  });
  await d1InsertVisitorRequest(db, {
    id: 'REQ-00002',
    kind: 'sales',
    priority: 'normal',
    status: 'new',
    source: '/support/contact',
    message: 'Newer request',
    read: false,
    createdAt: '2026-12-30T00:00:00.000Z',
    updatedAt: '2026-12-30T00:00:00.000Z',
    deliveries: [],
    email: 'b@example.test',
  });
  const listed = await d1ListVisitorRequests(db);
  assert.equal(listed[0].id, 'REQ-00002');
  assert.equal(listed[1].id, 'REQ-00001');
});

test('customer accounts list newest first', async () => {
  const db = createSqliteD1();
  await d1InsertCustomerAccount(db, {
    id: 'cust-acct-1',
    email: 'old@example.test',
    passwordHash: '',
    name: 'Old',
    emailVerified: true,
    createdAt: '2026-12-01T00:00:00.000Z',
  });
  await d1InsertCustomerAccount(db, {
    id: 'cust-acct-2',
    email: 'new@example.test',
    passwordHash: '',
    name: 'New',
    emailVerified: true,
    createdAt: '2026-12-30T00:00:00.000Z',
    authProvider: 'google',
  });
  const listed = await d1ListCustomerAccounts(db);
  assert.equal(listed[0].email, 'new@example.test');
  assert.equal(listed[1].email, 'old@example.test');
});

test('HEAD no longer tracks .claude/settings.json and the admin login offers Google', () => {
  const gitignore = readFileSync(new URL('../.gitignore', import.meta.url), 'utf8');
  assert.match(gitignore, /\.claude\/settings\.json/);
  const login = readFileSync(new URL('../src/app/admin/login/LoginForm.tsx', import.meta.url), 'utf8');
  assert.match(login, /Continue with Google/);
  assert.match(login, /\/api\/admin\/auth\/oauth-complete/);
  const proxy = readFileSync(new URL('../src/proxy.ts', import.meta.url), 'utf8');
  assert.match(proxy, /\/api\/admin\/auth\/oauth-complete/);
});
