/**
 * Pure 2D spatial graph & navigation utilities for Ascensor 2026.
 * Rooms occupy integer (col, row) coordinates >= 1 and carry an independent `order` for linear tours.
 */

/**
 * Return rooms sorted in deterministic tour order.
 * @param {Array<object>} rooms
 * @returns {Array<object>}
 */
export function normalizeRooms(rooms) {
  return [...rooms].sort((a, b) => {
    const orderDiff = (a.order ?? 0) - (b.order ?? 0);
    if (orderDiff !== 0) return orderDiff;
    const rowDiff = a.row - b.row;
    if (rowDiff !== 0) return rowDiff;
    return a.col - b.col;
  });
}

/**
 * Compute bounding box of all rooms on the 2D grid.
 * @param {Array<object>} rooms
 */
export function getGridBounds(rooms) {
  if (!rooms || rooms.length === 0) {
    return { minCol: 1, maxCol: 1, minRow: 1, maxRow: 1, cols: 1, rows: 1 };
  }

  let minCol = Infinity;
  let maxCol = -Infinity;
  let minRow = Infinity;
  let maxRow = -Infinity;

  for (const room of rooms) {
    if (room.col < minCol) minCol = room.col;
    if (room.col > maxCol) maxCol = room.col;
    if (room.row < minRow) minRow = room.row;
    if (room.row > maxRow) maxRow = room.row;
  }

  return {
    minCol,
    maxCol,
    minRow,
    maxRow,
    cols: maxCol - minCol + 1,
    rows: maxRow - minRow + 1
  };
}

/**
 * Exact (col, row) lookup.
 * @param {Array<object>} rooms
 * @param {number} col
 * @param {number} row
 */
export function findRoomAt(rooms, col, row) {
  return rooms.find((r) => r.col === col && r.row === row) ?? null;
}

/**
 * Resolve the spatial neighbor in a cardinal direction ('up' | 'down' | 'left' | 'right').
 * 1. Closest room on the exact same axis line ahead.
 * 2. Closest room in the directional half-plane (heavily favoring alignment).
 * 3. Optional wrap-around to the farthest room behind on the same axis line.
 *
 * @param {Array<object>} rooms
 * @param {string} currentId
 * @param {'up'|'down'|'left'|'right'} direction
 * @param {{ wrap?: boolean }} [options]
 */
export function findNeighbor(rooms, currentId, direction, { wrap = true } = {}) {
  const current = rooms.find((r) => r.id === currentId);
  if (!current || rooms.length <= 1) return null;

  const axisDelta = (candidate) => {
    const dCol = candidate.col - current.col;
    const dRow = candidate.row - current.row;
    switch (direction) {
      case 'right': return { primary: dCol, secondary: Math.abs(dRow) };
      case 'left': return { primary: -dCol, secondary: Math.abs(dRow) };
      case 'down': return { primary: dRow, secondary: Math.abs(dCol) };
      case 'up': return { primary: -dRow, secondary: Math.abs(dCol) };
      default: return { primary: 0, secondary: 0 };
    }
  };

  const candidates = rooms.filter((r) => r.id !== current.id);

  // 1. Exact same row/col ahead
  const exactAxis = candidates
    .map((room) => ({ room, ...axisDelta(room) }))
    .filter((entry) => entry.primary > 0 && entry.secondary === 0)
    .sort((a, b) => a.primary - b.primary);

  if (exactAxis.length > 0) {
    return exactAxis[0].room;
  }

  // 2. Half-plane fallback for sparse grids
  const halfPlane = candidates
    .map((room) => ({ room, ...axisDelta(room) }))
    .filter((entry) => entry.primary > 0)
    .sort((a, b) => {
      const scoreA = a.primary + a.secondary * 3;
      const scoreB = b.primary + b.secondary * 3;
      if (scoreA !== scoreB) return scoreA - scoreB;
      if (a.secondary !== b.secondary) return a.secondary - b.secondary;
      return (a.room.order ?? 0) - (b.room.order ?? 0);
    });

  if (halfPlane.length > 0) {
    return halfPlane[0].room;
  }

  // 3. Wrap along same axis line if requested
  if (wrap) {
    const sameAxisBehind = candidates
      .map((room) => ({ room, ...axisDelta(room) }))
      .filter((entry) => entry.primary < 0 && entry.secondary === 0)
      .sort((a, b) => a.primary - b.primary); // most negative = farthest behind

    if (sameAxisBehind.length > 0) {
      return sameAxisBehind[0].room;
    }
  }

  return null;
}

/**
 * Step along the linear presentation tour (`delta` is typically -1 or +1).
 * Loops cleanly at ends.
 * @param {Array<object>} rooms
 * @param {string} currentId
 * @param {number} delta
 */
