import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { shiftPalette } from '../../src/shared/colour';
import { JUPITER_PALETTE } from '../../src/shared/project';
import { ROLE_KEYS, type Palette } from '../../src/shared/types';
import { allRoleHexes, launchApp, roleHex, waitForSaved } from './helpers';

test('15a. individual swatch locks protect Base roles from edits, randomise, shift and image apply, and persist', async () => {
  const first = await launchApp();
  const userDataDir = first.userDataDir;
  let expectedAfterImage: Palette;

  try {
    const { page } = first;
    await waitForSaved(page);

    await expect(page.locator('.role-lock')).toHaveCount(12);
    const primaryLock = page.locator('[data-testid="role-lock-primary"]');
    const accentLock = page.locator('[data-testid="role-lock-accent"]');
    const hexPrimary = page.locator('[data-testid="hex-primary"]');
    const hexAccent = page.locator('[data-testid="hex-accent"]');
    await expect(primaryLock).toHaveAttribute('aria-pressed', 'false');
    await expect(hexPrimary).toBeEnabled();

    // Lock Primary: direct inputs are disabled, counters/hints update.
    await primaryLock.click();
    await expect(primaryLock).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[data-testid="role-row-primary"]')).toHaveAttribute('data-locked', 'true');
    await expect(hexPrimary).toBeDisabled();
    await expect(page.getByLabel('Primary colour picker')).toBeDisabled();
    await expect(page.locator('.palette-panel .panel__count')).toContainText('12 roles \u00b7 1 locked');
    await expect(page.locator('[data-testid="role-lock-hint"]')).toContainText('1 locked swatch is kept unchanged');
    await expect(page.locator('[data-testid="wheel-shift-hint"]')).toContainText('1 locked swatch stays fixed');

    await accentLock.click();
    await expect(page.locator('.palette-panel .panel__count')).toContainText('12 roles \u00b7 2 locked');
    await expect(page.locator('[data-testid="role-lock-hint"]')).toContainText('2 locked swatches are kept unchanged');
    await expect(hexAccent).toBeDisabled();

    // Randomise keeps locked roles and changes unlocked ones.
    await page.locator('[data-testid="randomise-button"]').click();
    await expect
      .poll(async () => (await allRoleHexes(page)).background)
      .not.toBe(JUPITER_PALETTE.background);
    const afterRandomise = await allRoleHexes(page);
    expect(afterRandomise.primary).toBe(JUPITER_PALETTE.primary);
    expect(afterRandomise.accent).toBe(JUPITER_PALETTE.accent);
    await expect(page.locator('[data-testid="toast-info"]').last()).toContainText('2 locked swatches kept');
    await waitForSaved(page);
    let autosave = JSON.parse(await readFile(path.join(userDataDir, 'autosave.json'), 'utf8'));
    expect(autosave.baseLockedRoles).toEqual(['primary', 'accent']);
    expect(autosave.base).toEqual(afterRandomise);

    // Wheel shift rotates only unlocked roles; Reset restores the whole palette.
    await page.locator('[data-testid="shift-degrees"]').fill('60');
    await expect(page.locator('[data-testid="shift-angle-display"]')).toHaveText('60\u00b0');
    const afterShift = await allRoleHexes(page);
    expect(afterShift).toEqual(shiftPalette(afterRandomise, 60, ['primary', 'accent']));
    expect(afterShift.primary).toBe(JUPITER_PALETTE.primary);
    expect(afterShift.accent).toBe(JUPITER_PALETTE.accent);
    await expect(page.locator('[data-testid="wheel-shift-hint"]')).toContainText('2 locked swatches stay fixed');
    await waitForSaved(page);
    autosave = JSON.parse(await readFile(path.join(userDataDir, 'autosave.json'), 'utf8'));
    expect(autosave.base).toEqual(afterShift);
    expect(autosave.baseLockedRoles).toEqual(['primary', 'accent']);

    await page.locator('[data-testid="shift-reset"]').click();
    await expect(page.locator('[data-testid="shift-angle-display"]')).toHaveText('0\u00b0');
    expect(await allRoleHexes(page)).toEqual(afterRandomise);
    await waitForSaved(page);

    // Image apply to the active Base keeps locked roles; the preview reflects this before applying.
    await page.locator('[data-testid="open-image-tool"]').click();
    const modal = page.locator('[data-testid="image-tool-modal"]');
    await expect(modal).toBeVisible();
    await page.locator('[data-testid="colour-text-input"]').fill('#00ff88');
    await page.locator('[data-testid="colour-text-input"]').press('Enter');
    await expect(page.locator('[data-testid="anchor-hex"]')).toHaveText('#00ff88');
    await expect(page.locator('[data-testid="image-preview-hex-primary"]')).toHaveText('#00ff88');
    await expect(page.locator('[data-testid="image-preview-primary-tag"]')).toHaveText('Exact');

    await page.locator('[data-testid="image-mode-active"]').check();
    await expect(page.locator('[data-testid="image-preview-primary-tag"]')).toHaveText('Locked');
    await expect(page.locator('[data-testid="image-preview-hex-primary"]')).toHaveText(afterRandomise.primary);
    await expect(page.locator('[data-testid="image-preview-hex-accent"]')).toHaveText(afterRandomise.accent);
    await expect(page.locator('[data-testid="image-apply-hint"]')).toContainText(
      'Locked swatches kept: Primary, Accent.',
    );
    expectedAfterImage = {} as Palette;
    for (const role of ROLE_KEYS) {
      expectedAfterImage[role] = (await page.locator(`[data-testid="image-preview-hex-${role}"]`).innerText()).trim();
    }
    expect(expectedAfterImage.primary).toBe(afterRandomise.primary);
    expect(expectedAfterImage.accent).toBe(afterRandomise.accent);
    expect(expectedAfterImage.secondary).not.toBe(afterRandomise.secondary);

    await page.locator('[data-testid="image-apply-button"]').click();
    await expect(modal).toHaveCount(0);
    expect(await allRoleHexes(page)).toEqual(expectedAfterImage);
    await expect(page.locator('[data-testid="toast-success"]').last()).toContainText('2 locked swatches kept.');
    await expect(page.locator('[data-testid="active-variation-kind"]')).toHaveText('Master');
    await waitForSaved(page);
    autosave = JSON.parse(await readFile(path.join(userDataDir, 'autosave.json'), 'utf8'));
    expect(autosave.base).toEqual(expectedAfterImage);
    expect(first.consoleErrors).toEqual([]);
  } finally {
    await first.app.close();
  }

  // Relaunch: role-lock state and locked values are restored and still protect randomise.
  const second = await launchApp({ userDataDir });
  try {
    const { page } = second;
    await expect(page.locator('[data-testid="role-lock-primary"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[data-testid="role-lock-accent"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[data-testid="hex-primary"]')).toBeDisabled();
    await expect(page.locator('[data-testid="hex-accent"]')).toBeDisabled();
    await expect(page.locator('[data-testid="hex-primary"]')).toHaveValue(expectedAfterImage.primary);
    await expect(page.locator('[data-testid="hex-accent"]')).toHaveValue(expectedAfterImage.accent);
    await expect(page.locator('[data-testid="role-lock-hint"]')).toContainText('2 locked swatches are kept unchanged');
    expect(await allRoleHexes(page)).toEqual(expectedAfterImage);

    await page.locator('[data-testid="randomise-button"]').click();
    await expect
      .poll(async () => (await allRoleHexes(page)).background)
      .not.toBe(expectedAfterImage.background);
    const afterSecondRandomise = await allRoleHexes(page);
    expect(afterSecondRandomise.primary).toBe(expectedAfterImage.primary);
    expect(afterSecondRandomise.accent).toBe(expectedAfterImage.accent);
    await waitForSaved(page);
    expect(second.consoleErrors).toEqual([]);
  } finally {
    await second.app.close();
  }
});

