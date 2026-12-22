import test from 'node:test';
import assert from 'node:assert/strict';
import { WRAITH_SCALE } from './wraith';

test('WRAITH_SCALE is uniformly 1.5x', () => {
  assert.equal(WRAITH_SCALE, 1.5);
});
