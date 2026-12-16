# CSS Palette Creator — Specification & Build Plan

**Status:** Implemented and verified — v1.0.0 (2026-12-16)
**Date:** 2026-12-16
**Repository:** https://github.com/sonuslucis-debug/CSS-Palette-Creator (private, MIT)

---

## 1. Confirmed decisions

| Area | Decision |
|---|---|
| App name | CSS Palette Creator |
| Platform | Windows 10/11 desktop first (portable EXE); macOS packaging later |
| Offline | 100% offline. No network requests, remote fonts, CDNs, telemetry or auto-updates |
| Stack | Electron + TypeScript, React + Vite renderer, electron-builder (portable), Playwright (E2E), Vitest (unit) |
| Palette model | 12 fixed semantic colour roles |
| Preview | Rich mock desktop: main app window + floating dialog with standard widgets, all driven by the active palette |
| Variations | Master **Base** palette + auto-derived **Light** and **Dark** tabs + user-created custom tabs; Compare view |
| Storage | Debounced autosave to OS app-data (`%APPDATA%` / Application Support) + explicit Save/Open `project.json` via native dialogs |
| Export | One `.css` file per selected variation, containing `:root` CSS custom properties |
| App styling | Supplied Jupiter Dark / Light house style (default: Jupiter Light), self-hosted Montserrat, supplied logo |
| App theme credit | Design and App Direction: **Sonus Lucis** |
| Code credit | **Built with DeepSeek V4.1 Flash 1214 via Opencode** |
| Licence | MIT © 2026 Sonus Lucis |
| Git | Single `main` branch, Conventional Commits, semver tags |

### Resolved auto-fill values

- `<project-name>` = **CSS Palette Creator**
- `<repo-name>` = **CSS-Palette-Creator** — the requested override "CSS Palette Creator" contains spaces, which GitHub does not allow, so it is slugged by replacing spaces with hyphens while keeping the requested capitals. (The folder-derived default would have been `css-palette-creator`.)
- `<model>` = **DeepSeek V4.1 Flash 1214**

---

## 2. Scope

### 2.1 In scope for v1

1. **Palette creation from scratch** — edit any of the 12 semantic roles individually (colour picker + hex field), starting from a built-in "Jupiter" starter palette.
2. **Randomise with colour conventions** — one click generates a full palette for the selected convention, with a new random anchor hue each time. Available conventions:
   - Monochromatic
   - Analogous
   - Complementary
   - Split-Complementary
   - Triadic
   - Tetradic (rectangle)
   - Square (four evenly spaced hues)
   - Free (unconstrained random)
3. **Cycle the complete palette around the colour wheel** — shift every role's hue by the same angle (0–360°), preserving saturation and lightness, via an interactive hue wheel, slider, numeric field and nudge buttons, with Reset.
4. **Variations as tabs** — a named overall theme with a **Base** tab, auto-derived **Light** and **Dark** tabs, and any number of custom tabs (duplicate, add randomised, add empty-from-base). Rename the theme and each variation independently; delete custom tabs.
5. **Live mock desktop preview** — swatches and palette roles are visibly applied to standard window widgets: window chrome, sidebar, buttons, inputs, select, checkbox/radio, toggle, tabs, table, cards, alerts/tags, progress bar and a dialog.
6. **Compare view** — see variations side by side as mini mock-desktop previews, each with its own palette.
7. **CSS export** — choose variations and a destination folder; write one `.css` file per variation with `:root` custom properties and a header comment.
8. **Persistence** — automatic local autosave plus Save/Open project JSON.
9. **App chrome themes** — toggle the app's own chrome between the supplied Jupiter Dark and Light house styles (persisted).
10. **About dialog** — logo, version, credits, licence and offline statement.

### 2.2 Out of scope for v1

- Accounts, cloud sync, collaboration, sharing links, telemetry, ads, auto-updaters.
- Any network access or external API.
- Image/logo generation or print/CMYK workflows.
- Editing the user's real third-party apps or live-patching their CSS.
- Mobile or web-server builds.
- Importing palettes from images, colour books, Adobe swatch files, etc.

### 2.3 Nice-to-haves for later

- Lock individual swatches against randomise/shift.
- Additional export formats: JSON tokens, SCSS/LESS variables, Tailwind config.
- Export preview HTML bundle; project JSON export shortcut.
- macOS signed/notarised DMG; Windows code signing.
- Optional GitHub Actions CI running unit and Playwright tests.

