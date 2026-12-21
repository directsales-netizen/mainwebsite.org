import type { CustomerAccount, CustomerAuthProvider } from '@/types/customer';
import { globalSingleton, globalBox } from '@/lib/globalStore';
import { redis, isRedisConfigured } from '@/lib/redis';
import { DurableStoreUnavailable, memoryFallbackAllowed } from '@/lib/durable/errors';
import { d1InsertCustomerAccount, d1ReadCustomerAccount, d1UpdateCustomerAccount, getCustomerD1 } from './d1AccountStore';

const ACCOUNTS = globalSingleton('customerAccounts', (): CustomerAccount[] => []);
const nextIdBox = globalBox('nextCustomerAccountId', () => 1);

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function accountKey(email: string): string {
  return `customers:account:${normalizeEmail(email)}`;
}

async function nextAccountId(): Promise<string> {
  if (isRedisConfigured()) {
    const n = await redis.incr('customers:nextId');
    return `cust-acct-${n}`;
  }
  if (await getCustomerD1()) {
    // D1 has no shared counter here; a random suffix keeps ids unique across isolates.
    return `cust-acct-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `cust-acct-${nextIdBox.current++}`;
}

async function readAccount(email: string): Promise<CustomerAccount | null> {
  const normalized = normalizeEmail(email);
  if (isRedisConfigured()) {
    return (await redis.get<CustomerAccount>(accountKey(normalized))) ?? null;
  }
  const d1 = await getCustomerD1();
  if (d1) return d1ReadCustomerAccount(d1, normalized);
  return ACCOUNTS.find((account) => account.email === normalized) ?? null;
}

/**
 * Storage order: Redis when configured, then Cloudflare D1 (BOOKING_DB) on the
 * Worker, then process memory for local `next dev` only. Workers isolates don't
 * share memory, so production must never fall through to the in-memory list.
 */
async function writeAccount(account: CustomerAccount, options: { isNew?: boolean } = {}): Promise<boolean> {
  if (isRedisConfigured()) {
    if (options.isNew) {
      const result = await redis.set(accountKey(account.email), account, { nx: true });
      return result !== null;
    }
    await redis.set(accountKey(account.email), account);
    return true;
  }
  const d1 = await getCustomerD1();
  if (d1) {
    if (options.isNew) return d1InsertCustomerAccount(d1, account);
    await d1UpdateCustomerAccount(d1, account);
    return true;
  }
  if (!memoryFallbackAllowed()) {
    throw new DurableStoreUnavailable('Customer accounts');
  }
  const index = ACCOUNTS.findIndex((existing) => existing.email === account.email);
  if (index === -1) ACCOUNTS.push(account);
  else if (options.isNew) return false;
  else ACCOUNTS[index] = account;
  return true;
}

export async function findCustomerAccountByEmail(email: string): Promise<CustomerAccount | null> {
  return readAccount(email);
}

/** Creates a password account. Returns null when the email was taken in the meantime. */
export async function createCustomerAccount(input: { email: string; passwordHash: string; name: string }): Promise<CustomerAccount | null> {
  const account: CustomerAccount = {
    id: await nextAccountId(),
    email: normalizeEmail(input.email),
    passwordHash: input.passwordHash,
    name: input.name,
    emailVerified: false,
    createdAt: new Date().toISOString(),
  };
  return (await writeAccount(account, { isNew: true })) ? account : null;
}

export async function markEmailVerified(email: string): Promise<void> {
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
  const existing = await readAccount(normalized);
  if (existing) {
    if (!existing.emailVerified) {
      existing.emailVerified = true;
      await writeAccount(existing);
    }
    return { account: existing, created: false };
  }

  const account: CustomerAccount = {
    id: await nextAccountId(),
    email: normalized,
    passwordHash: '',
    name: input.name || normalized.split('@')[0],
    emailVerified: true,
    authProvider: input.provider,
    createdAt: new Date().toISOString(),
  };
  if (!(await writeAccount(account, { isNew: true }))) {
    // Another request created it first; use that record.
    const winner = await readAccount(normalized);
    if (winner) return { account: winner, created: false };
  }
  return { account, created: true };
}

export async function setStripeCustomerId(email: string, stripeCustomerId: string): Promise<void> {
  const account = await readAccount(email);
  if (!account) return;
  account.stripeCustomerId = stripeCustomerId;
  await writeAccount(account);
}
