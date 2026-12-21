import { NextResponse, type NextRequest } from 'next/server';
import { requireAdminOrAboveSessionWithOtp } from '@/lib/admin/getSession';
import { DurableStoreUnavailable } from '@/lib/durable/errors';
import { detectPhotoType, MAX_PHOTO_BYTES, saveProductPhoto } from '@/lib/productPhotos';

const TOO_LARGE = { error: 'This photo is too large. Please choose a smaller one.' };

/** Body: the raw image bytes. Responds with the URL to save as the product's imageUrl. */
export async function POST(request: NextRequest) {
  const { session, response } = await requireAdminOrAboveSessionWithOtp();
  if (!session) return response;

  if (Number(request.headers.get('content-length') ?? 0) > MAX_PHOTO_BYTES) {
    return NextResponse.json(TOO_LARGE, { status: 413 });
  }
  const bytes = new Uint8Array(await request.arrayBuffer());
  if (bytes.byteLength > MAX_PHOTO_BYTES) return NextResponse.json(TOO_LARGE, { status: 413 });

  const type = detectPhotoType(bytes);
  if (!type) return NextResponse.json({ error: 'Please upload a JPEG, PNG or WebP photo.' }, { status: 415 });

  try {
    return NextResponse.json({ url: await saveProductPhoto(bytes, type) }, { status: 201 });
  } catch (error) {
    if (error instanceof DurableStoreUnavailable) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    throw error;
  }
}