---

## 3. Architecture

### 3.1 Process model

```
┌──────────────────────── Electron main process (Node) ────────────────────────┐
│  Window lifecycle · native dialogs · autosave/project file I/O · export CSS  │
│  App menu/about · single-instance lock · strict IPC handlers (validate args) │
└───────────────▲──────────────────────────────────────────────────────────────┘
                │ contextBridge API (preload, contextIsolation: true, sandbox: true)
                ▼
┌──────────────────────── Renderer (React + TypeScript + Vite) ───────────────┐
│  State store (theme, base palette, variations, UI state)                     │
│  Colour engine (pure TS): conversions · harmony generators · light/dark ·    │
│  wheel shift · contrast checks                                               │
│  UI: house-style app shell, palette editors, tabs, mock preview, compare,    │
│  export dialog, about dialog                                                 │
└──────────────────────────────────────────────────────────────────────────────┘
        src/shared/  — pure TypeScript types, schemas, defaults, colour maths
```

- **No Node in renderer:** `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`; only a typed, minimal preload API is exposed.
- **CSP:** strict local-only policy; block all remote navigation/new windows; no network calls at runtime.
- **Renderer framework:** React + Vite for predictable state-driven UI and easy Playwright testing.
- **Packaging:** electron-builder Windows `portable` target (x64) producing a single self-contained `.exe`, plus an unpacked build used by E2E tests. App icon/logo generated from `style/css_palette_creator_logo.png`. macOS `dmg`/`zip` targets configured for later on a Mac.

### 3.2 Target repository layout

```
/
  app-specification-questionnaire.txt
  PLAN.md
  README.md
  LICENSE
  .gitignore
  style/                      # supplied assets, committed as-is (CSS, fonts, logo)
  package.json
  electron.vite.config.ts     # or vite config + electron-builder config
  electron-builder.yml
  src/
    main/                     # main process: window, ipc, storage, export, menu
    preload/                  # contextBridge API + typings
    shared/                   # types, schema validation, defaults, colour engine, slugify
    renderer/                 # index.html, React app, components, preview mock desktop
  tests/
    unit/                     # Vitest: colour engine, persistence schema, export formatting
    e2e/                      # Playwright Electron tests + fixtures
  docs/
    screenshots/              # added once UI exists, used by README
  build/                      # generated icons for electron-builder
```

- Supplied `style/` assets are vendored into the renderer bundle (fonts via `fonts.css` and bundled URLs; theme CSS loaded as local stylesheets toggled by app theme). No font is fetched at runtime.
- Test-only hooks are avoided; E2E drives the real UI via accessible roles/labels and inspects computed styles.

---

## 4. Data model

All shared types live in `src/shared/` and are validated at trust boundaries (autosave load, project open, IPC input, export names).

### 4.1 Palette roles (12)

| Role | CSS variable | Typical use in preview |
|---|---|---|
| `primary` | `--color-primary` | Primary buttons, active tab, focus accents |
| `secondary` | `--color-secondary` | Secondary buttons, sidebar highlights, chart series |
| `accent` | `--color-accent` | Highlights, progress bar, badges |
| `background` | `--color-background` | Desktop ground, page background |
| `surface` | `--color-surface` | Window/panel/card backgrounds |
| `text` | `--color-text` | Main text |
| `textMuted` | `--color-text-muted` | Secondary text, hints |
| `success` | `--color-success` | Success alerts/tags |
| `warning` | `--color-warning` | Warning alerts/tags |
| `danger` | `--color-danger` | Error/danger states |
| `info` | `--color-info` | Info alerts/tags/links |
| `border` | `--color-border` | Borders and dividers |

Each role stores a canonical hex string (lowercase `#rrggbb`). Editing is via native colour picker and hex text field.

### 4.2 Project / theme

```ts
interface Project {
  schemaVersion: 1;
  themeName: string;              // e.g. "Jupiter"
  base: Palette;                  // master palette, always present
  variations: Variation[];        // excludes Base; order = tab order
  activeVariationId: string;      // "base" or a variation id
}

interface Variation {
  id: string;                     // uuid
  name: string;                   // user-visible, editable, unique (case-insensitive)
  kind: 'auto-light' | 'auto-dark' | 'custom';
  palette: Palette | null;        // null for auto tabs (computed live from base);
                                  // snapshot palette for custom tabs
  origin: 'duplicate' | 'random' | 'empty' | 'detached';
}
```

