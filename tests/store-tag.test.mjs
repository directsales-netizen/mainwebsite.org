import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveStore, isStoreId } from '../src/types/store.ts';
import { productBelongsToStore, orderBelongsToStore, cartStorageKey } from '../src/lib/stores.ts';
import { CLEARBLOOM_SAMPLE_PRODUCTS } from '../src/lib/clearbloom/catalog.ts';
import { validateFulfillment } from '../src/lib/clearbloom/fulfillment.ts';

test('store tag: missing or unknown values resolve to technoir', () => {
  assert.equal(resolveStore(undefined), 'technoir');
  assert.equal(resolveStore(null), 'technoir');
  assert.equal(resolveStore('technoir'), 'technoir');
  assert.equal(resolveStore('other'), 'technoir');
  assert.equal(resolveStore('clearbloom'), 'clearbloom');
  assert.equal(isStoreId('clearbloom'), true);
  assert.equal(isStoreId('aquarium'), false);
});

test('store tag: products and orders stay on their own storefront', () => {
  assert.equal(productBelongsToStore({}, 'technoir'), true);
  assert.equal(productBelongsToStore({ store: 'clearbloom' }, 'technoir'), false);
  assert.equal(productBelongsToStore({ store: 'clearbloom' }, 'clearbloom'), true);
  assert.equal(orderBelongsToStore({ store: 'clearbloom' }, 'all'), true);
  assert.equal(orderBelongsToStore({}, 'technoir'), true);
  assert.equal(orderBelongsToStore({ store: 'clearbloom' }, 'technoir'), false);
  assert.equal(cartStorageKey('technoir'), 'ptn_cart');
  assert.equal(cartStorageKey('clearbloom'), 'cb_cart');
});

test('store tag: seeded ClearBloom products are tagged, sampled, and unpriced', () => {
  assert.ok(CLEARBLOOM_SAMPLE_PRODUCTS.length >= 6);
  for (const product of CLEARBLOOM_SAMPLE_PRODUCTS) {
    assert.equal(product.store, 'clearbloom');
    assert.equal(product.sample, true);
    assert.equal(product.price, 0);
    assert.match(product.title, /SAMPLE/);
    assert.ok(['Plants', 'Fish', 'Decorations'].includes(product.category));
  }
  assert.ok(CLEARBLOOM_SAMPLE_PRODUCTS.some((product) => product.aquaticCategory === 'Fish' && product.liveAnimal));
});

test('store tag: TechNoir checkout does not require a ClearBloom fulfillment choice', () => {
  const result = validateFulfillment({ store: 'technoir', containsLiveFish: false, zip: '78701' });
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.store, 'technoir');
    assert.equal(result.fulfillmentType, 'shipping');
  }
});

test('store tag: ClearBloom checkout requires a fulfillment choice', () => {
  const missing = validateFulfillment({ store: 'clearbloom', containsLiveFish: false, zip: '33010' });
  assert.equal(missing.ok, false);

  const liveShip = validateFulfillment({
    store: 'clearbloom',
    fulfillmentType: 'shipping',
    shippingOption: 'standard',
    containsLiveFish: true,
    zip: '32801',
  });
  assert.equal(liveShip.ok, false);

  const liveOk = validateFulfillment({
    store: 'clearbloom',
    fulfillmentType: 'shipping',
    shippingOption: 'live-overnight',
    containsLiveFish: true,
    zip: '32801',
  });
  assert.equal(liveOk.ok, true);
});