export function getTourNeighbor(rooms, currentId, delta) {
  const ordered = normalizeRooms(rooms);
  if (ordered.length <= 1) return null;

  const idx = ordered.findIndex((r) => r.id === currentId);
  const base = idx === -1 ? 0 : idx;
  const nextIdx = (base + delta + ordered.length) % ordered.length;
  return ordered[nextIdx];
}

/**
 * Compute View Transition directional type from two rooms' coordinates.
 * Dominant axis wins; horizontal breaks ties.
 * @param {object|null} fromRoom
 * @param {object|null} toRoom
 * @returns {'move-right'|'move-left'|'move-down'|'move-up'|'fade'}
 */
export function getMoveDirection(fromRoom, toRoom) {
  if (!fromRoom || !toRoom || fromRoom.id === toRoom.id) return 'fade';
  const dCol = toRoom.col - fromRoom.col;
  const dRow = toRoom.row - fromRoom.row;
  if (dCol === 0 && dRow === 0) return 'fade';

  if (Math.abs(dCol) >= Math.abs(dRow)) {
    return dCol > 0 ? 'move-right' : 'move-left';
  }
  return dRow > 0 ? 'move-down' : 'move-up';
}

/**
 * Find unique empty coordinates orthogonally adjacent to existing rooms.
 * Coordinates may include 0 so users can grow up/left from row/col 1.
 * @param {Array<object>} rooms
 * @returns {Array<{col: number, row: number}>}
 */
export function getAdjacentEmptySlots(rooms) {
  if (!rooms || rooms.length === 0) {
    return [{ col: 1, row: 1 }];
  }

  const occupied = new Set(rooms.map((r) => `${r.col},${r.row}`));
  const seen = new Set();
  const slots = [];
  const offsets = [
    [1, 0],
    [0, 1],
    [-1, 0],
    [0, -1]
  ];

  for (const room of rooms) {
    for (const [dc, dr] of offsets) {
      const col = room.col + dc;
      const row = room.row + dr;
      const key = `${col},${row}`;
      if (!occupied.has(key) && !seen.has(key)) {
        seen.add(key);
        slots.push({ col, row });
      }
    }
  }

  return slots.sort((a, b) => (a.row - b.row) || (a.col - b.col));
}

/**
 * Pick the nearest empty adjacent slot to `anchorRoom`, preferring positive coordinates >= 1.
 * @param {Array<object>} rooms
 * @param {object|null} anchorRoom
 */
export function pickBestEmptySlot(rooms, anchorRoom) {
  const slots = getAdjacentEmptySlots(rooms);
  if (slots.length === 0) return { col: 1, row: 1 };
  if (!anchorRoom) return slots.find((s) => s.col >= 1 && s.row >= 1) ?? slots[0];

  const positive = slots.filter((s) => s.col >= 1 && s.row >= 1);
  const pool = positive.length > 0 ? positive : slots;

  return [...pool].sort((a, b) => {
    const distA = Math.abs(a.col - anchorRoom.col) + Math.abs(a.row - anchorRoom.row);
    const distB = Math.abs(b.col - anchorRoom.col) + Math.abs(b.row - anchorRoom.row);
    if (distA !== distB) return distA - distB;
    return (a.row - b.row) || (a.col - b.col);
  })[0];
}

/**
 * Shift all room coordinates if targetCol/targetRow < 1 so coordinates stay >= 1.
 * @param {Array<object>} rooms
 * @param {number} targetCol
 * @param {number} targetRow
 */
export function shiftCoordinatesIfNeeded(rooms, targetCol, targetRow) {
  const shiftCol = targetCol < 1 ? 1 - targetCol : 0;
  const shiftRow = targetRow < 1 ? 1 - targetRow : 0;

  if (shiftCol === 0 && shiftRow === 0) {
    return { rooms: rooms.map((r) => ({ ...r })), col: targetCol, row: targetRow };
  }

  return {
    rooms: rooms.map((r) => ({
      ...r,
      col: r.col + shiftCol,
      row: r.row + shiftRow
    })),
    col: targetCol + shiftCol,
    row: targetRow + shiftRow
  };
}

/**
 * Generate a unique URL-safe kebab-case room id from a title.
 * @param {string} title
 * @param {Iterable<string>} existingIds
 */
export function slugifyRoomId(title, existingIds = []) {
  const taken = new Set(existingIds);
  const base = String(title || 'room')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'room';

  if (!taken.has(base)) return base;
  let n = 2;
  while (taken.has(`${base}-${n}`)) {
    n += 1;
  }
  return `${base}-${n}`;
}
