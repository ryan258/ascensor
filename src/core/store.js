import { createDefaultWorkspace } from './defaults.js';
import { normalizeRooms } from './graph.js';

export const STORAGE_KEY = 'ascensor.workspace.v1';
export const BACKUP_CORRUPT_KEY = 'ascensor.workspace.corrupt_backup';

const VALID_THEMES = new Set(['system', 'light', 'dark']);
const VALID_ACCENTS = new Set(['indigo', 'teal', 'amber', 'rose', 'slate']);

function getMemoryFallbackStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k)
  };
}

function resolveDefaultStorage() {
  try {
    if (typeof globalThis !== 'undefined' && globalThis.localStorage) {
      return globalThis.localStorage;
    }
  } catch {
    // Ignore storage access errors in restricted contexts
  }
  return getMemoryFallbackStorage();
}

/**
 * Validate and normalize a parsed workspace object.
 * @param {unknown} raw
 */
export function validateWorkspace(raw) {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Workspace must be an object.' };
  }
  if (!Array.isArray(raw.rooms) || raw.rooms.length === 0) {
    return { ok: false, error: 'Workspace must include at least one room.' };
  }

  const seenIds = new Set();
  const seenCoords = new Set();
  const rooms = [];

  for (let i = 0; i < raw.rooms.length; i += 1) {
    const r = raw.rooms[i];
    if (!r || typeof r !== 'object') {
      return { ok: false, error: `Room at index ${i} is invalid.` };
    }
    const id = typeof r.id === 'string' && r.id.trim() ? r.id.trim() : '';
    const title = typeof r.title === 'string' && r.title.trim() ? r.title.trim() : '';
    const col = Number.isInteger(r.col) ? r.col : Number.parseInt(r.col, 10);
    const row = Number.isInteger(r.row) ? r.row : Number.parseInt(r.row, 10);

    if (!id || !title) {
      return { ok: false, error: `Room at index ${i} requires id and title.` };
    }
    if (!Number.isInteger(col) || !Number.isInteger(row) || col < 1 || row < 1) {
      return { ok: false, error: `Room "${title}" must have integer coordinates >= 1.` };
    }
    if (seenIds.has(id)) {
      return { ok: false, error: `Duplicate room id "${id}".` };
    }
    const coordKey = `${col},${row}`;
    if (seenCoords.has(coordKey)) {
      return { ok: false, error: `Duplicate room coordinate (${col}, ${row}).` };
    }

    seenIds.add(id);
    seenCoords.add(coordKey);

    rooms.push({
      id,
      title,
      col,
      row,
      order: Number.isFinite(r.order) ? r.order : i,
      tags: Array.isArray(r.tags) ? r.tags.map((t) => String(t).trim()).filter(Boolean) : [],
      accent: VALID_ACCENTS.has(r.accent) ? r.accent : 'indigo',
      body: typeof r.body === 'string' ? r.body : '',
      updatedAt: typeof r.updatedAt === 'string' ? r.updatedAt : new Date().toISOString()
    });
  }

  const activeRoomId = seenIds.has(raw.activeRoomId) ? raw.activeRoomId : rooms[0].id;
  const theme = VALID_THEMES.has(raw.theme) ? raw.theme : 'system';

  return {
    ok: true,
    workspace: {
      version: 1,
      title: typeof raw.title === 'string' && raw.title.trim() ? raw.title.trim() : 'Ascensor 2026',
      activeRoomId,
      theme,
      presenterMode: Boolean(raw.presenterMode),
      rooms: normalizeRooms(rooms)
    }
  };
}

/**
 * Create a persistence store backed by localStorage (or an injected mock storage).
 * @param {Storage} [storage]
 */
