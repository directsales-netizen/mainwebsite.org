import { NextResponse, type NextRequest } from 'next/server';
import { requireAdminOrAboveSessionWithOtp } from '@/lib/admin/getSession';
import { logActivity } from '@/lib/admin/activityLog';
import { createProduct, getAllProductsAdmin, type ProductInput } from '@/lib/api';
import { DurableStoreUnavailable } from '@/lib/durable/errors';

export async function GET(request: NextRequest) {
  const { session, response } = await requireAdminOrAboveSessionWithOtp();
  if (!session) return response;

  const storeParam = new URL(request.url).searchParams.get('store');
  const store = storeParam === 'clearbloom' ? 'clearbloom' : storeParam === 'all' ? undefined : 'technoir';
  const products = await getAllProductsAdmin(store);
  return NextResponse.json(products);
}

export async function POST(request: NextRequest) {
  const { session, response } = await requireAdminOrAboveSessionWithOtp();
  if (!session) return response;

  const body = (await request.json()) as ProductInput;
  const store = body.store === 'clearbloom' ? 'clearbloom' : 'technoir';
  if (!body.title || !body.category || body.price == null || body.stock == null) {
    return NextResponse.json({ error: 'title, category, price, and stock are required.' }, { status: 400 });
  }
  if (store === 'technoir' && !body.grade) {
    return NextResponse.json({ error: 'grade is required for TechNoir products.' }, { status: 400 });
  }
  if (store === 'clearbloom' && !body.aquaticCategory && !['Plants', 'Fish', 'Decorations'].includes(String(body.category))) {
    return NextResponse.json({ error: 'ClearBloom products need a Plants, Fish, or Decorations category.' }, { status: 400 });
  }
  body.store = store;
  body.grade = body.grade ?? 'A';
  if (store === 'clearbloom') {
    body.aquaticCategory = body.aquaticCategory ?? (body.category as 'Plants' | 'Fish' | 'Decorations');
    body.liveAnimal = body.liveAnimal ?? body.aquaticCategory === 'Fish';
  }

  let product;
  try {
    product = await createProduct(body);
  } catch (error) {
    if (error instanceof DurableStoreUnavailable) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    throw error;
  }
  await logActivity({ actor: session.sub, action: 'create', target: `product ${product.title}` });

  return NextResponse.json(product, { status: 201 });
}
