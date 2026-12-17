# CSS Palette Creator

A self-contained, offline Windows desktop app for creating CSS colour palettes from scratch, images or flat colour swatches, randomising them with colour conventions, rotating palettes around the colour wheel, previewing them on a mock desktop UI, comparing variations side by side, and exporting ready-to-use CSS custom properties.

![CSS Palette Creator main window — Jupiter Light app chrome](docs/screenshots/01-main-jupiter-light.png)

**Version 1.3.0** · Windows 10/11 portable EXE · Fully offline · MIT licence · [Source on GitHub](https://github.com/sonuslucis-debug/CSSPaletteCreator)

---

## Download and run

1. Download `CSS-Palette-Creator-1.3.0-portable.exe` from the [v1.3.0 release](https://github.com/sonuslucis-debug/CSSPaletteCreator/releases/tag/v1.3.0) (or build it locally with `npm run dist`, output goes to `release/`).
2. Double-click the EXE. It is fully portable: no installer, no admin rights and no runtime to install.
3. The app opens in the **Jupiter Light** app chrome with the starter **Jupiter** theme and its **Base**, **Light** and **Dark** tabs.

> The EXE is currently unsigned, so Windows SmartScreen may show a warning on first run. See [Known limitations](#known-limitations).

Release build (v1.3.0): **106.6 MB** — SHA-256 `A64432EE4154C1D05ECCA360C720AEE5030B524AD18A6D3C5CE46DD2AE1F92F9`

---

## Features

- **Create from image or swatch (v1.2)** — press **From Image** to open the theme extractor:
  - **Upload, drop or paste** an image or flat colour swatch (PNG, JPEG, WebP, GIF or BMP up to 25 MB). Images stay on the device and are never uploaded.
  - **Automatic dominant-colour extraction** runs when an image loads (and can be toggled with *Auto dominant colour*): the most frequent colour bucket is averaged and the crosshair jumps to a representative pixel.
  - **Manual crosshair targeting** — move the pointer over the image to aim: the crosshair lines, centre ring and hint preview the hovered pixel without changing the selected colour. **Click** to select/commit that colour; moving afterwards keeps previewing pixels but does not change the selected colour until the next click. Leaving the image snaps the crosshair back to the selected pixel. Touch/pen users drag to aim and release to select. Transparent pixels cannot be selected; semi-transparent pixels are composited over white.
  - **Flat colour entry** — type or paste a hex, `rgb()`/`rgba()` or `hsl()`/`hsla()` value instead of using an image.
  - **Exact anchor as Primary** — the sampled or entered colour becomes `primary` unchanged (marked *Exact* in the preview); supporting roles use the chosen convention's hue offsets from the anchor hue, neutrals are tinted from it, and the palette uses the active tab's light/dark ground.
  - **Apply** as a new custom variation named **Image** or **Swatch** (unlocked, origin `image`) or directly to the active tab (Base updates and auto Light/Dark follow; custom is replaced; an auto tab detaches to Custom).
- **Create from scratch** — edit 12 semantic colour roles with a native colour picker or hex field:
  `primary`, `secondary`, `accent`, `background`, `surface`, `text`, `textMuted`, `success`, `warning`, `danger`, `info`, `border`.
  Live contrast badges show each role against the palette background. Invalid hex is rejected inline; 3-digit shorthand (e.g. `#abc`) is expanded.
- **Randomise with colour conventions** — Monochromatic, Analogous, Complementary, Split-Complementary, Triadic, Tetradic, Square and Free. All chromatic roles participate in the chosen harmony; neutrals are tinted from the anchor hue. Randomising keeps the active tab's light/dark scheme.
- **Wheel shift** — rotate every role's hue by the same angle (0–360°) using a draggable hue ring, slider, numeric field or ±1°/±15° nudge buttons. Reset restores the starting palette.
- **Individual swatch locks (v1.3)** — every role row has a padlock button that protects that swatch on the current Base or variation tab. Locked swatches are kept unchanged by direct edits (colour picker/hex are disabled), Randomise, Wheel Shift and image-theme Apply; they are highlighted with live lock counters/hints and persist in autosave and project JSON. Rotation-locked followers respect their own swatch locks while rotating, and locking all 12 roles makes randomise/shift/image-apply safe no-ops with an explanatory message.
- **Rotation locks** — give each variation a padlock so selected palettes travel together around the colour wheel. Locked tabs rotate by the same angle as the active palette and Reset together. Lock Base to carry the auto Light and Dark variations along on any shift, keeping light and dark themes in step.
- **Variations as tabs** — a named overall theme plus a master **Base**, live auto-derived **Light** and **Dark** tabs, and custom tabs you can duplicate, randomise or copy from Base. Rename the theme and each variation independently; delete custom tabs with confirmation.
  - Editing, randomising or wheel-shifting an auto tab detaches it into a **Custom** snapshot so Base changes no longer overwrite it.
  - Missing auto Light/Dark tabs can be re-added from the **+** menu.
- **Rich mock desktop preview** — the active palette drives a framed mock app window (sidebar, top bar, stat cards, buttons, form fields, select, checkbox/radio, toggle, table, progress bars, status tags, alert, tabs) and a floating confirmation dialog. Every colour comes from your palette roles.
- **Compare view** — see every variation side by side with its own mini mock desktop and swatch strip; click **Use** to activate one.
- **Export CSS** — choose any subset of variations and a destination folder; the app writes one `.css` file per variation using `:root` CSS custom properties, e.g. `jupiter--base.css`, `jupiter--light.css`. Existing files trigger an explicit overwrite confirmation.
- **Persistence** — debounced local autosave plus explicit Save/Open of a project `.json` file via native dialogs. A corrupt autosave is backed up and reported instead of crashing.
- **App chrome themes** — ships with both supplied Jupiter stylesheets and Montserrat fonts; **Jupiter Light is the default**, switch to **Jupiter Dark** from the header. The choice persists. Switching app chrome never changes the palette being edited.
- **About dialog** — logo, version, credits, licence and offline statement.
- **Completely offline** — no accounts, telemetry, remote fonts, CDNs, auto-update checks or network requests.

---

## Screenshots

| Compare view (Base, Light, Dark and a custom variation) | Jupiter Dark app chrome with the auto Light variation |
|---|---|
| ![Compare view](docs/screenshots/02-compare-view.png) | ![Jupiter Dark chrome](docs/screenshots/03-main-jupiter-dark.png) |

![Export CSS dialog](docs/screenshots/04-export-dialog.png)

![Create from image or swatch dialog with automatic dominant extraction and manual crosshair](docs/screenshots/05-image-tool.png)

---

## Usage guide

### Theme and tabs

- Edit the overall theme name in the **Theme** field in the header (`Enter` or blur commits; blank falls back to “Untitled Theme”).
- The tab strip holds **Base** (the master palette), live **Light** and **Dark** tabs, and any custom tabs you add.
- Use the toolbar buttons to **Rename**, **Duplicate**, **Delete** (custom tabs only) or **Export CSS**. Base is fixed and cannot be renamed or deleted; unmodified auto Light/Dark tabs cannot be deleted but can be renamed while still auto.
- Use **+** to add a duplicate of the active variation, a new randomised variation, a new variation copied from Base, or a fresh auto Light/Dark tab when one is missing.
- Renaming validates inline: blank names, names over 40 characters, duplicates (case-insensitive) and “Base” are rejected. Press `Enter` to commit, `Esc` to cancel; blurring after an invalid entry reverts.

### Palette panel

- Pick a colour with the swatch square or type a hex value (3 or 6 hex digits, optional `#`). Valid edits update the swatch, contrast badge, preview and autosave immediately.
- The contrast column shows the role's WCAG contrast ratio against the palette background (or background against text for the background row). It is informational and never blocks a colour choice.
- Editing a role while an **Auto** tab is active detaches that tab into a **Custom** variation with the same name.
- Each row begins with a **padlock button** — see [Swatch locks](#swatch-locks-v13) below.

### Swatch locks (v1.3)

- Every role row has a padlock button (`Lock <Role> swatch` / `Unlock <Role> swatch`, pressed state). Locks belong to the palette you are looking at: **Base** has its own set, and each variation (auto or custom) has its own independent set. New, duplicated and image-created variations start unlocked; renaming or detaching a tab keeps its locks.
- A locked row is highlighted, its role shows a closed padlock, the hex field and colour picker are disabled, and the panel strip shows `12 roles · N locked`. A hint under the list explains that locked swatches are kept unchanged.
- **Locked swatches are protected from every palette change on that tab:**
  - **Direct edits** — picker/hex are disabled; defensively, any attempted change to a locked role is ignored.
  - **Randomise palette** — unlocked roles are regenerated, locked roles keep their existing values; the toast notes how many locked swatches were kept. If all 12 are locked, nothing is randomised and a toast explains why.
  - **Wheel Shift** — unlocked roles rotate by the angle while locked roles stay fixed; the hint under the controls changes to e.g. `2 locked swatches stay fixed; other roles rotate.` Reset restores the whole session-start palette. If all 12 are locked, the shift controls are a no-op at 0° and the hint says to unlock one.
  - **Image / swatch Apply** — when applying to the active tab, locked swatches keep their current values; the modal preview shows those values marked **Locked** and the apply hint lists `Locked swatches kept: …`. If every role is locked, applying to the active tab is a safe no-op with an explanatory toast. Creating a new variation from an image uses the full generated palette (new tabs start unlocked).
  - **Rotation-locked followers** — when another tab's shift rotates a locked rotation follower, that follower's own locked swatches stay fixed while its unlocked roles rotate; Reset restores the follower snapshot.
- Changing any swatch lock starts a fresh rotation session (angle resets to 0° while keeping the palette's current colours), so later wheel moves apply cleanly from the new lock set.
- **Auto tabs:** Light and Dark are live-derived from Base, so Base changes still refresh auto tabs. Locks placed on an auto tab apply when that tab itself is changed (randomise/shift/edit/apply — which detaches it to Custom, preserving the locked values); Base changes still refresh it while it remains Auto. Existing auto hints note this behaviour.
- **Persistence:** lock state is saved in `autosave.json` and project files (`baseLockedRoles` on the project and `lockedRoles` on each variation). Older project files without these fields load with no swatch locks.

### Randomise panel

1. Choose a colour convention from the dropdown.
2. Press **Randomise palette**. A new anchor hue and palette are generated for the active variation using the selected harmony. Locked swatches keep their current colours; the toast notes how many were kept (all 12 locked → no change and an explanatory toast).
3. The toast confirms the convention used.

### Wheel shift panel

- Drag around the hue ring, move the slider, type degrees or use the ± buttons. Unlocked roles rotate by the same angle while preserving saturation and lightness; locked swatches stay fixed and the hint under the controls reflects the locked count.
- **Reset** returns to the palette as it was before the current shift session (disabled at 0°).
- Shifting an auto tab detaches it to Custom; Reset restores its original snapshot but it stays Custom.
- Changing tab, editing a hex value, randomising, changing rotation locks or changing a swatch lock starts a fresh shift session (0°).
- If all 12 swatches are locked the controls do not rotate the palette; unlock one to rotate.

### Create from image or swatch (v1.2)

1. Press **From Image** in the header to open **Create from image or swatch**.
2. Add an image with **Choose Image…**, by dragging a file onto the dialog, or by pasting an image from the clipboard (`Ctrl+V`). Supported formats: PNG, JPEG, WebP, GIF and BMP, up to 25 MB. Everything stays local; no image data leaves the machine and images are not saved into project files.
3. When an image loads, **Auto dominant colour** is switched on and the app automatically extracts the most frequent colour (averaged across its quantised sRGB bucket), sets it as the anchor, and places the crosshair on a representative pixel. Toggle the checkbox off and on to re-run automatic extraction.
4. For **manual targeting**, move the pointer over the image to place the crosshair. The crosshair lines, centre ring (showing the hovered pixel colour) and hint show a **preview** of the pixel under the pointer; the selected anchor, primary swatch, palette preview and *Auto dominant colour* state do **not** change while you move. **Click** to select the colour under the crosshair: the anchor and primary update to that exact colour, the crosshair stays at the clicked pixel, auto mode switches off (tag changes to *Manual crosshair*) and the hint confirms the selection. Moving the pointer afterwards previews other pixels but leaves the selected colour unchanged until you click again. Leaving the image snaps the crosshair back to the selected pixel. Touch/pen users drag to aim and release to select. Clicking a transparent pixel does not change the anchor and shows a notice; semi-transparent pixels are blended over white.
5. For a **flat colour**, type or paste a value into **Or enter / paste a flat colour** (`#e85a1e`, `e85a1e`, `rgb(232, 90, 30)`, `rgba(...)`, `hsl(24, 82%, 51%)`, `hsla(...)`) and press `Enter` or **Use colour**. Alpha components are ignored for the anchor.
6. Choose a **Colour convention** (defaults to the convention currently selected in the app) and review the 12-role **Palette preview**. The sampled/entered colour is always `primary` exactly, highlighted with **Exact** and shown in the **Anchor → Primary (exact)** readout.
7. Choose how to apply the palette:
   - **New variation (Image / Swatch)** — default; adds a custom variation named `Image` or `Swatch` (unique-numbered if taken), makes it active, leaves it unlocked and records origin `image`.
   - **Apply to “Base”** (or the current tab) — replaces the active palette. On Base, auto Light/Dark update automatically; on a custom tab it is replaced; on an auto tab it detaches to a Custom snapshot. Any locked swatches on the active tab keep their current values: when this mode is selected the preview marks them **Locked** and the hint lists `Locked swatches kept: …` (if all 12 are locked, applying to the active tab leaves it unchanged).
8. Press **Add “Image”** / **Apply to Base** (or Cancel / `Esc`). The chosen convention becomes the app's current convention.

> Generated palettes keep the exact anchor colour as `primary`. Supporting roles follow the selected harmony offsets relative to the anchor hue, use the existing saturation/lightness templates, and the palette is built on the active tab's light or dark ground (dark on Base by default). Free convention randomises the supporting hues around the anchor. Auto Light/Dark derivation then applies as usual when Base is changed.

### Rotation locks

Each tab can be **locked** so it follows wheel shifts. Locked tabs show a padlock on their tab, and locked chips are highlighted in the **Follow rotation** section at the bottom of the Wheel Shift panel.

- **Lock or unlock a tab** with the padlock button in the variation toolbar (for the active tab) or with its chip in **Follow rotation** (for any tab, including Base).
- When you apply a wheel shift to the active palette, every other locked tab rotates by the same angle relative to its own palette at the start of that rotation session. **Reset** restores the active palette and all locked followers together.
- **Lock Base** to make auto **Light** and **Dark** travel with any shift: when Base rotates (directly, or as a locked follower of a custom tab), Light and Dark derive from the rotated Base and stay **Auto**.
- With Base unlocked and the active tab set to a custom variation, a locked auto Light/Dark tab follows by detaching into a **Custom** snapshot rotated by the same angle. This is the same detach behaviour as editing an auto tab directly.
- Changing a lock starts a fresh rotation session (the angle resets to 0°; palettes keep the colours already applied).
- Lock state is saved in the autosave and in project JSON files (`rotationLockedIds`), so it survives relaunch and round-trips through Save/Open. Older project files without lock data open with no locks set.
- Deleting a custom variation removes it from the locks; newly added variations start unlocked.

> The lock applies to **colour rotation** only — it does not prevent direct hex/picker edits, randomise or deletion.

### Compare view

- Toggle **Compare** in the header to replace the single preview with a grid of every variation (name, status tag, 12-role swatch strip and mini mock desktop).
- Click **Use** on any tile to activate that variation and return to the single preview.

### Export CSS

1. Press **Export CSS** (the filled accent button).
2. Tick the variations you want (all are selected by default; filenames are shown).
3. Press **Choose Folder…** and pick a destination.
4. Press **Export N files**. If any target file exists you will be asked to confirm before overwriting.
5. On success use **Open Folder** to show the exported files, or **Close**.

Filenames use lower-case kebab-case slugs: `<theme-slug>--<variation-slug>.css`, with `-2`, `-3` suffixes if names collide. Each file looks like:

```css
/* CSS Palette Creator — Jupiter / Base
 * Generated 2026-12-16T12:00:00.000Z
 */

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

`color-scheme` is `light` or `dark` based on the variation's background luminance.

### Saving, opening and autosave

- Every change to the current theme is autosaved (250 ms debounce) and the footer shows **SAVING** / **SAVED** (with time) / **SAVE ERROR**.
- **Save** writes a self-contained project file via the native save dialog (default name `<theme-slug>.palette.json`).
- **Open** loads a project through the native open dialog after confirmation. Invalid or corrupt files show an error toast and leave the current theme untouched. Project files are validated and normalised (unknown version, missing roles, invalid colours, duplicate ids and unsafe data are rejected).
- **New** starts a fresh “Jupiter” theme after confirmation. The previous theme remains in the autosave until the new one is first edited.

Local file locations on Windows:

| File | Location |
|---|---|
| Autosave | `%APPDATA%\CSS Palette Creator\autosave.json` |
| Preferences (chrome theme, convention, compare toggle) | `%APPDATA%\CSS Palette Creator\prefs.json` |
| Corrupt autosave backup | `%APPDATA%\CSS Palette Creator\autosave.corrupt-<timestamp>.json` |
| Project files | wherever you choose in the Save/Open dialog |

On macOS these live under `~/Library/Application Support/CSS Palette Creator/`.

### Keyboard shortcuts

| Shortcut | Action |
|---|---|
| `Ctrl+N` | New theme (asks for confirmation) |
| `Ctrl+O` | Open project (asks for confirmation) |
| `Ctrl+S` | Save project |
| `Ctrl+E` | Open the Export CSS dialog |
| `Enter` / `Esc` | Commit / cancel inline hex, theme-name and variation-name edits (when focused) |

Shortcuts are ignored while a modal dialog is open. Undo/redo is not included in v1.

---

## Build from source

Requirements: Windows 10/11 x64 (for the portable EXE), Node.js ≥ 22.12 (developed with Node 24.19) and npm.

```bash
npm install          # install dependencies (downloads the Electron runtime)
npm run dev          # build main/preload, start Vite and launch Electron
npm run build        # build main, preload and renderer into dist-electron/ and dist/renderer/
npm test             # Vitest unit tests (113 tests)
npm run test:e2e     # build, then run the 20 Playwright Electron E2E tests
npm run typecheck    # TypeScript type check
npm run dist         # build the portable Windows EXE into release/
npm run dist:dir     # unpacked Windows build for debugging
npm run shots        # regenerate docs/screenshots/ (1920×1080 layout)
npm run smoke:packaged   # smoke-test release/win-unpacked/CSS Palette Creator.exe
npm run smoke:portable   # smoke-test the portable EXE over the Chrome DevTools Protocol
```

The build is self-contained: the renderer, preload, house styles, Montserrat fonts, logo and icons are all bundled. No network access is needed at runtime.

### Project structure

```
/
  app-specification-questionnaire.txt   Answered project questionnaire
  PLAN.md                               Full specification, data model, test plan and verification record
  README.md
  LICENSE                               MIT licence
  style/                                Supplied assets: house CSS, Montserrat fonts + OFL, logo PNG/AI
  build/icon.png                        Resized 1024×1024 app icon generated from the supplied logo
  scripts/
    build-electron.mjs                  esbuild bundle for main + preload
    capture-screenshots.mjs             Docs screenshot capture
    smoke-packaged.mjs                  Packaged win-unpacked smoke test
    smoke-portable.mjs                  Portable EXE CDP smoke test
  src/
    main/index.ts                       Electron main: window, software rendering, CSP, IPC, autosave, project files, CSS export
    preload/index.ts                    contextBridge API (window.paletteApi)
    shared/                             Framework-free TypeScript shared by all processes
      types.ts                          Roles, conventions, project/prefs types, IPC contracts
      colour.ts                         Hex/RGB/HSL conversion, contrast, hue rotation
      harmony.ts                        Seeded PRNG and the 8 palette conventions
      derive.ts                         Light/Dark derivation and variation resolution
      project.ts                        Default Jupiter data, mutations, validation, slugs
      export.ts                         CSS custom-property formatting and unique export names
      image.ts                          Pixel sampling, alpha flattening and dominant-colour extraction
    renderer/                           React + Vite UI
      App.tsx                           Workspace state, autosave, theme chrome, shortcuts
      components/                       Palette panel, randomise, hue wheel, tabs, previews, compare, modals
      components/ImageThemeModal.tsx    Image/swatch upload, paste, drop, crosshair sampling and preview
      styles/app.css                    Layout, preview, modal and toast styles built on house tokens
      index.html                        Loads supplied fonts + Jupiter CSS, default Light chrome
  tests/
    unit/                               Vitest tests for colour engine, derivation, project ops, export, image extraction
    e2e/                                Playwright Electron tests (20 tests across scenarios 1-15c) with dialog stubs
  docs/screenshots/                     README screenshots
  electron-builder.yml                  Windows portable (+ macOS/Linux) packaging config
```

### Shared data model (short version)

- **Palette** — 12 canonical lowercase hex colours keyed by role.
- **Project** — `{ schemaVersion: 1, themeName, base, variations[], activeVariationId, baseLockedRoles[], rotationLockedIds[] }`. `rotationLockedIds` lists the Base/variation IDs that follow wheel shifts; `baseLockedRoles` lists individually locked roles on the master Base palette. Older files missing either field load with empty lists.
- **Variation** — `{ id, name, kind: 'auto-light' | 'auto-dark' | 'custom', palette: null | Palette, origin, lockedRoles[] }`. Auto tabs keep `palette: null` and derive live from Base; custom tabs store a snapshot. Origin is one of `auto`, `duplicate`, `random`, `empty`, `detached` or `image` (extracted from an image or flat swatch in v1.2). `lockedRoles` holds the individually locked swatches for that tab.
- **Individual swatch locks (v1.3)** — `toggleRoleLock(project, variationId, role)` maintains `baseLockedRoles` / `variation.lockedRoles` in canonical role order; `mergeLockedRoles(current, next, lockedRoles)` copies locked values over any proposed palette; `palettesEqual` detects no-op changes; `shiftPalette(palette, degrees, lockedRoles)` leaves locked roles untouched while rotating the rest.
- **Image / swatch extraction (v1.2)** — `parseColourValue` turns hex/`rgb()`/`hsl()` text into canonical hex; `sampleImagePixel` reads a flattened opaque pixel (transparent pixels return null); `extractDominantColour` samples strided pixels into 4096 4-bit sRGB bins, picks the most frequent bucket and averages its pixels, returning the colour, a representative pixel and share; `generatePaletteFromAnchor(convention, anchorHex, { seed, scheme })` keeps `primary` exactly equal to the anchor while supporting roles use convention hue offsets relative to the anchor hue and the usual lightness templates.
- **Auto derivation** — Light builds a paper ground tinted by the primary hue with dark ink text and darkened chromatic roles; Dark builds an ink ground with light text and brightened chromatic roles. Hues are preserved, and neutrals are tuned iteratively toward WCAG AA text contrast against the ground and surface.
- **Export** — one standalone `:root` file per selected variation; timestamps come from the start of the export dialog session.

See [`PLAN.md`](PLAN.md) for the full specification, design reasoning and test scenarios.

---

## Testing and verification

| Check | Result |
|---|---|
| TypeScript (`npm run typecheck`) | Pass |
| Unit tests (`npm test`, Vitest 5) | **113 passed** across 6 files — colour conversions/contrast/hue rotation and CSS colour parsing, selective hue shift with locked roles, 8 convention generators (hue relationships, wrapping at 0°, schemes, determinism, anchor-based generation with exact primary), Light/Dark derivation contrast and hue preservation, project mutations/validation/name rules, image-origin variations, rotation lock toggling/ordering/delete cleanup/legacy project parsing, individual swatch-lock toggling/order/unknown-target handling/legacy parsing/filtering/merge/equality, pixel sampling/alpha flattening/dominant-colour extraction, export formatting/slug uniqueness/filename safety |
| E2E/UI tests (`npm run test:e2e`, Playwright 1.66 + Electron 45) | **20 passed** — launch/offline/CSP/fonts, editing + validation + picker, relaunch persistence, auto Light/Dark live link + detach, all 8 randomise conventions + detach, wheel shift/nudges/slider/reset + detach, theme/variation naming + add menu, delete safety + auto re-add, compare view, CSS export + overwrite + error, project save/open/corrupt/cancel, app chrome default/toggle/persistence, 1920×1080 layout with no page or panel scrolling and Compare layout, rotation locks, image/swatch tool (14a–14c), individual swatch locks (15a: Base pads lock/disable inputs, randomise/shift/image apply preserve locked roles, preview marks Locked, autosave + relaunch persistence; 15b: all-12-locked randomise/shift/image-apply safe no-ops, independent Base vs auto-tab locks, randomising auto Light detaches but keeps its locked Primary; 15c: rotation-locked follower rotates by its own swatch lock and resets together) |
| Packaged smoke (`npm run smoke:packaged`) | **Pass** — packaged `win-unpacked` app loads inside `app.asar`, starts in Jupiter Light with starter palette, edits and persists autosave |
| Portable smoke (`npm run smoke:portable`) | **Pass** — real `CSS-Palette-Creator-1.3.0-portable.exe` launches from its temp extraction, begins in Jupiter Light, edits and persists autosave, no console errors |
| Offline check | E2E records every renderer request and asserts all are local `file://` URLs; production CSP has no `unsafe-eval` and no remote origins |

Packaged app details: Electron 45.7.0, Chromium bundled, `asar: true`, Windows x64 portable target, **106.6 MB** (111,781,938 bytes), unsigned.

---

## Security and privacy

- Renderer runs with `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`; only a narrow typed API is exposed from the preload script.
- All IPC inputs are validated in the main process. Export filenames must match a strict lower-case `.css` pattern and cannot escape the chosen folder; project files are size-limited and schema-validated.
- Production HTML carries a strict CSP (`default-src 'self'`; no remote script/style/font/connect origins). Navigation and new windows are blocked; webviews are disabled; permission requests are denied.
- User data stays on the local machine. No accounts, analytics, tracking, telemetry or auto-updaters. Nothing is sent over the network.
- Local files are written atomically (temp file + rename) and disk writes are serialised.
- **Software rendering:** the main process calls `app.disableHardwareAcceleration()` before startup. This lightweight 2D UI renders in software to avoid Chromium hardware-compositing artefacts (tiled black/banded screen corruption) that some Windows display drivers can produce; no GPU acceleration is required.

---

## Known limitations

- **Windows only built/tested**: the portable EXE was built and smoke-tested on Windows. macOS (`dmg`/`zip`) and Linux configs are included in `electron-builder.yml` but must be built, signed and verified on those platforms later.
- **Unsigned build**: no code-signing certificate is available, so Windows SmartScreen may warn on first run, and macOS builds will need signing/notarisation.
- **No undo/redo** in v1.
- **Export formats**: v1 exports standalone CSS custom-property files per variation; JSON export, SCSS/LESS, Tailwind config and bundled preview HTML are possible later additions. Project JSON save/open is included for persistence.
- **Locks**: swatch locks protect roles on the Base or variation tab where they are set. Auto Light/Dark tabs are live-derived from Base, so Base changes still refresh them; locks on an auto tab take effect when that tab itself is edited, shifted, randomised or receives an image theme (which detaches it to Custom). Colour-rotation locks continue to apply to whole variation palettes.
- **Image/swatch extraction (v1.2)**: supported image formats are PNG, JPEG, WebP, GIF and BMP up to 25 MB (HEIC, RAW, TIFF and SVG are not decoded). Extraction uses a local 4-bit-per-channel sRGB frequency histogram that picks one dominant colour plus a representative pixel; it does not cluster an image into multiple perceptual swatches. Transparent pixels are ignored and semi-transparent pixels are composited over white. The manual crosshair is pointer-driven (hover to preview, click to select, touch drag to aim and release to select); the colour text field provides keyboard entry. Images are processed in memory only and are not stored in autosave or project files.
- Automatically derived palettes aim for WCAG AA contrast for key text pairs, but user-edited palettes can be low contrast by choice; the app shows ratios rather than blocking edits.
- The Compare grid and main layout are designed for 1920×1080 and above; smaller windows work with scrolling and responsive tweaks down to the 1120×680 minimum window size.

---

## Credits

- **Design and App Direction:** Sonus Lucis
- **Code and Programming:** Built with DeepSeek V4.1 Flash 1214 via Opencode
- **House style:** Sonus Lucis — Jupiter Light and Jupiter Dark themes (`style/House-Style-Jupiter-Light.css`, `style/House-Style-Jupiter-Dark.css`)
- **Font:** Montserrat — SIL Open Font License, see `style/Font Montserrat/OFL.txt`
- **Logo:** supplied `style/css_palette_creator_logo.png` / `.ai` (app icon derived by resizing)
- **Third-party software:** Electron, React, Vite, esbuild, electron-builder, Playwright, Vitest and their transitive dependencies (see `package.json` and `package-lock.json`)

## Licence

[MIT](LICENSE) © 2026 Sonus Lucis.
