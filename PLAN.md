# CSS Palette Creator — Specification & Build Plan

**Status:** Implemented and verified — v1.3.0 (2026-12-16; rotation locks, image/swatch theme extraction, click-to-select crosshair and individual swatch locks)
**Date:** 2026-12-16
**Repository:** https://github.com/sonuslucis-debug/CSSPaletteCreator (**public**, MIT; renamed from `CSS-Palette-Creator` on 2026-12-17, §18)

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
| Rotation locks (v1.1) | Per-variation padlock; locked tabs rotate by the same angle as the active palette and Reset with it, so selected palettes (e.g. Base, Light, Dark and custom variants) travel together |
| Image / swatch extraction (v1.2) | **From Image** dialog: upload/drop/paste an image or flat swatch (PNG/JPEG/WebP/GIF/BMP ≤ 25 MB), automatic dominant-colour extraction and manual crosshair pixel sampling, or hex/rgb/hsl text entry; anchor colour kept **exact** as `primary`, supporting roles follow the selected convention; apply as a new custom variation (`Image` / `Swatch`) or to the active tab; images stay local and are never stored |
| Individual swatch locks (v1.3) | Padlock on every role row per Base/variation; locked swatches are kept unchanged by direct edits (inputs disabled), Randomise, Wheel Shift and image apply; rotation-locked followers honour their own swatch locks; counters/hints show locked state; all-12-locked operations are safe no-ops; persisted in `baseLockedRoles` / `variation.lockedRoles` |
| Storage | Debounced autosave to OS app-data (`%APPDATA%` / Application Support) + explicit Save/Open `project.json` via native dialogs |
| Export | One `.css` file per selected variation, containing `:root` CSS custom properties |
| App styling | Supplied Jupiter Dark / Light house style (default: Jupiter Light), self-hosted Montserrat, supplied logo |
| App theme credit | Design and App Direction: **Sonus Lucis** |
| Code credit | **Built with DeepSeek V4.1 Flash 1214 via Opencode** |
| Licence | MIT © 2026 Sonus Lucis |
| Git | Single `main` branch, Conventional Commits, semver tags |

### Resolved auto-fill values

- `<project-name>` = **CSS Palette Creator**
- `<repo-name>` = **CSSPaletteCreator** — final repository slug (no hyphens/spaces). The requested override "CSS Palette Creator" contains spaces, which GitHub does not allow: v1.0–v1.3 were published as `CSS-Palette-Creator` (spaces replaced with hyphens), then on 2026-12-17 the repository was renamed to `CSSPaletteCreator` to remove the hyphens (§18). GitHub still refuses literal spaces (a PATCH to "CSS Palette Creator" normalises back to the hyphenated name), so joining the words is the closest valid slug. The folder-derived default would have been `css-palette-creator`.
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
11. **Image / swatch extraction (v1.2)** — create a convention-based palette around an exact anchor colour from an uploaded, dropped or pasted image or flat colour swatch: automatic dominant-colour extraction plus a manual crosshair sampler and hex/rgb/hsl text entry, with live 12-role preview and New variation / Apply to active options.
12. **Individual swatch locks (v1.3)** — lock any role on Base or a variation so it stays unchanged through direct edits, randomise, wheel shift, rotation-follower shifts and image-theme applies, with per-tab lock state saved in autosave/project files.

### 2.2 Out of scope

- Accounts, cloud sync, collaboration, sharing links, telemetry, ads, auto-updaters.
- Any network access or external API; image data leaving the device.
- Image/logo generation or print/CMYK workflows.
- Editing the user's real third-party apps or live-patching their CSS.
- Mobile or web-server builds.
- Multi-colour perceptual swatch clustering of an image, HEIC/RAW/TIFF/SVG decoders, colour books or Adobe swatch import (single-anchor image/swatch extraction is in scope from v1.2).

### 2.3 Nice-to-haves for later

- Additional export formats: JSON tokens, SCSS/LESS variables, Tailwind config.
- Export preview HTML bundle; project JSON export shortcut.
- macOS signed/notarised DMG; Windows code signing.
- Optional GitHub Actions CI running unit and Playwright tests.
- (Implemented in v1.3.0: individual swatch locks against randomise/shift/edit; rotation locks v1.1; image/swatch extraction v1.2.)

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
  baseLockedRoles: RoleKey[];     // individually locked swatches on Base (v1.3)
  rotationLockedIds: string[];    // ids ("base" or variation ids) that follow wheel shifts
}

