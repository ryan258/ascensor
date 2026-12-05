# Ascensor 2026 — Agent Instructions

## Operating Intent
Ascensor 2026 is a **local, single-user personal spatial presentation and workspace tool** built with zero runtime dependencies and zero build step (native HTML5, CSS, and browser ES modules).
- Keep it local-first, fast to start, dependable to save/resume (`localStorage` + JSON/Markdown export/import), and accessible with minimal typing (keyboard shortcuts, command palette, optional Web Speech dictation).
- Keep speculative accounts, login walls, multi-user roles, billing, and hosted deployment out of scope.
- Preserve `legacy/` untouched as a historical archive of the 2011 Ascensor v1.3 jQuery plugin.

## Repository Map
- `index.html` — Semantic HTML5 shell, HUD topbar, spatial minimap, native `<dialog>` palette/help modals, print container
- `src/core/` — Pure ESM logic (zero DOM dependencies, tested in Node):
  - `defaults.js` — Starter 7-room 2D building
  - `graph.js` — 2D `(col, row)` spatial neighbor lookup, tour sequence, direction vectors, slug generation
  - `markdown.js` — XSS-safe Markdown renderer + task checklist support
  - `store.js` — `localStorage` persistence, corruption recovery, JSON & lossless Markdown export/import
- `src/ui/` — Browser UI controllers (`stage.js`, `overview.js`, `minimap.js`, `editor.js`, `palette.js`, `voice.js`)
- `src/styles/` — `tokens.css` (design tokens + `light-dark()`) and `app.css` (100dvh stage, View Transitions, Overview Grid + Container Queries, print stylesheet)
- `src/main.js` — App bootstrap, keyboard shortcuts, URL hash sync, print sync
- `tests/` — Unit tests (`node --test tests/*.test.js`)
- `scripts/serve.sh` — Local static server (`http://127.0.0.1:4173/`)
- `legacy/` — Original 2011 Ascensor v1.3 files (no-touch archive)

## Commands
- **Run local app:** `./scripts/serve.sh` (or `PORT=4173 ./scripts/serve.sh`)
- **Run unit tests:** `node --test tests/*.test.js`

## Safety & Ownership Boundaries
- **Git ownership:** Do NOT stage, commit, push, deploy, or publish unless Ryan explicitly delegates that exact action.
- **Verification discipline:** Run `node --test tests/*.test.js` after editing `src/core/`. Never call deterministic checks a substitute for real browser/screen-reader testing.
