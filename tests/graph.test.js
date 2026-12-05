import test from 'node:test';
import assert from 'node:assert/strict';
import {
  findNeighbor,
  findRoomAt,
  getAdjacentEmptySlots,
  getGridBounds,
  getMoveDirection,
  getTourNeighbor,
  pickBestEmptySlot,
  shiftCoordinatesIfNeeded,
  slugifyRoomId
} from '../src/core/graph.js';

const sampleRooms = [
  { id: 'r1', title: 'R1', col: 1, row: 1, order: 0 },
  { id: 'r2', title: 'R2', col: 2, row: 1, order: 1 },
  { id: 'r3', title: 'R3', col: 3, row: 1, order: 2 },
  { id: 'r4', title: 'R4', col: 2, row: 2, order: 3 },
  { id: 'r5', title: 'R5', col: 2, row: 3, order: 4 },
  { id: 'r6', title: 'R6', col: 1, row: 2, order: 5 }
];

test('getGridBounds computes grid dimensions and min/max coords', () => {
  assert.deepEqual(getGridBounds(sampleRooms), {
    minCol: 1,
    maxCol: 3,
    minRow: 1,
    maxRow: 3,
    cols: 3,
    rows: 3
  });
});

test('findRoomAt resolves exact coordinates or null', () => {
  assert.equal(findRoomAt(sampleRooms, 2, 2)?.id, 'r4');
  assert.equal(findRoomAt(sampleRooms, 3, 3), null);
});

test('findNeighbor moves along exact axis, sparse fallback, and wrap', () => {
  assert.equal(findNeighbor(sampleRooms, 'r1', 'right')?.id, 'r2');
  assert.equal(findNeighbor(sampleRooms, 'r2', 'down')?.id, 'r4');
  assert.equal(findNeighbor(sampleRooms, 'r4', 'down')?.id, 'r5');

  // Sparse grid half-plane fallback: from r5 (2,3) moving left finds r6 (1,2)
  assert.equal(findNeighbor(sampleRooms, 'r5', 'left')?.id, 'r6');

  // Wrap along same axis when enabled
  assert.equal(findNeighbor(sampleRooms, 'r3', 'right', { wrap: true })?.id, 'r1');
  assert.equal(findNeighbor(sampleRooms, 'r3', 'right', { wrap: false }), null);
});

test('getTourNeighbor loops cleanly through normalized order', () => {
  assert.equal(getTourNeighbor(sampleRooms, 'r6', 1)?.id, 'r1');
  assert.equal(getTourNeighbor(sampleRooms, 'r1', -1)?.id, 'r6');
  assert.equal(getTourNeighbor(sampleRooms, 'r2', 1)?.id, 'r3');
});

test('getMoveDirection picks dominant axis for View Transitions', () => {
  assert.equal(getMoveDirection(sampleRooms[0], sampleRooms[1]), 'move-right');
  assert.equal(getMoveDirection(sampleRooms[1], sampleRooms[0]), 'move-left');
  assert.equal(getMoveDirection(sampleRooms[1], sampleRooms[3]), 'move-down');
  assert.equal(getMoveDirection(sampleRooms[3], sampleRooms[1]), 'move-up');
  assert.equal(getMoveDirection(sampleRooms[0], sampleRooms[0]), 'fade');
});

test('getAdjacentEmptySlots and shiftCoordinatesIfNeeded expand safely', () => {
  const slots = getAdjacentEmptySlots([{ id: 'a', col: 1, row: 1 }]);
  assert.deepEqual(slots, [
    { col: 1, row: 0 },
    { col: 0, row: 1 },
    { col: 2, row: 1 },
    { col: 1, row: 2 }
  ]);

  const shifted = shiftCoordinatesIfNeeded([{ id: 'a', col: 1, row: 1 }], 0, 1);
  assert.equal(shifted.col, 1);
  assert.equal(shifted.row, 1);
  assert.equal(shifted.rooms[0].col, 2);
});

test('pickBestEmptySlot prefers positive slots nearest anchor', () => {
  const slot = pickBestEmptySlot([{ id: 'a', col: 1, row: 1 }], { col: 1, row: 1 });
  assert.deepEqual(slot, { col: 2, row: 1 });
});

test('slugifyRoomId creates unique kebab-case identifiers', () => {
  assert.equal(slugifyRoomId('Hello World!', []), 'hello-world');
  assert.equal(slugifyRoomId('Hello World!', ['hello-world']), 'hello-world-2');
  assert.equal(slugifyRoomId('Hello World!', ['hello-world', 'hello-world-2']), 'hello-world-3');
});