interface Variation {
  id: string;                     // uuid
  name: string;                   // user-visible, editable, unique (case-insensitive)
  kind: 'auto-light' | 'auto-dark' | 'custom';
  palette: Palette | null;        // null for auto tabs (computed live from base);
                                  // snapshot palette for custom tabs
  origin: 'duplicate' | 'random' | 'empty' | 'detached' | 'image';
  lockedRoles: RoleKey[];         // individually locked swatches on this tab (v1.3)
}
```

- **Base** is always the first tab and cannot be deleted or duplicated over.
- **Light** and **Dark** are generated live from `base` in fixed tab order right after Base. They show a `LINKED` / `AUTO` tag and refresh whenever Base changes.
- Editing any role, randomising or wheel-shifting an auto tab **detaches** it into a `custom` variation (keeping its name and changing its tag to `CUSTOM`) so Base-driven regeneration never loses user edits. A detached variation is an ordinary custom tab that can be deleted. Auto tabs of kind `auto-light` / `auto-dark` cannot be deleted; if one is no longer present, the **+** menu offers "Add auto Light" / "Add auto Dark" to create a fresh live auto tab and restores it in the fixed Light → Dark order ahead of custom tabs.
- **Add variation:** Duplicate active, New randomised (uses selected convention), or New from Base (copy). Names auto-uniquified (`Light 2`, `Variation 3`, …).
- **Image/swatch variation (v1.2):** `addImageVariation(project, palette, 'image' | 'colour')` appends an unlocked `custom` variation with `origin: 'image'` named `Image` or `Swatch` (unique-numbered), copies the palette and makes it active. `addVariation` remains the manual/random path; image palettes are supplied by `generatePaletteFromAnchor`.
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
- Applying a shift commits a new palette relative to the session-start snapshot, so moving the slider/nudge buttons sets the cumulative angle since the session began. Reset restores the session-start snapshot.
- **Rotation locks (v1.1):** `project.rotationLockedIds` lists Base/variation ids that follow rotation. A rotation session stores the session-start palette of the active tab plus every locked follower (excluding the active tab). Moving to angle `A` writes `shiftPalette(snapshot, A)` to the active tab and each included follower; Reset (`0°`) restores all of them exactly. A session ends (fresh session at 0°) on tab change, palette edit, randomise or toggling any lock.
  - If Base rotates in the session (active is Base, or Base is a locked follower), auto Light/Dark tabs are **not** explicit followers: they follow through live derivation and stay `AUTO`.
  - If Base is not rotating and the active tab is custom, a locked auto Light/Dark follower is rotated explicitly via `applyPaletteToVariation`, which detaches it into a `CUSTOM` snapshot (same behaviour as directly editing an auto tab). Lock state is kept on that variation.
  - A locked custom follower (or detached auto follower) is written via `applyPaletteToVariation` to `shiftPalette(itsSnapshot, A)`. Unknown/removed ids are ignored. Lock toggles list ids in tab order; deleting a custom variation removes its lock; new variations start unlocked.

### 5.4 Individual swatch locks (v1.3)

- **Model helpers (`src/shared/project.ts`, `src/shared/colour.ts`):**
  - `toggleRoleLock(project, variationId, role)` adds/removes a role from `baseLockedRoles` (for `'base'`) or the matching variation's `lockedRoles`, always stored in canonical `ROLE_KEYS` order; unknown ids/roles return the project unchanged. `getLockedRoles(project, id)` returns a copy.
  - `mergeLockedRoles(current, next, lockedRoles)` returns a clone of `next` with locked roles copied from `current`; `palettesEqual(a, b)` compares all 12 roles. Used defensively in direct edit, randomise, image apply and preview code.
  - `shiftPalette(palette, degrees, lockedRoles = [])` rotates each role's HSL hue unless that role is in `lockedRoles`, in which case its hex is copied exactly. With no locks it behaves identically to the original function; with all 12 locked it is the identity.
  - `ResolvedVariation` exposes `lockedRoles` from Base/variation so UI and rotation sessions can read them; `parseProject` normalises `baseLockedRoles` and each variation's `lockedRoles` with missing/invalid/duplicate values dropped and legacy files defaulting to `[]`.
- **Per-tab semantics:** locks belong to the palette being viewed — Base has its own set; each variation (auto or custom) has an independent set. New, duplicated and image-created variations start unlocked; rename and auto-detach preserve locks; deleting a variation removes its locks with it.
- **Operations:**
  - Direct hex/picker edits: inputs are disabled for locked roles; `handlePaletteChange` merges locks and ignores no-op changes.
  - Randomise: generates a palette then merges locked roles from the active tab; if all 12 roles are locked nothing changes and an explanatory toast is shown; the toast notes locked swatches kept.
  - Wheel Shift: a shift session records each target's `lockedRoles` at session start (`lockedRolesById`) and rotates via `shiftPalette(snapshot, angle, locks)`; Reset restores snapshots exactly. If all 12 active roles are locked, angle changes are ignored (hint explains). Rotation-locked followers rotate using their own locks. Toggling any swatch lock starts a fresh rotation session (angle 0°, current colours preserved).
  - Image/swatch tool: when applying to the active tab, the modal computes the effective preview by merging active locked roles (`activePalette`, `activeLockedRoles`) — locked rows display **Locked**, the apply hint lists `Locked swatches kept: …`, and the Apply payload already contains those preserved values; App merges defensively and short-circuits when the result equals the active palette (all locked safe no-op toast). New-variation image apply remains fully unlocked.
  - Auto Light/Dark caveat: while a tab stays Auto it is live-derived from Base, so Base changes refresh it regardless of locks placed on the auto tab; locks on an auto tab apply when that tab itself is edited/shifted/randomised/receives an image theme (which detaches it to Custom and preserves the locked values). UI auto hint explains this.

### 5.5 Contrast helpers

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
- **Individual swatch locks (v1.3):** each role row begins with a 20×24 padlock button (`aria-pressed`, `aria-label` Lock/Unlock `<Role>` swatch, `data-testid="role-lock-<role>"`). Locked rows have `data-locked="true"` and an accent-tinted background; colour picker and hex input are disabled. Panel strip count reads `12 roles · N locked`; a hint below the list shows locked count or an all-12-locked explanation. Wheel Shift hint switches to `N locked swatch(es) stay fixed; other roles rotate.` or the all-locked message. Tooltips explain lock behaviour.
- **Randomise panel:** convention `<select>` (plus short description of current convention) and a "Randomise" button. Each click applies immediately to the active variation (detaching auto tabs).
- **Wheel Shift panel:** circular hue wheel (SVG) showing the hue ring and markers for chromatic roles; draggable rotation handle; range slider (`0–360°` cumulative shift for the current session); numeric angle input; `−15°`, `−1°`, `+1°`, `+15°` nudge buttons; and `Reset`. Live preview while dragging, commit on release/change.
- **Rotation locks (v1.1):** a padlock toggle button in the variation toolbar (`Lock` / `Locked`, `aria-pressed`) controls the active tab; a **Follow rotation** section in the Wheel Shift panel lists every tab as a lock chip (padlock + name, `aria-pressed`) with a locked count and hint. Locked tabs show a small padlock icon on their tab. The hint reads "Locked tabs rotate with the active palette. Lock Base to carry auto Light and Dark along on any shift." Changing any lock resets the wheel angle to 0° while keeping the current colours.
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
  "activeVariationId": "base",
  "rotationLockedIds": ["base", "auto-light", "auto-dark"]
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
- Rotation locks: default empty, toggle add/remove, tab-order normalisation, unknown ids ignored, delete cleanup, explicit `applyPaletteToVariation` for Base/custom/auto-detach/unknown, project JSON round-trip, legacy files without locks, invalid lock entries filtered.
- Individual swatch locks (v1.3): default Base/variation lock arrays empty; toggleRoleLock add/remove on Base and variations with canonical role order, unknown variation ignored; resolved tabs expose lockedRoles; auto detach preserves lockedRoles; mergeLockedRoles copies only locked roles and ignores invalid names; palettesEqual; new/duplicated/image variations start unlocked; rename preserves locks; selective shiftPalette leaves locked roles exact while shifting others, no-lock parity and all-locked identity; project JSON round-trip, legacy missing fields default empty, invalid/duplicate lock entries filtered and ordered.
- Image/swatch extraction (v1.2): CSS colour text parsing (hex, rgb/rgba comma/space/percent, hsl/hsla with deg/alpha); `generatePaletteFromAnchor` exact primary for every convention, deterministic seeds, relative hue offsets from anchor hue including wrap-around, dark/light ground defaulting, free and achromatic anchors, invalid anchor rejection; pixel sampling bounds, transparent skip (alpha < 16), semi-transparent flatten over white, dominant colour exact on flat swatches, majority bucket, bucket averaging, stride sampling on large images, all-transparent/empty returns null; `addImageVariation` naming/origin/lock defaults and JSON round-trip with origin fallback.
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
14. **Rotation locks (v1.1):** toolbar lock toggle and Wheel Shift lock chips toggle and persist across relaunch (autosave `rotationLockedIds`); shifting Base rotates locked custom followers and auto Light/Dark follow via Base while staying Auto; Reset restores active and locked followers together; locking Base makes a custom shift rotate Base and carry auto Light/Dark without detaching; unlocking a tab stops it following; with Base unlocked, locked auto tabs follow a custom shift by detaching into shifted Custom snapshots; lock icons show on locked tabs.
15. **Image/swatch tool (v1.2, scenarios 14a–14c):** 14a flat colour text entry/inline validation, exact primary preview, convention selection and relative hue offsets, creating a unique custom `Swatch` variation with origin `image`, autosave/prefs persistence; 14b file upload, non-image/corrupt/fully-transparent errors, automatic dominant-colour extraction on a two-colour image, manual crosshair click/hover sampling (position, anchor, mode tag), re-enabling auto dominant, triadic prefixed off the anchor, applying to active Base while auto Light/Dark remain auto; 14c clipboard image paste and drag-and-drop replace with flat swatch images, exact primary from both, creating an `Image` variation with origin `image` in autosave.
16. **Individual swatch locks (v1.3, scenarios 15a–15c):** 15a locking Base Primary/Accent disables picker/hex, updates counters/hints, randomise preserves locked roles and changes others with toast note, 60° shift rotates only unlocked roles and Reset restores, image apply active preview marks locked roles **Locked**, lists `Locked swatches kept: Primary, Accent.` and keeps their values, autosave holds `baseLockedRoles`, relaunch restores pressed locks/disabled inputs and locked values still survive randomise; 15b all-12-locked Base blocks randomise (toast), ignores shift input at 0°, leaves active image apply unchanged with safe toast and unlocks cleanly, Base vs auto Light locks are independent, locking Primary on auto Light and randomising detaches to Custom while keeping the locked Primary value (`lockedRoles: ['primary']` in autosave); 15c rotation-locked custom follower with locked Accent rotates only unlocked roles under Base's 45° shift and resets with Base.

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
| **M6 — Release build** | Version 1.0.0 portable EXE built and smoke-tested offline; tag `v1.0.0`; docs finalised | Portable EXE verified; release tagged; repo made public on user approval (completed 2026-12-17, §18) |

Each milestone ends with a Conventional Commit (or a small series) pushed to `main`, and a short progress summary to the user. No milestone starts without the previous milestone's exit criteria being met.

---

## 11. Assumptions, risks & mitigations

- **Repo slug:** final slug is `CSSPaletteCreator` (public since 2026-12-17, §18). v1.0–v1.3 used `CSS-Palette-Creator` because GitHub rejects spaces; the user later asked to lose the hyphens, so the repository and remote were renamed. The historical links in §13–§17 were updated to the new path.
- **Unsigned Windows EXE:** no signing certificate is available, so SmartScreen may warn on first run. Documented in README; signing can be added later if a certificate is supplied.
- **Electron size:** portable EXE will be roughly 100–120 MB; accepted as part of the Electron stack choice (fully self-contained, no runtime install).
- **macOS:** config is included, but DMG builds/notarisation must be run and verified on a Mac later; not part of Windows v1 acceptance.
- **Palette contrast:** automatically derived palettes target WCAG AA for key text/background pairs, but arbitrary user edits can create low-contrast palettes; the UI surfaces contrast badges rather than blocking the user's creative choices.
- **Fonts:** commit the supplied Montserrat files and `OFL.txt` with the project; they are bundled locally, never downloaded at runtime.

---

## 12. Repository setup performed at M0

- Initialised git on `main`.
- Committed: questionnaire answers, this plan, README, MIT licence, `.gitignore`, supplied `style/` assets.
- Created private GitHub repository `sonuslucis-debug/CSS-Palette-Creator` and pushed `main` (renamed `sonuslucis-debug/CSSPaletteCreator` and made public on 2026-12-17, §18).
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

`release/` and build outputs remain untracked by git (see `.gitignore`); the built portable EXE stays in the local `release/` folder. The repository was kept **private** through v1.3.0 and made **public** on 2026-12-17 (§18).

---

## 14. v1.1.0 feature addition — rotation locks (2026-12-16)

### 14.1 Request

Add a lock icon for colour rotation so that when the user shifts a palette around the colour wheel, other selected "locked" palettes follow suit — allowing light and dark variations (and any other locked variations) to travel together.

### 14.2 Behaviour implemented

- **Per-variation lock:** every Base/variation tab can be locked or unlocked. State is stored in `Project.rotationLockedIds` (tab order, Base first) and persisted in autosave and project JSON. Legacy files without the field open with no locks; unknown/duplicate ids are filtered on load.
- **Controls:**
  - A padlock toggle button in the variation toolbar (`Lock` / `Locked`, `aria-pressed`) toggles the active tab.
  - A **Follow rotation** section at the bottom of the Wheel Shift panel lists every tab as a lock chip (padlock + name, `aria-pressed`) with a locked count and explanatory hint.
  - Locked tabs display a small padlock icon on the tab.
- **Rotation semantics:**
  - A rotation session snapshots the active tab and every other locked tab that will rotate explicitly.
  - At angle `A`, the active tab and each locked follower are written as `shiftPalette(itsSessionStartPalette, A)`; Reset (`0°`) restores all of them exactly.
  - **Base rotating** (active Base, or Base is a locked follower of a custom tab): auto Light/Dark tabs are not written explicitly — they follow live derivation from the rotated Base and remain `AUTO`, so light and dark travel with Base without detaching.
  - **Base not rotating, active custom tab, locked auto follower:** the auto tab follows by detaching into a `CUSTOM` snapshot shifted by `A` (consistent with existing auto-tab edit semantics).
  - Changing any lock or switching/editing/randomising starts a fresh rotation session (angle resets to 0°; current colours remain).
  - New variations start unlocked; deleting a custom variation removes its lock; locks are independent of direct hex edits, randomise and delete.
- **Files touched:** `src/shared/types.ts` (`rotationLockedIds`), `src/shared/project.ts` (`applyPaletteToVariation`, `toggleRotationLock`, `isRotationLocked`, `parseProject`, `deleteVariation`, `createDefaultProject`), `src/renderer/App.tsx` (follower-aware shift session, lock handler, toolbar toggle, props), `src/renderer/components/LockIcon.tsx` (new padlock SVG), `VariationTabs.tsx` (tab lock icon), `WheelShiftPanel.tsx` (Follow rotation chips), `styles/app.css` (lock styling), plus tests/docs/screenshots.

### 14.3 Verification (v1.1.0)

| Check | Result |
|---|---|
| `npm run typecheck` | Pass |
| `npm test` | **79 passed** in 5 files (5 new/updated rotation-lock tests in `tests/unit/project.test.ts`) |
| `npm run test:e2e` | **14 passed** (new scenario 13 covers lock UI, autosave/relaunch persistence, Base/custom/auto follower behaviour, Reset, unlock, detach-on-follow; layout scenario 12 still passes at 1920×1080 with the new lock controls and no page/panel scrolling) |
| Screenshots regenerated | `docs/screenshots/` show padlock toggle/tab icons/Follow rotation chips on all four tabs (Jupiter Light and Dark views) |
| `npm run dist` | `release/CSS-Palette-Creator-1.1.0-portable.exe` — **106.6 MB** (111,778,225 bytes), SHA-256 `1502CF9E247022CE3497F48C9F64D4B2F9AAB1BF30DBC108A3073937E02B3BB0` |
| `npm run smoke:packaged` | **Pass** — version 1.1.0 packaged app loads, starts in Jupiter Light, edits persist |
| `npm run smoke:portable` | **Pass** — portable 1.1.0 EXE launches via CDP, starts in Jupiter Light, edits persist, no console errors |
| Release | Tag `v1.1.0` + GitHub release with portable EXE asset: https://github.com/sonuslucis-debug/CSSPaletteCreator/releases/tag/v1.1.0 |

---

## 15. v1.2.0 feature addition — image / swatch theme extraction (2026-12-16)

### 15.1 Request

Allow an image or flat colour swatch to be uploaded/pasted into the app and extrapolate a theme from a colour indicated by the user, based on the current colour conventions. Confirmed preferences: the sampled colour is used **exactly as `primary`**, include an **automatic dominant-colour extraction option**, and provide a **crosshair style** for manually targeting a colour.

### 15.2 Behaviour implemented

- **Entry point:** new **From Image** header button opens the `Create from image or swatch` modal (`ImageThemeModal`, size `xl`).
- **Image input:** hidden file input (`Choose Image…` / `Choose Another…`), drag-and-drop onto the sampler, and clipboard paste (`Ctrl+V` via a document `paste` listener while the modal is open). Supported decoders are Chromium-native PNG, JPEG, WebP, GIF and BMP; maximum file size 25 MB. No image bytes leave the renderer; no main-process/network changes were needed.
- **Decoding/sampling:** `createImageBitmap(file)` draws the image into an in-memory canvas scaled down to at most 800×560; pixel reads use `getImageData`. Canvas display is limited to 460×330 inside a checkerboard-backed stage; pointer coordinates map to image pixels using the wrapper rect. Large/tiny images are letterboxed inside their own wrapper with CSS `image-rendering: pixelated` for images ≤ 32 px on either axis.
- **Manual crosshair:** `.sample-crosshair` overlays full-span vertical/horizontal 1px hairlines (white with dark halo) and a 20px ring with a 6px centre dot at `--cross-x` / `--cross-y`; the dot shows the hovered preview colour (`--sample-color`) or the committed anchor when not hovering. Pointer hover moves the crosshair and shows a live **preview** of the pixel under it (hint text and centre dot) while leaving the anchor, primary preview and auto-dominant state untouched. **Clicking** commits the pixel under the crosshair to the anchor, switches auto mode off, records the clicked position as the selected point, and parks the crosshair there; moving afterwards previews other pixels without altering the selected colour until the next click. Pointer leave snaps the crosshair back to the selected point. Touch/pen drag aims with preview and commits on release. Out-of-bounds is clamped; clicking a fully transparent pixel (alpha < 16) leaves the anchor unchanged and shows a notice; semi-transparent pixels are composited over white.
- **Automatic dominant-colour extraction:** `extractDominantColour(imageData)` samples opaque pixels with a stride capped near 120 000 samples, buckets them into 4096 4-bit-per-channel sRGB bins, picks the most populated bucket (tie-break lower key), averages its actual pixels (so a flat swatch returns its exact colour) and finds the sampled pixel closest to that mean as the crosshair position; returns `{ hex, x, y, share, opaqueSamples }` or null when no opaque pixels exist. On image load auto mode is enabled and the dominant colour becomes the anchor; the `Auto dominant colour` checkbox re-runs extraction when checked again (disabled without an image). `share` is surfaced in the hint as a percentage of sampled pixels.
- **Flat colour entry:** text field accepts hex (`#rgb`/`#rrggbb`/bare), `rgb()`/`rgba()` (comma or space separated, numeric or percent channels) and `hsl()`/`hsla()` (number or `deg` hue); alpha is ignored. `parseColourValue` returns canonical hex or null; invalid input shows an inline error and leaves Apply disabled. `Enter` or **Use colour** applies the value, clears any loaded image, switches the suggested new-variation name to `Swatch` and shows the anchor swatch/hex.
- **Anchor and preview:** anchor readout shows a 40px swatch and monospace hex (`Anchor → Primary (exact)`); the preview lists all 12 roles with swatches and hexes, with the Primary row highlighted and tagged **Exact**. Convention select reuses all 8 existing conventions and descriptions. Preview uses `generatePaletteFromAnchor(convention, anchorHex, { seed: stableSeed(`${anchorHex}:${convention}:${scheme}`), scheme })` where `scheme` is the active tab's light/dark ground; supporting chromatic roles take the convention's hue offsets from the anchor hue (or independent random hues for `free`) with the existing S/L templates, and neutrals are tinted from the anchor hue. `primary` is set to the normalized anchor hex without any tuning.
- **Apply modes:** radio choice defaults to `New variation (<unique Image/Swatch name>)`, which calls `addImageVariation` (custom, unlocked, origin `image`, appended, made active). `Apply to “<active>”` writes through `applyPaletteToActive` (Base updates so auto Light/Dark follow; custom is replaced; auto tab detaches to a Custom snapshot). Applying also updates the app's current convention preference to the convention chosen in the modal and closes the modal with a success/info toast. Cancel/Esc closes without changing the project or preferences.
- **Errors/edge cases:** non-image files, empty files, files over 25 MB, corrupt/undecodable images and fully transparent images show inline error callouts; stale async decodes are ignored via a load token and unmount ref; the last valid image remains if a replacement fails. Truncated/missing colour values are rejected. Pasted clipboard text colours outside an editable field are accepted as a convenience.
- **Files added:** `src/shared/image.ts` (`sampleImagePixel`, `extractDominantColour`, alpha flattening), `src/renderer/components/ImageThemeModal.tsx`; **files updated:** `src/shared/colour.ts` (`parseColourValue`), `src/shared/harmony.ts` (`generatePaletteFromAnchor`), `src/shared/project.ts` (`addImageVariation`), `src/shared/types.ts` (origin `image`, image-theme result/source types), `src/renderer/components/Modal.tsx` (size `xl`), `src/renderer/App.tsx` (header entry, modal wiring, apply handler, origin description), `src/renderer/styles/app.css` (extractor UI/crosshair styles), tests, docs and screenshot capture.
- **Images are not persisted:** autosave and project JSON store only palettes and variation metadata (`origin: 'image'`), never image bytes or data URLs.
- **Stability / GPU:** `app.disableHardwareAcceleration()` is called in `src/main/index.ts` before the app is ready, so development, tests, screenshot capture, packaged and portable launches all use software rendering. This was added after whole-screen tiled black/banded artefacts were observed on the user's machine during GPU-accelerated automated runs. The full 17-test E2E suite, screenshot capture and packaged/portable smoke checks all pass with software rendering enabled.

