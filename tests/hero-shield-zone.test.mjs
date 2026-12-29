import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeShieldZone, shieldDistance, shieldImageRectFromBox } from '../src/lib/heroShieldZone.ts';

const zone = { cx: 400, cy: 300, rx: 200, ry: 160 };

test('shield zone: ellipse edge is distance 1 and the centre is 0', () => {
  assert.equal(shieldDistance(zone, zone.cx, zone.cy), 0);
  assert.equal(shieldDistance(zone, zone.cx + zone.rx, zone.cy), 1);
  assert.equal(shieldDistance(zone, zone.cx, zone.cy + zone.ry), 1);
});

test('shield zone: computed desktop ellipse stays inside a typical hero', () => {
  const computed = computeShieldZone(1440, 900, 0);
  assert.ok(computed.rx > 100);
  assert.ok(computed.ry > 100);
  assert.ok(computed.cx > 0 && computed.cx < 1440);
});

test('shield zone: a narrow phone still produces a shield ellipse', () => {
  const computed = computeShieldZone(390, 844, 0);
  assert.ok(computed.rx > computed.ry * 0.5);
  assert.ok(Number.isFinite(computed.cx));
  assert.ok(Number.isFinite(computed.cy));
});

test('shield image rect: object-cover crop follows the live image box', () => {
  const rect = shieldImageRectFromBox({ left: -8, top: 2, width: 1449, height: 996 });
  assert.ok(rect.width > 1449);
  assert.equal(Math.round(rect.height), 996);
  assert.ok(rect.left < -8);
  assert.equal(Math.round(rect.top), 2);
});