- **Base** is always the first tab and cannot be deleted or duplicated over.
- **Light** and **Dark** are generated live from `base` in fixed tab order right after Base. They show a `LINKED` / `AUTO` tag and refresh whenever Base changes.
- Editing any role, randomising or wheel-shifting an auto tab **detaches** it into a `custom` variation (keeping its name and changing its tag to `CUSTOM`) so Base-driven regeneration never loses user edits. A detached variation is an ordinary custom tab that can be deleted. Auto tabs of kind `auto-light` / `auto-dark` cannot be deleted; if one is no longer present, the **+** menu offers "Add auto Light" / "Add auto Dark" to create a fresh live auto tab and restores it in the fixed Light → Dark order ahead of custom tabs.
- **Add variation:** Duplicate active, New randomised (uses selected convention), or New from Base (copy). Names auto-uniquified (`Light 2`, `Variation 3`, …).
- Deleting the active variation selects the neighbouring tab, or Base if none remain.
- No hard limit on variations; tab bar scrolls horizontally.

### 4.3 Starter data

Default theme "Jupiter" with a starter palette drawn from the supplied house style:

```json
{
  "primary": "#e85a1e",
  "secondary": "#3a7a8a",
  "accent": "#f0d09a",
  "background": "#10171a",
  "surface": "#18262b",
  "text": "#f2ead6",
  "textMuted": "#b8ad93",
  "success": "#9c9b74",
  "warning": "#f0d09a",
  "danger": "#d94f1a",
  "info": "#3a7a8a",
  "border": "#2e4a52"
}
```

---

## 5. Colour engine (`src/shared/colour/`)

Pure, deterministic, framework-free TypeScript with unit tests.

- **Representation:** convert hex ↔ sRGB ↔ HSL internally; always clamp to gamut and emit lowercase hex. Wheel rotation and conventions operate in HSL for predictable hue shifts; contrast is computed with WCAG relative luminance.
- **Seeded PRNG:** `mulberry32`; randomise uses `crypto.getRandomValues` for the seed in production, and tests pass fixed seeds for repeatable assertions.

### 5.1 Convention generators

Each generator picks an anchor hue `h` (random, or kept from primary when regenerating) and produces all 12 roles:

- **Monochromatic:** one hue; roles differ by saturation/lightness steps (brand roles saturated, ground/surface dark or light, text high contrast, status roles distinct via lightness).
- **Analogous:** hues clustered around `h` (e.g. `h`, `h + 30°`, `h − 30°`).
- **Complementary:** `h` and `h + 180°`.
- **Split-Complementary:** `h`, `h + 150°`, `h + 210°`.
- **Triadic:** `h`, `h + 120°`, `h + 240°`.
- **Tetradic (rectangle):** `h`, `h + 60°`, `h + 180°`, `h + 240°`.
- **Square:** `h`, `h + 90°`, `h + 180°`, `h + 270°`.
- **Free:** each chromatic role gets an independent random hue with sensible saturation/lightness bounds.

Role mapping: `primary` anchors at `h`; `secondary`, `accent`, `success`, `warning`, `danger`, `info` take harmony hues (cycling through available hues with adjusted saturation/lightness so roles remain distinguishable); `background`, `surface`, `text`, `textMuted`, `border` are tinted neutrals derived from the anchor hue. All chromatic roles participate in the convention, so every role keeps the declared hue relationship. Hue relationships are asserted in unit tests modulo 360°.

### 5.2 Light and Dark derivation

- **Light:** cream/paper ground (background/surface very light, low-saturation warm-neutral tinted with primary hue), dark ink text, borders mid-tone; brand/status roles darkened where needed to keep text contrast.
- **Dark:** ink ground, dark slate surfaces, light cream text, borders dark-to-mid tone; brand/status roles brightened where needed to stand out.
- Lightness targets are chosen so `text` vs `background`/`surface`, and primary/accent text contrast targets aim for WCAG AA (≥ 4.5:1 where achievable); derivation adjusts lightness iteratively and unit tests assert key contrast pairs and that dark grounds are darker than light grounds.
- Deterministic function: same Base palette ⇒ same Light/Dark palettes.

### 5.3 Wheel shift