### 15.3 Verification (v1.2.0)

| Check | Result |
|---|---|
| `npm run typecheck` | Pass |
| `npm test` | **107 passed** in 6 files (new `tests/unit/image.test.ts` with 10 tests; 7 new colour parsing tests; 12 new anchor-generation tests; 2 new image-variation tests) |
| `npm run test:e2e` | **17 passed** (new `tests/e2e/image.spec.ts`: 14a–14c covering text colour, exact primary, conventions, upload/drop/paste, auto dominant, manual crosshair, errors, apply to Base/new variation, origin persistence; existing 14 scenarios still pass including 1920×1080 layout) |
| Screenshots regenerated | `docs/screenshots/05-image-tool.png` added showing the extractor with an image, dominant extraction, crosshair and preview; 01–04 refreshed with the `From Image` header button |
| `npm run dist` | `release/CSS-Palette-Creator-1.2.0-portable.exe` — **106.6 MB** (111,779,449 bytes), SHA-256 `EC490DB8FB5CE97145FE820A3CED4D5CC0C3FF3511C7E99AF7C481488ECD6EA9` |
| `npm run smoke:packaged` | **Pass** — version 1.2.0 packaged app loads, starts in Jupiter Light, edits persist |
| `npm run smoke:portable` | **Pass** — portable 1.2.0 EXE launches via CDP, starts in Jupiter Light, edits persist, no console errors |
| Release | Tag `v1.2.0` + GitHub release with portable EXE asset: https://github.com/sonuslucis-debug/CSSPaletteCreator/releases/tag/v1.2.0 |

