# CSS Palette Creator

A self-contained, offline Windows desktop app for designing CSS colour palettes, generating harmonious variations, rotating a whole palette around the colour wheel, previewing it on a mock desktop UI, comparing variations side by side, and exporting ready-to-use CSS custom properties.

> **Status: Planning / pre-implementation.** The specification and build plan are complete in [`PLAN.md`](PLAN.md) and the supplied assets are committed. Application code starts at milestone M1 once the plan is approved.

## Planned features (v1)

- **Create from scratch** — edit 12 semantic colour roles (`primary`, `secondary`, `accent`, `background`, `surface`, `text`, `textMuted`, `success`, `warning`, `danger`, `info`, `border`) with a colour picker or hex field.
- **Randomise with colour conventions** — Monochromatic, Analogous, Complementary, Split-Complementary, Triadic, Tetradic, Square and Free.
- **Cycle the palette around the colour wheel** — shift every role's hue proportionally with a wheel, slider, numeric angle and nudge buttons; Reset returns to the starting palette.
- **Variations as tabs** — a named overall theme plus a master **Base**, live auto-derived **Light** and **Dark** tabs, and custom tabs you can duplicate, rename, randomise, wheel-shift and delete.
- **Rich mock desktop preview** — the active palette drives a dummy app window and dialog: buttons, inputs, tabs, table, cards, tags, alerts, progress bars, toggles and more.
- **Compare view** — view variations side by side as mini mock desktops.
- **Export CSS** — write one `.css` file per selected variation using `:root` CSS custom properties.
- **Local persistence** — automatic local autosave plus Save/Open of a `project.json` file.
- **House style** — supplied Jupiter Dark/Light CSS themes, self-hosted Montserrat fonts and the CSS Palette Creator logo; fully offline with no network access.

Full details, data model, UI layout, test scenarios and milestones: [`PLAN.md`](PLAN.md).

## Install & run (planned)

End users will download the portable Windows EXE and double-click it — no installer, admin rights or separate runtime required. The exact release artefact name and download steps will be added at M6.

For development once scaffolded (M1):

```bash
npm install
npm run dev        # launch the app in development
npm test           # Vitest unit tests
npm run test:e2e   # Playwright end-to-end/UI tests
npm run dist       # build the portable Windows EXE
```

## Usage guide (to be completed with screenshots once the UI exists)

1. Open a theme's palette in the **Palette** panel and edit roles, or press **Randomise** after choosing a colour convention.
2. Use the **Wheel Shift** panel to rotate the whole palette around the colour wheel; **Reset** restores the starting palette.
3. Switch between the **Base**, **Light**, **Dark** and custom variation tabs, or open **Compare** to view them side by side.
4. Rename the theme in the header and each variation from its tab or toolbar.
5. Press **Export CSS** to write `<theme>--<variation>.css` files to a folder of your choice.

Screenshots will be stored in `docs/screenshots/` and embedded here after M3/M5.

## Repository layout

| Path | Contents |
|---|---|
| `PLAN.md` | Specification and build plan |
| `app-specification-questionnaire.txt` | Original questionnaire with confirmed answers and auto-fill values |
| `style/` | Supplied house-style CSS (Jupiter Dark/Light), self-hosted Montserrat fonts + OFL licence, logo PNG and `.ai` source |
| `src/` | Application source (added in M1) |
| `tests/` | Unit and E2E tests (added in M1) |

## Licence

[MIT](LICENSE) © 2026 Sonus Lucis.

## Credits

- **Design and App Direction:** Sonus Lucis
- **Code and Programming:** Built with DeepSeek V4.1 Flash 1214 via Opencode
- **Font:** Montserrat, licensed under the SIL Open Font License — see `style/Font Montserrat/OFL.txt`
- **House style:** Sonus Lucis — Jupiter Dark and Jupiter Light themes
- **Third-party software (planned):** Electron, React, Vite, electron-builder, Playwright and Vitest (full acknowledgements added when dependencies are scaffolded)
