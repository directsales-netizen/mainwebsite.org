import type { Metadata } from 'next';
import { getCustomerSession } from '@/lib/customer/getSession';
import { findCustomerAccountByEmail } from '@/lib/customer/store';
import { getBusinessSettings } from '@/lib/admin/settings';
import { isPendingCheckoutStorageDurable } from '@/lib/checkout/pendingCheckouts';
import { stripeCheckoutGate, isLiveStripeCheckoutEnabled } from '@/lib/stripe/mode';
import { isPaysafeConfigured } from '@/lib/paysafe/client';
import { getLocalDeliveryZips } from '@/lib/clearbloom/deliveryZips';
import ClearBloomCheckoutClient from './CheckoutClient';

export const metadata: Metadata = {
  title: 'Checkout',
  description: 'ClearBloom checkout with local delivery or shipping.',
};

export default async function ClearBloomCheckoutPage() {
  const [session, settings] = await Promise.all([getCustomerSession(), getBusinessSettings()]);
  const account = session ? await findCustomerAccountByEmail(session.sub) : null;
  const stripeEnabled = Boolean(process.env.STRIPE_SECRET_KEY && process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY);
  const hostedStripeEnabled = stripeCheckoutGate() === 'ok';
  const liveCheckout = isLiveStripeCheckoutEnabled();
  const durableStorage = await isPendingCheckoutStorageDurable();
  const paypalEnabled = Boolean(
    process.env.PAYPAL_CLIENT_ID && process.env.PAYPAL_CLIENT_SECRET && process.env.NEXT_PUBLIC_PAYPAL_CLIENT_ID
  );
  const paysafeEnabled = isPaysafeConfigured();
  const inquiryOnlyMode =
    (settings.inquiryOnlyMode && !liveCheckout) ||
    !durableStorage ||
    (!stripeEnabled && !hostedStripeEnabled && !paypalEnabled && !paysafeEnabled);

  return (
    <section className="cb-section">
      <div className="cb-container">
        <h1>Checkout</h1>
        <ClearBloomCheckoutClient
          isAuthenticated={Boolean(session?.sub)}
          prefillEmail={session?.sub}
          prefillName={account?.name}
          requireAccount={settings.requireAccountForCheckout}
          ordersPaused={settings.ordersPaused}
          inquiryOnlyMode={inquiryOnlyMode}
          allowedZips={getLocalDeliveryZips()}
        />
      </div>
    </section>
  );
}
