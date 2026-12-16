import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const target = path.resolve(process.argv[2] ?? 'release/CSS-Palette-Creator-1.0.0-portable.exe');
if (!existsSync(target)) {
  console.error('Portable executable not found:', target);
  process.exit(1);
}

const port = 9333;
const userDataDir = await mkdtemp(path.join(os.tmpdir(), 'css-palette-portable-'));
console.log('Launching portable EXE:', target);
console.log('userDataDir:', userDataDir);

const child = spawn(target, [`--user-data-dir=${userDataDir}`, `--remote-debugging-port=${port}`, '--remote-allow-origins=*'], {
  stdio: 'ignore',
  detached: false,
});

let browser;
try {
  const endpoint = `http://127.0.0.1:${port}`;
  let ready = false;
  for (let i = 0; i < 90; i += 1) {
    try {
      const response = await fetch(`${endpoint}/json/version`);
      if (response.ok) {
        ready = true;
        break;
      }
    } catch {
      // not listening yet
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  if (!ready) throw new Error('Portable EXE did not expose the debugging endpoint in time');

  browser = await chromium.connectOverCDP(endpoint);
  const pages = browser.contexts().flatMap((context) => context.pages());
  console.log('pages:', await Promise.all(pages.map(async (p) => ({ url: p.url(), title: await p.title() }))));
  const page = pages.find((p) => p.url().startsWith('file://'));
  if (!page) throw new Error('No application page found in portable EXE');

  const errors = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));

  await page.locator('[data-testid="variation-tabs"]').waitFor({ timeout: 20000 });
  const title = await page.title();
  const themeLightPressed = await page.locator('[data-testid="theme-light"]').getAttribute('aria-pressed');
  const bodyBg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  const primary = await page.locator('[data-testid="hex-primary"]').inputValue();
  console.log({ title, themeLightPressed, bodyBg, primary });
  if (!title.includes('Jupiter') || themeLightPressed !== 'true' || bodyBg !== 'rgb(240, 208, 154)' || primary !== '#e85a1e') {
    throw new Error('Portable starter state mismatch');
  }

  await page.locator('[data-testid="hex-primary"]').fill('#0057ff');
  await page.locator('[data-testid="hex-primary"]').press('Enter');
  await page.locator('[data-testid="save-status"][data-status="saved"]').waitFor({ timeout: 10000 });
  const autosave = JSON.parse(await readFile(path.join(userDataDir, 'autosave.json'), 'utf8'));
  if (autosave.base.primary !== '#0057ff') throw new Error('Portable autosave did not persist');
  await page.screenshot({ path: 'test-results/portable-smoke.png' });
  if (errors.length) throw new Error(`Console errors: ${errors.join(' | ')}`);
  console.log('PORTABLE SMOKE OK');
} finally {
  const { execFileSync } = await import('node:child_process');
  if (browser) {
    try {
      const session = await browser.newBrowserCDPSession();
      await session.send('Browser.close');
    } catch {
      // ignore – fall through to cleanup
    }
    await browser.close().catch(() => undefined);
  }
  try {
    child.kill();
  } catch {
    // ignore
  }
  // The portable wrapper detaches its extracted child process; close any instance running from the temp extraction.
  await new Promise((resolve) => setTimeout(resolve, 1200));
  try {
    execFileSync(
      'powershell',
      [
        '-NoProfile',
        '-Command',
        "Get-Process -Name 'CSS Palette Creator' -ErrorAction SilentlyContinue | Where-Object { $_.Path -like '*\\Temp\\*\\CSS Palette Creator.exe' } | Stop-Process -Force",
      ],
      { stdio: 'ignore' },
    );
  } catch {
    // ignore cleanup failures
  }
}