test('15b. all-locked Base blocks operations safely; locking on an auto tab protects it when it detaches', async () => {
  const { app, page, userDataDir, consoleErrors } = await launchApp();
  try {
    await waitForSaved(page);
    const baseline = await allRoleHexes(page);

    // Lock all 12 roles on Base.
    for (const role of ROLE_KEYS) {
      await page.locator(`[data-testid="role-lock-${role}"]`).click();
      await expect(page.locator(`[data-testid="role-lock-${role}"]`)).toHaveAttribute('aria-pressed', 'true');
    }
    await expect(page.locator('.palette-panel .panel__count')).toContainText('12 roles \u00b7 12 locked');
    await expect(page.locator('[data-testid="role-lock-hint"]')).toContainText('All 12 swatches are locked');
    await expect(page.locator('[data-testid="wheel-shift-hint"]')).toContainText('All 12 swatches are locked');

    // Randomise does nothing and explains why.
    await page.locator('[data-testid="randomise-button"]').click();
    await expect(page.locator('[data-testid="toast-info"]').last()).toContainText(
      'All 12 swatches are locked',
    );
    expect(await allRoleHexes(page)).toEqual(baseline);

    // Wheel shift input is ignored while all 12 are locked.
    await page.locator('[data-testid="shift-degrees"]').fill('45');
    await expect(page.locator('[data-testid="shift-angle-display"]')).toHaveText('0\u00b0');
    await expect(page.locator('[data-testid="shift-degrees"]')).toHaveValue('0');
    await expect(page.locator('[data-testid="shift-reset"]')).toBeDisabled();
    expect(await allRoleHexes(page)).toEqual(baseline);

    // Image apply to active Base is a safe no-op when everything is locked.
    await page.locator('[data-testid="open-image-tool"]').click();
    await expect(page.locator('[data-testid="image-tool-modal"]')).toBeVisible();
    await page.locator('[data-testid="colour-text-input"]').fill('#00ff00');
    await page.locator('[data-testid="colour-text-input"]').press('Enter');
    await page.locator('[data-testid="image-mode-active"]').check();
    await expect(page.locator('[data-testid="image-preview-primary-tag"]')).toHaveText('Locked');
    await expect(page.locator('[data-testid="image-preview-hex-primary"]')).toHaveText(baseline.primary);
    await expect(page.locator('[data-testid="image-apply-hint"]')).toContainText('Locked swatches kept:');
    await page.locator('[data-testid="image-apply-button"]').click();
    await expect(page.locator('[data-testid="image-tool-modal"]')).toHaveCount(0);
    await expect(page.locator('[data-testid="toast-info"]').last()).toContainText(
      'All 12 swatches are locked',
    );
    expect(await allRoleHexes(page)).toEqual(baseline);

    // Unlock all Base roles again; hints reset.
    for (const role of ROLE_KEYS) {
      await page.locator(`[data-testid="role-lock-${role}"]`).click();
    }
    await expect(page.locator('[data-testid="role-lock-hint"]')).toHaveCount(0);
    await expect(page.locator('.palette-panel .panel__count')).toContainText('12 roles');
    await expect(page.locator('.palette-panel .panel__count')).not.toContainText('locked');
    await expect(page.locator('[data-testid="wheel-shift-hint"]')).toHaveText(
      'Rotates every role by the same angle.',
    );

    // Role locks are independent per tab: lock Primary on Base, then lock a different role on Light.
    await page.locator('[data-testid="role-lock-primary"]').click();
    await expect(page.locator('[data-testid="role-lock-primary"]')).toHaveAttribute('aria-pressed', 'true');
    await page.locator('[data-testid="tab-auto-light"]').click();
    await expect(page.locator('[data-testid="active-variation-kind"]')).toHaveText('Auto');
    await expect(page.locator('[data-testid="role-lock-primary"]')).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('[data-testid="hex-primary"]')).toBeEnabled();
    const lightPrimaryBefore = await roleHex(page, 'primary');

    // Lock Primary on the auto Light tab; randomising it detaches to Custom but keeps Primary.
    await page.locator('[data-testid="role-lock-primary"]').click();
    await expect(page.locator('[data-testid="hex-primary"]')).toBeDisabled();
    const lightBefore = await allRoleHexes(page);
    await page.locator('[data-testid="randomise-button"]').click();
    await expect(page.locator('[data-testid="active-variation-kind"]')).toHaveText('Custom');
    await expect
      .poll(async () => (await allRoleHexes(page)).background)
      .not.toBe(lightBefore.background);
    expect(await roleHex(page, 'primary')).toBe(lightPrimaryBefore);
    await expect(page.locator('[data-testid="hex-primary"]')).toBeDisabled();
    await expect(page.locator('[data-testid="toast-info"]').last()).toContainText('1 locked swatch kept');
    await waitForSaved(page);

    const autosave = JSON.parse(await readFile(path.join(userDataDir, 'autosave.json'), 'utf8'));
    expect(autosave.baseLockedRoles).toEqual(['primary']);
    const light = autosave.variations.find((variation: { id: string }) => variation.id === 'auto-light');
    expect(light).toMatchObject({ kind: 'custom', origin: 'detached', lockedRoles: ['primary'] });
    expect(light.palette.primary).toBe(lightPrimaryBefore);
    expect(autosave.base.primary).toBe(baseline.primary);

    // Base still has its own Primary lock and unchanged value.
    await page.locator('[data-testid="tab-base"]').click();
    await expect(page.locator('[data-testid="role-lock-primary"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[data-testid="hex-primary"]')).toBeDisabled();
    await expect(page.locator('[data-testid="hex-primary"]')).toHaveValue(baseline.primary);
    expect(consoleErrors).toEqual([]);
  } finally {
    await app.close();
  }
});

