import { getAdjacentEmptySlots, getGridBounds } from '../core/graph.js';
import { escapeHtml } from '../core/markdown.js';

function summarizeBody(body) {
  return String(body ?? '')
    .replace(/```[\s\S]*?```/g, '')
    .replace(/^#+\s+/gm, '')
    .replace(/[*_`>#\[\]]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 140);
}

/**
 * Render the interactive 2D Building Overview grid with occupied cards and `+` adjacent empty slots.
 */
export function renderOverview(container, workspace, { onSelectRoom, onCreateAt, onClose }) {
  const rooms = workspace.rooms;
  const bounds = getGridBounds(rooms);
  const emptySlots = getAdjacentEmptySlots(rooms);

  let minCol = bounds.minCol;
  let maxCol = bounds.maxCol;
  let minRow = bounds.minRow;
  let maxRow = bounds.maxRow;

  for (const slot of emptySlots) {
    if (slot.col < minCol) minCol = slot.col;
    if (slot.col > maxCol) maxCol = slot.col;
    if (slot.row < minRow) minRow = slot.row;
    if (slot.row > maxRow) maxRow = slot.row;
  }

  const totalCols = maxCol - minCol + 1;

  const cells = [];

  for (const room of rooms) {
    const gridCol = room.col - minCol + 1;
    const gridRow = room.row - minRow + 1;
    const isCurrent = room.id === workspace.activeRoomId;
    const excerpt = summarizeBody(room.body);

    cells.push(`
      <div class="overview-cell" style="grid-column:${gridCol};grid-row:${gridRow};" data-accent="${escapeHtml(room.accent || 'indigo')}">
        <button class="overview-card" type="button" data-room-id="${escapeHtml(room.id)}" ${isCurrent ? 'aria-current="location"' : ''}>
          <div class="overview-card-top">
            <span class="coord-pill">C${room.col} · R${room.row}</span>
            ${isCurrent ? '<span class="tag">Here</span>' : ''}
          </div>
          <h3 class="overview-card-title">${escapeHtml(room.title)}</h3>
          <p class="overview-card-excerpt">${escapeHtml(excerpt || 'Empty room')}</p>
        </button>
      </div>
    `);
  }

  for (const slot of emptySlots) {
    const gridCol = slot.col - minCol + 1;
    const gridRow = slot.row - minRow + 1;
    cells.push(`
      <div class="overview-cell" style="grid-column:${gridCol};grid-row:${gridRow};">
        <button class="overview-slot-btn" type="button" data-new-col="${slot.col}" data-new-row="${slot.row}" aria-label="Create room at column ${slot.col}, row ${slot.row}">
          <span aria-hidden="true" style="font-size:1.35rem;line-height:1;">+</span>
          <span class="coord-pill">C${slot.col} · R${slot.row}</span>
        </button>
      </div>
    `);
  }

  container.innerHTML = `
    <div class="overview-header">
      <h2>Building Overview — ${rooms.length} room${rooms.length === 1 ? '' : 's'}</h2>
      <button class="btn" type="button" data-close-overview>Back to Room <kbd>Esc</kbd></button>
    </div>
    <div class="overview-grid" style="--grid-cols:${totalCols};">
      ${cells.join('')}
    </div>
  `;

  container.querySelector('[data-close-overview]')?.addEventListener('click', onClose);

  container.querySelectorAll('[data-room-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      onSelectRoom(btn.dataset.roomId);
    });
  });

  container.querySelectorAll('[data-new-col]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const col = Number.parseInt(btn.dataset.newCol, 10);
      const row = Number.parseInt(btn.dataset.newRow, 10);
      onCreateAt(col, row);
    });
  });
}