---

## 16. v1.2.1 bug fix — click-to-select crosshair semantics (2026-12-16)

### 16.1 Reported issue

"The crosshair selection isn't working as I intended. It's not selecting properly, with a click, the crosshair still changes the current colour when moved." In v1.2.0 the sampler updated the anchor colour live on every pointer move, including after a click, so clicking did not behave as a committed selection and the primary colour kept changing as the pointer moved.

### 16.2 Behaviour fixed

- **Hover is now preview-only:** moving over the image moves the crosshair and updates a hover preview (hint text `Crosshair preview #rrggbb — click to select this colour.`, centre target dot colour via `--sample-color`). Hovering no longer changes the anchor colour, the primary preview swatch, the `Anchor → Primary (exact)` readout, `Auto dominant colour` or the mode tag.
- **Click commits the selection:** left mouse click (pointerdown) on the image selects the pixel under the crosshair: anchor/primary update to that exact colour, the clicked position is stored as the selected point, the crosshair parks there, the hint clears, auto mode switches off (`Manual crosshair` tag) and the toast/preview remain stable.
- **Moving after a click no longer changes the selected colour:** subsequent pointer movement previews new pixels (crosshair position, centre dot preview colour and hint) while the anchor and primary palette stay on the clicked colour until the next click.
- **Pointer leave** returns the crosshair to the selected pixel and clears hover preview/notices; the anchor is unchanged.
- **Touch / pen:** pointerdown + drag previews under the crosshair with pointer capture; releasing commits the final pixel. Cancel restores the selected point.
- **Transparent clicks:** clicking a transparent pixel does not alter the anchor; a notice `Transparent pixel — click a coloured area to select.` is shown. Hover over transparent pixels shows a preview hint that the pixel is transparent.
- **Auto dominant toggle:** checking it re-extracts the dominant colour, sets it as the selected point and parks the crosshair there; unchecking keeps the current selection and parks the crosshair at the selected point.
- **Text colour** selection clears any selected image point/hover state as before.
- **Files touched:** `src/renderer/components/ImageThemeModal.tsx` (new `selectedPoint`/`hover` state, preview vs commit handlers, pointer up/cancel/leave handlers, hint and crosshair colour logic, touch release selection), `tests/e2e/image.spec.ts` (scenario 14b expanded with regression assertions for hover-without-change, click commit, move-after-click stability, pointer-leave snap-back, second click, auto toggle preview), README/PLAN wording, version bump to 1.2.1.

