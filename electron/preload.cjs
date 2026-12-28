const { contextBridge, ipcRenderer, webUtils } = require('electron');

contextBridge.exposeInMainWorld('seyes', {
  accountUsername: async () => null,
  appStatus: () => ipcRenderer.invoke('app:status'),
  listLibrary: () => ipcRenderer.invoke('lib:list'),
  createFolder: (parent, name) => ipcRenderer.invoke('lib:createFolder', parent, name),
  createChapter: (parent, name, content) => ipcRenderer.invoke('lib:createChapter', parent, name, content),
  rename: (p, name) => ipcRenderer.invoke('lib:rename', p, name),
  move: (src, destDir) => ipcRenderer.invoke('lib:move', src, destDir),
  setOrder: (dir, names) => ipcRenderer.invoke('lib:setOrder', dir, names),
  trash: (p) => ipcRenderer.invoke('lib:trash', p),
  reveal: (p) => ipcRenderer.invoke('lib:reveal', p),
  openRoot: () => ipcRenderer.invoke('lib:openRoot'),
  setFolderMeta: (dir, patch) => ipcRenderer.invoke('lib:setMeta', dir, patch),

  setActiveClasseur: (id) => ipcRenderer.invoke('lib:setActive', id),
  createClasseur: (name, color) => ipcRenderer.invoke('lib:createClasseur', name, color),
  updateClasseur: (id, patch) => ipcRenderer.invoke('lib:updateClasseur', id, patch),
  deleteClasseur: (id) => ipcRenderer.invoke('lib:deleteClasseur', id),

  storageInfo: () => ipcRenderer.invoke('storage:info'),
  chooseStorage: () => ipcRenderer.invoke('storage:choose'),
  setStorage: (dir, copy) => ipcRenderer.invoke('storage:set', dir, copy),
  openStorage: () => ipcRenderer.invoke('storage:open'),

  migrationStatus: () => ipcRenderer.invoke('migration:status'),
  migrationRun: () => ipcRenderer.invoke('migration:run'),
  migrationKeep: () => ipcRenderer.invoke('migration:keep'),

  pickImportFolder: () => ipcRenderer.invoke('import:pickFolder'),
  readImportFile: (p) => ipcRenderer.invoke('import:readFile', p),
  endImport: () => ipcRenderer.invoke('import:end'),

  readFile: (p) => ipcRenderer.invoke('file:read', p),
  writeFile: (p, data) => ipcRenderer.invoke('file:write', p, data),
  findBackups: (p) => ipcRenderer.invoke('file:backups', p),
  restoreBackup: (p, backup) => ipcRenderer.invoke('file:restore', p, backup),
  openDialog: () => ipcRenderer.invoke('file:openDialog'),
  pathForFile: (f) => {
    try {
      return webUtils.getPathForFile(f);
    } catch (_) {
      return '';
    }
  },
  readImportable: (p) => ipcRenderer.invoke('file:readImportable', p),
  saveDialog: (opts) => ipcRenderer.invoke('file:saveDialog', opts),
  exportPdf: (name) => ipcRenderer.invoke('file:exportPdf', name),
  print: (size) => ipcRenderer.invoke('file:print', size),
  backupFile: (p, tag) => ipcRenderer.invoke('file:backup', p, tag),

  spellDictionary: (lang) => ipcRenderer.invoke('spell:dict', lang),
  setSpellAutoLang: (lang) => ipcRenderer.invoke('spell:autoLang', lang),
  syncInfo: () => ipcRenderer.invoke('storage:syncInfo'),
  templatesList: () => ipcRenderer.invoke('tpl:list'),
  templateRead: (name) => ipcRenderer.invoke('tpl:read', name),
  templateSave: (name, data) => ipcRenderer.invoke('tpl:save', name, data),
  templateDelete: (name) => ipcRenderer.invoke('tpl:delete', name),
  captureRegion: (opts) => ipcRenderer.invoke('capture:region', opts),

  getSettings: () => ipcRenderer.invoke('settings:get'),
  setSettings: (o) => ipcRenderer.invoke('settings:set', o),
  pickBackgroundImage: () => ipcRenderer.invoke('settings:pickBackgroundImage'),
  listSystemFonts: () => ipcRenderer.invoke('fonts:listSystem'),
  pickFontFile: () => ipcRenderer.invoke('fonts:pickFile'),
  readFontFile: (file) => ipcRenderer.invoke('fonts:readFile', file),
  removeFontFile: (file) => ipcRenderer.invoke('fonts:removeFile', file),
  getAppInfo: () => ipcRenderer.invoke('app:info'),
  openSettingsFolder: () => ipcRenderer.invoke('app:openSettingsFolder'),
  openExternal: (u) => ipcRenderer.invoke('app:openExternal', u),
  applyWindow: (o) => ipcRenderer.invoke('window:apply', o),
  toggleFullscreen: () => ipcRenderer.invoke('window:fullscreen'),
  languageChanged: () => ipcRenderer.invoke('app:languageChanged'),

  editExec: (cmd) => ipcRenderer.invoke('edit:exec', cmd),
  replaceMisspelling: (w) => ipcRenderer.invoke('edit:replaceMisspelling', w),
  addToDictionary: (w) => ipcRenderer.invoke('edit:addWord', w),
  onContextMenu: (cb) => ipcRenderer.on('ctx', (_e, params) => cb(params)),

  aiHasKey: () => ipcRenderer.invoke('ai:hasKey'),
  aiSetKey: (k) => ipcRenderer.invoke('ai:setKey', k),
  aiChat: (o) => ipcRenderer.invoke('ai:chat', o),
  aiModels: () => ipcRenderer.invoke('ai:models'),

  pendingOpen: () => ipcRenderer.invoke('app:pendingOpen'),
  closeReady: () => ipcRenderer.invoke('app:closeReady'),
  onMenu: (cb) => ipcRenderer.on('menu', (_e, cmd) => cb(cmd)),
  onOpenPath: (cb) => ipcRenderer.on('open-path', (_e, p) => cb(p)),
});
