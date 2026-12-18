import { NextResponse, type NextRequest } from 'next/server';
import { requireSuperAdminSessionWithOtp } from '@/lib/admin/getSession';
import { logActivity } from '@/lib/admin/activityLog';
import { updateBusinessSettings } from '@/lib/admin/settings';
import type { BusinessSettings } from '@/types/admin';
import { DurableStoreUnavailable } from '@/lib/durable/errors';

export async function PATCH(request: NextRequest) {
  const { session, response } = await requireSuperAdminSessionWithOtp();
  if (!session) return response;

  const patch = (await request.json()) as Partial<BusinessSettings>;
  let settings;
  try {
    settings = await updateBusinessSettings(patch);
  } catch (error) {
    if (error instanceof DurableStoreUnavailable) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    throw error;
  }

  await logActivity({ actor: session.sub, action: 'update', target: 'business settings' });
  return NextResponse.json(settings);
}