- `shiftPalette(palette, degrees)` adds `degrees` to every role's HSL hue (mod 360), leaving saturation and lightness unchanged. Hex conversion may round within ±1 unit; tests allow tolerance and verify hue ordering and equal rotation per role.
- Applying a shift commits a new palette relative to the currently displayed one, so successive shifts accumulate. Reset restores the palette captured when the shift session began (or Base snapshot for the active tab).

### 5.4 Contrast helpers

- WCAG relative luminance and contrast ratio used by derivation and by palette role badges (optional contrast warning indicator if text/background drops below 4.5:1).

---

## 6. User interface

### 6.1 App shell (house style)

- Uses supplied classes: `.app > .app-header + .workspace + .app-footer`, `.panel`, `.panel__strip`, `.panel__body`, `.btn`, `.field-row`, `.table`, `.status`, `.tag`, etc.
- **Header (58 px):** logo (`css_palette_creator_logo.png`, ~34 px), wordmark "CSS PALETTE CREATOR" with `.brand__suffix`; editable theme-name field (label `THEME NAME`, max ~60 chars); header buttons: New, Open, Save, Compare, About; app chrome theme toggle (Dark / Light). One filled accent button only on screen (see Export).
- **Footer (26 px):** left: save status (`SAVED`, `SAVING`, `UNSAVED`, `ERROR`) + last saved time; right: active theme / variation / role count + version.
- **App chrome theme:** Jupiter **Light** (default) or Jupiter Dark, persisted with the project/UI prefs. Both stylesheets are local; toggling swaps tokens without touching preview colours.

### 6.2 Main workspace (target 1920×1080)

```
┌──────────────────────────── header ─────────────────────────────┐
│ logo CSS PALETTE CREATOR  [Theme: Jupiter____]  New Open Save Compare About  [Dark|Light] │
├───────────────────────┬────────────────────────────────────────┤
│ LEFT (≈380 px)        │ RIGHT (flex)                            │
│ ┌ Palette ──────────┐ │ ┌ Variation tabs ─────────────────────┐ │
│ │ role swatch hex   │ │ │ [Base] [Light] [Dark] [Custom] [+]  │ │
│ │ ×12 rows          │ │ └─────────────────────────────────────┘ │
│ └───────────────────┘ │ ┌ Variation toolbar ───────────────────┐ │
│ ┌ Randomise ────────┐ │ │ name, status tag, Rename Duplicate  │ │
│ │ Convention select │ │ │ Randomise Delete   [Compare] [Export]│ │
│ │ [Randomise]       │ │ └─────────────────────────────────────┘ │
│ └───────────────────┘ │ ┌ Preview / Compare ───────────────────┐ │
│ ┌ Wheel Shift ──────┐ │ │ rich mock desktop (or compare grid) │ │
│ │ hue wheel+markers │ │ │                                      │ │
│ │ slider, numeric   │ │ │                                      │ │
│ │ ±15 ±1 Reset      │ │ │                                      │ │
│ └───────────────────┘ │ └─────────────────────────────────────┘ │
├───────────────────────┴────────────────────────────────────────┤
│ footer: SAVED 12:04 · Jupiter / Base · 12 roles        v1.0.0   │
└─────────────────────────────────────────────────────────────────┘
```

- **Palette panel:** 12 rows: colour swatch (native `<input type="color">` styled as a 24 px square), role label, hex input, and contrast indicator against background/surface. Invalid hex shows an inline error and does not change state. When an auto tab is edited, the first edit converts it to a custom variation and updates the tag.
- **Randomise panel:** convention `<select>` (plus short description of current convention) and a "Randomise" button. Each click applies immediately to the active variation (detaching auto tabs).
- **Wheel Shift panel:** circular hue wheel (SVG) showing the hue ring and markers for chromatic roles; draggable rotation handle; range slider (`0–360°` cumulative shift for the current session); numeric angle input; `−15°`, `−1°`, `+1°`, `+15°` nudge buttons; and `Reset`. Live preview while dragging, commit on release/change.
- **Variation tabs:** horizontal tab strip with Base, Light, Dark, custom tabs and `+` menu (Duplicate, New randomised, New from Base). Double-click or "Rename" turns the name into an inline input; Enter/blur commits, Escape cancels, blank reverts. Status tags: `LIVE` for Base? Base = `MASTER`, Light/Dark = `AUTO`, custom = `CUSTOM`. Delete available for custom tabs (with confirm if not empty? — simple confirm dialog) and never for Base/Light/Dark auto tabs? Deleting Light/Dark: auto tabs always present by design, so they cannot be deleted; only custom tabs can. If an auto tab was edited it became custom and can be deleted.
- **Export button:** the single filled `.btn--primary` on the screen.