### 16.3 Verification (v1.2.1)

| Check | Result |
|---|---|
| `npm run typecheck` | Pass |
| `npm test` | **107 passed** in 6 files |
| `npm run test:e2e` | **17 passed** (updated 14b proves hover preview does not change anchor/primary or auto state; click selects and switches mode; moving after click previews but keeps selected colour; pointer leave snaps back; second click commits; auto toggle re-extracts and hover still does not change anchor; all earlier scenarios still pass with software rendering) |
| Screenshots regenerated | `docs/screenshots/` refreshed at v1.2.1; 05 shows the crosshair parked on the auto-dominant representative pixel |
| `npm run dist` | `release/CSS-Palette-Creator-1.2.1-portable.exe` — **106.6 MB** (111,782,465 bytes), SHA-256 `62A57D8F15CED0214A07EA6246B545DA968537444BF06310EA058DF1BF4E2D51` |
| `npm run smoke:packaged` | **Pass** — version 1.2.1 packaged app loads, starts in Jupiter Light, edits persist |
| `npm run smoke:portable` | **Pass** — portable 1.2.1 EXE launches via CDP, starts in Jupiter Light, edits persist, no console errors |
| Release | Tag `v1.2.1` + GitHub release with portable EXE asset: https://github.com/sonuslucis-debug/CSSPaletteCreator/releases/tag/v1.2.1 |

