import { findNeighbor, getTourNeighbor, normalizeRooms } from '../core/graph.js';
import { escapeHtml, renderMarkdown } from '../core/markdown.js';

const reducedMotionQuery = typeof window !== 'undefined' && window.matchMedia
  ? window.matchMedia('(prefers-reduced-motion: reduce)')
  : { matches: false };

/**
 * Execute a DOM update inside a directional View Transition when supported
 * and motion is permitted, falling back cleanly to a direct update.
 * @param {string} direction
 * @param {() => void} updateFn
 */
export function runDirectionalTransition(direction, updateFn) {
  const canTransition =
    typeof document !== 'undefined' &&
    typeof document.startViewTransition === 'function' &&
    !reducedMotionQuery.matches &&
    direction !== 'none';

  if (!canTransition) {
    updateFn();
    return;
  }

  try {
    const transition = document.startViewTransition({
      update: updateFn,
      types: [direction]
    });
    if (transition?.finished) {
      transition.finished.catch(() => {});
    }
  } catch {
    // Fallback for engines supporting startViewTransition(callback) only
    try {
      document.startViewTransition(updateFn);
    } catch {
      updateFn();
    }
  }
}

/**
 * Render the active room into `#stage-room`.
 */
export function renderStage(container, workspace, { onNavigateRoom, onToggleChecklist, focusHeading = false }) {
  const rooms = workspace.rooms;
  const ordered = normalizeRooms(rooms);
  const room = rooms.find((r) => r.id === workspace.activeRoomId) ?? ordered[0];
  if (!room) return;

  const tourIndex = ordered.findIndex((r) => r.id === room.id);
  const prevTour = getTourNeighbor(rooms, room.id, -1);
  const nextTour = getTourNeighbor(rooms, room.id, +1);

  const neighbors = {
    up: findNeighbor(rooms, room.id, 'up', { wrap: false }),
    down: findNeighbor(rooms, room.id, 'down', { wrap: false }),
    left: findNeighbor(rooms, room.id, 'left', { wrap: false }),
    right: findNeighbor(rooms, room.id, 'right', { wrap: false })
  };

  container.dataset.accent = room.accent || 'indigo';

  const tagsHtml = (room.tags || [])
    .map((t) => `<span class="tag">#${escapeHtml(t)}</span>`)
    .join('');

  const compassButtons = [
    neighbors.left ? `<button class="btn" type="button" data-nav-id="${escapeHtml(neighbors.left.id)}">← ${escapeHtml(neighbors.left.title)}</button>` : '',
    neighbors.up ? `<button class="btn" type="button" data-nav-id="${escapeHtml(neighbors.up.id)}">↑ ${escapeHtml(neighbors.up.title)}</button>` : '',
    neighbors.down ? `<button class="btn" type="button" data-nav-id="${escapeHtml(neighbors.down.id)}">↓ ${escapeHtml(neighbors.down.title)}</button>` : '',
    neighbors.right ? `<button class="btn" type="button" data-nav-id="${escapeHtml(neighbors.right.id)}">→ ${escapeHtml(neighbors.right.title)}</button>` : ''
  ].filter(Boolean).join('');

  container.innerHTML = `
    <article class="room-container">
      <header class="room-header">
        <div class="room-meta-row">
          <span class="coord-pill">Col ${room.col} · Row ${room.row}</span>
          <div class="room-tags">${tagsHtml}</div>
        </div>
        <h1 class="room-title" tabindex="-1">${escapeHtml(room.title)}</h1>
      </header>
      <div class="room-body">${renderMarkdown(room.body)}</div>
      <footer class="room-footer">
        <div class="neighbor-compass" aria-label="Adjacent rooms">${compassButtons}</div>
        <div class="tour-controls" aria-label="Tour sequence">
          ${prevTour && prevTour.id !== room.id ? `<button class="btn" type="button" data-nav-id="${escapeHtml(prevTour.id)}" title="Previous in tour ([)">Prev <kbd>[</kbd></button>` : ''}
          <span class="tour-counter">${tourIndex + 1} / ${ordered.length}</span>
          ${nextTour && nextTour.id !== room.id ? `<button class="btn" type="button" data-nav-id="${escapeHtml(nextTour.id)}" title="Next in tour (])">Next <kbd>]</kbd></button>` : ''}
        </div>
      </footer>
    </article>
  `;

  container.scrollTop = 0;

  container.querySelectorAll('[data-nav-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      onNavigateRoom(btn.dataset.navId, { focusHeading: true });
    });
  });

  container.querySelectorAll('input[type="checkbox"][data-task-index]').forEach((box) => {
    box.addEventListener('change', () => {
      const idx = Number.parseInt(box.dataset.taskIndex, 10);
      if (Number.isInteger(idx)) {
        onToggleChecklist(room.id, idx);
      }
    });
  });

  if (focusHeading) {
    const heading = container.querySelector('.room-title');
    heading?.focus({ preventScroll: true });
  }
}
