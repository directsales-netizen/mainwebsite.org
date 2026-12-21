import { NextResponse, type NextRequest } from 'next/server';
import { requireAdminOrAboveSessionWithOtp } from '@/lib/admin/getSession';
import { logActivity } from '@/lib/admin/activityLog';
import { deleteProduct, updateProduct, InvalidProductPhoto, type ProductInput } from '@/lib/api';
import { DurableStoreUnavailable } from '@/lib/durable/errors';

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { session, response } = await requireAdminOrAboveSessionWithOtp();
  if (!session) return response;

  const { id } = await params;
  const patch = (await request.json()) as Partial<ProductInput>;
  let product;
  try {
    product = await updateProduct(id, patch);
  } catch (error) {
    if (error instanceof InvalidProductPhoto) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (error instanceof DurableStoreUnavailable) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    throw error;
  }
  if (!product) return NextResponse.json({ error: 'Product not found.' }, { status: 404 });

  const action = patch.stock !== undefined && Object.keys(patch).length === 1 ? 'adjust stock' : 'update';
  await logActivity({ actor: session.sub, action, target: `product ${product.title}` });

  return NextResponse.json(product);
}

export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { session, response } = await requireAdminOrAboveSessionWithOtp();
  if (!session) return response;

  const { id } = await params;
  let ok;
  try {
    ok = await deleteProduct(id);
  } catch (error) {
    if (error instanceof DurableStoreUnavailable) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    throw error;
  }
  if (!ok) return NextResponse.json({ error: 'Product not found.' }, { status: 404 });

  await logActivity({ actor: session.sub, action: 'delete', target: `product ${id}` });
  return NextResponse.json({ ok: true });
}