---

## 17. v1.3.0 feature addition — individual swatch locks (2026-12-16)

### 17.1 Request

The user requested individual swatch locks; the remaining nice-to-haves are deferred until after they have tested the app on their main PC. This implements per-role padlocks that protect individual swatches from changes, complementing the whole-palette rotation locks added in v1.1.0.

### 17.2 Behaviour implemented

- **Per-role padlock UI:** every role row in the Palette panel now starts with a lock button (`LockIcon`, `aria-pressed`, accessible label `Lock`/`Unlock <Role> swatch`, test id `role-lock-<role>`). Locked rows are tinted (`data-locked="true"`), show the closed padlock, and disable both the native colour picker and hex input with explanatory titles. The panel strip count becomes `12 roles · N locked`, a new `role-lock-hint` explains protection/all-locked state, and the Wheel Shift hint updates to `N locked swatch(es) stay fixed; other roles rotate.` or the all-12-locked message.
- **Per-tab ownership:** Base has `baseLockedRoles`; every variation (auto or custom) has `lockedRoles`; both are `RoleKey[]` stored in canonical `ROLE_KEYS` order. New, duplicated and image-created variations start unlocked; rename and auto-detach preserve locks; variation deletion removes its locks with the variation.
- **Protected operations:**
  - *Direct edits:* picker/hex disabled; `handlePaletteChange` defensively runs `mergeLockedRoles` and ignores no-op changes.
  - *Randomise:* generated palette is merged with active locked roles; toast notes `N locked swatch(es) kept`; all 12 locked → no change and an explanatory toast.
  - *Wheel Shift:* `ShiftSession.lockedRolesById` captures each target's locks at session start; rotation calls `shiftPalette(from, angle, locks)`, leaving locked roles fixed while unlocked roles rotate; Reset restores exact session-start palettes; rotation-locked followers rotate using their own locks (auto followers that follow via Base still derive from Base). All 12 active roles locked → shift input ignored at 0°, hint explains. Toggling any swatch lock starts a fresh rotation session (angle 0°, colours preserved).
  - *Image/swatch tool:* `ImageThemeModal` receives `activePalette` and `activeLockedRoles`; when Apply mode is the active tab, the preview uses `mergeLockedRoles(activePalette, previewPalette, activeLockedRoles)`, locked rows show **Locked** instead of **Exact**, and the hint appends `Locked swatches kept: <Role names>.`. The Apply payload carries those effective values; `handleImageThemeApply` merges defensively and short-circuits to a safe no-op toast if the effective palette equals the active palette (e.g. all 12 locked). New-variation image applies remain fully generated and unlocked.
