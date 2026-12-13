import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isValidProductId } from '../src/lib/customer/wishlistValidation.ts';

test('wishlist: catalog-style product ids are accepted', () => {
  for (const id of ['1', '42', 'macbook-pro-14', 'sku_ABC.123', 'gid:product:9']) {
    assert.equal(isValidProductId(id), true, id);
  }
});

test('wishlist: malformed or hostile product ids are rejected', () => {
  for (const id of ['', ' ', '../etc', 'a/b', 'x'.repeat(129), '<script>', 'id with space', null, undefined, 7, {}, ['1']]) {
    assert.equal(isValidProductId(id), false, String(id));
  }
});
