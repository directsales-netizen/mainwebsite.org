import { getProductPhoto } from '@/lib/productPhotos';

/** Public: serves a product photo uploaded from the admin dashboard. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const photo = await getProductPhoto((await params).id);
  if (!photo) return new Response('Not found', { status: 404 });

  return new Response(photo.bytes, {
    headers: {
      'Content-Type': photo.type,
      // Every upload gets a new id, so a URL's content never changes.
      'Cache-Control': 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
