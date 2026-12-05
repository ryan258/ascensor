import test from 'node:test';
import assert from 'node:assert/strict';
import { BACKUP_CORRUPT_KEY, STORAGE_KEY, createStore, validateWorkspace } from '../src/core/store.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k)
  };
}

test('store loads starter workspace when empty and persists saves', () => {
  const storage = createMemoryStorage();
  const store = createStore(storage);

  const initial = store.load();
  assert.equal(initial.recovered, false);
  assert.equal(initial.workspace.rooms.length, 7);

  initial.workspace.title = 'My Spatial Deck';
  const saveRes = store.save(initial.workspace);
  assert.equal(saveRes.ok, true);

  const reloaded = store.load();
  assert.equal(reloaded.recovered, false);
  assert.equal(reloaded.workspace.title, 'My Spatial Deck');
});

test('store recovers gracefully from corrupt storage and backs up raw data', () => {
  const storage = createMemoryStorage();
  storage.setItem(STORAGE_KEY, '{not valid json');
  const store = createStore(storage);

  const res = store.load();
  assert.equal(res.recovered, true);
  assert.equal(res.workspace.rooms.length, 7);
  assert.equal(storage.getItem(BACKUP_CORRUPT_KEY), '{not valid json');
});

test('exportJson and importJson round-trip cleanly and reject invalid coordinates', () => {
  const store = createStore(createMemoryStorage());
  const { workspace } = store.load();

  const json = store.exportJson(workspace);
  const imported = store.importJson(json);
  assert.equal(imported.ok, true);
  assert.equal(imported.workspace.rooms.length, workspace.rooms.length);

  const dupCoords = validateWorkspace({
    title: 'Bad',
    rooms: [
      { id: 'a', title: 'A', col: 1, row: 1, body: '' },
      { id: 'b', title: 'B', col: 1, row: 1, body: '' }
    ]
  });
  assert.equal(dupCoords.ok, false);
});

test('exportMarkdown and importMarkdown preserve rooms containing --- rules and code fences', () => {
  const store = createStore(createMemoryStorage());
  const { workspace } = store.load();

  const md = store.exportMarkdown(workspace);
  const imported = store.importMarkdown(md);

  assert.equal(imported.ok, true);
  assert.equal(imported.workspace.rooms.length, workspace.rooms.length);

  const overflowOriginal = workspace.rooms.find((r) => r.id === 'overflow');
  const overflowImported = imported.workspace.rooms.find((r) => r.id === 'overflow');
  assert.equal(overflowImported.body, overflowOriginal.body);
  assert.equal(overflowImported.col, overflowOriginal.col);
  assert.equal(overflowImported.row, overflowOriginal.row);
});
