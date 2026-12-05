import { findRoomAt } from '../core/graph.js';
import { escapeHtml } from '../core/markdown.js';

const ACCENTS = ['indigo', 'teal', 'amber', 'rose', 'slate'];

/**
 * Render and manage the inline Markdown room editor drawer.
 */
export function renderEditor(container, workspace, { canUndo, onPatchRoom, onUndo, onDeleteRoom, onClose }) {
  const room = workspace.rooms.find((r) => r.id === workspace.activeRoomId) ?? workspace.rooms[0];
  if (!room) return;

  const accentOptions = ACCENTS.map(
    (acc) => `<option value="${acc}"${room.accent === acc ? ' selected' : ''}>${acc}</option>`
  ).join('');

  container.innerHTML = `
    <div class="editor-header">
      <h2>Edit Room</h2>
      <div style="display:flex;gap:0.4rem;">
        <button id="ed-undo" class="btn" type="button" ${canUndo ? '' : 'disabled'}>Undo</button>
        <button id="ed-close" class="btn" type="button">Done <kbd>Esc</kbd></button>
      </div>
    </div>
    <form class="editor-form" id="editor-form">
      <div class="field">
        <label for="ed-title">Title</label>
        <input id="ed-title" type="text" value="${escapeHtml(room.title)}" required>
      </div>

      <div class="field-row">
        <div class="field">
          <label for="ed-col">Column</label>
          <input id="ed-col" type="number" min="1" step="1" value="${room.col}">
        </div>
        <div class="field">
          <label for="ed-row">Row</label>
          <input id="ed-row" type="number" min="1" step="1" value="${room.row}">
        </div>
        <div class="field">
          <label for="ed-accent">Accent</label>
          <select id="ed-accent">${accentOptions}</select>
        </div>
      </div>

      <p id="ed-coord-error" class="editor-error" hidden></p>

      <div class="field">
        <label for="ed-tags">Tags (comma-separated)</label>
        <input id="ed-tags" type="text" value="${escapeHtml((room.tags || []).join(', '))}" placeholder="notes, ideas, draft">
      </div>

      <div class="field">
        <label for="ed-body">Markdown Content</label>
        <textarea id="ed-body" spellcheck="true">${escapeHtml(room.body || '')}</textarea>
      </div>
    </form>
    <div class="editor-footer">
      <button id="ed-delete" class="btn btn-danger" type="button" ${workspace.rooms.length <= 1 ? 'disabled' : ''}>Delete Room</button>
      <span class="save-status">Autosaves locally</span>
    </div>
  `;

  const titleInput = container.querySelector('#ed-title');
  const colInput = container.querySelector('#ed-col');
  const rowInput = container.querySelector('#ed-row');
  const accentSelect = container.querySelector('#ed-accent');
  const tagsInput = container.querySelector('#ed-tags');
  const bodyInput = container.querySelector('#ed-body');
  const coordError = container.querySelector('#ed-coord-error');

  titleInput.focus();

  const applyMeta = () => {
    const nextTitle = titleInput.value.trim() || 'Untitled Room';
    const nextTags = tagsInput.value.split(',').map((t) => t.trim()).filter(Boolean);
    onPatchRoom(room.id, {
      title: nextTitle,
      accent: accentSelect.value,
      tags: nextTags,
      body: bodyInput.value
    });
  };

  const applyCoords = () => {
    const col = Number.parseInt(colInput.value, 10);
    const row = Number.parseInt(rowInput.value, 10);
    if (!Number.isInteger(col) || !Number.isInteger(row) || col < 1 || row < 1) {
      coordError.textContent = 'Coordinates must be integers >= 1.';
      coordError.hidden = false;
      return;
    }
    const occupant = findRoomAt(workspace.rooms, col, row);
    if (occupant && occupant.id !== room.id) {
      coordError.textContent = `C${col} · R${row} is occupied by "${occupant.title}".`;
      coordError.hidden = false;
      return;
    }
    coordError.hidden = true;
    onPatchRoom(room.id, { col, row });
  };

  titleInput.addEventListener('input', applyMeta);
  tagsInput.addEventListener('input', applyMeta);
  accentSelect.addEventListener('change', applyMeta);
  bodyInput.addEventListener('input', applyMeta);
  colInput.addEventListener('change', applyCoords);
  rowInput.addEventListener('change', applyCoords);

  container.querySelector('#ed-undo')?.addEventListener('click', onUndo);
  container.querySelector('#ed-close')?.addEventListener('click', onClose);
  container.querySelector('#ed-delete')?.addEventListener('click', () => onDeleteRoom(room.id));
}
