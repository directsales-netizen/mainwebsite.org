import type { BusinessSettings } from '@/types/admin';
import { globalBox } from '@/lib/globalStore';
import { redis, isRedisConfigured } from '@/lib/redis';
import { DurableStoreUnavailable, memoryFallbackAllowed } from '@/lib/durable/errors';

const SETTINGS_KEY = 'settings:business';

const DEFAULT_SETTINGS: BusinessSettings = {
  businessName: 'Premium TechNoir',
  supportEmail: 'directsales@premiumtechnoir.org',
  supportPhone: '(786) 984-2420',
  businessHours: 'Mon–Fri 9am–7pm ET, Sat 10am–4pm ET',
  address: '400 Congress Ave, Austin, TX 78701',
  currency: 'USD',
  taxRatePercent: 8.25,
  maintenanceMode: false,
  requireAccountForCheckout: false,
  ordersPaused: false,
  inquiryOnlyMode: true,
};

const settingsBox = globalBox('businessSettings', (): BusinessSettings => ({ ...DEFAULT_SETTINGS }));

function withDefaults(patch: Partial<BusinessSettings> | null | undefined): BusinessSettings {
  return { ...DEFAULT_SETTINGS, ...patch };
}

export async function getBusinessSettings(): Promise<BusinessSettings> {
  if (isRedisConfigured()) {
    const stored = await redis.get<Partial<BusinessSettings>>(SETTINGS_KEY);
    return withDefaults(stored);
  }
  return { ...settingsBox.current };
}

export async function updateBusinessSettings(patch: Partial<BusinessSettings>): Promise<BusinessSettings> {
  const next = withDefaults({ ...(await getBusinessSettings()), ...patch });
  if (isRedisConfigured()) {
    await redis.set(SETTINGS_KEY, next);
    return next;
  }
  if (!memoryFallbackAllowed()) {
    throw new DurableStoreUnavailable('Business settings');
  }
  settingsBox.current = next;
  return next;
}
