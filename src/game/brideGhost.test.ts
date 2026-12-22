import test from 'node:test';
import assert from 'node:assert/strict';
import { BRIDE_GHOST_SCALE } from './brideGhost';

test('BRIDE_GHOST_SCALE is uniformly 1.5x', () => {
  assert.equal(BRIDE_GHOST_SCALE, 1.5);
});