### 6.3 Mock desktop preview

A framed "desktop" area (palette `background`) containing:

1. **Main mock app window:** title bar with dot controls; sidebar with logo block, nav items (one active using primary/secondary); top toolbar with search field and avatar; content with:
   - page heading + subtitle
   - two or three cards (stat card, profile/form card, chart/legend card with palette bars)
   - buttons: primary, secondary, outlined, danger, disabled; small icon buttons
   - form controls: text input, select, checkbox, radio, toggle switch
   - tabs (one active), table with header and rows, tags/badges (success/warning/danger/info), alert callouts, progress bar
2. **Floating dialog/modal window:** title, short text, input with validation style, Cancel + Confirm buttons, backdrop. Shows surface/border/text/overlay colours in a second surface context.

Every mock colour is applied by scoping CSS custom properties on the preview root (`style={{ '--pv-primary': palette.primary, ... }}`); mock controls are inert for pointer/keyboard navigation (`aria-hidden="true"`, non-focusable) so they do not interfere with real controls or E2E.

### 6.4 Compare view

- Toggled by header "Compare" button or variation toolbar; replaces the single preview with a responsive grid of every variation (Base, Light, Dark, custom) in tab order, each tile showing the variation name, status tag, swatch strip and a scaled-down mock desktop preview using that variation's palette.
- Each tile header has a "Use" / click action to make it the active tab and return to single preview. Compare view is read-only; controls remain in left panel for the active tab.
- At 1920×1080 show 2 columns comfortably (3 if narrow previews readable); grid scrolls vertically.

### 6.5 Dialogs

- **Export CSS modal:** checklist of variations (all selected by default; Select all / none), destination folder chooser (native dialog via main process), filename preview per variation (`<theme-slug>--<variation-slug>.css`), optional overwrite notice, Cancel + Export (primary inside modal). After export: success summary with file count and "Open Folder" action (`shell.openPath`).
- **About modal:** logo, app name/version, description, credits as required, MIT licence note, offline/self-contained note, third-party acknowledgements (Electron, React, Montserrat OFL).
- **New Theme:** confirms discarding unsaved? (autosave means current theme is saved) — creates fresh project with default starter palette; Edit menu-level not needed.
- **Confirm dialog:** reusable for destructive actions (delete custom variation, replace unsaved/current project on Open).

### 6.6 Keyboard & accessibility

- All real controls reachable by Tab with visible focus from house style; buttons have text labels; inputs have labels; modal focus trap + Escape closes; dialogs use `role="dialog" aria-modal="true"`.
- Keyboard shortcuts: Ctrl+N new theme, Ctrl+O open project, Ctrl+S save project, Ctrl+E export CSS. They are ignored while a modal is open. (Undo/redo was not included in v1.)
- No reliance on colour alone: role names, status words (`MASTER`, `AUTO`, `CUSTOM`), labels accompany swatches.

---

## 7. Persistence & file formats

### 7.1 Autosave

- Location: `app.getPath('userData')/autosave.json` (`%APPDATA%\CSS Palette Creator` on Windows).
- Debounced 300 ms after state changes; atomic write (write temp file then rename). Status reflected in footer.
- On launch: load autosave, validate against schema; missing file → default "Jupiter" project; corrupt/invalid → keep a backup copy as `autosave.corrupt-<timestamp>.json`, load defaults and show a visible warning status/callout.
- UI preferences (app chrome theme, selected convention) stored alongside in the same app-data folder (`prefs.json`) or within project file; project file stores theme + variations only.

### 7.2 Project file Save/Open (JSON)

```json
{
  "schemaVersion": 1,
  "app": "CSS Palette Creator",
  "savedAt": "2026-12-16T12:00:00.000Z",
  "themeName": "Jupiter",
  "base": { "primary": "#e85a1e", "...": "..." },
  "variations": [
    { "id": "uuid", "name": "Ocean", "kind": "custom", "palette": { "...": "..." }, "origin": "duplicate" }
  ],
  "activeVariationId": "base"
}
```

- Native Save/Open dialogs filtered to `.json`; default filename `<theme-slug>.palette.json` (or `.json`).
- Opening validates and replaces current project with confirmation if current project has changes since last save (autosave always protects the previous state until replaced).
- Lossless round-trip test required.

