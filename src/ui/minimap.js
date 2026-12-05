import { getGridBounds } from '../core/graph.js';
import { escapeHtml } from '../core/markdown.js';

/**
 * Render the fixed bottom-right 2D spatial minimap `<nav>`.
 */
export function renderMinimap(container, workspace, { onSelectRoom }) {
  const rooms = workspace.rooms;
  const bounds = getGridBounds(rooms);
  const activeRoom = rooms.find((r) => r.id === workspace.activeRoomId) ?? rooms[0];

  const buttonsHtml = rooms
    .map((room) => {
      const col = room.col - bounds.minCol + 1;
      const row = room.row - bounds.minRow + 1;
      const isCurrent = room.id === workspace.activeRoomId;
      return `
        <button
          class="minimap-btn"
          type="button"
          data-accent="${escapeHtml(room.accent || 'indigo')}"
          data-minimap-id="${escapeHtml(room.id)}"
          data-room-title="${escapeHtml(room.title)}"
          style="grid-column:${col};grid-row:${row};"
          aria-label="${escapeHtml(room.title)} (Column ${room.col}, Row ${room.row})"
          ${isCurrent ? 'aria-current="location"' : ''}
          title="${escapeHtml(room.title)} (C${room.col}·R${room.row})"
        ></button>
      `;
    })
    .join('');

  container.innerHTML = `
    <div id="minimap-label" class="minimap-label">${escapeHtml(activeRoom ? activeRoom.title : '')}</div>
    <div class="minimap-grid" style="--map-cols:${bounds.cols};">
      ${buttonsHtml}
    </div>
  `;

  const labelEl = container.querySelector('#minimap-label');
  const defaultTitle = activeRoom ? activeRoom.title : '';

  container.querySelectorAll('[data-minimap-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      onSelectRoom(btn.dataset.minimapId, { focusHeading: true });
    });
    const showLabel = () => {
      if (labelEl) labelEl.textContent = btn.dataset.roomTitle || defaultTitle;
    };
    const resetLabel = () => {
      if (labelEl) labelEl.textContent = defaultTitle;
    };
    btn.addEventListener('mouseenter', showLabel);
    btn.addEventListener('focus', showLabel);
    btn.addEventListener('mouseleave', resetLabel);
    btn.addEventListener('blur', resetLabel);
  });
}
