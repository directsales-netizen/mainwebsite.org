import { NextResponse, type NextRequest } from 'next/server';
import { getLocalDeliveryZips, validateLocalDeliveryZip } from '@/lib/clearbloom/deliveryZips';

export async function GET() {
  return NextResponse.json({ zips: getLocalDeliveryZips() });
}

export async function POST(request: NextRequest) {
  let body: { zip?: string };
  try {
    body = (await request.json()) as { zip?: string };
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }

  const result = validateLocalDeliveryZip(body.zip);
  if (!result.ok) {
    return NextResponse.json({ ok: false, error: result.error }, { status: 400 });
  }
  return NextResponse.json({ ok: true, zip: result.zip });
}
