import test from 'node:test';
import assert from 'node:assert/strict';
import { SHROUD_GHOST_SCALE } from './shroudGhost';

test('SHROUD_GHOST_SCALE is uniformly 1.5x', () => {
  assert.equal(SHROUD_GHOST_SCALE, 1.5);
});
