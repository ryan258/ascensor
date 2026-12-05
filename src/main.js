import { createDefaultWorkspace } from './core/defaults.js';
import {
  findNeighbor,
  getMoveDirection,
  getTourNeighbor,
  normalizeRooms,
  pickBestEmptySlot,
  shiftCoordinatesIfNeeded,
  slugifyRoomId
} from './core/graph.js';
import { escapeHtml, renderMarkdown, toggleChecklistAt } from './core/markdown.js';
import { createStore } from './core/store.js';
import { renderEditor } from './ui/editor.js';
import { renderMinimap } from './ui/minimap.js';
import { renderOverview } from './ui/overview.js';
import { createPaletteController } from './ui/palette.js';
import { renderStage, runDirectionalTransition } from './ui/stage.js';
import { createVoiceController } from './ui/voice.js';

const store = createStore();
const loadResult = store.load();
let workspace = loadResult.workspace;
let viewMode = 'stage'; // 'stage' | 'overview'
let editorOpen = false;
const undoStack = [];

// DOM elements
const appShell = document.getElementById('app-shell');
const titleInput = document.getElementById('workspace-title');
const coordPill = document.getElementById('coord-pill');
const saveStatus = document.getElementById('save-status');
const stageEl = document.getElementById('stage-room');
const overviewEl = document.getElementById('overview-view');
const editorEl = document.getElementById('editor-drawer');
const minimapEl = document.getElementById('minimap');
const srStatus = document.getElementById('sr-status');
const printDoc = document.getElementById('print-document');

const btnOverview = document.getElementById('btn-overview');
const btnEdit = document.getElementById('btn-edit');
const btnVoice = document.getElementById('btn-voice');
const btnPresenter = document.getElementById('btn-presenter');
const btnExitPresenter = document.getElementById('btn-exit-presenter');
const btnPalette = document.getElementById('btn-palette');
const btnTheme = document.getElementById('btn-theme');
const btnHelp = document.getElementById('btn-help');

const backupMenu = document.getElementById('backup-menu');
const importInput = document.getElementById('import-file-input');
const paletteDialog = document.getElementById('palette-dialog');
const paletteInput = document.getElementById('palette-input');
const paletteList = document.getElementById('palette-list');
const helpDialog = document.getElementById('help-dialog');