- **Auto Light/Dark caveat:** auto tabs remain live-derived from Base; Base changes refresh them independently of locks placed on the auto tab. Locks on an auto tab apply when that tab itself is changed (randomise/shift/edit/apply), which detaches it to Custom while keeping its locked values. The existing auto-tab hint and README/PLAN copy explain this.
- **Persistence / compatibility:** `parseProject` normalises `baseLockedRoles` and per-variation `lockedRoles`, dropping non-string/unknown/duplicate entries and ordering canonically; files missing these fields (all earlier versions) load with empty locks. Save/Open and autosave round-trip tested.
- **Files touched:** `src/shared/types.ts` (`Project.baseLockedRoles`, `Variation.lockedRoles`, `ResolvedVariation.lockedRoles`), `src/shared/colour.ts` (`shiftPalette` optional locked roles), `src/shared/project.ts` (`toggleRoleLock`, `getLockedRoles`, `mergeLockedRoles`, `palettesEqual`, parse/default/add-variation/resolve updates), `src/renderer/components/PalettePanel.tsx` (lock column, disabled inputs, hints), `WheelShiftPanel.tsx` (locked count hint), `ImageThemeModal.tsx` (effective preview, Locked tag, apply hint suffix), `App.tsx` (lock handler, protected edit/randomise/shift/image apply, new props), `styles/app.css` (5-column role row, lock button, locked row/disabled input styling, responsive columns), unit tests (`project.test.ts`, `colour.test.ts`, `derive.test.ts` fixture), new `tests/e2e/swatch-locks.spec.ts` (15a–15c), README/PLAN/questionnaire, version bump to 1.3.0.

