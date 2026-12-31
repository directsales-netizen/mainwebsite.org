/**
 * Admin Google-sign-in allowlist.
 *
 * ADMIN_EMAILS is a comma-separated list of Google accounts that may enter
 * /admin without a password. ADMIN_EMAIL is accepted as a fallback so the
 * existing single-account env still works. Comparison is case-insensitive.
 * An empty allowlist disables Google admin login.
 */

export function normalizeAdminEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function parseAdminEmailAllowlist(
  rawList: string | undefined | null = process.env.ADMIN_EMAILS,
  fallbackEmail: string | undefined | null = process.env.ADMIN_EMAIL
): string[] {
  const values = new Set<string>();
  for (const part of (rawList ?? '').split(',')) {
    const email = normalizeAdminEmail(part);
    if (email.includes('@')) values.add(email);
  }
  const fallback = fallbackEmail ? normalizeAdminEmail(fallbackEmail) : '';
  if (fallback.includes('@')) values.add(fallback);
  return [...values];
}

export function isAllowlistedAdminEmail(
  email: string | undefined | null,
  allowlist: string[] = parseAdminEmailAllowlist()
): boolean {
  if (!email) return false;
  return allowlist.includes(normalizeAdminEmail(email));
}
