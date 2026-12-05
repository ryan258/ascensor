# Ascensor 2026

A local-first, zero-dependency **2D spatial presentation and workspace tool**—reimagining the 2011 [Ascensor](legacy/index.html) elevator plugin with modern web platform APIs.

Instead of jQuery pixel math and `scrollTo`, Ascensor 2026 combines a pure 2D coordinate graph, **View Transitions** directional elevator slides, **CSS Grid + Container Queries** for a live bird's-eye Building Overview, inline **Markdown** editing with autosave, optional **voice dictation**, and lossless **Markdown / JSON** backup.

## Quick Start

Requires Python 3 (for local serving) and Node.js 22+ (optional, for running unit tests). Zero `npm install` needed.

```sh
./scripts/serve.sh
```

Then open `http://127.0.0.1:4173/`.

- Original 2011 Ascensor v1.3 archive: `http://127.0.0.1:4173/legacy/` (files preserved in `legacy/`).

## Keyboard Shortcuts & Palette

| Key / Alias | Action |
| :--- | :--- |
| `Arrow Keys` or `h j k l` | Move to the spatial neighbor room (2D grid) |
| `[` / `]` | Step Backward / Forward in linear Tour order |
| `o` | Toggle 2D Building Overview |
| `Esc` | Close Editor, Overview, or Presenter Mode |
| `e` | Toggle inline Markdown Room Editor |
| `n` | Create a new room on the nearest adjacent empty coordinate |
| `p` | Toggle Presenter Mode (minimal chrome) |
| `v` | Toggle Voice Dictation (where supported by browser) |
| `⌘K` / `Ctrl+K` / `/` | Open Command Palette (fuzzy room jump + short commands) |
| `t` | Cycle Theme (`System` / `Light` / `Dark`) |
| `?` | Open Keyboard Shortcuts Reference |

Inside the Command Palette (`⌘K` or `/`), type any room title/tag or short alias (`o`, `n`, `e`, `p`, `v`, `t`, `exm`, `exj`, `imp`, `print`, `reset`, `?`).

## Local Persistence & Backup

- **Autosave:** Every edit, checklist toggle, theme choice, and room creation saves immediately to `localStorage` (`ascensor.workspace.v1`). URL hash (`#room-id`) stays synced so reloading returns to the exact room.
- **Markdown Export/Import:** Exports a single readable `.md` file with `<!-- ascensor:room {...} -->` metadata comments so room bodies can safely contain `---` rules and fenced code blocks without breaking round-trip imports.
- **JSON Export/Import:** Full workspace snapshot backup and restore.
- **Print / PDF:** Press `⌘P` / `Ctrl+P` (or run `print` in the palette) for a clean linear handout built from your rooms in tour order.

## Tests

```sh
node --test tests/*.test.js
```
