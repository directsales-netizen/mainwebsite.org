import type { Metadata } from 'next';
import { Playfair_Display, Poppins } from 'next/font/google';
import { CartProvider } from '@/lib/cart/CartContext';
import { getCustomerSession } from '@/lib/customer/getSession';
import { getBusinessSettings } from '@/lib/admin/settings';
import ClearBloomNav from '@/components/clearbloom/Nav';
import ClearBloomFooter from '@/components/clearbloom/Footer';
import ClearBloomPageTransition from '@/components/clearbloom/PageTransition';
import './clearbloom.css';

const poppins = Poppins({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-cb-body',
});

const playfair = Playfair_Display({
  subsets: ['latin'],
  weight: ['600', '700'],
  variable: '--font-cb-display',
});

export const metadata: Metadata = {
  title: {
    default: 'ClearBloom Aquatics',
    template: '%s — ClearBloom Aquatics',
  },
  description:
    'ClearBloom Aquatics on premiumtechnoir.org. Water and pond plants, live fish, and aquarium decorations, with local delivery in Hialeah and Miami plus shipping.',
};

export default async function ClearBloomLayout({ children }: { children: React.ReactNode }) {
  const [session, settings] = await Promise.all([getCustomerSession(), getBusinessSettings()]);

  return (
    <CartProvider ordersPaused={settings.ordersPaused} store="clearbloom">
      <div className={`cb-root ${poppins.variable} ${playfair.variable}`}>
        <a href="#cb-main" className="cb-skip">
          Skip to main content
        </a>
        {settings.ordersPaused && (
          <p className="cb-banner" role="status">
            Online ordering is temporarily paused.
          </p>
        )}
        <p className="cb-banner" role="note">
          SAMPLE catalog: these ClearBloom listings are placeholders. Real photos, prices, and copy are still to come.
        </p>
        <ClearBloomNav isAuthenticated={Boolean(session)} />
        <main id="cb-main">
          <ClearBloomPageTransition>{children}</ClearBloomPageTransition>
        </main>
        <ClearBloomFooter />
      </div>
    </CartProvider>
  );
}
