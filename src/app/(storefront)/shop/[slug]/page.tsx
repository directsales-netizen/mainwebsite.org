import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getPublicProductBySlug } from '@/lib/api';
import { getHatDetail } from '@/lib/hatDetails';
import HatDetailClient from '@/components/hats/HatDetailClient';

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const product = await getPublicProductBySlug(slug);
  if (!product) return { title: 'Piece Not Found — Premium Tech Noir' };

  const detail = getHatDetail(slug);
  return {
    title: `${product.title} — Premium Tech Noir`,
    description: detail?.shortDescription ?? product.imageAlt,
  };
}

/**
 * Product detail page — built primarily for the Premium Tech Noir hats
 * collection (large imagery, materials/fit/sizing/care — see
 * src/lib/hatDetails.ts). A product with no matching HatDetail entry (any
 * pre-pivot electronics item still in the catalog) falls back to a plain
 * summary rather than crashing; it is not styled to the same standard —
 * out of scope for this pass, see the commit/PR notes.
 */
export default async function ProductDetailPage({ params }: PageProps) {
  const { slug } = await params;
  const product = await getPublicProductBySlug(slug);
  if (!product) notFound();

  const detail = getHatDetail(slug);
  if (detail) {
    return <HatDetailClient product={product} detail={detail} />;
  }

  return (
    <article className="mx-auto max-w-2xl px-6 py-24 text-center">
      <h1 className="text-h3 font-heading font-bold text-neutral-white">{product.title}</h1>
      <p className="mt-4 text-body-md font-body text-neutral-silver">{product.imageAlt}</p>
      <p className="mt-6 text-h4 font-heading font-bold text-neutral-white">${product.price}</p>
    </article>
  );
}
