# CSS Palette Creator

A self-contained, offline Windows desktop app for designing CSS colour palettes from scratch, randomising them with colour conventions, rotating a whole palette around the colour wheel, previewing it on a mock desktop UI, comparing variations side by side, and exporting ready-to-use CSS custom properties.

![CSS Palette Creator main window — Jupiter Light app chrome](docs/screenshots/01-main-jupiter-light.png)

**Version 1.1.0** · Windows 10/11 portable EXE · Fully offline · MIT licence

---

## Download and run

1. Download `CSS-Palette-Creator-1.1.0-portable.exe` from the repository release assets (or build it locally with `npm run dist`, output goes to `release/`).
2. Double-click the EXE. It is fully portable: no installer, no admin rights and no runtime to install.
3. The app opens in the **Jupiter Light** app chrome with the starter **Jupiter** theme and its **Base**, **Light** and **Dark** tabs.

> The EXE is currently unsigned, so Windows SmartScreen may show a warning on first run. See [Known limitations](#known-limitations).

Release build (v1.1.0): **106.6 MB** — SHA-256 `1502CF9E247022CE3497F48C9F64D4B2F9AAB1BF30DBC108A3073937E02B3BB0`

---

## Features

- **Create from scratch** — edit 12 semantic colour roles with a native colour picker or hex field:
  `primary`, `secondary`, `accent`, `background`, `surface`, `text`, `textMuted`, `success`, `warning`, `danger`, `info`, `border`.
  Live contrast badges show each role against the palette background. Invalid hex is rejected inline; 3-digit shorthand (e.g. `#abc`) is expanded.
- **Randomise with colour conventions** — Monochromatic, Analogous, Complementary, Split-Complementary, Triadic, Tetradic, Square and Free. All chromatic roles participate in the chosen harmony; neutrals are tinted from the anchor hue. Randomising keeps the active tab's light/dark scheme.
- **Wheel shift** — rotate every role's hue by the same angle (0–360°) using a draggable hue ring, slider, numeric field or ±1°/±15° nudge buttons. Reset restores the starting palette.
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

### Randomise panel

1. Choose a colour convention from the dropdown.
2. Press **Randomise palette**. A new anchor hue and palette are generated for the active variation using the selected harmony.
3. The toast confirms the convention used.

### Wheel shift panel

- Drag around the hue ring, move the slider, type degrees or use the ± buttons. Every role rotates by the same angle while preserving saturation and lightness.
- **Reset** returns to the palette as it was before the current shift session (disabled at 0°).
- Shifting an auto tab detaches it to Custom; Reset restores its original snapshot but it stays Custom.
- Changing tab, editing a hex value or randomising starts a fresh shift session (0°).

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
npm test             # Vitest unit tests (79 tests)
npm run test:e2e     # build, then run the 14 Playwright Electron E2E tests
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
    main/index.ts                       Electron main: window, CSP, IPC, autosave, project files, CSS export
    preload/index.ts                    contextBridge API (window.paletteApi)
    shared/                             Framework-free TypeScript shared by all processes
      types.ts                          Roles, conventions, project/prefs types, IPC contracts
      colour.ts                         Hex/RGB/HSL conversion, contrast, hue rotation
      harmony.ts                        Seeded PRNG and the 8 palette conventions
      derive.ts                         Light/Dark derivation and variation resolution
      project.ts                        Default Jupiter data, mutations, validation, slugs
      export.ts                         CSS custom-property formatting and unique export names
    renderer/                           React + Vite UI
      App.tsx                           Workspace state, autosave, theme chrome, shortcuts
      components/                       Palette panel, randomise, hue wheel, tabs, previews, compare, modals
      styles/app.css                    Layout, preview, modal and toast styles built on house tokens
      index.html                        Loads supplied fonts + Jupiter CSS, default Light chrome
  tests/
    unit/                               Vitest tests for colour engine, derivation, project ops, export
    e2e/                                Playwright Electron tests (13 scenarios) with dialog stubs
  docs/screenshots/                     README screenshots
  electron-builder.yml                  Windows portable (+ macOS/Linux) packaging config
```

### Shared data model (short version)

- **Palette** — 12 canonical lowercase hex colours keyed by role.
- **Project** — `{ schemaVersion: 1, themeName, base, variations[], activeVariationId, rotationLockedIds[] }`. `rotationLockedIds` lists the Base/variation IDs that follow wheel shifts; older files missing the field load with an empty list.
- **Variation** — `{ id, name, kind: 'auto-light' | 'auto-dark' | 'custom', palette: null | Palette, origin }`. Auto tabs keep `palette: null` and derive live from Base; custom tabs store a snapshot.
- **Auto derivation** — Light builds a paper ground tinted by the primary hue with dark ink text and darkened chromatic roles; Dark builds an ink ground with light text and brightened chromatic roles. Hues are preserved, and neutrals are tuned iteratively toward WCAG AA text contrast against the ground and surface.
- **Export** — one standalone `:root` file per selected variation; timestamps come from the start of the export dialog session.

See [`PLAN.md`](PLAN.md) for the full specification, design reasoning and test scenarios.

---

## Testing and verification

| Check | Result |
|---|---|
| TypeScript (`npm run typecheck`) | Pass |
| Unit tests (`npm test`, Vitest 5) | **79 passed** across 5 files — colour conversions/contrast/hue rotation, 8 convention generators (hue relationships, wrapping at 0°, schemes, determinism), Light/Dark derivation contrast and hue preservation, project mutations/validation/name rules, rotation lock toggling/ordering/delete cleanup/legacy project parsing, export formatting/slug uniqueness/filename safety |
| E2E/UI tests (`npm run test:e2e`, Playwright 1.66 + Electron 45) | **14 passed** — launch/offline/CSP/fonts, editing + validation + picker, relaunch persistence, auto Light/Dark live link + detach, all 8 randomise conventions + detach, wheel shift/nudges/slider/reset + detach, theme/variation naming + add menu, delete safety + auto re-add, compare view, CSS export + overwrite + error, project save/open/corrupt/cancel, app chrome default/toggle/persistence, 1920×1080 layout with no page or panel scrolling and Compare layout, rotation locks (toolbar/chips, follow + reset together, lock persistence across relaunch, Base locked carrying auto Light/Dark, unlocked tabs staying put, unlocked Base detaching locked auto followers) |
| Packaged smoke (`npm run smoke:packaged`) | **Pass** — packaged `win-unpacked` app loads inside `app.asar`, starts in Jupiter Light with starter palette, edits and persists autosave |
| Portable smoke (`npm run smoke:portable`) | **Pass** — real `CSS-Palette-Creator-1.1.0-portable.exe` launches from its temp extraction, begins in Jupiter Light, edits and persists autosave, no console errors |
| Offline check | E2E records every renderer request and asserts all are local `file://` URLs; production CSP has no `unsafe-eval` and no remote origins |

Packaged app details: Electron 45.7.0, Chromium bundled, `asar: true`, Windows x64 portable target, **106.6 MB** (111,778,225 bytes), unsigned.

---

## Security and privacy

- Renderer runs with `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`; only a narrow typed API is exposed from the preload script.
- All IPC inputs are validated in the main process. Export filenames must match a strict lower-case `.css` pattern and cannot escape the chosen folder; project files are size-limited and schema-validated.
- Production HTML carries a strict CSP (`default-src 'self'`; no remote script/style/font/connect origins). Navigation and new windows are blocked; webviews are disabled; permission requests are denied.
- User data stays on the local machine. No accounts, analytics, tracking, telemetry or auto-updaters. Nothing is sent over the network.
- Local files are written atomically (temp file + rename) and disk writes are serialised.

---

## Known limitations

- **Windows only built/tested**: the portable EXE was built and smoke-tested on Windows. macOS (`dmg`/`zip`) and Linux configs are included in `electron-builder.yml` but must be built, signed and verified on those platforms later.
- **Unsigned build**: no code-signing certificate is available, so Windows SmartScreen may warn on first run, and macOS builds will need signing/notarisation.
- **No undo/redo** in v1.
- **Export formats**: v1 exports standalone CSS custom-property files per variation; JSON export, SCSS/LESS, Tailwind config and bundled preview HTML are possible later additions. Project JSON save/open is included for persistence.
- **Locks**: colour-rotation locks apply to whole variation palettes; locking individual swatches against direct edits or randomise is still a planned nice-to-have.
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
