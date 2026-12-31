import type { CustomerAccount, CustomerAuthProvider } from '@/types/customer';
import { globalSingleton, globalBox } from '@/lib/globalStore';
import { redis, isRedisConfigured } from '@/lib/redis';
import { DurableStoreUnavailable, memoryFallbackAllowed } from '@/lib/durable/errors';
import type { D1DatabaseLike } from '@/lib/booking/d1Store';
import {
  d1FindCustomerAccountByEmail,
  d1InsertCustomerAccount,
  d1ListCustomerAccounts,
  d1MarkEmailVerified,
  d1SetStripeCustomerId,
  getCustomerD1,
} from '@/lib/customer/d1Store';

/**
 * Buyer account storage.
 *
 * Backend priority:
 *  1. Cloudflare D1 (BOOKING_DB) whenever the binding is available.
 *  2. Upstash Redis when D1 is absent and Redis is configured.
 *  3. In-memory only outside production (local dev / unit tests).
 */

const ACCOUNTS = globalSingleton('customerAccounts', (): CustomerAccount[] => []);
const nextIdBox = globalBox('nextCustomerAccountId', () => 1);

/** Thrown by createCustomerAccount when the email is already registered. */
export class CustomerEmailTakenError extends Error {
  constructor() {
    super('An account with that email already exists.');
    this.name = 'CustomerEmailTakenError';
  }
}

type Backend = { kind: 'd1'; db: D1DatabaseLike } | { kind: 'redis' } | { kind: 'memory' };

export async function resolveCustomerBackend(): Promise<Backend> {
  const db = await getCustomerD1();
  if (db) return { kind: 'd1', db };
  if (isRedisConfigured()) return { kind: 'redis' };
  return { kind: 'memory' };
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function accountKey(email: string): string {
  return `customers:account:${normalizeEmail(email)}`;
}

function newAccountId(): string {
  return `cust-acct-${crypto.randomUUID()}`;
}

async function nextAccountId(): Promise<string> {
  if (isRedisConfigured()) {
    const n = await redis.incr('customers:nextId');
    return `cust-acct-${n}`;
  }
  return `cust-acct-${nextIdBox.current++}`;
}

async function readAccount(email: string): Promise<CustomerAccount | null> {
  const normalized = normalizeEmail(email);
  const backend = await resolveCustomerBackend();
  if (backend.kind === 'd1') return d1FindCustomerAccountByEmail(backend.db, normalized);
  if (backend.kind === 'redis') {
    return (await redis.get<CustomerAccount>(accountKey(normalized))) ?? null;
  }
  return ACCOUNTS.find((account) => account.email === normalized) ?? null;
}

async function writeAccount(account: CustomerAccount): Promise<void> {
  const backend = await resolveCustomerBackend();
  if (backend.kind === 'd1') {
    // Update-only path for existing accounts (verify email, Stripe id).
    await backend.db
      .prepare(
        `UPDATE customer_accounts SET password_hash = ?, name = ?, email_verified = ?, auth_provider = ?, stripe_customer_id = ?, updated_at = ? WHERE email = ?`
      )
      .bind(
        account.passwordHash,
        account.name,
        account.emailVerified ? 1 : 0,
        account.authProvider ?? null,
        account.stripeCustomerId ?? null,
        new Date().toISOString(),
        normalizeEmail(account.email)
      )
      .run();
    return;
  }
  if (backend.kind === 'redis') {
    await redis.set(accountKey(account.email), account);
    return;
  }
  if (!memoryFallbackAllowed()) {
    throw new DurableStoreUnavailable('Customer accounts');
  }
  const index = ACCOUNTS.findIndex((existing) => existing.email === account.email);
  if (index === -1) ACCOUNTS.push(account);
  else ACCOUNTS[index] = account;
}

/** Inserts a brand-new account; returns false if the email already exists. */
async function insertNewAccount(account: CustomerAccount): Promise<boolean> {
  const backend = await resolveCustomerBackend();
  if (backend.kind === 'd1') return d1InsertCustomerAccount(backend.db, account);
  if (backend.kind === 'redis') {
    const result = await redis.set(accountKey(account.email), account, { nx: true });
    return result === 'OK';
  }
  if (!memoryFallbackAllowed()) {
    throw new DurableStoreUnavailable('Customer accounts');
  }
  if (ACCOUNTS.some((existing) => existing.email === account.email)) return false;
  ACCOUNTS.push(account);
  return true;
}

export async function findCustomerAccountByEmail(email: string): Promise<CustomerAccount | null> {
  return readAccount(email);
}

/** Newest accounts first. Used by the admin sign-ups list. */
export async function listCustomerAccounts(limit = 200): Promise<CustomerAccount[]> {
  const backend = await resolveCustomerBackend();
  if (backend.kind === 'd1') return d1ListCustomerAccounts(backend.db, limit);
  if (backend.kind === 'redis') {
    // Redis stores accounts by email key, not a global index. Fall through to
    // the in-memory cache only outside production; production D1 is preferred.
  }
  if (backend.kind === 'memory' || backend.kind === 'redis') {
    return [...ACCOUNTS].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, limit);
  }
  return [];
}

