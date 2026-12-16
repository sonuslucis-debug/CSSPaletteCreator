import { app, BrowserWindow, dialog, ipcMain, Menu, session, shell } from 'electron';
import { existsSync } from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import { isSafeExportFilename } from '../shared/export';
import { parsePrefs, parseProject } from '../shared/project';
import type {
  AppInfo,
  AutosaveResult,
  ChooseFolderResult,
  ExportCssResult,
  ExportFile,
  OpenProjectResult,
  SaveProjectResult,
  WorkspaceLoadResult,
} from '../shared/types';

// ---------------------------------------------------------------------------
// Paths & environment
// ---------------------------------------------------------------------------

function argValue(flag: string): string | undefined {
  const prefix = `${flag}=`;
  const found = process.argv.find((arg) => arg.startsWith(prefix));
  return found ? found.slice(prefix.length) : undefined;
}

const userDataOverride = argValue('--user-data-dir') ?? process.env.CSS_PALETTE_USER_DATA;
if (userDataOverride && userDataOverride.trim()) {
  app.setPath('userData', path.resolve(userDataOverride.trim()));
}

// CSS Palette Creator is a lightweight 2D UI and does not need GPU acceleration. Chromium's
// hardware compositing can trigger tile/black-screen artefacts on some Windows display drivers;
// rendering in software keeps the app stable on those machines.
app.disableHardwareAcceleration();

const devServerUrl = process.env.VITE_DEV_SERVER_URL?.replace(/\/$/, '');
const isDev = !app.isPackaged && Boolean(devServerUrl);
const APP_NAME = 'CSS Palette Creator';
const MAX_PROJECT_FILE_BYTES = 5 * 1024 * 1024;
const MAX_EXPORT_FILE_BYTES = 1024 * 1024;

let mainWindow: BrowserWindow | null = null;

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function dataFile(name: string): string {
  return path.join(app.getPath('userData'), name);
}

function appIconPath(): string {
  const candidates = [
    path.join(__dirname, '../dist/renderer/css_palette_creator_logo.png'),
    path.join(app.getAppPath(), 'style/css_palette_creator_logo.png'),
  ];
  return candidates.find((candidate) => existsSync(candidate)) ?? candidates[0]!;
}

async function atomicWrite(filePath: string, content: string): Promise<void> {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  const tempPath = `${filePath}.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2)}.tmp`;
  try {
    await fs.writeFile(tempPath, content, 'utf8');
    try {
      await fs.rename(tempPath, filePath);
    } catch {
      // Windows can refuse rename over an existing file while another handle is open.
      await fs.rm(filePath, { force: true });
      await fs.rename(tempPath, filePath);
    }
  } catch (error) {
    await fs.rm(tempPath, { force: true }).catch(() => undefined);
    throw error;
  }
}

/** Serialises disk writes so autosaves always land in the order they were requested. */
let writeChain: Promise<unknown> = Promise.resolve();
function enqueue<T>(task: () => Promise<T>): Promise<T> {
  const run = writeChain.then(task, task);
  writeChain = run.catch(() => undefined);
  return run;
}

// ---------------------------------------------------------------------------
// Window & session security
// ---------------------------------------------------------------------------

function configureSession(): void {
  const ses = session.defaultSession;
  ses.setPermissionRequestHandler((_wc, _permission, callback) => callback(false));
  ses.setPermissionCheckHandler(() => false);

  if (isDev) {
    const devOrigins = 'http://127.0.0.1:5173 http://localhost:5173';
    const devCsp = [
      `default-src 'self' ${devOrigins}`,
      `script-src 'self' 'unsafe-inline' 'unsafe-eval' ${devOrigins}`,
      `style-src 'self' 'unsafe-inline' ${devOrigins}`,
      `font-src 'self' data: ${devOrigins}`,
      `img-src 'self' data: ${devOrigins}`,
      `connect-src 'self' ${devOrigins} ws://127.0.0.1:5173 ws://localhost:5173`,
    ].join('; ');
    ses.webRequest.onHeadersReceived((details, callback) => {
      callback({
        responseHeaders: {
          ...details.responseHeaders,
          'Content-Security-Policy': [devCsp],
        },
      });
    });
  }
}

function createWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 1600,
    height: 1000,
    minWidth: 1120,
    minHeight: 680,
    show: false,
    backgroundColor: '#f0d09a',
    title: APP_NAME,
    icon: appIconPath(),
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
      webSecurity: true,
      devTools: true,
    },
  });

  mainWindow = win;
  win.once('ready-to-show', () => win.show());
  win.on('closed', () => {
    if (mainWindow === win) mainWindow = null;
  });

  const wc = win.webContents;
  wc.setWindowOpenHandler(() => ({ action: 'deny' }));
  wc.on('will-navigate', (event, url) => {
    const allowedDev = Boolean(devServerUrl && url.startsWith(devServerUrl));
    if (!allowedDev) event.preventDefault();
  });
  wc.on('will-attach-webview', (event) => event.preventDefault());

  if (devServerUrl) {
    void win.loadURL(devServerUrl);
  } else {
    void win.loadFile(path.join(__dirname, '../dist/renderer/index.html'));
  }

  return win;
}