### 7.3 CSS export

- Folder picker via native dialog. Filename per variation: `<theme-slug>--<variation-slug>.css`, lower-case kebab-case, ASCII; duplicate slugs get `-2`, `-3` suffixes. Variation named `Base` exports as `<theme-slug>--base.css`, auto Light as `<theme-slug>--light.css`, etc.
- Format:

```css
/* CSS Palette Creator — Jupiter / Base
 * Generated 2026-12-16T12:00:00.000Z
 * App chrome: Dark (Jupiter house style) */

:root {
  color-scheme: dark;
  --color-primary: #e85a1e;
  --color-secondary: #3a7a8a;
  --color-accent: #f0d09a;
  --color-background: #10171a;
  --color-surface: #18262b;
  --color-text: #f2ead6;
  --color-text-muted: #b8ad93;
  --color-success: #9c9b74;
  --color-warning: #f0d09a;
  --color-danger: #d94f1a;
  --color-info: #3a7a8a;
  --color-border: #2e4a52;
}
```

- `color-scheme` is `light` or `dark` based on the variation's background luminance.
- Empty selection → Export button disabled. Folder write errors surfaced with a clear message; existing files overwritten after confirm prompt.

---

## 8. Security, privacy & offline guarantees

- `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`; preload exposes only `openProject`, `saveProject`, `loadAutosave`, `writeAutosave`, `exportCss`, `openFolder`, `getAppInfo`, `setWindowTitle`-style APIs.
- All IPC handlers validate payloads/types in main; export filenames sanitised against path traversal (no `/ \ .. : * ? " < > |`, reserved Windows names, trailing dots/spaces).
- Strict CSP in renderer (`default-src 'self'`; no remote origins); `will-navigate` and `setWindowOpenHandler` blocked; no `<webview>`; no devtools auto-open in production.
- No network stack usage: no analytics, no update checks, no remote fonts/images; E2E asserts no external requests.
- Dependencies pinned via lockfile; only runtime dependencies that ship in the bundle.

---

## 9. Testing & acceptance

### 9.1 Unit tests (Vitest, `src/shared`)

- Hex ↔ RGB ↔ HSL conversions, rounding, clamping, invalid input.
- Each convention generator with fixed seed: valid hex for all 12 roles; expected hue relationships (mod 360°); roles distinct; boundary anchor hues (0/359/120/240).
- Light/Dark derivation: deterministic; lightness ordering; key contrast ratio thresholds (`text`/`background`, `text`/`surface`).
- Wheel shift: +90°, −45°, 360° (identity), repeat accumulation, hue relation invariance, Reset snapshot.
- Slugify/unique export naming; CSS template formatting; project schema validation/migration/rejection; corrupt autosave fallback.

### 9.2 E2E/UI tests (Playwright + Electron)

Launch the built/dev Electron app via `_electron.launch`, each test on a fresh temporary user-data dir (`--user-data-dir`). Scenarios (must pass):

1. **Launch & starter state:** window opens offline; tabs `Base`, `Light`, `Dark` exist; preview has mock desktop; 12 role rows present; app chrome uses house CSS; no external network requests.
2. **Edit palette from scratch:** set primary hex via input → swatch, role label state and mock preview computed colour update; invalid hex shows inline error and leaves palette unchanged.
3. **Persistence across relaunch:** edit role, rename theme, wait for saved status, close/relaunch with same user-data dir → project restored.
4. **Auto Light/Dark live link:** change Base background → Light/Dark previews update; editing Light detaches to CUSTOM and Base changes no longer overwrite it.
5. **Randomise conventions:** for each of the 8 options, select + click Randomise → all 12 roles valid and change; UI shows chosen convention; status saved.
6. **Wheel shift:** set +90° → preview/role values change; all chromatic hues shifted consistently (compare via exported or exposed UI values); Reset restores original.
7. **Tabs & naming:** rename theme and variation; add duplicate/random/empty; inline validation for blank/duplicate names; delete custom variation (active selection moves sensibly); Base/Light/Dark cannot be deleted.
8. **Compare view:** toggle Compare → tiles for Base/Light/Dark/custom visible with correct names and distinct backgrounds; clicking a tile activates it and returns to single preview.
9. **Export CSS:** select subset/all variations, export to temp folder (dialog stubbed/IPC mocked per test) → one `.css` per selected variation, correct filenames, `:root` variables and hex values match UI; duplicate names produce unique filenames.
10. **Project save/open round-trip:** Save to temp JSON, New Theme (reset), Open saved file → identical theme/variations/palettes restored.
11. **App theme toggle:** switch Dark ↔ Light → header/background computed colours follow Jupiter themes; persists after relaunch.
12. **Layout:** at 1920×1080 viewport no horizontal page scroll and primary controls visible; screenshot snapshots for regression (light/dark + compare).

