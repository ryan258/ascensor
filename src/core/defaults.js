/**
 * Starter 7-room 2D spatial building for Ascensor 2026.
 * Arranged on a sparse 3x3 grid to showcase directional transitions,
 * independent tour order, overflow containment, overview, and backups.
 */
export function createDefaultWorkspace() {
  const now = new Date().toISOString();

  return {
    version: 1,
    title: 'Ascensor 2026',
    activeRoomId: 'lobby',
    theme: 'system',
    presenterMode: false,
    rooms: [
      {
        id: 'lobby',
        title: 'Ascensor 2026',
        col: 1,
        row: 1,
        order: 0,
        tags: ['start', 'overview'],
        accent: 'indigo',
        updatedAt: now,
        body: `A **local-first 2D spatial workspace and presentation deck**—reimagining the 2011 jQuery elevator plugin with native browser APIs and zero dependencies.

## Move in 2D space

- Use **Arrow keys** or \`h j k l\` to move to the neighboring room in that direction.
- Use \`[\` and \`]\` (or **Prev / Next** below) to follow the curated tour sequence.
- Press \`o\` anytime to zoom out to the **Building Overview** map (\`Esc\` closes it).
- Press \`⌘K\` (or \`/\`) to jump anywhere or trigger commands with two keystrokes.

## Interactive checklist (autosaved)

- [x] Zero build step, zero runtime dependencies
- [ ] Press \`e\` to edit this room in live Markdown
- [ ] Press \`o\` to add a room directly on an empty \`+\` slot`
      },
      {
        id: 'navigation',
        title: 'Spatial Navigation',
        col: 2,
        row: 1,
        order: 1,
        tags: ['spatial', 'motion'],
        accent: 'teal',
        updatedAt: now,
        body: `In 2011, \`ChocolateAscensor\` placed divs via pixel math and only checked \`±1\` DOM siblings when arrow keys were pressed.

Today, Ascensor separates **two complementary mental models**:

1. **Spatial Graph (\`Arrows\` / \`h j k l\`):** Resolves your true geometric neighbor on the \`(col, row)\` grid—even across sparse rooms.
2. **Tour Sequence (\`[\` / \`]\`):** Steps through rooms in \`order\`, independent of their physical coordinates.

> Motion runs on the compositor via \`document.startViewTransition()\` and \`:active-view-transition-type()\`, sliding along the real \`(Δcol, Δrow)\` vector and automatically respecting \`prefers-reduced-motion: reduce\`.`
      },
      {
        id: 'authoring',
        title: 'Write & Speak',
        col: 3,
        row: 1,
        order: 2,
        tags: ['editor', 'voice'],
        accent: 'amber',
        updatedAt: now,
        body: `Capture ideas without ceremony:

- **Inline Markdown Editor (\`e\`):** Edit title, tags, \`(col, row)\` position, accent color, and Markdown body side-by-side with live preview.
- **Instant Autosave:** Every keystroke and checklist toggle persists locally in \`localStorage\` with one-step **Undo**.
- **Voice Capture (\`v\`):** In supported browsers, dictate hands-free directly into the active room using the Web Speech API.

\`\`\`js
// Zero framework runtime — pure ESM + native browser primitives
document.startViewTransition({
  update: () => renderRoom(nextRoom),
  types: [direction]
});
\`\`\``
      },
      {
        id: 'overview',
        title: 'Building Overview',
        col: 2,
        row: 2,
        order: 3,
        tags: ['map', 'grid'],
        accent: 'indigo',
        updatedAt: now,
        body: `Press \`o\` (or click **Overview** in the top bar) to zoom out to a live CSS Grid floorplan of your entire building.

## Why a 2D map works better than a flat slide deck

- **Branching & Context:** Keep main narrative slides across Row 1, supporting deep dives down Column 2, and appendix notes beside them.
- **Spatial Growth:** Every orthogonally adjacent empty coordinate shows a \`+\` tile—click it to grow a new room right where it belongs conceptually.
- **Container Queries:** Overview cards adapt their typography cleanly to available cell width via \`@container\`.`
      },
      {
        id: 'overflow',
        title: 'Long-Form Room',
        col: 2,
        row: 3,
        order: 4,
        tags: ['scroll', 'reading'],
        accent: 'slate',
        updatedAt: now,
        body: `Old full-page plugins locked \`body { overflow: hidden }\` and broke touch/wheel scrolling whenever a floor held more than one screen of content.

Modern Ascensor keeps each room inside a \`100dvh\` viewport with \`overflow-y: auto\` and \`overscroll-behavior-y: contain\`. Scroll down freely—this room has extra sections to demonstrate it.

---

## Section 1: Predictable Scroll Boundaries

Inside a room, mouse wheels, trackpads, and touch swipes scroll prose smoothly without hijacking navigation or triggering accidental floor jumps.

## Section 2: Keyboard Safety

When you focus inside an input, textarea, or modal \`<dialog>\`, single-key shortcuts pause automatically so typing never triggers navigation.

## Section 3: Accessibility Isolation

Offscreen rooms are not left in the tab order, active headings receive programmatic focus (\`tabindex="-1"\`) after transitions, and a polite \`aria-live\` status region announces the current floor and coordinate.

## Section 4: Mobile Address-Bar Resilience

Using dynamic viewport units (\`100dvh\` / \`100dvw\`) prevents bottom controls and minimap targets from slipping beneath mobile browser toolbars.

## Section 5: Bottom of the Shaft

You reached the end of this long-form room. Press \`Up\` or \`k\` to return to **Building Overview**, or \`[\` / \`]\` to continue the tour.`
      },
      {
        id: 'portable',
        title: 'Local Backup & Print',
        col: 1,
        row: 2,
        order: 5,
        tags: ['export', 'print'],
        accent: 'teal',
        updatedAt: now,
        body: `Your notes and decks should never be trapped in an opaque database or cloud account.

- **Markdown Export (\`exm\` in \`⌘K\`):** Saves the whole building as a single human-readable \`.md\` file with \`<!-- ascensor:room {...} -->\` headers so \`---\` rules and code blocks round-trip losslessly.
- **JSON Snapshot (\`exj\`):** Full workspace backup for instant restore via **Import** (\`imp\`).
- **Print / PDF (\`⌘P\`):** Built-in \`@media print\` stylesheet hides UI chrome and flattens all rooms in tour order into a clean linear handout.`
      },
      {
        id: 'heritage',
        title: 'From 2011 to 2026',
        col: 3,
        row: 2,
        order: 6,
        tags: ['history', 'legacy'],
        accent: 'rose',
        updatedAt: now,
        body: `This repository started in October 2011 as **Ascensor v1.3**—656 lines of jQuery + \`jquery.scrollTo\` + \`$.browser.mozilla\` + PNG headings.

| 2011 Mechanism | 2026 Web Platform |
| :--- | :--- |
| \`$(window).resize()\` pixel math | CSS Grid + \`100dvh\` / \`100dvw\` |
| \`jquery.scrollTo\` animation | View Transitions + \`prefers-reduced-motion\` |
| \`#/house1\` string splitting | Slugged hashes + Navigation/History sync |
| Inline \`<dl>\` dot injection | Semantic \`<nav>\` minimap + \`aria-current\` |
| Modal \`#result\` div dump | Native \`<dialog closedby="any">\` + \`⌘K\` palette |

Want to compare the original side-by-side? Open the preserved [2011 Ascensor v1.3 Demo](legacy/index.html).`
      }
    ]
  };
}
