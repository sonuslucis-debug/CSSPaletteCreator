import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { hexToHsl, hueDistance, shiftPalette } from '../../src/shared/colour';
import { deriveDark, deriveLight } from '../../src/shared/derive';
import { CONVENTION_IDS, CONVENTION_META, ROLE_KEYS, type Palette } from '../../src/shared/types';
import { JUPITER_PALETTE } from '../../src/shared/project';
import {
  allRoleHexes,
  confirmModal,
  hexToRgbString,
  launchApp,
  previewBackground,
  previewPrimaryButton,
  roleHex,
  setHex,
  waitForSaved,
} from './helpers';

test('1. launches with starter state, Jupiter Light default and no network requests', async () => {
  const { app, page, consoleErrors, requests } = await launchApp();
  try {
    await expect(page.locator('[data-testid="variation-tabs"]')).toBeVisible();
    await expect(page.locator('.role-row')).toHaveCount(12);
    await expect(page.locator('.var-tab')).toHaveText(['Base', 'Light', 'Dark']);
    await expect(page.locator('[data-testid="tab-base"]')).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('[data-testid="active-variation-kind"]')).toHaveText('Master');
    await expect(page.locator('[data-testid="mock-desktop"]')).toBeVisible();
    await expect(page.locator('[role="dialog"]')).toHaveCount(0);

    // Jupiter Light is the default app chrome theme.
    await expect(page.locator('[data-testid="theme-light"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[data-testid="theme-dark"]')).toHaveAttribute('aria-pressed', 'false');
    const chrome = await page.evaluate(() => {
      const dark = document.getElementById('house-dark') as HTMLLinkElement;
      const light = document.getElementById('house-light') as HTMLLinkElement;
      return {
        darkDisabled: dark.disabled,
        lightDisabled: light.disabled,
        lightSheet: light.sheet !== null,
        bodyBg: getComputedStyle(document.body).backgroundColor,
        headerBg: getComputedStyle(document.querySelector('.app-header')!).backgroundColor,
        csp: document.querySelector('meta[http-equiv="Content-Security-Policy"]')?.getAttribute('content') ?? '',
        fontsOk: document.fonts.check('12px Montserrat'),
        logoWidth: (document.querySelector('.brand__logo') as HTMLImageElement).naturalWidth,
      };
    });
    expect(chrome.darkDisabled).toBe(true);
    expect(chrome.lightDisabled).toBe(false);
    expect(chrome.lightSheet).toBe(true);
    expect(chrome.bodyBg).toBe('rgb(240, 208, 154)');
    expect(chrome.headerBg).toBe('rgb(22, 32, 42)');
    expect(chrome.csp).toContain("default-src 'self'");
    expect(chrome.csp).not.toContain('unsafe-eval');
    await expect
      .poll(async () => page.evaluate(() => document.fonts.check('12px Montserrat')))
      .toBe(true);
    expect(chrome.logoWidth).toBeGreaterThan(0);

    // Starter palette drives the preview.
    expect(await previewPrimaryButton(page)).toBe(hexToRgbString(JUPITER_PALETTE.primary));
    expect(await previewBackground(page)).toBe(hexToRgbString(JUPITER_PALETTE.background));
    await expect(page.locator('[data-testid="hex-primary"]')).toHaveValue('#e85a1e');
    await expect(page.locator('[data-testid="save-status"]')).toHaveAttribute('data-status', 'saved');

    // Fully offline: every request is local.
    expect(requests.filter((url) => !url.startsWith('file://'))).toEqual([]);
    expect(consoleErrors).toEqual([]);
  } finally {
    await app.close();
  }
});

