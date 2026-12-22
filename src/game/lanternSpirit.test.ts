import test from 'node:test';
import assert from 'node:assert/strict';
import { LANTERN_SPIRIT_SCALE, selectLanternSpiritClip } from './lanternSpirit';

test('LANTERN_SPIRIT_SCALE is uniformly 1.5x', () => {
  assert.equal(LANTERN_SPIRIT_SCALE, 1.5);
});

test('selectLanternSpiritClip prioritizes Attack when justAttacked or attackTimer > 0', () => {
  assert.equal(
    selectLanternSpiritClip({ isMoving: true, isPaused: false, justAttacked: true }, 0),
    'Attack',
  );
  assert.equal(
    selectLanternSpiritClip({ isMoving: false, isPaused: true, justAttacked: false }, 0.4),
    'Attack',
  );
});

test('selectLanternSpiritClip selects Idle when paused or stationary', () => {
  assert.equal(
    selectLanternSpiritClip({ isMoving: true, isPaused: true, justAttacked: false }, 0),
    'Idle',
  );
  assert.equal(
    selectLanternSpiritClip({ isMoving: false, isPaused: false, justAttacked: false }, 0),
    'Idle',
  );
});

test('selectLanternSpiritClip selects Move when active and moving', () => {
  assert.equal(
    selectLanternSpiritClip({ isMoving: true, isPaused: false, justAttacked: false }, 0),
    'Move',
  );
});