function windowFor(sender: Electron.WebContents): BrowserWindow | undefined {
  return BrowserWindow.fromWebContents(sender) ?? mainWindow ?? undefined;
}

// ---------------------------------------------------------------------------
// IPC handlers
// ---------------------------------------------------------------------------

function registerIpc(): void {
  ipcMain.handle('workspace:load', async (): Promise<WorkspaceLoadResult> => {
    let project: WorkspaceLoadResult['project'] = null;
    let prefs: WorkspaceLoadResult['prefs'] = null;
    let warning: string | null = null;

    const autosavePath = dataFile('autosave.json');
    try {
      const raw = await fs.readFile(autosavePath, 'utf8');
      try {
        project = parseProject(JSON.parse(raw));
      } catch (error) {
        const stamp = new Date().toISOString().replace(/[:.]/g, '-');
        const backupName = `autosave.corrupt-${stamp}.json`;
        await fs.copyFile(autosavePath, dataFile(backupName)).catch(() => undefined);
        warning = `The saved project could not be loaded (${errorMessage(error)}). A backup was kept as ${backupName} and the starter theme was opened.`;
      }
    } catch (error) {
      const code = (error as NodeJS.ErrnoException | null)?.code;
      if (code !== 'ENOENT') {
        warning = `The autosave could not be read (${errorMessage(error)}). The starter theme was opened.`;
      }
    }

    try {
      const rawPrefs = await fs.readFile(dataFile('prefs.json'), 'utf8');
      prefs = parsePrefs(JSON.parse(rawPrefs));
    } catch {
      prefs = null;
    }

    return { project, prefs, warning };
  });

  ipcMain.handle('workspace:writeAutosave', async (_event, rawProject: unknown): Promise<AutosaveResult> =>
    enqueue(async () => {
      try {
        const project = parseProject(rawProject);
        const savedAt = new Date().toISOString();
        await atomicWrite(dataFile('autosave.json'), `${JSON.stringify(project, null, 2)}\n`);
        return { ok: true, savedAt };
      } catch (error) {
        return { ok: false, error: errorMessage(error) };
      }
    }),
  );

  ipcMain.handle('workspace:writePrefs', async (_event, rawPrefs: unknown): Promise<{ ok: boolean }> =>
    enqueue(async () => {
      try {
        const prefs = parsePrefs(rawPrefs);
        await atomicWrite(dataFile('prefs.json'), `${JSON.stringify(prefs, null, 2)}\n`);
        return { ok: true };
      } catch {
        return { ok: false };
      }
    }),
  );

  ipcMain.handle(
    'project:saveDialog',
    async (event, rawProject: unknown, rawSuggestedName: unknown): Promise<SaveProjectResult> => {
      try {
        const project = parseProject(rawProject);
        const suggestedRaw = typeof rawSuggestedName === 'string' ? rawSuggestedName.trim() : '';
        const suggested = path.basename(suggestedRaw || 'theme.palette.json');
        const win = windowFor(event.sender);
        const options: Electron.SaveDialogOptions = {
          title: 'Save project',
          defaultPath: path.join(app.getPath('documents'), suggested),
          filters: [{ name: 'CSS Palette Project', extensions: ['json'] }],
          properties: ['createDirectory', 'showOverwriteConfirmation'],
        };
        const result = win ? await dialog.showSaveDialog(win, options) : await dialog.showSaveDialog(options);
        if (result.canceled || !result.filePath) return { canceled: true };
        let filePath = result.filePath;
        if (!filePath.toLowerCase().endsWith('.json')) filePath = `${filePath}.json`;
        const savedAt = new Date().toISOString();
        const document = { app: APP_NAME, savedAt, ...project };
        await atomicWrite(filePath, `${JSON.stringify(document, null, 2)}\n`);
        return { canceled: false, filePath };
      } catch (error) {
        return { error: errorMessage(error) };
      }
    },
  );

  ipcMain.handle('project:openDialog', async (event): Promise<OpenProjectResult> => {
    try {
      const win = windowFor(event.sender);
      const options: Electron.OpenDialogOptions = {
        title: 'Open project',
        filters: [{ name: 'CSS Palette Project', extensions: ['json'] }],
        properties: ['openFile'],
      };
      const result = win ? await dialog.showOpenDialog(win, options) : await dialog.showOpenDialog(options);
      const filePath = result.filePaths[0];
      if (result.canceled || !filePath) return { canceled: true };
      const stat = await fs.stat(filePath);
      if (!stat.isFile()) throw new Error('The selected path is not a file.');
      if (stat.size > MAX_PROJECT_FILE_BYTES) throw new Error('The selected project file is too large.');
      const raw = await fs.readFile(filePath, 'utf8');
      let json: unknown;
      try {
        json = JSON.parse(raw);
      } catch {
        throw new Error('The selected file is not valid JSON.');
      }
      const project = parseProject(json);
      return { canceled: false, filePath, project };
    } catch (error) {
      return { error: errorMessage(error) };
    }
  });

  ipcMain.handle('export:chooseFolder', async (event): Promise<ChooseFolderResult> => {
    try {
      const win = windowFor(event.sender);
      const options: Electron.OpenDialogOptions = {
        title: 'Choose export folder',
        properties: ['openDirectory', 'createDirectory'],
      };
      const result = win ? await dialog.showOpenDialog(win, options) : await dialog.showOpenDialog(options);
      const folder = result.filePaths[0];
      if (result.canceled || !folder) return { canceled: true };
      return { canceled: false, folder };
    } catch (error) {
      return { error: errorMessage(error) };
    }
  });

  ipcMain.handle(
    'export:writeCss',
    async (_event, rawFolder: unknown, rawFiles: unknown, overwrite: unknown): Promise<ExportCssResult> =>
      enqueue(async () => {
        try {
          if (typeof rawFolder !== 'string' || !rawFolder.trim()) {
            throw new Error('Choose an export folder first.');
          }
          const folder = path.resolve(rawFolder);
          const folderStat = await fs.stat(folder).catch(() => null);
          if (!folderStat || !folderStat.isDirectory()) {
            throw new Error('The export folder does not exist or is not a folder.');
          }
          if (!Array.isArray(rawFiles) || rawFiles.length === 0) {
            throw new Error('Select at least one variation to export.');
          }
          if (rawFiles.length > 200) throw new Error('Too many files were requested in one export.');

          const seen = new Set<string>();
          const files: { filename: string; content: string; fullPath: string }[] = [];
          for (const entry of rawFiles as Partial<ExportFile>[]) {
            if (typeof entry !== 'object' || entry === null) throw new Error('Invalid export file entry.');
            const { filename, content } = entry;
            if (typeof filename !== 'string' || !isSafeExportFilename(filename)) {
              throw new Error(`Unsafe export filename “${String(filename)}”.`);
            }
            if (typeof content !== 'string' || Buffer.byteLength(content, 'utf8') > MAX_EXPORT_FILE_BYTES) {
              throw new Error(`Export content for “${filename}” is invalid or too large.`);
            }
            if (seen.has(filename)) throw new Error(`Duplicate export filename “${filename}”.`);
            seen.add(filename);
            const fullPath = path.join(folder, filename);
            if (path.dirname(fullPath) !== folder) throw new Error('Export path escapes the chosen folder.');
            files.push({ filename, content, fullPath });
          }

          const existing: string[] = [];
          for (const file of files) {
            try {
              await fs.access(file.fullPath);
              existing.push(file.filename);
            } catch {
              // File does not exist yet.
            }
          }
          if (existing.length > 0 && overwrite !== true) {
            return { needsConfirm: true, existing };
          }

          const written: string[] = [];
          for (const file of files) {
            await fs.writeFile(file.fullPath, file.content, 'utf8');
            written.push(file.filename);
          }
          return { ok: true, written };
        } catch (error) {
          return { ok: false, error: errorMessage(error) };
        }
      }),
  );

  ipcMain.handle('shell:openFolder', async (_event, rawFolder: unknown): Promise<{ ok: boolean; error?: string }> => {
    try {
      if (typeof rawFolder !== 'string' || !rawFolder.trim()) throw new Error('No folder to open.');
      const folder = path.resolve(rawFolder);
      const stat = await fs.stat(folder);
      if (!stat.isDirectory()) throw new Error('The path is not a folder.');
      const error = await shell.openPath(folder);
      return error ? { ok: false, error } : { ok: true };
    } catch (error) {
      return { ok: false, error: errorMessage(error) };
    }
  });

  ipcMain.handle('app:getInfo', (): AppInfo => ({
    name: APP_NAME,
    version: app.getVersion(),
    platform: process.platform,
    isPackaged: app.isPackaged,
  }));

  ipcMain.handle('app:setTitle', (event, title: unknown): void => {
    if (typeof title !== 'string' || !title.trim()) return;
    const win = windowFor(event.sender);
    win?.setTitle(title.trim().slice(0, 150));
  });
}

// ---------------------------------------------------------------------------
// App lifecycle
// ---------------------------------------------------------------------------

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  void app.whenReady().then(() => {
    app.setAppUserModelId('com.sonuslucis.csspalettecreator');
    Menu.setApplicationMenu(null);
    configureSession();
    registerIpc();
    createWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });
}

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
