import { test } from 'node:test';
import assert from 'node:assert';
import { splitShares, xlmToStroops, stroopsToXlm, memoFor } from '../lib.mjs';

test('shares sum exactly to total, remainder distributed', () => {
  const shares = splitShares(xlmToStroops('10'), 3);
  assert.equal(shares.reduce((a, b) => a + BigInt(b), 0n), BigInt(xlmToStroops('10')));
  assert.deepEqual(shares.map(stroopsToXlm), ['3.3333334', '3.3333333', '3.3333333']);
});

test('xlm <-> stroops roundtrip', () => {
  assert.equal(stroopsToXlm(xlmToStroops('12.5')), '12.5');
  assert.equal(xlmToStroops('0.0000001'), '1');
  assert.throws(() => xlmToStroops('1.00000001'));
  assert.throws(() => xlmToStroops('-5'));
});

test('memo fits 28 bytes', () => {
  assert.ok(Buffer.byteLength(memoFor('deadbeef', 49)) <= 28);
});
