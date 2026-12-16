import { _electron as electron, expect, type ElectronApplication, type Page } from '@playwright/test';
import { mkdtemp } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import type { Palette } from '../../src/shared/types';

export interface LaunchedApp {
  app: ElectronApplication;
  page: Page;
  userDataDir: string;
  consoleErrors: string[];
  requests: string[];
}

export interface LaunchOptions {
  userDataDir?: string;
  scaleFactor?: number;
  /**
   * Optional main-process dialog stubs applied before the renderer is ready.
   * Values are absolute file/folder paths (or null to simulate a cancelled dialog).
   */
  saveDialogPath?: string | null;
  openDialogPath?: string | null;
}

export function newUserDataDir(prefix = 'css-palette-e2e-'): Promise<string> {
  return mkdtemp(path.join(os.tmpdir(), prefix));
}

export async function stubSaveDialog(app: ElectronApplication, filePath: string | null): Promise<void> {
  await app.evaluate(({ dialog }, target) => {
    Object.defineProperty(dialog, 'showSaveDialog', {
      configurable: true,
      value: async () => ({ canceled: target === null, filePath: target ?? undefined }),
    });
  }, filePath);
}

export async function stubOpenDialog(app: ElectronApplication, filePath: string | null): Promise<void> {
  await app.evaluate(({ dialog }, target) => {
    Object.defineProperty(dialog, 'showOpenDialog', {
      configurable: true,
      value: async () => ({ canceled: target === null, filePaths: target === null ? [] : [target] }),
    });
  }, filePath);
}

export async function stubOpenDialogPaths(app: ElectronApplication, filePaths: string[]): Promise<void> {
  await app.evaluate(({ dialog }, targets) => {
    Object.defineProperty(dialog, 'showOpenDialog', {
      configurable: true,
      value: async () => ({ canceled: targets.length === 0, filePaths: targets }),
    });
  }, filePaths);
}

export async function launchApp(options: string | LaunchOptions = {}): Promise<LaunchedApp> {
  const opts: LaunchOptions = typeof options === 'string' ? { userDataDir: options } : options;
  const dir = opts.userDataDir ?? (await newUserDataDir());
  const args = ['.'];
  if (opts.scaleFactor !== undefined) args.push(`--force-device-scale-factor=${opts.scaleFactor}`);
  const app = await electron.launch({
    args,
    cwd: process.cwd(),
    env: {
      ...process.env,
      CSS_PALETTE_USER_DATA: dir,
      NODE_ENV: 'test',
    },
  });

  if (opts.saveDialogPath !== undefined) await stubSaveDialog(app, opts.saveDialogPath);
  if (opts.openDialogPath !== undefined) await stubOpenDialog(app, opts.openDialogPath);

  const page = await app.firstWindow();
  const consoleErrors: string[] = [];
  const requests: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text());
  });
  page.on('pageerror', (error) => consoleErrors.push(error.message));
  page.on('request', (request) => requests.push(request.url()));

  await page.waitForLoadState('domcontentloaded');
  await page.locator('[data-testid="variation-tabs"]').waitFor({ timeout: 20_000 });
  await expect(page.locator('[data-testid="save-status"]')).not.toHaveAttribute('data-status', 'loading');
  return { app, page, userDataDir: dir, consoleErrors, requests };
}

export async function waitForSaved(page: Page): Promise<void> {
  await expect(page.locator('[data-testid="save-status"]')).toHaveAttribute('data-status', 'saved', {
    timeout: 10_000,
  });
}

export function hexToRgbString(hex: string): string {
  const normalized = hex.replace('#', '');
  const r = parseInt(normalized.slice(0, 2), 16);
  const g = parseInt(normalized.slice(2, 4), 16);
  const b = parseInt(normalized.slice(4, 6), 16);
  return `rgb(${r}, ${g}, ${b})`;
}

export async function roleHex(page: Page, role: string): Promise<string> {
  return page.locator(`[data-testid="hex-${role}"]`).inputValue();
}

export async function allRoleHexes(page: Page): Promise<Palette> {
  const roles = [
    'primary',
    'secondary',
    'accent',
    'background',
    'surface',
    'text',
    'textMuted',
    'success',
    'warning',
    'danger',
    'info',
    'border',
  ];
  const result: Record<string, string> = {};
  for (const role of roles) result[role] = await roleHex(page, role);
  return result as Palette;
}

export async function setHex(page: Page, role: string, hex: string): Promise<void> {
  const input = page.locator(`[data-testid="hex-${role}"]`);
  await input.fill(hex);
  await input.press('Enter');
}

export async function previewBackground(page: Page): Promise<string> {
  return page.locator('.mock-main').evaluate((element) => getComputedStyle(element).backgroundColor);
}

export async function previewPrimaryButton(page: Page): Promise<string> {
  return page.locator('.mock-desktop .mock-btn--primary').first().evaluate((element) => getComputedStyle(element).backgroundColor);
}

export async function activeVariation(page: Page): Promise<string> {
  return (await page.locator('[data-testid="active-variation-name"]').innerText()).trim();
}

export async function activeKind(page: Page): Promise<string> {
  return (await page.locator('[data-testid="active-variation-kind"]').innerText()).trim();
}

export async function confirmModal(page: Page, accept: boolean): Promise<void> {
  await page.locator('[data-testid="confirm-modal"]').waitFor();
  await page.locator(accept ? '[data-testid="confirm-accept"]' : '[data-testid="confirm-cancel"]').click();
  await page.locator('[data-testid="confirm-modal"]').waitFor({ state: 'detached' });
}

export async function delay(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}
