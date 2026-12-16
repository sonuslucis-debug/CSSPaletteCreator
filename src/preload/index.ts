import { contextBridge, ipcRenderer } from 'electron';
import type {
  AppInfo,
  AutosaveResult,
  ChooseFolderResult,
  ExportCssResult,
  ExportFile,
  OpenProjectResult,
  PaletteApi,
  Prefs,
  Project,
  SaveProjectResult,
  WorkspaceLoadResult,
} from '../shared/types';

const api: PaletteApi = {
  loadWorkspace: () => ipcRenderer.invoke('workspace:load') as Promise<WorkspaceLoadResult>,
  writeAutosave: (project: Project) =>
    ipcRenderer.invoke('workspace:writeAutosave', project) as Promise<AutosaveResult>,
  writePrefs: (prefs: Prefs) => ipcRenderer.invoke('workspace:writePrefs', prefs) as Promise<{ ok: boolean }>,
  saveProject: (project: Project, suggestedName: string) =>
    ipcRenderer.invoke('project:saveDialog', project, suggestedName) as Promise<SaveProjectResult>,
  openProject: () => ipcRenderer.invoke('project:openDialog') as Promise<OpenProjectResult>,
  chooseExportFolder: () => ipcRenderer.invoke('export:chooseFolder') as Promise<ChooseFolderResult>,
  exportCss: (folder: string, files: ExportFile[], overwrite: boolean) =>
    ipcRenderer.invoke('export:writeCss', folder, files, overwrite) as Promise<ExportCssResult>,
  openFolder: (folder: string) => ipcRenderer.invoke('shell:openFolder', folder) as Promise<{ ok: boolean; error?: string }>,
  getAppInfo: () => ipcRenderer.invoke('app:getInfo') as Promise<AppInfo>,
  setWindowTitle: (title: string) => ipcRenderer.invoke('app:setTitle', title) as Promise<void>,
};

contextBridge.exposeInMainWorld('paletteApi', api);
