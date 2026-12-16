import { expect, test } from '@playwright/test';
import { mkdtemp, readFile, readdir, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { deriveDark, deriveLight } from '../../src/shared/derive';
import { JUPITER_PALETTE } from '../../src/shared/project';
import { ROLE_KEYS, ROLE_META, type Project } from '../../src/shared/types';
import {
  confirmModal,
  delay,
  launchApp,
  previewPrimaryButton,
  setHex,
  stubOpenDialog,
  waitForSaved,
} from './helpers';

test('9. exports one CSS file per selected variation, handles overwrite confirmation and errors', async () => {
  const exportDir = await mkdtemp(path.join(os.tmpdir(), 'css-palette-export-'));
  const { app, page, consoleErrors } = await launchApp();
  try {
    await waitForSaved(page);
    await page.locator('[data-testid="export-button"]').click();
    const modal = page.locator('[data-testid="export-modal"]');
    await expect(modal).toBeVisible();
    await expect(modal.locator('.export-item__file')).toHaveText([
      'jupiter--base.css',
      'jupiter--light.css',
      'jupiter--dark.css',
    ]);
    for (const id of ['base', 'auto-light', 'auto-dark']) {
      await expect(page.locator(`[data-testid="export-check-${id}"]`)).toBeChecked();
    }
    await expect(page.locator('[data-testid="run-export"]')).toBeDisabled();
    await expect(page.locator('[data-testid="run-export"]')).toHaveText('Export 3 files');

    // Choose a destination and export all variations.
    await stubOpenDialog(app, exportDir);
    await page.locator('[data-testid="choose-export-folder"]').click();
    await expect(page.locator('[data-testid="export-folder"]')).toHaveText(exportDir);
    await expect(page.locator('[data-testid="run-export"]')).toBeEnabled();
    await page.locator('[data-testid="run-export"]').click();
    await expect(page.locator('[data-testid="export-success"]')).toBeVisible();
    await expect(page.locator('[data-testid="export-success"]')).toContainText('3 CSS files written');

    const written = (await readdir(exportDir)).sort();
    expect(written).toEqual(['jupiter--base.css', 'jupiter--dark.css', 'jupiter--light.css']);

    const baseCss = await readFile(path.join(exportDir, 'jupiter--base.css'), 'utf8');
    const lightCss = await readFile(path.join(exportDir, 'jupiter--light.css'), 'utf8');
    const darkCss = await readFile(path.join(exportDir, 'jupiter--dark.css'), 'utf8');
    expect(baseCss).toContain('/* CSS Palette Creator — Jupiter / Base');
    expect(baseCss).toContain('color-scheme: dark;');
    expect(lightCss).toContain('/* CSS Palette Creator — Jupiter / Light');
    expect(lightCss).toContain('color-scheme: light;');
    expect(darkCss).toContain('color-scheme: dark;');
    for (const palette of [JUPITER_PALETTE, deriveLight(JUPITER_PALETTE), deriveDark(JUPITER_PALETTE)]) {
      for (const role of ROLE_KEYS) {
        expect(
          [baseCss, lightCss, darkCss].some((css) => css.includes(`${ROLE_META[role].cssVar}: ${palette[role]};`)),
          `${role} ${palette[role]}`,
        ).toBe(true);
      }
    }
    for (const css of [baseCss, lightCss, darkCss]) {
      expect(css).toMatch(/^:root \{$/m);
      expect(css.trimEnd().endsWith('}')).toBe(true);
      for (const role of ROLE_KEYS) expect(css).toContain(`${ROLE_META[role].cssVar}: #`);
    }
    await page.locator('[data-testid="export-done"]').click();
    await expect(modal).toHaveCount(0);

    // Export a single selected variation and exercise the overwrite prompt.
    await page.locator('[data-testid="export-button"]').click();
    await page.locator('[data-testid="export-check-auto-light"]').uncheck();
    await page.locator('[data-testid="export-check-auto-dark"]').uncheck();
    await expect(page.locator('[data-testid="run-export"]')).toHaveText('Export 1 file');
    await stubOpenDialog(app, exportDir);
    await page.locator('[data-testid="choose-export-folder"]').click();
    await expect(page.locator('[data-testid="export-folder"]')).toHaveText(exportDir);
    await page.locator('[data-testid="run-export"]').click();
    const prompt = page.locator('[data-testid="overwrite-prompt"]');
    await expect(prompt).toBeVisible();
    await expect(prompt).toContainText('1 file already exists');
    await expect(prompt).toContainText('jupiter--base.css');

    // Keep existing cancels the overwrite and returns to the export button.
    await modal.getByRole('button', { name: 'Keep existing' }).click();
    await expect(prompt).toHaveCount(0);
    await page.locator('[data-testid="run-export"]').click();
    await expect(prompt).toBeVisible();
    await page.locator('[data-testid="confirm-overwrite"]').click();
    await expect(page.locator('[data-testid="export-success"]')).toBeVisible();
    await expect(page.locator('.export-result-list li')).toHaveText(['jupiter--base.css']);
    expect((await readdir(exportDir)).sort()).toEqual([
      'jupiter--base.css',
      'jupiter--dark.css',
      'jupiter--light.css',
    ]);
    await page.locator('[data-testid="export-done"]').click();
    await expect(modal).toHaveCount(0);

    // Exporting to a missing folder shows a clear inline error.
    await page.locator('[data-testid="export-button"]').click();
    const missingDir = path.join(exportDir, 'does-not-exist');
    await stubOpenDialog(app, missingDir);
    await page.locator('[data-testid="choose-export-folder"]').click();
    await expect(page.locator('[data-testid="export-folder"]')).toHaveText(missingDir);
    await page.locator('[data-testid="run-export"]').click();
    await expect(page.locator('[data-testid="export-error"]')).toContainText('does not exist');
    await expect(page.locator('[data-testid="export-success"]')).toHaveCount(0);
    await modal.getByRole('button', { name: 'Cancel' }).click();
    await expect(modal).toHaveCount(0);

    expect(consoleErrors).toEqual([]);
  } finally {
    await app.close();
  }
});

test('10. saves and opens project JSON losslessly, and reports corrupt files', async () => {
  const workDir = await mkdtemp(path.join(os.tmpdir(), 'css-palette-project-'));
  const savePath = path.join(workDir, 'nebula.palette.json');
  const corruptPath = path.join(workDir, 'corrupt.json');
  await writeFile(corruptPath, '{"schemaVersion":1, broken', 'utf8');

  const { app, page, consoleErrors } = await launchApp({ saveDialogPath: savePath });
  try {
    await waitForSaved(page);
    const themeInput = page.locator('[data-testid="theme-name"]');
    await themeInput.fill('Nebula');
    await themeInput.press('Enter');
    await setHex(page, 'primary', '#0057ff');
    await page.locator('[data-testid="duplicate-variation"]').click();
    await page.locator('[data-testid="rename-variation"]').click();
    const nameInput = page.locator('[data-testid="variation-name-input"]');
    await nameInput.fill('Nebula Two');
    await nameInput.press('Enter');
    await setHex(page, 'accent', '#112233');
    await waitForSaved(page);

    await page.locator('[data-testid="save-project"]').click();
    await expect(page.locator('[data-testid="toast-success"]')).toContainText('Project saved');
    const savedRaw = JSON.parse(await readFile(savePath, 'utf8')) as Project & {
      app: string;
      savedAt: string;
    };
    expect(savedRaw.app).toBe('CSS Palette Creator');
    expect(typeof savedRaw.savedAt).toBe('string');
    expect(savedRaw.themeName).toBe('Nebula');
    expect(savedRaw.base.primary).toBe('#0057ff');
    expect(savedRaw.variations.map((v) => v.name)).toEqual(['Light', 'Dark', 'Nebula Two']);
    expect(savedRaw.variations.at(-1)!.palette!.accent).toBe('#112233');
    expect(savedRaw.activeVariationId).toBe(savedRaw.variations.at(-1)!.id);

    // Start a fresh theme (with confirmation).
    await page.locator('[data-testid="new-theme"]').click();
    await expect(page.locator('[data-testid="confirm-message"]')).toContainText('Start a new theme?');
    await confirmModal(page, true);
    await expect(themeInput).toHaveValue('Jupiter');
    await expect(page.locator('.var-tab')).toHaveText(['Base', 'Light', 'Dark']);
    await expect(page.locator('[data-testid="hex-primary"]')).toHaveValue('#e85a1e');
    await expect(page.locator('[data-testid="active-variation-kind"]')).toHaveText('Master');
    await waitForSaved(page);

    // Open the saved project again (with confirmation).
    await stubOpenDialog(app, savePath);
    await page.locator('[data-testid="open-project"]').click();
    await expect(page.locator('[data-testid="confirm-message"]')).toContainText('Open a saved project?');
    await confirmModal(page, true);
    await expect(themeInput).toHaveValue('Nebula');
    await expect(page.locator('.var-tab')).toHaveText(['Base', 'Light', 'Dark', 'Nebula Two']);
    await expect(page.locator('[data-testid="active-variation-name"]')).toHaveText('Nebula Two');
    await expect(page.locator('[data-testid="active-variation-kind"]')).toHaveText('Custom');
    await expect(page.locator('[data-testid="hex-primary"]')).toHaveValue('#0057ff');
    await expect(page.locator('[data-testid="hex-accent"]')).toHaveValue('#112233');
    await expect(page.locator('[data-testid="toast-success"]').last()).toContainText('Opened nebula.palette.json');
    await waitForSaved(page);

    // Opening a corrupt file reports an error and leaves the project untouched.
    await stubOpenDialog(app, corruptPath);
    await page.locator('[data-testid="open-project"]').click();
    await confirmModal(page, true);
    await expect(page.locator('[data-testid="toast-error"]').last()).toContainText('Could not open project');
    await expect(themeInput).toHaveValue('Nebula');
    await expect(page.locator('[data-testid="active-variation-name"]')).toHaveText('Nebula Two');

    // Cancelling the file dialog leaves everything untouched and shows no extra toast.
    const toastCountBefore = await page.locator('.toast').count();
    await stubOpenDialog(app, null);
    await page.locator('[data-testid="open-project"]').click();
    await confirmModal(page, true);
    await delay(200);
    expect(await page.locator('.toast').count()).toBe(toastCountBefore);

    // Cancelling the confirmation leaves the project untouched and never opens the dialog.
    await stubOpenDialog(app, savePath);
    await page.locator('[data-testid="open-project"]').click();
    await confirmModal(page, false);
    await expect(themeInput).toHaveValue('Nebula');
    expect(consoleErrors).toEqual([]);
  } finally {
    await app.close();
  }
});

test('11. app chrome theme defaults to Jupiter Light, toggles and persists across relaunch', async () => {
  const first = await launchApp();
  const userDataDir = first.userDataDir;
  try {
    const { page } = first;
    await expect(page.locator('[data-testid="theme-light"]')).toHaveAttribute('aria-pressed', 'true');
    expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe(
      'rgb(240, 208, 154)',
    );
    const paletteBefore = await previewPrimaryButton(page);

    await page.locator('[data-testid="theme-dark"]').click();
    await expect(page.locator('[data-testid="theme-dark"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[data-testid="theme-light"]')).toHaveAttribute('aria-pressed', 'false');
    const darkChrome = await page.evaluate(() => {
      const dark = document.getElementById('house-dark') as HTMLLinkElement;
      const light = document.getElementById('house-light') as HTMLLinkElement;
      return {
        bodyBg: getComputedStyle(document.body).backgroundColor,
        headerBg: getComputedStyle(document.querySelector('.app-header')!).backgroundColor,
        darkDisabled: dark.disabled,
        lightDisabled: light.disabled,
      };
    });
    expect(darkChrome).toEqual({
      bodyBg: 'rgb(16, 23, 26)',
      headerBg: 'rgb(22, 38, 43)',
      darkDisabled: false,
      lightDisabled: true,
    });
    // Switching app chrome does not alter the palette or the preview.
    expect(await previewPrimaryButton(page)).toBe(paletteBefore);
    await expect(page.locator('[data-testid="hex-primary"]')).toHaveValue('#e85a1e');

    // Preferences are persisted to local files.
    await expect
      .poll(async () => {
        try {
          return JSON.parse(await readFile(path.join(userDataDir, 'prefs.json'), 'utf8')).appTheme;
        } catch {
          return null;
        }
      })
      .toBe('dark');
    expect(first.consoleErrors).toEqual([]);
  } finally {
    await first.app.close();
  }

  const second = await launchApp({ userDataDir });
  try {
    const { page } = second;
    await expect(page.locator('[data-testid="theme-dark"]')).toHaveAttribute('aria-pressed', 'true');
    expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe('rgb(16, 23, 26)');

    // Switch back to Light and confirm it persists too.
    await page.locator('[data-testid="theme-light"]').click();
    await expect(page.locator('[data-testid="theme-light"]')).toHaveAttribute('aria-pressed', 'true');
    expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe(
      'rgb(240, 208, 154)',
    );
    await expect
      .poll(async () => {
        try {
          return JSON.parse(await readFile(path.join(userDataDir, 'prefs.json'), 'utf8')).appTheme;
        } catch {
          return null;
        }
      })
      .toBe('light');
    expect(second.consoleErrors).toEqual([]);
  } finally {
    await second.app.close();
  }

  const third = await launchApp({ userDataDir });
  try {
    await expect(third.page.locator('[data-testid="theme-light"]')).toHaveAttribute('aria-pressed', 'true');
    expect(await third.page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe(
      'rgb(240, 208, 154)',
    );
    expect(third.consoleErrors).toEqual([]);
  } finally {
    await third.app.close();
  }
});

test('12. layout is fully usable at 1920×1080 without page or panel scrolling', async () => {
  const { app, page, consoleErrors } = await launchApp({ scaleFactor: 0.75 });
  try {
    await app.evaluate(({ BrowserWindow }) => {
      const win = BrowserWindow.getAllWindows()[0];
      win?.setContentSize(1920, 1080);
    });
    await expect.poll(async () => page.evaluate(() => window.innerWidth)).toBeGreaterThanOrEqual(1900);
    await expect.poll(async () => page.evaluate(() => window.innerHeight)).toBeGreaterThanOrEqual(1060);

    const metrics = await page.evaluate(() => {
      const q = (selector: string) => document.querySelector(selector) as HTMLElement;
      const rect = (element: Element) => element.getBoundingClientRect();
      const left = q('.left-column');
      const wrap = q('.preview-wrap');
      const stage = q('.preview-stage');
      const mockTabs = q('.mock-tabs');
      const wheelPanel = q('.wheel-panel');
      return {
        width: window.innerWidth,
        height: window.innerHeight,
        docScrollW: document.documentElement.scrollWidth,
        docScrollH: document.documentElement.scrollHeight,
        leftOverflowY: left.scrollHeight - left.clientHeight,
        leftOverflowX: left.scrollWidth - left.clientWidth,
        wrapOverflowY: wrap.scrollHeight - wrap.clientHeight,
        wrapOverflowX: wrap.scrollWidth - wrap.clientWidth,
        wheelPanelBottom: rect(wheelPanel).bottom,
        leftBottom: rect(left).bottom,
        stageBottom: rect(stage).bottom,
        mockTabsBottom: rect(mockTabs).bottom,
        wrapBottom: rect(wrap).bottom,
      };
    });
    expect(metrics.width).toBeGreaterThanOrEqual(1900);
    expect(metrics.height).toBeGreaterThanOrEqual(1060);
    expect(metrics.docScrollW).toBeLessThanOrEqual(metrics.width);
    expect(metrics.docScrollH).toBeLessThanOrEqual(metrics.height);
    expect(metrics.leftOverflowY).toBeLessThanOrEqual(1);
    expect(metrics.leftOverflowX).toBeLessThanOrEqual(1);
    expect(metrics.wrapOverflowY).toBeLessThanOrEqual(1);
    expect(metrics.wrapOverflowX).toBeLessThanOrEqual(1);
    expect(metrics.wheelPanelBottom).toBeLessThanOrEqual(metrics.leftBottom + 1);
    expect(metrics.stageBottom).toBeLessThanOrEqual(metrics.wrapBottom + 1);
    expect(metrics.mockTabsBottom).toBeLessThanOrEqual(metrics.wrapBottom + 1);

    // Every important control is visible inside the viewport.
    const testIds = [
      'theme-name',
      'compare-toggle',
      'convention-select',
      'randomise-button',
      'shift-slider',
      'shift-degrees',
      'shift-reset',
      'hex-primary',
      'hex-border',
      'add-variation',
      'rename-variation',
      'duplicate-variation',
      'delete-variation',
      'export-button',
    ];
    for (const id of testIds) {
      const locator = page.locator(`[data-testid="${id}"]`);
      await expect(locator).toBeVisible();
      const box = await locator.boundingBox();
      expect(box, id).not.toBeNull();
      expect(box!.x, `${id} x`).toBeGreaterThanOrEqual(0);
      expect(box!.y, `${id} y`).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width, `${id} right`).toBeLessThanOrEqual(metrics.width + 0.5);
      expect(box!.y + box!.height, `${id} bottom`).toBeLessThanOrEqual(metrics.height + 0.5);
    }
    await page.screenshot({ path: 'test-results/layout-1920-light.png' });

    // Compare view also fits the 1920×1080 viewport without page overflow.
    await page.locator('[data-testid="compare-toggle"]').click();
    await expect(page.locator('[data-testid="compare-view"]')).toBeVisible();
    await expect(page.locator('.compare-tile')).toHaveCount(3);
    const compare = await page.evaluate(() => {
      const grid = document.querySelector('.compare-grid') as HTMLElement;
      const tiles = Array.from(document.querySelectorAll('.compare-tile')).map((tile) =>
        tile.getBoundingClientRect(),
      );
      return {
        docScrollW: document.documentElement.scrollWidth,
        docScrollH: document.documentElement.scrollHeight,
        gridOverflowX: grid.scrollWidth - grid.clientWidth,
        gridOverflowY: grid.scrollHeight - grid.clientHeight,
        sameTop: Math.round(tiles[0]!.top) === Math.round(tiles[1]!.top),
        columns: new Set(tiles.map((tile) => Math.round(tile.left))).size,
      };
    });
    expect(compare.docScrollW).toBeLessThanOrEqual(metrics.width);
    expect(compare.docScrollH).toBeLessThanOrEqual(metrics.height);
    expect(compare.gridOverflowX).toBeLessThanOrEqual(1);
    expect(compare.gridOverflowY).toBeLessThanOrEqual(1);
    expect(compare.sameTop).toBe(true);
    expect(compare.columns).toBeGreaterThanOrEqual(2);
    await page.screenshot({ path: 'test-results/layout-1920-compare.png' });
    expect(consoleErrors).toEqual([]);
  } finally {
    await app.close();
  }
});