test('15c. a rotation-locked follower rotates by its own swatch locks and resets together', async () => {
  const { app, page, userDataDir, consoleErrors } = await launchApp();
  try {
    await waitForSaved(page);
    const baseBefore: Palette = { ...JUPITER_PALETTE };

    // Create a custom follower, lock its Accent swatch and enable its rotation lock.
    await page.locator('[data-testid="duplicate-variation"]').click();
    await expect(page.locator('[data-testid="active-variation-name"]')).toHaveText('Base copy');
    const followerId = (await page.locator('.var-tab.is-active').getAttribute('data-variation-id')) ?? '';
    expect(followerId).not.toBe('');
    await page.locator('[data-testid="role-lock-accent"]').click();
    await expect(page.locator('[data-testid="role-lock-accent"]')).toHaveAttribute('aria-pressed', 'true');
    await page.locator('[data-testid="rotation-lock-toggle"]').click();
    await expect(page.locator('[data-testid="rotation-lock-toggle"]')).toHaveAttribute('aria-pressed', 'true');
    const followerBefore = await allRoleHexes(page);
    expect(followerBefore).toEqual(baseBefore);
    await waitForSaved(page);

    // Select Base, shift 45 degrees: all Base roles rotate; follower rotates unlocked roles only.
    await page.locator('[data-testid="tab-base"]').click();
    await expect(page.locator('[data-testid="role-lock-accent"]')).toHaveAttribute('aria-pressed', 'false');
    await page.locator('[data-testid="shift-degrees"]').fill('45');
    await expect(page.locator('[data-testid="shift-angle-display"]')).toHaveText('45\u00b0');
    const expectedBase = shiftPalette(baseBefore, 45);
    const expectedFollower = shiftPalette(followerBefore, 45, ['accent']);
    expect(await allRoleHexes(page)).toEqual(expectedBase);
    await waitForSaved(page);
    let autosave = JSON.parse(await readFile(path.join(userDataDir, 'autosave.json'), 'utf8'));
    expect(autosave.base).toEqual(expectedBase);
    expect(autosave.rotationLockedIds).toEqual([followerId]);
    const followerAfter = autosave.variations.find((variation: { id: string }) => variation.id === followerId);
    expect(followerAfter.palette).toEqual(expectedFollower);
    expect(followerAfter.palette.accent).toBe(baseBefore.accent);
    expect(followerAfter.lockedRoles).toEqual(['accent']);

    // Reset restores both Base and the follower snapshot.
    await page.locator('[data-testid="shift-reset"]').click();
    await expect(page.locator('[data-testid="shift-angle-display"]')).toHaveText('0\u00b0');
    expect(await allRoleHexes(page)).toEqual(baseBefore);
    await waitForSaved(page);
    autosave = JSON.parse(await readFile(path.join(userDataDir, 'autosave.json'), 'utf8'));
    expect(autosave.base).toEqual(baseBefore);
    const followerReset = autosave.variations.find((variation: { id: string }) => variation.id === followerId);
    expect(followerReset.palette).toEqual(followerBefore);
    expect(followerReset.lockedRoles).toEqual(['accent']);
    expect(consoleErrors).toEqual([]);
  } finally {
    await app.close();
  }
});
