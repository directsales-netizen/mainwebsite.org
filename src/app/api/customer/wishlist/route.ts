import { NextResponse, type NextRequest } from 'next/server';
import { requireCustomerSession } from '@/lib/customer/getSession';
import { addToWishlist, getWishlistForEmail, isValidProductId } from '@/lib/customer/wishlist';

export const runtime = 'nodejs';

export async function GET() {
  const { session, response } = await requireCustomerSession();
  if (!session) return response;

  const items = await getWishlistForEmail(session.sub);
  return NextResponse.json(items, { headers: { 'cache-control': 'private, no-store' } });
}

export async function POST(request: NextRequest) {
  const { session, response } = await requireCustomerSession();
  if (!session) return response;

  let body: { productId?: unknown };
  try {
    body = (await request.json()) as { productId?: unknown };
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }
  if (!isValidProductId(body.productId)) {
    return NextResponse.json({ error: 'A valid productId is required.' }, { status: 400 });
  }

  // Email always comes from the verified session, never the request body —
  // a customer can only ever modify their own wishlist.
  const added = await addToWishlist(session.sub, body.productId);
  if (!added) return NextResponse.json({ error: 'Wishlist is full.' }, { status: 409 });
  return NextResponse.json({ ok: true }, { status: 201 });
}
