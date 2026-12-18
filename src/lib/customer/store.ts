import type { CustomerAccount, CustomerAuthProvider } from '@/types/customer';
import { globalSingleton, globalBox } from '@/lib/globalStore';
import { redis, isRedisConfigured } from '@/lib/redis';
import { DurableStoreUnavailable, memoryFallbackAllowed } from '@/lib/durable/errors';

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
  return `cust-acct-${nextIdBox.current++}`;
}

async function readAccount(email: string): Promise<CustomerAccount | null> {
  const normalized = normalizeEmail(email);
  if (isRedisConfigured()) {
    return (await redis.get<CustomerAccount>(accountKey(normalized))) ?? null;
  }
  return ACCOUNTS.find((account) => account.email === normalized) ?? null;
}

async function writeAccount(account: CustomerAccount): Promise<void> {
  if (isRedisConfigured()) {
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

export async function findCustomerAccountByEmail(email: string): Promise<CustomerAccount | null> {
  return readAccount(email);
}

export async function createCustomerAccount(input: { email: string; passwordHash: string; name: string }): Promise<CustomerAccount> {
  const account: CustomerAccount = {
    id: await nextAccountId(),
    email: normalizeEmail(input.email),
    passwordHash: input.passwordHash,
    name: input.name,
    emailVerified: false,
    createdAt: new Date().toISOString(),
  };
  await writeAccount(account);
  return account;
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
  await writeAccount(account);
  return { account, created: true };
}

export async function setStripeCustomerId(email: string, stripeCustomerId: string): Promise<void> {
  const account = await readAccount(email);
  if (!account) return;
  account.stripeCustomerId = stripeCustomerId;
  await writeAccount(account);
}
