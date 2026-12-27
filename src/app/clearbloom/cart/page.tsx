import type { Metadata } from 'next';
import { getLocalDeliveryZips } from '@/lib/clearbloom/deliveryZips';
import ClearBloomCartClient from './CartClient';

export const metadata: Metadata = {
  title: 'Cart',
  description: 'Review ClearBloom items and choose local delivery or shipping.',
};

export default function ClearBloomCartPage() {
  return (
    <section className="cb-section">
      <div className="cb-container">
        <h1>Your ClearBloom cart</h1>
        <ClearBloomCartClient allowedZips={getLocalDeliveryZips()} />
      </div>
    </section>
  );
}