// Light-dismiss fallback for browsers without <dialog closedby="any">
if (!('closedBy' in HTMLDialogElement.prototype)) {
  const outside = (e, dialog) => {
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  for (const dialog of document.querySelectorAll('dialog[closedby="any"]')) {
    let pressedOutside = false;
    dialog.addEventListener('pointerdown', (e) => {
      pressedOutside = outside(e, dialog);
    });
    dialog.addEventListener('pointerup', (e) => {
      if (pressedOutside && outside(e, dialog)) dialog.close();
    });
  }
}

for (const dialog of [paletteDialog, helpDialog]) {
  dialog.addEventListener('close', () => {
    dialog.returnValue = '';
  });
}

function announce(message) {
  if (srStatus) srStatus.textContent = message;
}

function getActiveRoom() {
  return workspace.rooms.find((r) => r.id === workspace.activeRoomId) ?? workspace.rooms[0];
}

function applyTheme() {
  const theme = workspace.theme || 'system';
  if (theme === 'system') {
    delete document.documentElement.dataset.theme;
  } else {
    document.documentElement.dataset.theme = theme;
  }
  const labels = { system: 'Theme: Auto', light: 'Theme: Light', dark: 'Theme: Dark' };
  btnTheme.textContent = labels[theme] || 'Theme: Auto';
}

function syncUrlHash(roomId) {
  const target = `#${roomId}`;
  if (location.hash !== target) {
    history.replaceState(null, '', target);
  }
}

function persist(statusLabel = 'Saved') {
  const res = store.save(workspace);
  if (res.ok) {
    saveStatus.textContent = statusLabel;
  } else {
    saveStatus.textContent = 'Save error';
  }
}

function pushUndo() {
  undoStack.push(JSON.stringify(workspace));
  if (undoStack.length > 20) undoStack.shift();
}

function syncPrintDocument() {
  const ordered = normalizeRooms(workspace.rooms);
  printDoc.innerHTML = ordered
    .map(
      (r) => `
      <article class="print-room">
        <div class="print-coord">Col ${r.col} · Row ${r.row}</div>
        <h1>${escapeHtml(r.title)}</h1>
        <div>${renderMarkdown(r.body)}</div>
      </article>
    `
    )
    .join('');
}

function syncChrome() {
  const room = getActiveRoom();
  titleInput.value = workspace.title;
  if (room) {
    coordPill.textContent = `C${room.col} · R${room.row}`;
  }
  appShell.dataset.view = viewMode;
  appShell.dataset.presenter = workspace.presenterMode ? 'true' : 'false';
  btnOverview.setAttribute('aria-pressed', viewMode === 'overview' ? 'true' : 'false');
  btnEdit.setAttribute('aria-pressed', editorOpen ? 'true' : 'false');
  btnPresenter.setAttribute('aria-pressed', workspace.presenterMode ? 'true' : 'false');

  stageEl.hidden = viewMode !== 'stage';
  overviewEl.hidden = viewMode !== 'overview';
  editorEl.hidden = !editorOpen;

  applyTheme();
}

function renderAll({ focusHeading = false, transition = 'none', skipEditor = false } = {}) {
  syncChrome();

  const doUpdate = () => {
    renderStage(stageEl, workspace, {
      onNavigateRoom: (id, opts) => navigateToRoom(id, opts),
      onToggleChecklist: handleToggleChecklist,
      focusHeading
    });
  };

  if (viewMode === 'stage') {
    runDirectionalTransition(transition, doUpdate);
  } else {
    doUpdate();
    renderOverview(overviewEl, workspace, {
      onSelectRoom: (id) => {
        viewMode = 'stage';
        navigateToRoom(id, { focusHeading: true, transition: 'fade' });
      },
      onCreateAt: (col, row) => createRoomAt(col, row),
      onClose: () => toggleOverview(false)
    });
  }

  renderMinimap(minimapEl, workspace, {
    onSelectRoom: (id, opts) => {
      if (viewMode === 'overview') viewMode = 'stage';
      navigateToRoom(id, opts);
    }
  });

  if (editorOpen && !skipEditor) {
    renderEditorDrawer();
  }

  syncPrintDocument();
}

function renderEditorDrawer() {
  renderEditor(editorEl, workspace, {
    canUndo: undoStack.length > 0,
    onPatchRoom: (roomId, patch) => {
      pushUndo();
      workspace.rooms = workspace.rooms.map((r) =>
        r.id === roomId ? { ...r, ...patch, updatedAt: new Date().toISOString() } : r
      );
      persist('Saved');
      // Avoid re-rendering editor inputs mid-typing unless coordinates changed
      const coordChanged = patch.col !== undefined || patch.row !== undefined;
      renderAll({ skipEditor: !coordChanged });
    },
    onUndo: () => {
      if (undoStack.length === 0) return;
      const prev = JSON.parse(undoStack.pop());
      workspace = prev;
      persist('Undid change');
      renderAll();
    },
    onDeleteRoom: (roomId) => {
      if (workspace.rooms.length <= 1) return;
      pushUndo();
      const ordered = normalizeRooms(workspace.rooms);
      const remaining = ordered.filter((r) => r.id !== roomId);
      workspace.rooms = remaining;
      if (workspace.activeRoomId === roomId) {
        workspace.activeRoomId = remaining[0].id;
        syncUrlHash(workspace.activeRoomId);
      }
      persist('Room deleted');
      renderAll({ focusHeading: true });
      announce('Room deleted.');
    },
    onClose: () => toggleEditor(false)
  });
}

function navigateToRoom(targetId, { focusHeading = false, transition = null } = {}) {
  const fromRoom = getActiveRoom();
  const toRoom = workspace.rooms.find((r) => r.id === targetId);
  if (!toRoom) return;

  if (fromRoom && fromRoom.id === toRoom.id && viewMode === 'stage') {
    return;
  }

  const direction = transition ?? getMoveDirection(fromRoom, toRoom);
  workspace.activeRoomId = toRoom.id;
  syncUrlHash(toRoom.id);
  persist();
  renderAll({ focusHeading, transition: direction });
  announce(`Entered ${toRoom.title}, Column ${toRoom.col} Row ${toRoom.row}`);
}

function handleToggleChecklist(roomId, taskIndex) {
  const target = workspace.rooms.find((r) => r.id === roomId);
  if (!target) return;
  pushUndo();
  const nextBody = toggleChecklistAt(target.body, taskIndex);
  workspace.rooms = workspace.rooms.map((r) =>
    r.id === roomId ? { ...r, body: nextBody, updatedAt: new Date().toISOString() } : r
  );
  persist('Checklist updated');
  renderAll();
}

function createRoomAt(col, row) {
  pushUndo();
  const shifted = shiftCoordinatesIfNeeded(workspace.rooms, col, row);
  workspace.rooms = shifted.rooms;

  const newTitle = `Room ${workspace.rooms.length + 1}`;
  const id = slugifyRoomId(newTitle, workspace.rooms.map((r) => r.id));
  const maxOrder = workspace.rooms.reduce((m, r) => Math.max(m, r.order ?? 0), -1);

  const newRoom = {
    id,
    title: newTitle,
    col: shifted.col,
    row: shifted.row,
    order: maxOrder + 1,
    tags: [],
    accent: 'indigo',
    updatedAt: new Date().toISOString(),
    body: `New spatial room at **Col ${shifted.col} · Row ${shifted.row}**.\n\nPress \`e\` to edit or \`v\` to dictate.`
  };

  workspace.rooms = [...workspace.rooms, newRoom];
  workspace.activeRoomId = newRoom.id;
  viewMode = 'stage';
  editorOpen = true;
  syncUrlHash(newRoom.id);
  persist('Created room');
  renderAll({ transition: 'fade' });
  announce(`Created ${newRoom.title} at Column ${newRoom.col} Row ${newRoom.row}`);
}

function createQuickNewRoom() {
  const slot = pickBestEmptySlot(workspace.rooms, getActiveRoom());
  createRoomAt(slot.col, slot.row);
}

function toggleOverview(force) {
  const next = typeof force === 'boolean' ? force : viewMode !== 'overview';
  viewMode = next ? 'overview' : 'stage';
  if (next) editorOpen = false;
  renderAll({ focusHeading: !next });
  announce(next ? 'Building overview opened' : 'Returned to active room');
}

function toggleEditor(force) {
  const next = typeof force === 'boolean' ? force : !editorOpen;
  editorOpen = next;
  if (next) {
    viewMode = 'stage';
    workspace.presenterMode = false;
  }
  renderAll();
}

function togglePresenter(force) {
  const next = typeof force === 'boolean' ? force : !workspace.presenterMode;
  workspace.presenterMode = next;
  if (next) editorOpen = false;
  persist();
  renderAll();
  announce(next ? 'Presenter mode enabled' : 'Presenter mode exited');
}

function cycleTheme() {
  const order = ['system', 'light', 'dark'];
  const idx = order.indexOf(workspace.theme || 'system');
  workspace.theme = order[(idx + 1) % order.length];
  persist();
  applyTheme();
  announce(`Theme set to ${workspace.theme}`);
}

function downloadTextFile(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function closeBackupPopover() {
  try {
    if (backupMenu.matches(':popover-open')) {
      backupMenu.hidePopover();
    }
  } catch {
    // Ignore if popover API unsupported
  }
}

function exportMd() {
  closeBackupPopover();
  const slug = slugifyRoomId(workspace.title || 'ascensor', []);
  downloadTextFile(`${slug}.md`, store.exportMarkdown(workspace), 'text/markdown;charset=utf-8');
  saveStatus.textContent = 'Exported .md';
}

function exportJson() {
  closeBackupPopover();
  const slug = slugifyRoomId(workspace.title || 'ascensor', []);
  downloadTextFile(`${slug}.json`, store.exportJson(workspace), 'application/json;charset=utf-8');
  saveStatus.textContent = 'Exported .json';
}

function triggerImport() {
  closeBackupPopover();
  importInput.value = '';
  importInput.click();
}

importInput.addEventListener('change', async () => {
  const file = importInput.files?.[0];
  if (!file) return;
  const text = await file.text();
  const isJson = file.name.toLowerCase().endsWith('.json');
  const res = isJson ? store.importJson(text) : store.importMarkdown(text);

  if (!res.ok) {
    saveStatus.textContent = 'Import failed';
    announce(`Import failed: ${res.error}`);
    alert(`Import failed: ${res.error}`);
    return;
  }

  pushUndo();
  workspace = res.workspace;
  viewMode = 'stage';
  syncUrlHash(workspace.activeRoomId);
  persist('Imported');
  renderAll({ focusHeading: true, transition: 'fade' });
  announce(`Imported ${workspace.rooms.length} rooms`);
});

function resetStarter() {
  closeBackupPopover();
  if (!confirm('Reset workspace to the default 7-room Ascensor starter building?')) return;
  pushUndo();
  workspace = createDefaultWorkspace();
  viewMode = 'stage';
  editorOpen = false;
  syncUrlHash(workspace.activeRoomId);
  persist('Reset to starter');
  renderAll({ focusHeading: true, transition: 'fade' });
}

// Voice dictation controller
const voice = createVoiceController({
  button: btnVoice,
  onTranscript: (text) => {
    const room = getActiveRoom();
    if (!room) return;
    pushUndo();
    const sep = room.body.trim() ? '\n\n' : '';
    const nextBody = `${room.body.trimEnd()}${sep}${text}`;
    workspace.rooms = workspace.rooms.map((r) =>
      r.id === room.id ? { ...r, body: nextBody, updatedAt: new Date().toISOString() } : r
    );
    persist('Dictated note saved');
    renderAll();
  },
  onStateChange: (listening) => {
    announce(listening ? 'Voice dictation started' : 'Voice dictation stopped');
  }
});

// Command Palette controller
const palette = createPaletteController({
  dialog: paletteDialog,
  input: paletteInput,
  list: paletteList,
  getWorkspace: () => workspace,
  onSelectRoom: (id) => {
    viewMode = 'stage';
    navigateToRoom(id, { focusHeading: true });
  },
  commands: [
    { id: 'overview', label: 'Toggle Building Overview', alias: 'o overview', run: () => toggleOverview() },
    { id: 'new', label: 'Create New Room', alias: 'n new', run: () => createQuickNewRoom() },
    { id: 'edit', label: 'Toggle Room Editor', alias: 'e edit', run: () => toggleEditor() },
    { id: 'present', label: 'Toggle Presenter Mode', alias: 'p present', run: () => togglePresenter() },
    { id: 'voice', label: 'Toggle Voice Dictation', alias: 'v voice', run: () => voice.toggle() },
    { id: 'theme', label: 'Cycle Color Theme', alias: 't theme', run: () => cycleTheme() },
    { id: 'export-md', label: 'Export Markdown (.md)', alias: 'exm export md', run: () => exportMd() },
    { id: 'export-json', label: 'Export JSON (.json)', alias: 'exj export json', run: () => exportJson() },
    { id: 'import', label: 'Import .md or .json…', alias: 'imp import', run: () => triggerImport() },
    { id: 'print', label: 'Print / Save PDF Handout', alias: 'print pdf', run: () => { closeBackupPopover(); window.print(); } },
    { id: 'reset', label: 'Reset Starter Building', alias: 'reset', run: () => resetStarter() },
    { id: 'help', label: 'Keyboard Shortcuts', alias: '? help', run: () => helpDialog.showModal() }
  ]
});

// Topbar & Popover events
titleInput.addEventListener('input', () => {
  workspace.title = titleInput.value.trim() || 'Ascensor 2026';
  persist();
});

btnOverview.addEventListener('click', () => toggleOverview());
btnEdit.addEventListener('click', () => toggleEditor());
btnVoice.addEventListener('click', () => voice.toggle());
btnPresenter.addEventListener('click', () => togglePresenter());
btnExitPresenter.addEventListener('click', () => togglePresenter(false));
btnPalette.addEventListener('click', () => palette.open());
btnTheme.addEventListener('click', () => cycleTheme());
btnHelp.addEventListener('click', () => helpDialog.showModal());

document.getElementById('act-export-md').addEventListener('click', exportMd);
document.getElementById('act-export-json').addEventListener('click', exportJson);
document.getElementById('act-import').addEventListener('click', triggerImport);
document.getElementById('act-print').addEventListener('click', () => {
  closeBackupPopover();
  window.print();
});
document.getElementById('act-reset').addEventListener('click', resetStarter);

function isTypingTarget(target) {
  if (!target || !(target instanceof Element)) return false;
  if (target.closest('input, textarea, select, [contenteditable="true"], [contenteditable=""]')) {
    return true;
  }
  return false;
}

document.addEventListener('keydown', (e) => {
  // Always allow Cmd/Ctrl+K to toggle Command Palette
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    if (paletteDialog.open) {
      palette.close();
    } else {
      if (helpDialog.open) helpDialog.close();
      palette.open();
    }
    return;
  }

  // Do not hijack shortcuts while a modal dialog is open
  if (paletteDialog.open || helpDialog.open) return;

  // Escape exits editor -> overview -> presenter
  if (e.key === 'Escape') {
    if (editorOpen) {
      e.preventDefault();
      toggleEditor(false);
    } else if (viewMode === 'overview') {
      e.preventDefault();
      toggleOverview(false);
    } else if (workspace.presenterMode) {
      e.preventDefault();
      togglePresenter(false);
    }
    return;
  }

  // Never intercept typing inside inputs/editors
  if (isTypingTarget(e.target)) return;
  if (e.metaKey || e.ctrlKey || e.altKey) return;

  const dirMap = {
    ArrowUp: 'up',
    k: 'up',
    ArrowDown: 'down',
    j: 'down',
    ArrowLeft: 'left',
    h: 'left',
    ArrowRight: 'right',
    l: 'right'
  };

  if (dirMap[e.key] && viewMode === 'stage') {
    const next = findNeighbor(workspace.rooms, workspace.activeRoomId, dirMap[e.key]);
    if (next) {
      e.preventDefault();
      navigateToRoom(next.id, { focusHeading: true });
    }
    return;
  }

  switch (e.key) {
    case '[': {
      e.preventDefault();
      const prev = getTourNeighbor(workspace.rooms, workspace.activeRoomId, -1);
      if (prev) {
        if (viewMode === 'overview') viewMode = 'stage';
        navigateToRoom(prev.id, { focusHeading: true });
      }
      break;
    }
    case ']': {
      e.preventDefault();
      const next = getTourNeighbor(workspace.rooms, workspace.activeRoomId, +1);
      if (next) {
        if (viewMode === 'overview') viewMode = 'stage';
        navigateToRoom(next.id, { focusHeading: true });
      }
      break;
    }
    case 'o':
      e.preventDefault();
      toggleOverview();
      break;
    case 'e':
      e.preventDefault();
      toggleEditor();
      break;
    case 'n':
      e.preventDefault();
      createQuickNewRoom();
      break;
    case 'p':
      e.preventDefault();
      togglePresenter();
      break;
    case 'v':
      e.preventDefault();
      voice.toggle();
      break;
    case 't':
      e.preventDefault();
      cycleTheme();
      break;
    case '/':
      e.preventDefault();
      palette.open();
      break;
    case '?':
      e.preventDefault();
      helpDialog.showModal();
      break;
    default:
      break;
  }
});

// Hash routing & reload resume
function resolveInitialHash() {
  const slug = decodeURIComponent(location.hash.replace(/^#/, ''));
  if (slug && workspace.rooms.some((r) => r.id === slug)) {
    workspace.activeRoomId = slug;
  } else {
    syncUrlHash(getActiveRoom()?.id || 'lobby');
  }
}

window.addEventListener('hashchange', () => {
  const slug = decodeURIComponent(location.hash.replace(/^#/, ''));
  if (slug && workspace.rooms.some((r) => r.id === slug) && slug !== workspace.activeRoomId) {
    viewMode = 'stage';
    navigateToRoom(slug, { focusHeading: true });
  }
});

resolveInitialHash();
persist(loadResult.recovered ? 'Recovered defaults' : 'Saved');
renderAll();
