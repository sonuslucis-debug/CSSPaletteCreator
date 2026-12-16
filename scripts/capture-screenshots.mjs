import { _electron as electron } from '@playwright/test';
import { mkdir, mkdtemp } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const outDir = path.resolve('docs/screenshots');
await mkdir(outDir, { recursive: true });
const userDataDir = await mkdtemp(path.join(os.tmpdir(), 'css-palette-shots-'));

const app = await electron.launch({
  args: ['.', '--force-device-scale-factor=0.75'],
  cwd: process.cwd(),
  env: { ...process.env, CSS_PALETTE_USER_DATA: userDataDir, NODE_ENV: 'test' },
});

async function dismissToasts(page) {
  const closers = page.locator('.toast__close');
  const count = await closers.count();
  for (let i = 0; i < count; i += 1) {
    await closers.nth(i).click().catch(() => undefined);
  }
}

try {
  const page = await app.firstWindow();
  await page.locator('[data-testid="variation-tabs"]').waitFor({ timeout: 20000 });
  await page.evaluate(() => document.fonts.ready);
  await app.evaluate(({ BrowserWindow }) => {
    BrowserWindow.getAllWindows()[0]?.setContentSize(1920, 1080);
  });
  await page.waitForTimeout(700);

  // 01 — Default Jupiter Light chrome with the starter Base palette.
  await page.screenshot({ path: path.join(outDir, '01-main-jupiter-light.png') });

  // 05 — Image/swatch extractor with a generated demo image, auto dominant colour and crosshair.
  await page.locator('[data-testid="open-image-tool"]').click();
  await page.locator('[data-testid="image-tool-modal"]').waitFor();
  const dataUrl = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 400;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas context unavailable');
    context.fillStyle = '#e85a1e';
    context.fillRect(0, 0, 640, 400);
    context.fillStyle = '#f0d09a';
    context.beginPath();
    context.arc(210, 200, 122, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#3a7a8a';
    context.fillRect(370, 68, 190, 112);
    context.fillStyle = '#9c9b74';
    context.fillRect(370, 300, 74, 68);
    context.fillStyle = '#16262b';
    context.beginPath();
    context.arc(480, 292, 66, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#f0d09a';
    context.beginPath();
    context.arc(480, 292, 24, 0, Math.PI * 2);
    context.fill();
    return canvas.toDataURL('image/png');
  });
  const demoImage = Buffer.from(dataUrl.split(',')[1] ?? '', 'base64');
  await page.locator('[data-testid="image-file-input"]').setInputFiles({
    name: 'palette-study.png',
    mimeType: 'image/png',
    buffer: demoImage,
  });
  await page.locator('[data-testid="image-canvas-wrap"]').waitFor();
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(outDir, '05-image-tool.png') });
  await page.locator('[data-testid="image-tool-modal"]').getByRole('button', { name: 'Cancel' }).click();
  await page.locator('[data-testid="image-tool-modal"]').waitFor({ state: 'detached' });

  // Build a custom variation so Compare shows four distinct palettes.
  await page.locator('[data-testid="duplicate-variation"]').click();
  await page.locator('[data-testid="rename-variation"]').click();
  const nameInput = page.locator('[data-testid="variation-name-input"]');
  await nameInput.fill('Ocean');
  await nameInput.press('Enter');
  await page.locator('[data-testid="convention-select"]').selectOption('analogous');
  await page.locator('[data-testid="randomise-button"]').click();
  await page.waitForTimeout(500);
  await dismissToasts(page);
  await page.waitForTimeout(300);

  // Lock every tab so the rotation-lock controls are visible in the screenshots.
  await page.locator('[data-testid="rotation-lock-toggle"]').click();
  await page.locator('[data-testid="lock-chip-base"]').click();
  await page.locator('[data-testid="lock-chip-auto-light"]').click();
  await page.locator('[data-testid="lock-chip-auto-dark"]').click();

  // 02 — Compare view with Base, Light, Dark and the custom Ocean variation.
  await page.locator('[data-testid="compare-toggle"]').click();
  await page.locator('[data-testid="compare-view"]').waitFor();
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(outDir, '02-compare-view.png') });

  // 03 — Jupiter Dark chrome with the auto Light variation selected and its Primary swatch locked.
  await page.locator('[data-testid="compare-toggle"]').click();
  await page.locator('[data-testid="tab-auto-light"]').click();
  await page.locator('[data-testid="role-lock-primary"]').click();
  await page.locator('[data-testid="theme-dark"]').click();
  await page.waitForTimeout(600);
  await dismissToasts(page);
  await page.screenshot({ path: path.join(outDir, '03-main-jupiter-dark.png') });

  // 04 — Export CSS dialog.
  await page.locator('[data-testid="export-button"]').click();
  await page.locator('[data-testid="export-modal"]').waitFor();
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(outDir, '04-export-dialog.png') });

  console.log('Screenshots written to', outDir);
} finally {
  await app.close();
}
