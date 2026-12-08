/** Keep in sync with CUSTOMER_SESSION_COOKIE in src/lib/customer/session.ts. */
const CUSTOMER_SESSION_COOKIE = 'ptn_customer_session';

/**
 * Auth.js session cookie, including the `__Secure-` production name and
 * chunked overflow cookies (`.0`, `.1`, …). Logout must expire every variant
 * or the next Google click restores the session.
 */
export function authSessionCookieNames(): string[] {
  const bases = ['authjs.session-token', '__Secure-authjs.session-token'];
  const names: string[] = [];
  for (const base of bases) {
    names.push(base);
    for (let chunk = 0; chunk < 4; chunk += 1) names.push(`${base}.${chunk}`);
  }
  return names;
}

export interface LogoutCookie {
  name: string;
  value: string;
  path: string;
  maxAge: number;
  httpOnly: boolean;
  sameSite: 'lax';
  secure: boolean;
}

/** Cookies a customer logout must expire: the app session and the Auth.js session. */
export function customerLogoutCookies(): LogoutCookie[] {
  const names = [CUSTOMER_SESSION_COOKIE, ...authSessionCookieNames()];
  return names.map((name) => ({
    name,
    value: '',
    path: '/',
    maxAge: 0,
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: name.startsWith('__Secure-') || name.startsWith('__Host-'),
  }));
}
