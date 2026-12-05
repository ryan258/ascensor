import { normalizeRooms } from '../core/graph.js';
import { escapeHtml } from '../core/markdown.js';

/**
 * Native <dialog> Command Palette supporting fuzzy room search + short command aliases.
 */
export function createPaletteController({ dialog, input, list, getWorkspace, commands, onSelectRoom }) {
  let selectedIndex = 0;
  let currentEntries = [];

  function buildEntries(query) {
    const q = String(query ?? '').trim().toLowerCase();
    const ws = getWorkspace();
    const rooms = normalizeRooms(ws.rooms);

    const cmdEntries = commands.map((cmd) => ({
      kind: 'command',
      id: cmd.id,
      label: cmd.label,
      meta: cmd.alias,
      searchText: `${cmd.label} ${cmd.alias}`.toLowerCase(),
      run: cmd.run
    }));

    const roomEntries = rooms.map((r) => ({
      kind: 'room',
      id: r.id,
      label: r.title,
      meta: `C${r.col}·R${r.row} ${(r.tags || []).map((t) => `#${t}`).join(' ')}`.trim(),
      searchText: `${r.title} ${r.id} ${(r.tags || []).join(' ')} c${r.col}r${r.row}`.toLowerCase(),
      run: () => onSelectRoom(r.id)
    }));

    const all = [...cmdEntries, ...roomEntries];
    if (!q) return all;

    // Exact alias match first, then substring matches
    const exactAlias = all.filter((e) => e.kind === 'command' && e.meta.toLowerCase().split(/\s+/).includes(q));
    const others = all.filter((e) => !exactAlias.includes(e) && e.searchText.includes(q));
    return [...exactAlias, ...others];
  }

  function renderList() {
    currentEntries = buildEntries(input.value);
    if (selectedIndex >= currentEntries.length) {
      selectedIndex = 0;
    }

    if (currentEntries.length === 0) {
      list.innerHTML = `<li class="palette-item"><span class="palette-item-meta" style="padding:0.5rem;">No matching rooms or commands.</span></li>`;
      return;
    }

    list.innerHTML = currentEntries
      .map(
        (entry, idx) => `
          <li class="palette-item">
            <button type="button" role="option" data-idx="${idx}" aria-selected="${idx === selectedIndex ? 'true' : 'false'}">
              <span>${entry.kind === 'command' ? '⌘ ' : ''}${escapeHtml(entry.label)}</span>
              <span class="palette-item-meta">${escapeHtml(entry.meta)}</span>
            </button>
          </li>
        `
      )
      .join('');

    list.querySelectorAll('button[data-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number.parseInt(btn.dataset.idx, 10);
        executeAt(idx);
      });
    });
  }

  function executeAt(idx) {
    const entry = currentEntries[idx];
    if (!entry) return;
    dialog.close();
    entry.run();
  }

  input.addEventListener('input', () => {
    selectedIndex = 0;
    renderList();
  });

  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (currentEntries.length > 0) {
        selectedIndex = (selectedIndex + 1) % currentEntries.length;
        renderList();
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (currentEntries.length > 0) {
        selectedIndex = (selectedIndex - 1 + currentEntries.length) % currentEntries.length;
        renderList();
      }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      executeAt(selectedIndex);
    }
  });

  return {
    open() {
      input.value = '';
      selectedIndex = 0;
      renderList();
      dialog.showModal();
      input.focus();
    },
    close() {
      if (dialog.open) dialog.close();
    }
  };
}
