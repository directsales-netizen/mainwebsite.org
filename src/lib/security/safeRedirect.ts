/**
 * Same-site relative path for post-login redirects.
 * Allows a single leading slash. Rejects protocol-relative (`//`),
 * backslashes, schemes, and control characters — including after decoding.
 */
export function safeInternalPath(from: string | null | undefined, fallback: string): string {
  if (typeof from !== 'string' || from.length === 0 || from.length > 2048) return fallback;

  let decoded = from;
  try {
    decoded = decodeURIComponent(from);
  } catch {
    return fallback;
  }

  if (!isSingleSlashPath(from) || !isSingleSlashPath(decoded)) return fallback;
  return decoded;
}

function isSingleSlashPath(value: string): boolean {
  if (!value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) return false;
  if (value.includes('\\') || value.includes('://')) return false;
  if (/[\u0000-\u001F\u007F]/.test(value)) return false;
  return true;
}