13. **Default app theme:** a fresh install starts in the Jupiter Light house style; the toggle switches to Dark and the choice persists after relaunch.

### 9.3 Must-pass acceptance criteria

- Every scenario above passes locally via `npm run test` and `npm run test:e2e`.
- `npm run dist` produces a portable Windows EXE that launches and passes a smoke checklist (launch offline, edit, randomise, wheel shift, tabs, compare, export, relaunch persistence) on Windows 10/11.
- No network requests occur during normal use (verified by Playwright request interception).
- README updated with screenshots, install/run, usage guide, credits, licence.

---

## 10. Milestones

| Milestone | Deliverable | Exit criteria |
|---|---|---|
| **M0 — Repo & docs** (this setup) | Questionnaire resolved, this plan, initial README, MIT licence, .gitignore, supplied assets committed; private GitHub repo pushed | `main` pushed to repo; docs reviewed/approved |
| **M1 — Scaffold & shell** | Electron + Vite + React + TS toolchain; secure preload/IPC skeleton; house styles/fonts/logo bundled; theme toggle; app shell, header, footer; electron-builder portable config; Playwright + Vitest smoke tests | `npm run dev` shows styled shell; smoke E2E passes; portable build produces runnable EXE |
| **M2 — Colour engine & palette controls** | Shared types, 12-role palette, colour maths, 8 conventions, Light/Dark derivation, wheel shift, contrast helper; Palette, Randomise, Wheel panels; unit tests | Unit tests for all colour functionality pass; UI edits update active palette live |
| **M3 — Preview, variations & compare** | Mock desktop preview, variation tabs, naming, add/duplicate/delete/detach logic, Compare view, app-theme persistence | E2E scenarios 1–8 pass at 1920×1080 |
| **M4 — Persistence & export** | Autosave/load with error handling; project Save/Open; CSS export modal + main-process writer; About dialog; keyboard shortcuts | E2E scenarios 9–12 pass; corrupt autosave fallback works |
| **M5 — Polish & acceptance** | Accessibility/focus trap, error messages, icon generation, empty/edge cases, README screenshots + usage guide, full regression run | All unit + E2E tests green; acceptance checklist complete |
| **M6 — Release build** | Version 1.0.0 portable EXE built and smoke-tested offline; tag `v1.0.0`; docs finalised | Portable EXE verified; release tagged; repo ready to make public when user approves |

Each milestone ends with a Conventional Commit (or a small series) pushed to `main`, and a short progress summary to the user. No milestone starts without the previous milestone's exit criteria being met.

---

## 11. Assumptions, risks & mitigations

- **Repo slug:** `CSS-Palette-Creator` is used because GitHub rejects spaces. If a different slug is wanted, rename the repo and update the remote before M1 commits.
- **Unsigned Windows EXE:** no signing certificate is available, so SmartScreen may warn on first run. Documented in README; signing can be added later if a certificate is supplied.
- **Electron size:** portable EXE will be roughly 100–120 MB; accepted as part of the Electron stack choice (fully self-contained, no runtime install).
- **macOS:** config is included, but DMG builds/notarisation must be run and verified on a Mac later; not part of Windows v1 acceptance.
- **Palette contrast:** automatically derived palettes target WCAG AA for key text/background pairs, but arbitrary user edits can create low-contrast palettes; the UI surfaces contrast badges rather than blocking the user's creative choices.
- **Fonts:** commit the supplied Montserrat files and `OFL.txt` with the project; they are bundled locally, never downloaded at runtime.

---

## 12. Repository setup performed at M0

- Initialised git on `main`.
- Committed: questionnaire answers, this plan, README, MIT licence, `.gitignore`, supplied `style/` assets.
- Created private GitHub repository `sonuslucis-debug/CSS-Palette-Creator` and pushed `main`.
- No application source code or dependencies scaffolded yet — that begins at M1 after plan approval.

---

## 13. Delivery record (M1–M6, 2026-12-16)