export async function createCustomerAccount(input: { email: string; passwordHash: string; name: string }): Promise<CustomerAccount> {
  const backend = await resolveCustomerBackend();
  const account: CustomerAccount = {
    id: backend.kind === 'd1' ? newAccountId() : await nextAccountId(),
    email: normalizeEmail(input.email),
    passwordHash: input.passwordHash,
    name: input.name,
    emailVerified: false,
    createdAt: new Date().toISOString(),
  };
  const inserted = await insertNewAccount(account);
  if (!inserted) throw new CustomerEmailTakenError();
  return account;
}

export async function markEmailVerified(email: string): Promise<void> {
  const backend = await resolveCustomerBackend();
  if (backend.kind === 'd1') {
    await d1MarkEmailVerified(backend.db, email);
    return;
  }
  const account = await readAccount(email);
  if (!account || account.emailVerified) return;
  account.emailVerified = true;
  await writeAccount(account);
}

/**
 * OAuth and email-link login. Callers must already have checked that the
 * provider verified the email (Google: `email_verified === true`).
 */
export async function findOrCreateVerifiedCustomerAccount(input: {
  email: string;
  name: string;
  provider: CustomerAuthProvider;
}): Promise<{ account: CustomerAccount; created: boolean }> {
  const normalized = normalizeEmail(input.email);
  const backend = await resolveCustomerBackend();
  const existing = await readAccount(normalized);
  if (existing) {
    if (!existing.emailVerified) {
      if (backend.kind === 'd1') await d1MarkEmailVerified(backend.db, normalized);
      else {
        existing.emailVerified = true;
        await writeAccount(existing);
      }
      existing.emailVerified = true;
    }
    return { account: existing, created: false };
  }

  const account: CustomerAccount = {
    id: backend.kind === 'd1' ? newAccountId() : await nextAccountId(),
    email: normalized,
    passwordHash: '',
    name: input.name || normalized.split('@')[0],
    emailVerified: true,
    authProvider: input.provider,
    createdAt: new Date().toISOString(),
  };
  const inserted = await insertNewAccount(account);
  if (!inserted) {
    // Lost a race with a concurrent sign-up for the same email: use that row.
    const raced = await readAccount(normalized);
    if (raced) return { account: raced, created: false };
    throw new DurableStoreUnavailable('Customer accounts');
  }
  return { account, created: true };
}

export async function setStripeCustomerId(email: string, stripeCustomerId: string): Promise<void> {
  const backend = await resolveCustomerBackend();
  if (backend.kind === 'd1') {
    await d1SetStripeCustomerId(backend.db, email, stripeCustomerId);
    return;
  }
  const account = await readAccount(email);
  if (!account) return;
  account.stripeCustomerId = stripeCustomerId;
  await writeAccount(account);
}
