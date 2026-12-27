/**
 * Local delivery ZIP allow-list for ClearBloom Aquatics.
 *
 * Override the built-in Hialeah / Miami list with CLEARBLOOM_LOCAL_DELIVERY_ZIPS
 * (comma-separated 5-digit ZIPs). Names only — no secrets.
 */

export const DEFAULT_LOCAL_DELIVERY_ZIPS: readonly string[] = [
  // Hialeah
  '33010',
  '33012',
  '33013',
  '33014',
  '33015',
  '33016',
  '33018',
  // Miami and nearby Miami-Dade ZIPs commonly used for local drop-off
  '33125',
  '33126',
  '33127',
  '33128',
  '33129',
  '33130',
  '33131',
  '33132',
  '33133',
  '33134',
  '33135',
  '33136',
  '33137',
  '33138',
  '33139',
  '33142',
  '33143',
  '33144',
  '33145',
  '33146',
  '33147',
  '33150',
  '33155',
  '33165',
  '33166',
  '33167',
  '33168',
  '33169',
  '33172',
  '33173',
  '33174',
  '33175',
  '33176',
  '33177',
  '33178',
  '33179',
  '33180',
  '33181',
  '33182',
  '33183',
  '33184',
  '33185',
  '33186',
  '33187',
  '33189',
  '33190',
  '33193',
  '33196',
];

const ZIP_PATTERN = /^\d{5}$/;

export function normalizeZip(raw: string | undefined | null): string | null {
  if (!raw) return null;
  const digits = raw.trim().slice(0, 5);
  return ZIP_PATTERN.test(digits) ? digits : null;
}

export function parseZipList(raw: string | undefined | null): string[] {
  if (!raw?.trim()) return [];
  const seen = new Set<string>();
  for (const part of raw.split(/[,\s]+/)) {
    const zip = normalizeZip(part);
    if (zip) seen.add(zip);
  }
  return [...seen];
}

export function getLocalDeliveryZips(envValue: string | undefined = process.env.CLEARBLOOM_LOCAL_DELIVERY_ZIPS): string[] {
  const configured = parseZipList(envValue);
  return configured.length > 0 ? configured : [...DEFAULT_LOCAL_DELIVERY_ZIPS];
}

export function isLocalDeliveryZip(
  zip: string | undefined | null,
  allowed: readonly string[] = getLocalDeliveryZips()
): boolean {
  const normalized = normalizeZip(zip);
  if (!normalized) return false;
  return allowed.includes(normalized);
}

export type LocalDeliveryCheck =
  | { ok: true; zip: string }
  | { ok: false; error: string };

export function validateLocalDeliveryZip(
  zip: string | undefined | null,
  allowed: readonly string[] = getLocalDeliveryZips()
): LocalDeliveryCheck {
  const normalized = normalizeZip(zip);
  if (!normalized) {
    return { ok: false, error: 'Enter a 5-digit ZIP code for local delivery.' };
  }
  if (!allowed.includes(normalized)) {
    return {
      ok: false,
      error: 'Local delivery is only available for configured Hialeah and Miami-area ZIP codes. Choose shipping or use a listed ZIP.',
    };
  }
  return { ok: true, zip: normalized };
}