test('2. edits palette from scratch with live preview, validation and normalisation', async () => {
  const { app, page, consoleErrors } = await launchApp();
  try {
    await setHex(page, 'primary', '#0057ff');
    await expect(page.locator('[data-testid="hex-primary"]')).toHaveValue('#0057ff');
    expect(await previewPrimaryButton(page)).toBe('rgb(0, 87, 255)');
    await waitForSaved(page);

    await setHex(page, 'background', '#0b1020');
    expect(await previewBackground(page)).toBe('rgb(11, 16, 32)');
    await waitForSaved(page);

    // Invalid hex is rejected inline and leaves the palette unchanged.
    const accentBefore = await page
      .locator('.mock-desktop .mock-stat--accent')
      .evaluate((element) => getComputedStyle(element).backgroundColor);
    const accentInput = page.locator('[data-testid="hex-accent"]');
    await accentInput.fill('not-a-colour');
    await expect(page.locator('[data-testid="hex-error-accent"]')).toBeVisible();
    await expect(page.locator('[data-testid="hex-error-accent"]')).toHaveText('Invalid');
    await expect(accentInput).toHaveAttribute('aria-invalid', 'true');
    expect(
      await page.locator('.mock-desktop .mock-stat--accent').evaluate((element) => getComputedStyle(element).backgroundColor),
    ).toBe(accentBefore);
    // Escape reverts the draft.
    await accentInput.press('Escape');
    await expect(page.locator('[data-testid="hex-error-accent"]')).toHaveCount(0);
    await expect(accentInput).toHaveValue('#f0d09a');

    // Shorthand hex is accepted and normalised on commit.
    await accentInput.fill('#abc');
    await accentInput.press('Enter');
    await expect(accentInput).toHaveValue('#aabbcc');
    await expect(page.locator('[data-testid="warning"]')).toHaveCount(0);

    // Native colour picker edits a role too.
    await page.locator('[aria-label="Secondary colour picker"]').evaluate((element) => {
      const input = element as HTMLInputElement;
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
      setter.call(input, '#1188cc');
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await expect.poll(async () => roleHex(page, 'secondary')).toBe('#1188cc');

    await waitForSaved(page);
    expect(consoleErrors).toEqual([]);
  } finally {
    await app.close();
  }
});

test('3. autosave persists edits across relaunch', async () => {
  const first = await launchApp();
  let userDataDir = first.userDataDir;
  try {
    await waitForSaved(first.page);
    await first.page.locator('[data-testid="theme-name"]').fill('Aurora');
    await first.page.locator('[data-testid="theme-name"]').press('Enter');
    await setHex(first.page, 'primary', '#0057ff');
    await first.page.locator('[data-testid="duplicate-variation"]').click();
    await expect(first.page.locator('[data-testid="active-variation-name"]')).toHaveText('Base copy');
    await waitForSaved(first.page);

    const autosave = JSON.parse(await readFile(path.join(userDataDir, 'autosave.json'), 'utf8'));
    expect(autosave.themeName).toBe('Aurora');
    expect(autosave.base.primary).toBe('#0057ff');
    expect(autosave.variations).toHaveLength(3);
    expect(first.consoleErrors).toEqual([]);
  } finally {
    await first.app.close();
  }

  const second = await launchApp({ userDataDir });
  try {
    await expect(second.page.locator('[data-testid="theme-name"]')).toHaveValue('Aurora');
    await expect(second.page.locator('[data-testid="hex-primary"]')).toHaveValue('#0057ff');
    await expect(second.page.locator('.var-tab')).toHaveText(['Base', 'Light', 'Dark', 'Base copy']);
    // Relaunch restores the custom variation as active (it was active when closed).
    await expect(second.page.locator('[data-testid="active-variation-name"]')).toHaveText('Base copy');
    expect(await previewPrimaryButton(second.page)).toBe('rgb(0, 87, 255)');
    await expect(second.page.locator('[data-testid="save-status"]')).toHaveAttribute('data-status', 'saved');
    expect(second.consoleErrors).toEqual([]);
  } finally {
    await second.app.close();
  }
});

test('4. auto Light/Dark follow Base live and detach into custom snapshots when edited', async () => {
  const { app, page, consoleErrors } = await launchApp();
  try {
    await waitForSaved(page);

    // Initially derived from the untouched Base palette.
    await page.locator('[data-testid="tab-auto-light"]').click();
    await expect(page.locator('[data-testid="active-variation-name"]')).toHaveText('Light');
    await expect(page.locator('[data-testid="active-variation-kind"]')).toHaveText('Auto');
    await expect(page.locator('[data-testid="auto-edit-hint"]')).toBeVisible();
    expect(await previewBackground(page)).toBe(hexToRgbString(deriveLight(JUPITER_PALETTE).background));
    await expect(page.locator('[data-testid="hex-background"]')).toHaveValue(deriveLight(JUPITER_PALETTE).background);

    await page.locator('[data-testid="tab-auto-dark"]').click();
    expect(await previewBackground(page)).toBe(hexToRgbString(deriveDark(JUPITER_PALETTE).background));

    // Change Base → both auto tabs update live.
    const baseEdited: Palette = { ...JUPITER_PALETTE, background: '#0b1020' };
    await page.locator('[data-testid="tab-base"]').click();
    await setHex(page, 'background', '#0b1020');
    await waitForSaved(page);

    await page.locator('[data-testid="tab-auto-light"]').click();
    expect(await previewBackground(page)).toBe(hexToRgbString(deriveLight(baseEdited).background));
    await page.locator('[data-testid="tab-auto-dark"]').click();
    expect(await previewBackground(page)).toBe(hexToRgbString(deriveDark(baseEdited).background));
    await expect(page.locator('[data-testid="hex-background"]')).toHaveValue(deriveDark(baseEdited).background);

    // Editing an auto tab detaches it into a CUSTOM snapshot.
    await page.locator('[data-testid="tab-auto-light"]').click();
    await setHex(page, 'primary', '#123456');
    await expect(page.locator('[data-testid="active-variation-kind"]')).toHaveText('Custom');
    await expect(page.locator('[data-testid="auto-edit-hint"]')).toHaveCount(0);
    await expect(page.locator('[data-testid="active-variation-name"]')).toHaveText('Light');
    const snapshot = deriveLight(baseEdited);

    // Further Base edits no longer overwrite the detached Light tab.
    await page.locator('[data-testid="tab-base"]').click();
    await setHex(page, 'background', '#445566');
    await waitForSaved(page);

    await page.locator('[data-testid="tab-auto-light"]').click();
    await expect(page.locator('[data-testid="hex-primary"]')).toHaveValue('#123456');
    await expect(page.locator('[data-testid="hex-background"]')).toHaveValue(snapshot.background);
    expect(await previewBackground(page)).toBe(hexToRgbString(snapshot.background));
    await expect(page.locator('[data-testid="active-variation-kind"]')).toHaveText('Custom');

    await page.locator('[data-testid="tab-auto-dark"]').click();
    expect(await previewBackground(page)).toBe(
      hexToRgbString(deriveDark({ ...JUPITER_PALETTE, background: '#445566' }).background),
    );
    expect(consoleErrors).toEqual([]);
  } finally {
    await app.close();
  }
});

test('5. randomise produces valid palettes for every colour convention and detaches auto tabs', async () => {
  const { app, page, consoleErrors } = await launchApp();
  try {
    await waitForSaved(page);
    let previous = JSON.stringify(await allRoleHexes(page));

    for (const convention of CONVENTION_IDS) {
      await page.locator('[data-testid="convention-select"]').selectOption(convention);
      await page.locator('[data-testid="randomise-button"]').click();
      await expect(page.locator('[data-testid="convention-description"]')).toHaveText(
        CONVENTION_META[convention].description,
      );
      await expect
        .poll(async () => JSON.stringify(await allRoleHexes(page)), { timeout: 5000 })
        .not.toBe(previous);
      const current = await allRoleHexes(page);
      for (const role of ROLE_KEYS) {
        expect(current[role], `${convention}.${role}`).toMatch(/^#[0-9a-f]{6}$/);
      }
      expect(await previewPrimaryButton(page)).toBe(hexToRgbString(current.primary!));
      expect(await previewBackground(page)).toBe(hexToRgbString(current.background!));
      previous = JSON.stringify(current);
      await waitForSaved(page);
    }

    // Randomising an auto tab also detaches it.
    await page.locator('[data-testid="tab-auto-light"]').click();
    await expect(page.locator('[data-testid="active-variation-kind"]')).toHaveText('Auto');
    await page.locator('[data-testid="randomise-button"]').click();
    await expect(page.locator('[data-testid="active-variation-kind"]')).toHaveText('Custom');
    const lightRandom = await allRoleHexes(page);
    for (const role of ROLE_KEYS) expect(lightRandom[role]).toMatch(/^#[0-9a-f]{6}$/);
    await waitForSaved(page);
    expect(consoleErrors).toEqual([]);
  } finally {
    await app.close();
  }
});

test('6. wheel shift rotates every role proportionally, nudges, resets and detaches auto tabs', async () => {
  const { app, page, consoleErrors } = await launchApp();
  try {
    await waitForSaved(page);
    const before = await allRoleHexes(page);

    const degrees = page.locator('[data-testid="shift-degrees"]');
    await degrees.fill('90');
    await expect(page.locator('[data-testid="shift-angle-display"]')).toHaveText('90°');
    await expect.poll(async () => (await allRoleHexes(page)).primary).not.toBe(before.primary);
    const after90 = await allRoleHexes(page);

    for (const role of ROLE_KEYS) {
      const a = hexToHsl(before[role]!);
      const b = hexToHsl(after90[role]!);
      expect(hueDistance(a.h + 90, b.h), `hue ${role}`).toBeLessThanOrEqual(4);
      expect(Math.abs(a.s - b.s), `saturation ${role}`).toBeLessThanOrEqual(3);
      expect(Math.abs(a.l - b.l), `lightness ${role}`).toBeLessThanOrEqual(3);
    }
    expect(await previewPrimaryButton(page)).toBe(hexToRgbString(after90.primary!));
    await waitForSaved(page);

    // Nudge +15° accumulates: 90 → 105.
    await page.getByRole('button', { name: 'Rotate +15 degrees' }).click();
    await expect(degrees).toHaveValue('105');
    await expect(page.locator('[data-testid="shift-angle-display"]')).toHaveText('105°');

    // Reset returns to the exact starting palette.
    await page.locator('[data-testid="shift-reset"]').click();
    await expect(degrees).toHaveValue('0');
    await expect(page.locator('[data-testid="shift-angle-display"]')).toHaveText('0°');
    await expect(page.locator('[data-testid="shift-reset"]')).toBeDisabled();
    expect(await allRoleHexes(page)).toEqual(before);
    expect(await previewPrimaryButton(page)).toBe(hexToRgbString(before.primary!));

    // Slider keyboard control changes the angle by one degree.
    await page.locator('[data-testid="shift-slider"]').focus();
    await page.keyboard.press('ArrowRight');
    await expect(degrees).toHaveValue('1');
    await expect(page.locator('[data-testid="shift-angle-display"]')).toHaveText('1°');
    await page.locator('[data-testid="shift-reset"]').click();
    await expect(degrees).toHaveValue('0');

    // Shift on an auto tab detaches it; Reset restores the snapshot but keeps it custom.
    await page.locator('[data-testid="tab-auto-light"]').click();
    const autoBefore = await allRoleHexes(page);
    await degrees.fill('30');
    await expect(page.locator('[data-testid="active-variation-kind"]')).toHaveText('Custom');
    const shiftedAuto = await allRoleHexes(page);
    for (const role of ['primary', 'secondary', 'accent'] as const) {
      const a = hexToHsl(autoBefore[role]!);
      const b = hexToHsl(shiftedAuto[role]!);
      expect(hueDistance(a.h + 30, b.h), `auto hue ${role}`).toBeLessThanOrEqual(4);
    }
    await page.locator('[data-testid="shift-reset"]').click();
    await expect(page.locator('[data-testid="shift-angle-display"]')).toHaveText('0°');
    expect(await allRoleHexes(page)).toEqual(autoBefore);
    await expect(page.locator('[data-testid="active-variation-kind"]')).toHaveText('Custom');
    await waitForSaved(page);
    expect(consoleErrors).toEqual([]);
  } finally {
    await app.close();
  }
});

test('7a. renames theme and variations with inline validation, and adds custom tabs', async () => {
  const { app, page, consoleErrors } = await launchApp();
  try {
    await waitForSaved(page);

    // Theme name edits and blank fallback.
    const themeInput = page.locator('[data-testid="theme-name"]');
    await themeInput.fill('Nebula Drift');
    await themeInput.press('Enter');
    await expect(themeInput).toHaveValue('Nebula Drift');
    expect(await page.title()).toContain('Nebula Drift');
    expect(await page.locator('.footer-right').textContent()).toContain('Nebula Drift / Base');
    await themeInput.fill('   ');
    await themeInput.press('Tab');
    await expect(themeInput).toHaveValue('Untitled Theme');
    await themeInput.fill('Nebula Drift');
    await themeInput.press('Enter');
    await waitForSaved(page);

    // Base cannot be renamed or deleted.
    await expect(page.locator('[data-testid="rename-variation"]')).toBeDisabled();
    await expect(page.locator('[data-testid="delete-variation"]')).toBeDisabled();

    // Duplicate and rename the active custom variation.
    await page.locator('[data-testid="duplicate-variation"]').click();
    await expect(page.locator('[data-testid="active-variation-name"]')).toHaveText('Base copy');
    await expect(page.locator('[data-testid="active-variation-kind"]')).toHaveText('Custom');
    await page.locator('[data-testid="rename-variation"]').click();
    const nameInput = page.locator('[data-testid="variation-name-input"]');
    await expect(nameInput).toHaveValue('Base copy');
    await nameInput.fill('Ocean');
    await nameInput.press('Enter');
    await expect(page.locator('[data-testid="active-variation-name"]')).toHaveText('Ocean');
    await expect(page.locator('[data-testid="variation-name-input"]')).toHaveCount(0);

    // Duplicate names are rejected inline.
    await page.locator('[data-testid="duplicate-variation"]').click();
    await expect(page.locator('[data-testid="active-variation-name"]')).toHaveText('Ocean copy');
    await page.locator('[data-testid="rename-variation"]').click();
    await nameInput.fill('Ocean');
    await nameInput.press('Enter');
    await expect(page.locator('[data-testid="rename-error"]')).toContainText('already exists');
    await expect(nameInput).toHaveValue('Ocean');
    await nameInput.press('Escape');
    await expect(page.locator('[data-testid="rename-error"]')).toHaveCount(0);
    await expect(page.locator('[data-testid="active-variation-name"]')).toHaveText('Ocean copy');

    // Blank and reserved names are rejected; blurring reverts.
    await page.locator('[data-testid="rename-variation"]').click();
    await nameInput.fill('   ');
    await nameInput.press('Enter');
    await expect(page.locator('[data-testid="rename-error"]')).toContainText('blank');
    await nameInput.fill('base');
    await nameInput.press('Enter');
    await expect(page.locator('[data-testid="rename-error"]')).toContainText('reserved');
    await nameInput.blur();
    await expect(page.locator('[data-testid="variation-name-input"]')).toHaveCount(0);
    await expect(page.locator('[data-testid="active-variation-name"]')).toHaveText('Ocean copy');

    // Add-menu: New from Base and New randomised.
    await page.locator('[data-testid="add-variation"]').click();
    const menu = page.locator('[data-testid="add-menu"]');
    await expect(menu).toBeVisible();
    await expect(menu.getByRole('menuitem')).toHaveText([
      'Duplicate “Ocean copy”',
      'New randomised (Analogous)',
      'New from Base',
    ]);
    await menu.getByRole('menuitem', { name: 'New from Base' }).click();
    await expect(menu).toHaveCount(0);
    await expect(page.locator('[data-testid="active-variation-name"]')).toHaveText('Variation');
    await expect(page.locator('[data-testid="active-variation-kind"]')).toHaveText('Custom');
    expect(await allRoleHexes(page)).toEqual(JUPITER_PALETTE);

    await page.locator('[data-testid="add-variation"]').click();
    await page.locator('[data-testid="add-menu"]').getByRole('menuitem', { name: /New randomised/ }).click();
    await expect(page.locator('[data-testid="active-variation-name"]')).toHaveText('Variation 2');
    await expect(page.locator('.var-tab')).toHaveText(['Base', 'Light', 'Dark', 'Ocean', 'Ocean copy', 'Variation', 'Variation 2']);
    await waitForSaved(page);
    expect(consoleErrors).toEqual([]);
  } finally {
    await app.close();
  }
});

test('7b. deletes custom variations safely and re-adds a fresh auto Light tab', async () => {
  const { app, page, consoleErrors } = await launchApp();
  try {
    await waitForSaved(page);

    // Add two customs from Base, then delete the active one via the confirm modal.
    await page.locator('[data-testid="duplicate-variation"]').click(); // Base copy
    await page.locator('[data-testid="duplicate-variation"]').click(); // Base copy copy? active is Base copy → "Base copy 2"
    await expect(page.locator('.var-tab')).toHaveText(['Base', 'Light', 'Dark', 'Base copy', 'Base copy 2']);
    await expect(page.locator('[data-testid="active-variation-name"]')).toHaveText('Base copy 2');

    // Cancel keeps the tab.
    await page.locator('[data-testid="delete-variation"]').click();
    await expect(page.locator('[data-testid="confirm-modal"]')).toBeVisible();
    await expect(page.locator('[data-testid="confirm-message"]')).toContainText('Delete “Base copy 2”?');
    await confirmModal(page, false);
    await expect(page.locator('.var-tab')).toHaveText(['Base', 'Light', 'Dark', 'Base copy', 'Base copy 2']);

    // Confirm deletes it and selects the previous neighbour.
    await page.locator('[data-testid="delete-variation"]').click();
    await confirmModal(page, true);
    await expect(page.locator('.var-tab')).toHaveText(['Base', 'Light', 'Dark', 'Base copy']);
    await expect(page.locator('[data-testid="active-variation-name"]')).toHaveText('Base copy');

    await page.locator('[data-testid="delete-variation"]').click();
    await confirmModal(page, true);
    await expect(page.locator('.var-tab')).toHaveText(['Base', 'Light', 'Dark']);
    await expect(page.locator('[data-testid="active-variation-name"]')).toHaveText('Dark');
    await expect(page.locator('[data-testid="active-variation-kind"]')).toHaveText('Auto');

    // Base and auto-derived tabs cannot be deleted.
    await page.locator('[data-testid="tab-base"]').click();
    await expect(page.locator('[data-testid="delete-variation"]')).toBeDisabled();
    await page.locator('[data-testid="tab-auto-light"]').click();
    await expect(page.locator('[data-testid="delete-variation"]')).toBeDisabled();

    // Detaching Light turns it into a custom tab that can be deleted...
    await setHex(page, 'primary', '#223344');
    await expect(page.locator('[data-testid="active-variation-kind"]')).toHaveText('Custom');
    await expect(page.locator('[data-testid="delete-variation"]')).toBeEnabled();
    await page.locator('[data-testid="delete-variation"]').click();
    await confirmModal(page, true);
    await expect(page.locator('.var-tab')).toHaveText(['Base', 'Dark']);
    await expect(page.locator('[data-testid="active-variation-name"]')).toHaveText('Dark');

    // ...and the missing auto Light tab can be added back from the + menu, ahead of Dark.
    await page.locator('[data-testid="add-variation"]').click();
    const addAutoLight = page.locator('[data-testid="add-menu"]').getByRole('menuitem', { name: 'Add auto Light' });
    await expect(addAutoLight).toBeVisible();
    await addAutoLight.click();
    await expect(page.locator('.var-tab')).toHaveText(['Base', 'Light', 'Dark']);
    await expect(page.locator('[data-testid="active-variation-name"]')).toHaveText('Light');
    await expect(page.locator('[data-testid="active-variation-kind"]')).toHaveText('Auto');
    expect(await roleHex(page, 'primary')).toBe(deriveLight(JUPITER_PALETTE).primary);

    await page.locator('[data-testid="add-variation"]').click();
    await expect(page.locator('[data-testid="add-menu"]').getByRole('menuitem', { name: 'Add auto Light' })).toHaveCount(0);
    await page.keyboard.press('Escape');
    await waitForSaved(page);
    expect(consoleErrors).toEqual([]);
  } finally {
    await app.close();
  }
});

test('8. compare view shows every variation side by side and can activate one', async () => {
  const { app, page, consoleErrors } = await launchApp();
  try {
    await waitForSaved(page);

    // Add a custom variation with a distinct background.
    await page.locator('[data-testid="duplicate-variation"]').click();
    await expect(page.locator('[data-testid="active-variation-name"]')).toHaveText('Base copy');
    await setHex(page, 'background', '#223344');
    await waitForSaved(page);

    await page.locator('[data-testid="compare-toggle"]').click();
    await expect(page.locator('[data-testid="compare-view"]')).toBeVisible();
    await expect(page.locator('[data-testid="compare-toggle"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[data-testid="mock-desktop"]')).toHaveCount(0);
    const tiles = page.locator('.compare-tile');
    await expect(tiles).toHaveCount(4);
    await expect(page.locator('.compare-tile__identity h3')).toHaveText(['Base', 'Light', 'Dark', 'Base copy']);

    const expectedBackgrounds = [
      JUPITER_PALETTE.background,
      deriveLight(JUPITER_PALETTE).background,
      deriveDark(JUPITER_PALETTE).background,
      '#223344',
    ];
    for (let index = 0; index < expectedBackgrounds.length; index += 1) {
      const background = await tiles
        .nth(index)
        .locator('.mini-preview')
        .evaluate((element) => getComputedStyle(element).backgroundColor);
      expect(background, `tile ${index}`).toBe(hexToRgbString(expectedBackgrounds[index]!));
    }

    // Tiles sit side by side and remain inside the grid without horizontal overflow.
    const layout = await page.evaluate(() => {
      const grid = document.querySelector('.compare-grid')!;
      const rects = Array.from(document.querySelectorAll('.compare-tile')).map((tile) =>
        tile.getBoundingClientRect(),
      );
      return {
        overflowX: grid.scrollWidth - grid.clientWidth,
        firstTop: Math.round(rects[0]!.top),
        secondTop: Math.round(rects[1]!.top),
        firstLeft: Math.round(rects[0]!.left),
        secondLeft: Math.round(rects[1]!.left),
      };
    });
    expect(layout.overflowX).toBeLessThanOrEqual(1);
    expect(layout.secondTop).toBe(layout.firstTop);
    expect(layout.secondLeft).toBeGreaterThan(layout.firstLeft);

    // Use Dark → single preview of Dark.
    await page.getByRole('button', { name: 'Use Dark' }).click();
    await expect(page.locator('[data-testid="compare-view"]')).toHaveCount(0);
    await expect(page.locator('[data-testid="mock-desktop"]')).toBeVisible();
    await expect(page.locator('[data-testid="compare-toggle"]')).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('[data-testid="tab-auto-dark"]')).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('[data-testid="active-variation-name"]')).toHaveText('Dark');
    await expect(page.locator('[data-testid="active-variation-kind"]')).toHaveText('Auto');
    expect(await previewBackground(page)).toBe(
      hexToRgbString(deriveDark(JUPITER_PALETTE).background),
    );

    // Open Compare again and pick the custom tile.
    await page.locator('[data-testid="compare-toggle"]').click();
    await page.getByRole('button', { name: 'Use Base copy' }).click();
    await expect(page.locator('[data-testid="mock-desktop"]')).toBeVisible();
    await expect(page.locator('.var-tab.is-active')).toHaveText('Base copy');
    await expect(page.locator('[data-testid="active-variation-kind"]')).toHaveText('Custom');
    expect(await previewBackground(page)).toBe('rgb(34, 51, 68)');
    await waitForSaved(page);
    expect(consoleErrors).toEqual([]);
  } finally {
    await app.close();
  }
});

test('13. rotation locks make selected palettes travel together, reset together and persist', async () => {
  const first = await launchApp();
  const userDataDir = first.userDataDir;
  let oceanId = '';

  try {
    const { page } = first;
    await waitForSaved(page);

    // Create a custom variation "Ocean" and lock it from the toolbar.
    await page.locator('[data-testid="duplicate-variation"]').click();
    await page.locator('[data-testid="rename-variation"]').click();
    const nameInput = page.locator('[data-testid="variation-name-input"]');
    await nameInput.fill('Ocean');
    await nameInput.press('Enter');
    oceanId = (await page.locator('.var-tab.is-active').getAttribute('data-variation-id')) ?? '';
    expect(oceanId).not.toBe('');

    const toolbarLock = page.locator('[data-testid="rotation-lock-toggle"]');
    await expect(toolbarLock).toHaveAttribute('aria-pressed', 'false');
    await toolbarLock.click();
    await expect(toolbarLock).toHaveAttribute('aria-pressed', 'true');
    await expect(toolbarLock).toContainText('Locked');
    await expect(page.locator(`[data-testid="tab-lock-${oceanId}"]`)).toBeVisible();
    await expect(page.locator(`[data-testid="lock-chip-${oceanId}"]`)).toHaveAttribute('aria-pressed', 'true');

    // Lock auto Light and Dark via the chips in the Wheel Shift panel.
    await page.locator('[data-testid="lock-chip-auto-light"]').click();
    await page.locator('[data-testid="lock-chip-auto-dark"]').click();
    await expect(page.locator('[data-testid="lock-chip-auto-light"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[data-testid="lock-chip-auto-dark"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[data-testid="lock-chip-base"]')).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('[data-testid="rotation-lock-count"]')).toHaveText('3 locked');
    await waitForSaved(page);

    // Locks are stored in the project autosave.
    const saved = JSON.parse(await readFile(path.join(userDataDir, 'autosave.json'), 'utf8'));
    expect(saved.rotationLockedIds).toEqual(['auto-light', 'auto-dark', oceanId]);
    expect(first.consoleErrors).toEqual([]);
  } finally {
    await first.app.close();
  }

  // Relaunch with the same profile: lock state must survive.
  const second = await launchApp({ userDataDir });
  try {
    const { page } = second;
    await expect(page.locator('[data-testid="active-variation-name"]')).toHaveText('Ocean');
    await expect(page.locator('[data-testid="rotation-lock-toggle"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator(`[data-testid="tab-lock-${oceanId}"]`)).toBeVisible();
    await expect(page.locator('[data-testid="tab-lock-auto-light"]')).toBeVisible();
    await expect(page.locator('[data-testid="tab-lock-auto-dark"]')).toBeVisible();
    await expect(page.locator('[data-testid="rotation-lock-count"]')).toHaveText('3 locked');

    // Capture baseline palettes for every tab.
    const baselineOcean = await allRoleHexes(page);
    await page.locator('[data-testid="tab-auto-light"]').click();
    await expect(page.locator('[data-testid="active-variation-kind"]')).toHaveText('Auto');
    const baselineLight = await allRoleHexes(page);
    await page.locator('[data-testid="tab-auto-dark"]').click();
    await expect(page.locator('[data-testid="active-variation-kind"]')).toHaveText('Auto');
    const baselineDark = await allRoleHexes(page);
    await page.locator('[data-testid="tab-base"]').click();
    const baselineBase = await allRoleHexes(page);
    await waitForSaved(page);

    const readAutosave = async () =>
      JSON.parse(await readFile(path.join(userDataDir, 'autosave.json'), 'utf8')) as {
        base: Palette;
        variations: { id: string; kind: string; palette: Palette | null }[];
      };

    // A) Shift Base 40°: locked custom Ocean follows; auto Light/Dark follow via Base and stay Auto.
    await page.locator('[data-testid="shift-degrees"]').fill('40');
    await expect(page.locator('[data-testid="shift-angle-display"]')).toHaveText('40°');
    await waitForSaved(page);
    let saved = await readAutosave();
    expect(saved.base).toEqual(shiftPalette(baselineBase, 40));
    expect(saved.variations.find((variation) => variation.id === oceanId)!.palette).toEqual(
      shiftPalette(baselineOcean, 40),
    );
    expect(saved.variations.find((variation) => variation.id === 'auto-light')!.palette).toBeNull();
    expect(saved.variations.find((variation) => variation.id === 'auto-dark')!.palette).toBeNull();
    expect(await previewPrimaryButton(page)).toBe(
      hexToRgbString(shiftPalette(baselineBase, 40).primary),
    );

    // Reset restores Base, the locked custom follower and auto Light/Dark together.
    await page.locator('[data-testid="shift-reset"]').click();
    await expect(page.locator('[data-testid="shift-angle-display"]')).toHaveText('0°');
    await waitForSaved(page);
    saved = await readAutosave();
    expect(saved.base).toEqual(baselineBase);
    expect(saved.variations.find((variation) => variation.id === oceanId)!.palette).toEqual(baselineOcean);
    expect(await allRoleHexes(page)).toEqual(baselineBase);

    await page.locator('[data-testid="tab-auto-light"]').click();
    await expect(page.locator('[data-testid="active-variation-kind"]')).toHaveText('Auto');
    expect(await allRoleHexes(page)).toEqual(baselineLight);
    await page.locator('[data-testid="tab-auto-dark"]').click();
    await expect(page.locator('[data-testid="active-variation-kind"]')).toHaveText('Auto');
    expect(await allRoleHexes(page)).toEqual(baselineDark);
    await page.locator('[data-testid="tab-base"]').click();

    // B) Lock Base too: shifting any custom tab carries auto Light/Dark along without detaching them.
    await page.locator('[data-testid="lock-chip-base"]').click();
    await expect(page.locator('[data-testid="lock-chip-base"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[data-testid="rotation-lock-count"]')).toHaveText('4 locked');
    await page.locator(`[data-testid="tab-${oceanId}"]`).click();
    await page.locator('[data-testid="shift-degrees"]').fill('60');
    await expect(page.locator('[data-testid="active-variation-kind"]')).toHaveText('Custom');
    await waitForSaved(page);
    saved = await readAutosave();
    expect(saved.base).toEqual(shiftPalette(baselineBase, 60));
    expect(saved.variations.find((variation) => variation.id === oceanId)!.palette).toEqual(
      shiftPalette(baselineOcean, 60),
    );
    expect(saved.variations.find((variation) => variation.id === 'auto-light')).toMatchObject({
      kind: 'auto-light',
      palette: null,
    });
    expect(saved.variations.find((variation) => variation.id === 'auto-dark')).toMatchObject({
      kind: 'auto-dark',
      palette: null,
    });
    await page.locator('[data-testid="shift-reset"]').click();
    await waitForSaved(page);
    saved = await readAutosave();
    expect(saved.base).toEqual(baselineBase);
    expect(saved.variations.find((variation) => variation.id === oceanId)!.palette).toEqual(baselineOcean);
    await page.locator('[data-testid="tab-auto-light"]').click();
    await expect(page.locator('[data-testid="active-variation-kind"]')).toHaveText('Auto');
    expect(await allRoleHexes(page)).toEqual(baselineLight);

    // C) Unlock Ocean: shifting Base now leaves Ocean untouched while locked Light/Dark still follow Base.
    await page.locator('[data-testid="tab-base"]').click();
    await page.locator(`[data-testid="lock-chip-${oceanId}"]`).click();
    await expect(page.locator(`[data-testid="lock-chip-${oceanId}"]`)).toHaveAttribute('aria-pressed', 'false');
    await page.locator('[data-testid="shift-degrees"]').fill('30');
    await waitForSaved(page);
    saved = await readAutosave();
    expect(saved.base).toEqual(shiftPalette(baselineBase, 30));
    expect(saved.variations.find((variation) => variation.id === oceanId)!.palette).toEqual(baselineOcean);
    await expect(page.locator(`[data-testid="tab-lock-${oceanId}"]`)).toHaveCount(0);
    await page.locator('[data-testid="shift-reset"]').click();
    await waitForSaved(page);

    // D) With Base unlocked, a locked auto tab follows a custom shift by detaching into a Custom snapshot.
    await page.locator('[data-testid="lock-chip-base"]').click();
    await expect(page.locator('[data-testid="rotation-lock-count"]')).toHaveText('2 locked');
    await page.locator(`[data-testid="tab-${oceanId}"]`).click();
    await page.locator('[data-testid="shift-degrees"]').fill('20');
    await waitForSaved(page);
    saved = await readAutosave();
    expect(saved.base).toEqual(baselineBase);
    expect(saved.variations.find((variation) => variation.id === oceanId)!.palette).toEqual(
      shiftPalette(baselineOcean, 20),
    );
    expect(saved.variations.find((variation) => variation.id === 'auto-light')).toMatchObject({
      kind: 'custom',
      palette: shiftPalette(baselineLight, 20),
    });
    expect(saved.variations.find((variation) => variation.id === 'auto-dark')).toMatchObject({
      kind: 'custom',
      palette: shiftPalette(baselineDark, 20),
    });
    await page.locator('[data-testid="tab-auto-light"]').click();
    await expect(page.locator('[data-testid="active-variation-kind"]')).toHaveText('Custom');
    expect(await allRoleHexes(page)).toEqual(shiftPalette(baselineLight, 20));
    expect(second.consoleErrors).toEqual([]);
  } finally {
    await second.app.close();
  }
});
