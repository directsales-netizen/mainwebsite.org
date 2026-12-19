const COOKIE_NAME = 'ptn_booking_owner';
const SESSION_TTL_SECONDS = 60 * 60 * 8;

function getPasscode(): string | null {
  const value = process.env.OWNER_PASSCODE?.trim();
  return value ? value : null;
}

export function isOwnerPasscodeConfigured(): boolean {
  return Boolean(getPasscode());
}

export function bookingAdminCookieName(): string {
  return COOKIE_NAME;
}

function timingSafeEqual(a: string, b: string): boolean {
  const encoder = new TextEncoder();
  const left = encoder.encode(a);
  const right = encoder.encode(b);
  const length = Math.max(left.length, right.length);
  let mismatch = left.length === right.length ? 0 : 1;
  for (let i = 0; i < length; i += 1) {
    mismatch |= (left[i] ?? 0) ^ (right[i] ?? 0);
  }
  return mismatch === 0;
}

async function hmacHex(secret: string, payload: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const signature = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload));
  return Array.from(new Uint8Array(signature))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

export function verifyOwnerPasscode(candidate: string): boolean {
  const passcode = getPasscode();
  if (!passcode) return false;
  return timingSafeEqual(candidate, passcode);
}

export async function createOwnerSessionToken(now = Date.now()): Promise<string | null> {
  const passcode = getPasscode();
  if (!passcode) return null;
  const exp = Math.floor(now / 1000) + SESSION_TTL_SECONDS;
  const payload = `booking-admin|${exp}`;
  const sig = await hmacHex(passcode, payload);
  return `${payload}|${sig}`;
}

export async function verifyOwnerSessionToken(token: string | undefined | null, now = Date.now()): Promise<boolean> {
  const passcode = getPasscode();
  if (!passcode || !token) return false;
  const parts = token.split('|');
  if (parts.length !== 3) return false;
  const [scope, expRaw, sig] = parts;
  if (scope !== 'booking-admin') return false;
  const exp = Number(expRaw);
  if (!Number.isFinite(exp) || exp * 1000 < now) return false;
  const expected = await hmacHex(passcode, `${scope}|${expRaw}`);
  return timingSafeEqual(sig, expected);
}

export function ownerSessionCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: '/',
    maxAge: SESSION_TTL_SECONDS,
  };
}
