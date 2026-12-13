import { NextResponse } from 'next/server';
import { requireCustomerSession } from '@/lib/customer/getSession';
import { isValidProductId, removeFromWishlist } from '@/lib/customer/wishlist';

export const runtime = 'nodejs';

export async function DELETE(_request: Request, { params }: { params: Promise<{ productId: string }> }) {
  const { session, response } = await requireCustomerSession();
  if (!session) return response;

  const { productId } = await params;
  if (!isValidProductId(productId)) {
    return NextResponse.json({ error: 'Invalid productId.' }, { status: 400 });
  }

  const deleted = await removeFromWishlist(session.sub, productId);
  if (!deleted) return NextResponse.json({ error: 'Product not found in wishlist.' }, { status: 404 });

  return NextResponse.json({ ok: true });
}
