export function installMock() {
  if (window.seyes) return;
  const ROOT = 'C:/Users/moi/Documents/Seyes';
  const files = new Map();
  const dirs = new Set([ROOT]);
  const order = new Map();
  const created = new Map();
  const folderMeta = new Map();
  let tick = Date.now();
  const dirname = (p) => p.slice(0, p.lastIndexOf('/'));
  const basename = (p) => p.slice(p.lastIndexOf('/') + 1);
  const mkdir = (p) => (dirs.add(p), created.set(p, tick++));
  const write = (p, d) => {
    files.set(p, JSON.parse(JSON.stringify(d)));
    if (!created.has(p)) created.set(p, tick++);
  };
  const exists = (p) => files.has(p) || dirs.has(p);
  const uniq = (p, ext = '') => {
    let c = p + ext;
    let i = 2;
    while (exists(c)) c = `${p} (${i++})${ext}`;
    return c;
  };
  const base = (t) => ({ app: 'Seyes', version: 2, title: t, font: 'inter', doc: { type: 'doc', content: [{ type: 'heading', attrs: { level: 1 }, content: [{ type: 'text', text: t }] }, { type: 'paragraph' }] } });
  mkdir(`${ROOT}/Mathématiques`);
  mkdir(`${ROOT}/Mathématiques/Algèbre`);
  mkdir(`${ROOT}/Histoire`);
  mkdir(`${ROOT}/Physique-Chimie`);
  write(`${ROOT}/Mathématiques/Chapitre 1 - Fonctions.skdt`, base('Chapitre 1 - Fonctions'));
  write(`${ROOT}/Mathématiques/Algèbre/Équations.skdt`, base('Équations'));
  write(`${ROOT}/Histoire/La Révolution française.skdt`, base('La Révolution française'));

  const children = (dir) => {
    const nodes = [];
    for (const d of dirs) if (d !== dir && dirname(d) === dir) nodes.push({ type: 'folder', name: basename(d), fsName: basename(d), path: d, meta: folderMeta.get(d) || {}, children: children(d), ctime: created.get(d) });
    for (const f of files.keys()) if (dirname(f) === dir) nodes.push({ type: 'file', name: basename(f).replace(/\.skdt$/, ''), fsName: basename(f), path: f, ctime: created.get(f) });
    const ord = order.get(dir) || [];
    return nodes.sort((a, b) => {
      const ia = ord.indexOf(a.fsName), ib = ord.indexOf(b.fsName);
      if (ia !== -1 || ib !== -1) return (ia === -1 ? 1e6 : ia) - (ib === -1 ? 1e6 : ib);
      if (a.type !== b.type) return a.type === 'folder' ? -1 : 1;
      return a.type === 'file' ? a.ctime - b.ctime : a.name.localeCompare(b.name, 'fr');
    });
  };
  const rekey = (oldP, newP) => {
    for (const d of [...dirs]) if (d === oldP || d.startsWith(oldP + '/')) (dirs.delete(d), dirs.add(newP + d.slice(oldP.length)), created.set(newP + d.slice(oldP.length), created.get(d)));
    for (const [f, data] of [...files]) if (f === oldP || f.startsWith(oldP + '/')) (files.delete(f), files.set(newP + f.slice(oldP.length), data), created.set(newP + f.slice(oldP.length), created.get(f)));
  };
  const LS = 'seyes:mock-settings';
  let key = '';

  const tpls = new Map();
  window.seyes = {
    __mock: true,
    async listLibrary() {
      return { root: ROOT, tree: children(ROOT), classeur: { id: 'main', name: 'Mon classeur', color: '#7c3aed' }, classeurs: [{ id: 'main', name: 'Mon classeur', color: '#7c3aed', active: true }], storage: { dir: ROOT, isDefault: true, defaultDir: ROOT } };
    },
    async setFolderMeta(dir, patch) {
      folderMeta.set(dir, { ...(folderMeta.get(dir) || {}), ...patch });
      return folderMeta.get(dir);
    },
    async setActiveClasseur() {},
    async createClasseur() {},
    async updateClasseur() {},
    async deleteClasseur() {},
    async storageInfo() {
      return { dir: ROOT, isDefault: true, defaultDir: ROOT };
    },
    async chooseStorage() {
      return null;
    },
    async migrationStatus() {
      return { needed: false };
    },
    async migrationRun() {
      return { ok: true, skipped: true };
    },
    async migrationKeep() {
      return { dir: ROOT, isDefault: true, defaultDir: ROOT };
    },
    async setStorage() {
      return { dir: ROOT, isDefault: true, defaultDir: ROOT };
    },
    async openStorage() {},
    async pickImportFolder() {
      return null;
    },
    async readImportFile() {
      return null;
    },
    async endImport() {
      return true;
    },
    async findBackups() {
      return [];
    },
    async restoreBackup() {},
    async readImportable() {
      return null;
    },
    pathForFile: () => '',
    async languageChanged() {},
    async editExec(cmd) {
      document.execCommand(cmd === 'pasteAndMatchStyle' ? 'paste' : cmd);
    },
    async replaceMisspelling() {},
    async addToDictionary() {},
    onContextMenu() {},
    async createFolder(parent, name) {
      const p = uniq(`${parent || ROOT}/${name}`);
      mkdir(p);
      return p;
    },
    async createChapter(parent, name, content) {
      const p = uniq(`${parent || ROOT}/${name}`, '.skdt');
      write(p, content || base(basename(p).replace(/\.skdt$/, '')));
      return p;
    },
    async rename(p, name) {
      const isFile = files.has(p);
      const np = `${dirname(p)}/${name}${isFile ? '.skdt' : ''}`;
      if (np !== p && exists(np)) throw new Error('Ce nom existe déjà');
      rekey(p, np);
      return np;
    },
    async move(src, destDir) {
      const dest = destDir || ROOT;
      if (dest === src || dest.startsWith(src + '/')) throw new Error('Impossible de déplacer un dossier dans lui-même');
      if (dirname(src) === dest) return src;
      const isFile = files.has(src);
      const np = uniq(`${dest}/${basename(src).replace(/\.skdt$/, '')}`, isFile ? '.skdt' : '');
      rekey(src, np);
      return np;
    },
    async setOrder(dir, names) {
      order.set(dir || ROOT, names);
      return true;
    },
    async trash(p) {
      for (const d of [...dirs]) if (d === p || d.startsWith(p + '/')) dirs.delete(d);
      for (const f of [...files.keys()]) if (f === p || f.startsWith(p + '/')) files.delete(f);
      return true;
    },
    async reveal() {},
    async openRoot() {},
    async readFile(p) {
      return JSON.parse(JSON.stringify(files.get(p)));
    },
    async writeFile(p, d) {
      write(p, d);
      return true;
    },
    async backupFile() {
      return '';
    },
    async openDialog() {
      return null;
    },
    async saveDialog(o) {
      window.__lastSave = o;
      return `C:/export/${o.defaultName}.${o.ext}`;
    },
    async exportPdf() {
      window.print();
      return null;
    },
    async print() {
      window.print();
    },
    async spellDictionary() {
      return null;
    },
    async setSpellAutoLang() {
      return true;
    },
    async syncInfo() {
      return { dir: ROOT, provider: '', network: false, synced: false };
    },
    async templatesList() {
      return [...tpls.keys()].map((name) => ({ name, mtime: Date.now() }));
    },
    async templateRead(name) {
      return JSON.parse(JSON.stringify(tpls.get(name)));
    },
    async templateSave(name, data) {
      tpls.set(name, JSON.parse(JSON.stringify(data)));
      return true;
    },
    async templateDelete(name) {
      tpls.delete(name);
      return true;
    },
    async captureRegion() {
      return null;
    },
    async getSettings() {
      try {
        return JSON.parse(localStorage.getItem(LS) || '{}');
      } catch (_) {
        return {};
      }
    },
    async setSettings(o) {
      localStorage.setItem(LS, JSON.stringify(o));
      return true;
    },
    async pickBackgroundImage() {
      return null;
    },
    async getAppInfo() {
      return { version: '1.4.1', electron: 'navigateur (test)', platform: 'web' };
    },
    async openSettingsFolder() {},
    async openExternal(u) {
      window.open(u, '_blank');
    },
    async applyWindow() {},
    async toggleFullscreen() {
      document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
    },
    async aiHasKey() {
      return !!key;
    },
    async aiSetKey(k) {
      key = k;
    },
    async aiChat() {
      return { text: '*(Réponse simulée : l\'IA fonctionne dans l\'application Windows.)*' };
    },
    async aiModels() {
      return ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant'];
    },
    async pendingOpen() {
      return null;
    },
    async closeReady() {},
    onMenu() {},
    onOpenPath() {},
  };
}