export function createStore(storage = resolveDefaultStorage()) {
  function load() {
    let rawText = null;
    try {
      rawText = storage.getItem(STORAGE_KEY);
    } catch {
      return { workspace: createDefaultWorkspace(), recovered: false };
    }

    if (!rawText) {
      return { workspace: createDefaultWorkspace(), recovered: false };
    }

    try {
      const parsed = JSON.parse(rawText);
      const result = validateWorkspace(parsed);
      if (result.ok) {
        return { workspace: result.workspace, recovered: false };
      }
      try {
        storage.setItem(BACKUP_CORRUPT_KEY, rawText);
      } catch {
        // Ignore backup failure
      }
      return { workspace: createDefaultWorkspace(), recovered: true, error: result.error };
    } catch (err) {
      try {
        storage.setItem(BACKUP_CORRUPT_KEY, rawText);
      } catch {
        // Ignore backup failure
      }
      return { workspace: createDefaultWorkspace(), recovered: true, error: err.message };
    }
  }

  function save(workspace) {
    try {
      const serialized = JSON.stringify(workspace);
      storage.setItem(STORAGE_KEY, serialized);
      return { ok: true, savedAt: new Date().toISOString() };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  }

  function exportJson(workspace) {
    return JSON.stringify(workspace, null, 2);
  }

  function importJson(jsonText) {
    try {
      const parsed = JSON.parse(String(jsonText ?? ''));
      return validateWorkspace(parsed);
    } catch (err) {
      return { ok: false, error: `Invalid JSON: ${err.message}` };
    }
  }

  function exportMarkdown(workspace) {
    const headerMeta = JSON.stringify({
      version: workspace.version ?? 1,
      title: workspace.title,
      activeRoomId: workspace.activeRoomId,
      theme: workspace.theme ?? 'system'
    });
    const ordered = normalizeRooms(workspace.rooms);
    const sections = ordered.map((room) => {
      const meta = JSON.stringify({
        id: room.id,
        title: room.title,
        col: room.col,
        row: room.row,
        order: room.order,
        tags: room.tags,
        accent: room.accent
      });
      return `<!-- ascensor:room ${meta} -->\n${room.body ?? ''}`.trimEnd();
    });

    return `<!-- ascensor:workspace ${headerMeta} -->\n\n${sections.join('\n\n')}\n`;
  }

  function importMarkdown(mdText) {
    const text = String(mdText ?? '').replace(/\r\n?/g, '\n');
    const wsMatch = text.match(/<!--\s*ascensor:workspace\s+(\{[^\n]*\})\s*-->/);
    let wsMeta = { version: 1, title: 'Ascensor 2026', activeRoomId: null, theme: 'system' };

    if (wsMatch) {
      try {
        wsMeta = { ...wsMeta, ...JSON.parse(wsMatch[1]) };
      } catch {
        return { ok: false, error: 'Malformed ascensor:workspace metadata header.' };
      }
    }

    const roomHeaderRe = /^<!--\s*ascensor:room\s+(\{[^\n]*\})\s*-->$/gm;
    const matches = [...text.matchAll(roomHeaderRe)];
    if (matches.length === 0) {
      return { ok: false, error: 'No ascensor:room sections found in Markdown file.' };
    }

    const rooms = [];
    for (let i = 0; i < matches.length; i += 1) {
      const current = matches[i];
      let meta;
      try {
        meta = JSON.parse(current[1]);
      } catch {
        return { ok: false, error: `Malformed ascensor:room metadata at section ${i + 1}.` };
      }

      const bodyStart = current.index + current[0].length;
      const bodyEnd = i + 1 < matches.length ? matches[i + 1].index : text.length;
      const body = text.slice(bodyStart, bodyEnd).replace(/^\n+/, '').replace(/\n+$/, '');

      rooms.push({
        id: meta.id,
        title: meta.title,
        col: meta.col,
        row: meta.row,
        order: meta.order ?? i,
        tags: meta.tags ?? [],
        accent: meta.accent ?? 'indigo',
        body,
        updatedAt: new Date().toISOString()
      });
    }

    return validateWorkspace({
      ...wsMeta,
      rooms
    });
  }

  return {
    load,
    save,
    exportJson,
    importJson,
    exportMarkdown,
    importMarkdown
  };
}
