import { _electron as electron } from '@playwright/test';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const target = process.argv[2] ?? 'release/win-unpacked/CSS Palette Creator.exe';
if (!existsSync(target)) {
  console.error('Executable not found:', target);
  process.exit(1);
}

const userDataDir = await mkdtemp(path.join(os.tmpdir(), 'css-palette-packaged-'));
console.log('Launching', target, 'with userDataDir', userDataDir);

const app = await electron.launch({
  executablePath: path.resolve(target),
  args: [],
  env: { ...process.env, CSS_PALETTE_USER_DATA: userDataDir },
});
const page = await app.firstWindow();
const errors = [];
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text());
});
page.on('pageerror', (e) => errors.push(e.message));
try {
  await page.locator('[data-testid="variation-tabs"]').waitFor({ timeout: 30000 });
  const info = await app.evaluate(({ app }) => ({
    version: app.getVersion(),
    isPackaged: app.isPackaged,
    appPath: app.getAppPath(),
  }));
  console.log('info', info);
  const themeLightPressed = await page.locator('[data-testid="theme-light"]').getAttribute('aria-pressed');
  const bodyBg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  const primary = await page.locator('[data-testid="hex-primary"]').inputValue();
  console.log({ themeLightPressed, bodyBg, primary });
  if (themeLightPressed !== 'true' || bodyBg !== 'rgb(240, 208, 154)' || primary !== '#e85a1e') {
    throw new Error('Packaged starter state mismatch');
  }
  await page.locator('[data-testid="hex-primary"]').fill('#0057ff');
  await page.locator('[data-testid="hex-primary"]').press('Enter');
  await page.locator('[data-testid="save-status"][data-status="saved"]').waitFor({ timeout: 10000 });
  const autosave = JSON.parse(await readFile(path.join(userDataDir, 'autosave.json'), 'utf8'));
  if (autosave.base.primary !== '#0057ff') throw new Error('Autosave did not persist in packaged app');
  await page.screenshot({ path: 'test-results/packaged-smoke.png' });
  // Size checks
  const win = await page.evaluate(() => ({ w: innerWidth, h: innerHeight }));
  console.log('window', win, 'title:', await page.title());
  if (errors.length) throw new Error(`Console errors: ${errors.join(' | ')}`);
  console.log('PACKAGED SMOKE OK');
} finally {
  await app.close();
}
