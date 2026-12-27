import Link from 'next/link';

export default function ClearBloomFooter() {
  return (
    <footer className="cb-footer">
      <div className="cb-container" style={{ display: 'grid', gap: '0.75rem' }}>
        <strong style={{ color: 'var(--cb-text)' }}>ClearBloom Aquatics</strong>
        <p>
          A ClearBloom section of premiumtechnoir.org. Local delivery in Hialeah and Miami, plus shipping.
          Listings marked SAMPLE are placeholders until real photos, prices, and copy are supplied.
        </p>
        <p>
          <Link href="/clearbloom/shop" className="cb-focus">
            Store
          </Link>
          {' · '}
          <Link href="/privacy" className="cb-focus">
            Privacy
          </Link>
          {' · '}
          <Link href="/" className="cb-focus">
            Premium TechNoir
          </Link>
        </p>
      </div>
    </footer>
  );
}
