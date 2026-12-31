export const MEMBERSHIP_TIERS = [
  { id: 'intro', name: 'Intro', monthlyUsd: 49, planEnv: 'PAYPAL_PLAN_INTRO' },
  { id: 'business', name: 'Business', monthlyUsd: 79, planEnv: 'PAYPAL_PLAN_BUSINESS' },
  { id: 'complete', name: 'Complete', monthlyUsd: 99, planEnv: 'PAYPAL_PLAN_COMPLETE' },
] as const;

export type MembershipTierId = (typeof MEMBERSHIP_TIERS)[number]['id'];

export interface PublicMembershipTier {
  id: MembershipTierId;
  name: string;
  monthlyUsd: number;
  planId: string | null;
}

export interface PublicMembershipConfig {
  clientId: string | null;
  tiers: PublicMembershipTier[];
}

export function isMembershipTierId(value: string): value is MembershipTierId {
  return MEMBERSHIP_TIERS.some((tier) => tier.id === value);
}

export function membershipTier(id: string) {
  return MEMBERSHIP_TIERS.find((tier) => tier.id === id) ?? null;
}

function readEnv(name: string, env: NodeJS.ProcessEnv = process.env): string | null {
  const value = env[name]?.trim() ?? '';
  return value ? value : null;
}

/** Public PayPal client ID used by the Subscribe button. */
export function paypalClientId(env: NodeJS.ProcessEnv = process.env): string | null {
  return readEnv('PAYPAL_CLIENT_ID', env);
}

export function paypalPlanId(tierId: MembershipTierId, env: NodeJS.ProcessEnv = process.env): string | null {
  const tier = membershipTier(tierId);
  return tier ? readEnv(tier.planEnv, env) : null;
}

export function membershipBillingReady(tierId: MembershipTierId, env: NodeJS.ProcessEnv = process.env): boolean {
  return Boolean(paypalClientId(env) && paypalPlanId(tierId, env));
}

export function publicMembershipConfig(env: NodeJS.ProcessEnv = process.env): PublicMembershipConfig {
  return {
    clientId: paypalClientId(env),
    tiers: MEMBERSHIP_TIERS.map((tier) => ({
      id: tier.id,
      name: tier.name,
      monthlyUsd: tier.monthlyUsd,
      planId: paypalPlanId(tier.id, env),
    })),
  };
}

export function tierIdForPlanId(planId: string, env: NodeJS.ProcessEnv = process.env): MembershipTierId | null {
  const match = MEMBERSHIP_TIERS.find((tier) => paypalPlanId(tier.id, env) === planId);
  return match?.id ?? null;
}
