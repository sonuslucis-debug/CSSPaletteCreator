import { expect, test, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { hexToHsl, hueDistance } from '../../src/shared/colour';
import { CONVENTION_META, ROLE_KEYS, type Palette } from '../../src/shared/types';
import { allRoleHexes, hexToRgbString, launchApp, previewPrimaryButton, waitForSaved } from './helpers';
import { createPngBuffer } from './png';

async function modalPreviewHexes(page: Page): Promise<Palette> {
  const result: Record<string, string> = {};
  for (const role of ROLE_KEYS) {
    result[role] = (await page.locator(`[data-testid="image-preview-hex-${role}"]`).innerText()).trim();
  }
  return result as Palette;
}

async function openImageTool(page: Page) {
  await page.locator('[data-testid="open-image-tool"]').click();
  const modal = page.locator('[data-testid="image-tool-modal"]');
  await expect(modal).toBeVisible();
  return modal;
}

test('14a. image tool: flat colour input, convention preview, exact primary and new Swatch variation', async () => {
  const { app, page, userDataDir, consoleErrors } = await launchApp();
  try {
    await waitForSaved(page);
    const modal = await openImageTool(page);

    await expect(modal).toContainText('Create from image or swatch');
    await expect(page.locator('[data-testid="image-apply-button"]')).toBeDisabled();
    await expect(page.locator('[data-testid="anchor-hex"]')).toHaveText('No colour selected yet');
    await expect(page.locator('[data-testid="image-dropzone"]')).toBeVisible();
    await expect(page.locator('[data-testid="auto-dominant-checkbox"]')).toBeDisabled();

    // Invalid colour input is rejected inline and leaves Apply disabled.
    const colourInput = page.locator('[data-testid="colour-text-input"]');
    await colourInput.fill('not-a-colour');
    await page.locator('[data-testid="use-colour-button"]').click();
    await expect(page.locator('[data-testid="colour-input-error"]')).toContainText('valid colour');
    await expect(page.locator('[data-testid="image-apply-button"]')).toBeDisabled();
    await expect(page.locator('[data-testid="anchor-hex"]')).toHaveText('No colour selected yet');

    // Paste/enter a CSS colour; primary preview is exact.
    await colourInput.fill('rgb(0, 128, 255)');
    await colourInput.press('Enter');
    await expect(page.locator('[data-testid="colour-input-error"]')).toHaveCount(0);
    await expect(page.locator('[data-testid="anchor-hex"]')).toHaveText('#0080ff');
    await expect(page.locator('[data-testid="image-preview-hex-primary"]')).toHaveText('#0080ff');
    await expect(page.locator('[data-testid="image-preview-swatch-primary"]')).toHaveCSS(
      'background-color',
      'rgb(0, 128, 255)',
    );
    const initialPreview = await modalPreviewHexes(page);
    for (const role of ROLE_KEYS) expect(initialPreview[role], role).toMatch(/^#[0-9a-f]{6}$/);
    await expect(page.locator('[data-testid="image-apply-button"]')).toBeEnabled();
    await expect(page.locator('[data-testid="image-apply-button"]')).toHaveText('Add \u201cSwatch\u201d');
    await expect(page.locator('[data-testid="image-mode-new"]')).toBeChecked();

    // Choose a convention: supporting hues follow the anchor while primary stays exact.
    await page.locator('[data-testid="image-convention-select"]').selectOption('complementary');
    await expect(page.locator('[data-testid="image-convention-description"]')).toHaveText(
      CONVENTION_META.complementary.description,
    );
    const preview = await modalPreviewHexes(page);
    expect(preview.primary).toBe('#0080ff');
    const primaryHue = hexToHsl(preview.primary).h;
    expect(hueDistance(hexToHsl(preview.secondary).h, primaryHue + 180)).toBeLessThanOrEqual(4);
    expect(hueDistance(hexToHsl(preview.accent).h, primaryHue + 180)).toBeLessThanOrEqual(4);
    expect(preview.background).not.toBe(initialPreview.background);

    // Apply as a new variation named Swatch.
    await page.locator('[data-testid="image-apply-button"]').click();
    await expect(modal).toHaveCount(0);
    await expect(page.locator('.var-tab')).toHaveText(['Base', 'Light', 'Dark', 'Swatch']);
    await expect(page.locator('[data-testid="active-variation-name"]')).toHaveText('Swatch');
    await expect(page.locator('[data-testid="active-variation-kind"]')).toHaveText('Custom');
    expect(await allRoleHexes(page)).toEqual(preview);
    expect(await previewPrimaryButton(page)).toBe('rgb(0, 128, 255)');
    await expect(page.locator('[data-testid="toast-info"]').last()).toContainText(
      'Added \u201cSwatch\u201d variation from the swatch.',
    );

    await waitForSaved(page);
    const autosave = JSON.parse(await readFile(path.join(userDataDir, 'autosave.json'), 'utf8'));
    const swatch = autosave.variations.find((v: { name: string }) => v.name === 'Swatch');
    expect(swatch).toMatchObject({ kind: 'custom', origin: 'image', palette: preview });
    expect(autosave.variations.map((v: { name: string }) => v.name)).toEqual(['Light', 'Dark', 'Swatch']);
    expect(autosave.rotationLockedIds).toEqual([]);
    await expect
      .poll(async () => {
        try {
          return JSON.parse(await readFile(path.join(userDataDir, 'prefs.json'), 'utf8')).convention;
        } catch {
          return null;
        }
      })
      .toBe('complementary');

    // Reopening remembers the convention used and starts without a selection.
    await openImageTool(page);
    await expect(page.locator('[data-testid="image-convention-select"]')).toHaveValue('complementary');
    await expect(page.locator('[data-testid="image-apply-button"]')).toBeDisabled();
    await page.locator('[data-testid="image-tool-modal"]').getByRole('button', { name: 'Cancel' }).click();
    await expect(page.locator('[data-testid="image-tool-modal"]')).toHaveCount(0);

    expect(consoleErrors).toEqual([]);
  } finally {
    await app.close();
  }
});

test('14b. image tool: upload, automatic dominant colour, manual crosshair, apply to Base and error handling', async () => {
  const { app, page, userDataDir, consoleErrors } = await launchApp();
  try {
    await waitForSaved(page);
    await openImageTool(page);
    const fileInput = page.locator('[data-testid="image-file-input"]');
    const errorCallout = page.locator('[data-testid="image-error"]');

    // Non-image file.
    await fileInput.setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') });
    await expect(errorCallout).toContainText('not an image');

    // Corrupt image data.
    await fileInput.setInputFiles({ name: 'broken.png', mimeType: 'image/png', buffer: Buffer.from([1, 2, 3, 4]) });
    await expect(errorCallout).toContainText('could not be read');

    // Fully transparent image.
    await fileInput.setInputFiles({
      name: 'transparent.png',
      mimeType: 'image/png',
      buffer: createPngBuffer(8, 8, () => [0, 0, 0, 0]),
    });
    await expect(errorCallout).toContainText('fully transparent');
    await expect(page.locator('[data-testid="auto-dominant-checkbox"]')).toBeDisabled();

    // Two-colour image: 70% orange (#e85a1e) on the left, 30% blue (#1e90ff) on the right.
    const duo = createPngBuffer(100, 60, (x) => (x < 70 ? [232, 90, 30] : [30, 144, 255]));
    await fileInput.setInputFiles({ name: 'duo.png', mimeType: 'image/png', buffer: duo });
    await expect(page.locator('[data-testid="image-canvas-wrap"]')).toBeVisible();
    await expect(errorCallout).toHaveCount(0);
    await expect(page.locator('[data-testid="image-meta"]')).toContainText('duo.png \u00b7 100\u00d760 px');
    await expect(page.locator('[data-testid="auto-dominant-checkbox"]')).toBeChecked();
    await expect(page.locator('[data-testid="sample-mode-tag"]')).toHaveText('Auto dominant');
    await expect(page.locator('[data-testid="anchor-hex"]')).toHaveText('#e85a1e');
    await expect(page.locator('[data-testid="image-preview-hex-primary"]')).toHaveText('#e85a1e');
    await expect(page.locator('[data-testid="image-hint"]')).toContainText('Dominant colour');
    await expect(page.locator('[data-testid="sample-crosshair"]')).toBeVisible();
    const dominantCrossX = await page
      .locator('[data-testid="sample-crosshair"]')
      .evaluate((element) => Number.parseFloat(getComputedStyle(element).getPropertyValue('--cross-x')));
    expect(dominantCrossX).toBeGreaterThan(0);
    expect(dominantCrossX).toBeLessThanOrEqual(70.01);

    // Manual crosshair: hovering only previews; it must not change the selected anchor.
    const wrap = page.locator('[data-testid="image-canvas-wrap"]');
    const box = await wrap.boundingBox();
    expect(box).not.toBeNull();
    await page.mouse.move(box!.x + box!.width * 0.9, box!.y + box!.height * 0.5);
    await expect(page.locator('[data-testid="image-hint"]')).toContainText('Crosshair preview #1e90ff');
    await expect(page.locator('[data-testid="anchor-hex"]')).toHaveText('#e85a1e');
    await expect(page.locator('[data-testid="image-preview-hex-primary"]')).toHaveText('#e85a1e');
    await expect(page.locator('[data-testid="auto-dominant-checkbox"]')).toBeChecked();
    await expect(page.locator('[data-testid="sample-mode-tag"]')).toHaveText('Auto dominant');

    // Clicking selects the blue pixel under the crosshair and switches to manual mode.
    await page.mouse.down();
    await page.mouse.up();
    await expect(page.locator('[data-testid="auto-dominant-checkbox"]')).not.toBeChecked();
    await expect(page.locator('[data-testid="sample-mode-tag"]')).toHaveText('Manual crosshair');
    await expect(page.locator('[data-testid="anchor-hex"]')).toHaveText('#1e90ff');
    await expect(page.locator('[data-testid="image-preview-hex-primary"]')).toHaveText('#1e90ff');
    await expect(page.locator('[data-testid="image-preview-swatch-primary"]')).toHaveCSS(
      'background-color',
      'rgb(30, 144, 255)',
    );
    const manualCross = await page.locator('[data-testid="sample-crosshair"]').evaluate((element) => {
      const style = getComputedStyle(element);
      return {
        x: Number.parseFloat(style.getPropertyValue('--cross-x')),
        y: Number.parseFloat(style.getPropertyValue('--cross-y')),
      };
    });
    expect(manualCross.x).toBeGreaterThan(88);
    expect(manualCross.x).toBeLessThan(92);
    expect(manualCross.y).toBeGreaterThan(48);
    expect(manualCross.y).toBeLessThan(52);

    // Moving the crosshair afterwards previews the new pixel but keeps the selected blue colour.
    await page.mouse.move(box!.x + box!.width * 0.2, box!.y + box!.height * 0.3);
    await expect(page.locator('[data-testid="image-hint"]')).toContainText('Crosshair preview #e85a1e');
    await expect(page.locator('[data-testid="anchor-hex"]')).toHaveText('#1e90ff');
    await expect(page.locator('[data-testid="image-preview-hex-primary"]')).toHaveText('#1e90ff');
    await expect(page.locator('[data-testid="image-preview-swatch-primary"]')).toHaveCSS(
      'background-color',
      'rgb(30, 144, 255)',
    );
    await expect(page.locator('[data-testid="sample-mode-tag"]')).toHaveText('Manual crosshair');
    const hoverCrossX = await page
      .locator('[data-testid="sample-crosshair"]')
      .evaluate((element) => Number.parseFloat(getComputedStyle(element).getPropertyValue('--cross-x')));
    expect(hoverCrossX).toBeGreaterThan(18);
    expect(hoverCrossX).toBeLessThan(22);

    // Leaving the image snaps the crosshair back to the selected pixel without changing the anchor.
    await page.mouse.move(box!.x - 20, box!.y - 20);
    const parkedCrossX = await page
      .locator('[data-testid="sample-crosshair"]')
      .evaluate((element) => Number.parseFloat(getComputedStyle(element).getPropertyValue('--cross-x')));
    expect(parkedCrossX).toBeGreaterThan(88);
    expect(parkedCrossX).toBeLessThan(92);
    await expect(page.locator('[data-testid="anchor-hex"]')).toHaveText('#1e90ff');

    // Clicking the left side commits orange instead.
    await page.mouse.move(box!.x + box!.width * 0.2, box!.y + box!.height * 0.3);
    await page.mouse.down();
    await page.mouse.up();
    await expect(page.locator('[data-testid="anchor-hex"]')).toHaveText('#e85a1e');
    await expect(page.locator('[data-testid="image-preview-hex-primary"]')).toHaveText('#e85a1e');
    await expect(page.locator('[data-testid="image-preview-swatch-primary"]')).toHaveCSS(
      'background-color',
      'rgb(232, 90, 30)',
    );

    // Turning automatic extraction back on returns to the dominant colour...
    const autoCheckbox = page.locator('[data-testid="auto-dominant-checkbox"]');
    await autoCheckbox.check();
    await expect(autoCheckbox).toBeChecked();
    await expect(page.locator('[data-testid="sample-mode-tag"]')).toHaveText('Auto dominant');
    await expect(page.locator('[data-testid="anchor-hex"]')).toHaveText('#e85a1e');
    await expect(page.locator('[data-testid="image-preview-hex-primary"]')).toHaveText('#e85a1e');

    // ...hovering previews blue while auto stays on and the anchor stays orange...
    await page.mouse.move(box!.x + box!.width * 0.9, box!.y + box!.height * 0.5);
    await expect(page.locator('[data-testid="image-hint"]')).toContainText('Crosshair preview #1e90ff');
    await expect(page.locator('[data-testid="anchor-hex"]')).toHaveText('#e85a1e');
    await expect(autoCheckbox).toBeChecked();

    // ...and clicking commits blue, switches auto off, then we choose triadic and apply to Base.
    await page.mouse.down();
    await page.mouse.up();
    await expect(page.locator('[data-testid="anchor-hex"]')).toHaveText('#1e90ff');
    await expect(page.locator('[data-testid="image-preview-hex-primary"]')).toHaveText('#1e90ff');
    await expect(autoCheckbox).not.toBeChecked();
    await expect(page.locator('[data-testid="sample-mode-tag"]')).toHaveText('Manual crosshair');
    await page.locator('[data-testid="image-convention-select"]').selectOption('triadic');
    const preview = await modalPreviewHexes(page);
    expect(preview.primary).toBe('#1e90ff');
    const anchorHue = hexToHsl('#1e90ff').h;
    expect(hueDistance(hexToHsl(preview.secondary).h, anchorHue + 120)).toBeLessThanOrEqual(4);
    expect(hueDistance(hexToHsl(preview.accent).h, anchorHue + 240)).toBeLessThanOrEqual(4);

    await page.locator('[data-testid="image-mode-active"]').check();
    await expect(page.locator('[data-testid="image-apply-hint"]')).toContainText('Replaces Base');
    await expect(page.locator('[data-testid="image-apply-button"]')).toHaveText('Apply to Base');
    await page.locator('[data-testid="image-apply-button"]').click();
    await expect(page.locator('[data-testid="image-tool-modal"]')).toHaveCount(0);

    await expect(page.locator('.var-tab')).toHaveText(['Base', 'Light', 'Dark']);
    await expect(page.locator('[data-testid="active-variation-name"]')).toHaveText('Base');
    await expect(page.locator('[data-testid="active-variation-kind"]')).toHaveText('Master');
    expect(await allRoleHexes(page)).toEqual(preview);
    expect(await previewPrimaryButton(page)).toBe(hexToRgbString('#1e90ff'));
    await expect(page.locator('[data-testid="toast-success"]').last()).toContainText(
      'Applied the image palette to \u201cBase\u201d.',
    );

    await waitForSaved(page);
    const autosave = JSON.parse(await readFile(path.join(userDataDir, 'autosave.json'), 'utf8'));
    expect(autosave.base).toEqual(preview);
    expect(autosave.variations).toMatchObject([
      { kind: 'auto-light', palette: null },
      { kind: 'auto-dark', palette: null },
    ]);
    expect(consoleErrors).toEqual([]);
  } finally {
    await app.close();
  }
});

test('14c. image tool: pasted and dropped flat colour swatches extract exact colours', async () => {
  const { app, page, userDataDir, consoleErrors } = await launchApp();
  try {
    await waitForSaved(page);
    await openImageTool(page);

    // Paste a 4x4 flat swatch image from the clipboard (#12ab34).
    const pastedBase64 = createPngBuffer(4, 4, () => [0x12, 0xab, 0x34]).toString('base64');
    await page.evaluate((base64) => {
      const bytes = Uint8Array.from(atob(base64), (character) => character.charCodeAt(0));
      const transfer = new DataTransfer();
      transfer.items.add(new File([bytes], 'pasted-swatch.png', { type: 'image/png' }));
      document.dispatchEvent(
        new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: transfer }),
      );
    }, pastedBase64);

    await expect(page.locator('[data-testid="image-canvas-wrap"]')).toBeVisible();
    await expect(page.locator('[data-testid="image-meta"]')).toContainText('4\u00d74 px');
    await expect(page.locator('[data-testid="auto-dominant-checkbox"]')).toBeChecked();
    await expect(page.locator('[data-testid="anchor-hex"]')).toHaveText('#12ab34');
    await expect(page.locator('[data-testid="image-preview-hex-primary"]')).toHaveText('#12ab34');

    // Drop a 6x6 flat swatch (#ff00aa) onto the sampler to replace it.
    const droppedBase64 = createPngBuffer(6, 6, () => [255, 0, 170]).toString('base64');
    await page.evaluate((base64) => {
      const bytes = Uint8Array.from(atob(base64), (character) => character.charCodeAt(0));
      const transfer = new DataTransfer();
      transfer.items.add(new File([bytes], 'dropped.png', { type: 'image/png' }));
      const sampler = document.querySelector('.image-sampler');
      if (!sampler) throw new Error('Sampler missing');
      for (const type of ['dragenter', 'dragover', 'drop']) {
        sampler.dispatchEvent(
          new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: transfer }),
        );
      }
    }, droppedBase64);

    await expect(page.locator('[data-testid="image-meta"]')).toContainText('dropped.png \u00b7 6\u00d76 px');
    await expect(page.locator('[data-testid="anchor-hex"]')).toHaveText('#ff00aa');
    await expect(page.locator('[data-testid="image-preview-hex-primary"]')).toHaveText('#ff00aa');
    await expect(page.locator('[data-testid="image-preview-swatch-primary"]')).toHaveCSS(
      'background-color',
      'rgb(255, 0, 170)',
    );
    await expect(page.locator('[data-testid="image-apply-button"]')).toHaveText('Add \u201cImage\u201d');

    await page.locator('[data-testid="image-apply-button"]').click();
    await expect(page.locator('[data-testid="image-tool-modal"]')).toHaveCount(0);
    await expect(page.locator('.var-tab')).toHaveText(['Base', 'Light', 'Dark', 'Image']);
    await expect(page.locator('[data-testid="active-variation-name"]')).toHaveText('Image');
    await expect(page.locator('[data-testid="active-variation-kind"]')).toHaveText('Custom');
    await expect(page.locator('[data-testid="hex-primary"]')).toHaveValue('#ff00aa');
    expect(await previewPrimaryButton(page)).toBe('rgb(255, 0, 170)');
    await expect(page.locator('[data-testid="toast-info"]').last()).toContainText(
      'Added \u201cImage\u201d variation from the image.',
    );

    await waitForSaved(page);
    const autosave = JSON.parse(await readFile(path.join(userDataDir, 'autosave.json'), 'utf8'));
    const imageVar = autosave.variations.find((v: { name: string }) => v.name === 'Image');
    expect(imageVar).toMatchObject({ kind: 'custom', origin: 'image' });
    expect(imageVar.palette.primary).toBe('#ff00aa');
    expect(consoleErrors).toEqual([]);
  } finally {
    await app.close();
  }
});