### 17.3 Verification (v1.3.0)

| Check | Result |
|---|---|
| `npm run typecheck` | Pass |
| `npm test` | **113 passed** in 6 files (new role-lock tests: 5 in `project.test.ts`, selective shift in `colour.test.ts`) |
| `npm run test:e2e` | **20 passed** (new `tests/e2e/swatch-locks.spec.ts` 15a–15c; existing 17 scenarios pass with software rendering and updated layout) |
| Screenshots regenerated | `docs/screenshots/` refreshed at v1.3.0 showing the per-row padlock column and locked-state hint/controls |
| `npm run dist` | `release/CSS-Palette-Creator-1.3.0-portable.exe` — **106.6 MB** (111,781,938 bytes), SHA-256 `A64432EE4154C1D05ECCA360C720AEE5030B524AD18A6D3C5CE46DD2AE1F92F9` |
| `npm run smoke:packaged` | **Pass** — version 1.3.0 packaged app loads, starts in Jupiter Light, edits persist |
| `npm run smoke:portable` | **Pass** — portable 1.3.0 EXE launches via CDP, starts in Jupiter Light, edits persist, no console errors |
| Release | Tag `v1.3.0` + GitHub release with portable EXE asset: https://github.com/sonuslucis-debug/CSSPaletteCreator/releases/tag/v1.3.0 |

---

## 18. Repository rename and public release (2026-12-17)

### 18.1 Request

Rename the repository "CSS Palette Creator" to lose the hyphens, ensure all supporting documents are up to date, then make the repository public.

### 18.2 Actions performed

- **Rename:** GitHub rejects literal spaces and normalises `"CSS Palette Creator"` back to `CSS-Palette-Creator` (PATCH returned HTTP 422 "name same name"), so the hyphens were removed by joining the words: repository renamed via GitHub API to **`CSSPaletteCreator`** — https://github.com/sonuslucis-debug/CSSPaletteCreator. Local `origin` updated to `https://github.com/sonuslucis-debug/CSSPaletteCreator.git`.
- **Visibility:** changed from private to **public** on 2026-12-17 (visibility-change consequences accepted). All tags (`v1.0.0`–`v1.3.0`) and releases remain attached; GitHub redirects the old `CSS-Palette-Creator` URLs to the new repository.
- **Release asset:** the v1.3.0 asset keeps its build filename `CSS-Palette-Creator-1.3.0-portable.exe` (106.6 MB, SHA-256 `A64432EE4154C1D05ECCA360C720AEE5030B524AD18A6D3C5CE46DD2AE1F92F9`); no app code, binary, tag or release contents changed for the rename.
- **Metadata:** repository description updated to cover palette creation from scratch, images or swatches, and discovery topics added.

### 18.3 Documents updated

- **`README.md`:** added the public repository source link, linked the download step directly to the v1.3.0 release under the new repository path, and refreshed the project summary to mention image/swatch palette creation.
- **`PLAN.md`:** top repository line now shows the public `CSSPaletteCreator` URL; resolved auto-fill values and repo-slug notes explain the rename; §10/§11/§12/§13 status notes updated from "private / pending public" to the final public state; every release URL in §14–§17 points to the new repository path; this §18 added. Historical portable EXE filenames remain unchanged because those are build artefacts, not repository URLs.
- **`app-specification-questionnaire.txt`:** status header records the rename/public release; answer 8.1 shows the new repository URL and rename explanation; answer 8.2 records that the repository was private initially and made public on 2026-12-17.

### 18.4 Verification

| Check | Result |
|---|---|
| Repository name / URL | `sonuslucis-debug/CSSPaletteCreator` — https://github.com/sonuslucis-debug/CSSPaletteCreator |
| Visibility | Public (`isPrivate: false`) |
| Default branch | `main`, local `main` tracking `origin/main` |
| Releases preserved | `v1.0.0`, `v1.1.0`, `v1.2.0`, `v1.2.1`, `v1.3.0` with portable EXE assets; latest `v1.3.0` reachable under the new URL |
| Docs grep | No remaining old repository URL (`https://github.com/sonuslucis-debug/CSS-Palette-Creator`) in README/PLAN/questionnaire; only intentional historical slug/asset-name mentions remain |
| Code/tests | No application source changed in this step; last verified v1.3.0: typecheck pass, 113 unit tests, 20 E2E tests, packaged/portable smoke pass |