All milestones were completed after plan approval. Final stack versions resolved at install time: Electron 45.7.0, React 19.3.1, Vite 8.4.4, TypeScript 7.0.2, esbuild 0.28.2, electron-builder 26.18.0, Playwright 1.66.0, Vitest 5.1.2.

### 13.1 Implemented deviations / clarifications from the plan

- **Default app chrome is Jupiter Light** (confirmed change requested before implementation); Dark remains available from the header toggle and both choices persist.
- **Detaching auto tabs** happens in place: the edited Light/Dark tab becomes a `CUSTOM` snapshot with the same name. A detached tab is an ordinary custom tab and can be deleted. If no `auto-light` / `auto-dark` tab exists, the **+** menu offers "Add auto Light" / "Add auto Dark", inserted ahead of custom tabs in fixed Light → Dark order.
- **No variation cap**; the tab bar scrolls horizontally (consistent with the original plan text).
- **Undo/redo was not implemented**; keyboard shortcuts are New (Ctrl+N), Open (Ctrl+O), Save (Ctrl+S) and Export (Ctrl+E). Inline edits commit/cancel with Enter/Escape.
- **Project JSON** is used for Save/Open project files only; CSS custom-property files remain the only export format in v1.
- **E2E user-data isolation** uses the `CSS_PALETTE_USER_DATA` environment variable (the main process also accepts `--user-data-dir=<path>`), so every test launches against a fresh temporary profile.
- **Native dialogs in E2E** are stubbed in the Electron main process via `electronApp.evaluate(...)` (overriding `dialog.showSaveDialog` / `dialog.showOpenDialog`); no test hooks exist in application code.

### 13.2 Final verification results

| Check | Result |
|---|---|
| `npm run typecheck` | Pass (0 errors) |
| `npm test` (Vitest) | **74 passed** in 5 files |
| `npm run test:e2e` (Playwright + Electron) | **13 passed** (scenario 7 split into 7a/7b; scenario 12 runs at 1920×1080 CSS viewport using `--force-device-scale-factor=0.75` and `win.setContentSize(1920, 1080)`) |
| Screenshots captured at 1920×1080 CSS layout | `docs/screenshots/01-main-jupiter-light.png`, `02-compare-view.png`, `03-main-jupiter-dark.png`, `04-export-dialog.png` |
| `npm run dist` | Portable EXE produced: `release/CSS-Palette-Creator-1.0.0-portable.exe` — 106.6 MB (111,771,979 bytes), unsigned |
| `npm run smoke:packaged` | Pass — packaged `release/win-unpacked/CSS Palette Creator.exe`: `isPackaged: true`, version 1.0.0, loads from `resources/app.asar`, starts in Jupiter Light, edits persist to autosave |
| `npm run smoke:portable` | Pass — real portable EXE (`release/CSS-Palette-Creator-1.0.0-portable.exe`) launched via CDP: loads from its temp extraction, starts in Jupiter Light, edits persist to autosave, no console errors |
| Offline assertion | Every renderer request observed by E2E was a local `file://` URL; production CSP contains no `unsafe-eval` and no remote origins |
| Portable EXE SHA-256 | `1B113A868D32A8C84CC56329642593D2BF9428EC04C03E27A7BD3240127453CE` |

### 13.3 Milestone completion

- **M1** — Electron/Vite/React/TypeScript scaffold, secure preload/IPC, bundled house style/fonts/logo, app shell, theme toggle, electron-builder config, Vitest/Playwright setup: complete.
- **M2** — Colour engine (12 roles, conversions, contrast, 8 conventions with seeded PRNG, Light/Dark derivation, wheel shift), palette/randomise/wheel panels, unit tests: complete.
- **M3** — Mock desktop preview, variation tabs, naming/validation, add/duplicate/delete/detach logic, Compare view, chrome-theme persistence: complete.
- **M4** — Autosave/load with corrupt-file backup, project Save/Open, CSS export dialog + main-process writer + overwrite confirmation, About dialog, shortcuts: complete.
- **M5** — Accessibility/focus trap, inline errors, app icon generation, docs screenshots, README, final regression run: complete.
- **M6** — Version bumped to 1.0.0; portable EXE built and smoke-tested; screenshots/README/plan finalised; tag `v1.0.0`: complete.

`release/` and build outputs remain untracked by git (see `.gitignore`); the built portable EXE stays in the local `release/` folder. The repository stays **private** until the user decides to make it public after their own testing.
