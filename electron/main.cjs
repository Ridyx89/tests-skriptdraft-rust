const { app, BrowserWindow, ipcMain, dialog, Menu, shell, safeStorage, nativeTheme, desktopCapturer, screen, nativeImage } = require('electron');
const { fileURLToPath, pathToFileURL } = require('url');
const path = require('path');
const fs = require('fs/promises');
const fss = require('fs');
const os = require('os');

const isDev = !!process.env.SEYES_DEV;






// ───────────── Un seul dossier de données : « Skript Draft » ─────────────
// Les anciens dossiers « Skript » et « Seyes » (AppData) sont fusionnés dans « Skript Draft », puis supprimés
// seulement quand tout leur contenu utile s'y trouve (voir consolidateLegacyData, après le démarrage).
const USERDATA_KEY_FILES = ['settings.json', 'library.json', 'groq.key'];
const LEGACY_APPDATA = ['Skript', 'Seyes'];
(function pinUserData() {
  try {
    const appData = app.getPath('appData');
    const target = path.join(appData, 'Skript Draft');
    fss.mkdirSync(target, { recursive: true });
    for (const n of LEGACY_APPDATA) {
      const dir = path.join(appData, n);
      let st;
      try { st = fss.statSync(dir); } catch (_) { continue; }
      if (!st.isDirectory()) continue;
      for (const f of USERDATA_KEY_FILES) {
        const from = path.join(dir, f);
        const to = path.join(target, f);
        try {
          const a = fss.statSync(from);
          let copy = true;
          try { copy = fss.statSync(to).mtimeMs < a.mtimeMs; } catch (_) {}
          if (copy) fss.copyFileSync(from, to);
        } catch (_) {}
      }
      // préférences stockées par le navigateur (dernier cours ouvert, onglets, favoris…)
      const ls = path.join(dir, 'Local Storage');
      if (isDirSync(ls) && !isDirSync(path.join(target, 'Local Storage'))) {
        try { fss.cpSync(ls, path.join(target, 'Local Storage'), { recursive: true }); } catch (_) {}
      }
    }
    if (path.resolve(target).toLowerCase() !== path.resolve(app.getPath('userData')).toLowerCase()) app.setPath('userData', target);
  } catch (_) {}
})();
function isDirSync(p) {
  try { return fss.statSync(p).isDirectory(); } catch (_) { return false; }
}
let win = null;
let pendingOpenPath = null;
const allowedExternalFiles = new Set();

const EXT = '.skdt';
const LEGACY_EXT = '.cahier'; // anciens cours : transformés en .skdt au lancement (seule l'extension change)
const courseExt = (p) => {
  const l = String(p || '').toLowerCase();
  return l.endsWith(EXT) ? EXT : l.endsWith(LEGACY_EXT) ? LEGACY_EXT : '';
};
const isCourseName = (p) => !!courseExt(p);
const LIB_FILE = () => path.join(app.getPath('userData'), 'library.json');
const FOLDER_META = '.skript-folder.json';
let libCache = null;

function readLib() {
  if (libCache) return libCache;
  let l = {};
  try {
    l = JSON.parse(fss.readFileSync(LIB_FILE(), 'utf8'));
  } catch (_) {}
  if (!Array.isArray(l.classeurs) || !l.classeurs.length) l.classeurs = [{ id: 'main', name: 'Mon classeur', color: '#7c3aed', rel: '' }];
  if (!l.classeurs.some((c) => c.id === 'main')) l.classeurs.unshift({ id: 'main', name: 'Mon classeur', color: '#7c3aed', rel: '' });
  if (!l.classeurs.some((c) => c.id === l.active)) l.active = 'main';
  if (typeof l.storageDir !== 'string' || !l.storageDir) l.storageDir = null;
  libCache = l;
  return l;
}
function writeLib() {
  try {
    fss.mkdirSync(path.dirname(LIB_FILE()), { recursive: true });
    fss.writeFileSync(LIB_FILE(), JSON.stringify(readLib(), null, 2));
  } catch (e) {
    console.error('library', e);
  }
}

function exeDir() {
  return process.env.PORTABLE_EXECUTABLE_DIR || path.dirname(process.execPath);
}

function hasCourses(dir, depth = 0) {
  if (depth > 8) return false;
  let entries;
  try {
    entries = fss.readdirSync(dir, { withFileTypes: true });
  } catch (_) {
    return false;
  }
  if (entries.some((e) => e.isFile() && isCourseName(e.name))) return true;
  for (const e of entries) {
    if (!e.isDirectory() || (e.name.startsWith('.') && e.name !== '.classeurs')) continue;
    if (hasCourses(path.join(dir, e.name), depth + 1)) return true;
  }
  return false;
}
const DOC_NAMES = ['Skript Draft', 'Skript', 'Seyes']; 
const isDir = (p) => {
  try {
    return fss.statSync(p).isDirectory();
  } catch (_) {
    return false;
  }
};

function treeInfo(dir, acc = { files: 0, bytes: 0, newest: 0, courses: 0, n: 0 }, depth = 0) {
  if (depth > 16 || acc.n > 60000) return acc;
  let entries;
  try {
    entries = fss.readdirSync(dir, { withFileTypes: true });
  } catch (_) {
    return acc;
  }
  for (const e of entries) {
    acc.n++;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) treeInfo(p, acc, depth + 1);
    else if (e.isFile()) {
      try {
        const st = fss.statSync(p);
        acc.files++;
        acc.bytes += st.size;
        if (st.mtimeMs > acc.newest) acc.newest = st.mtimeMs;
        if (isCourseName(e.name)) acc.courses++;
      } catch (_) {}
    }
  }
  return acc;
}


function legacyScan() {
  const docs = app.getPath('documents');
  const out = [];
  for (const name of DOC_NAMES) {
    const dir = path.join(docs, name);
    if (!isDir(dir)) continue;
    out.push({ name, dir, rank: DOC_NAMES.indexOf(name), ...treeInfo(dir) });
  }
  out.sort((a, b) => (b.courses > 0) - (a.courses > 0) || b.newest - a.newest || a.rank - b.rank);
  return out;
}
function computeDefaultStorageDir() {
  const docs = app.getPath('documents');
  const std = path.join(docs, 'Skript Draft');
  const scan = legacyScan();
  const documentsDir = scan.length && scan[0].courses > 0 ? scan[0].dir : std;
  if (!app.isPackaged || process.platform !== 'win32') return documentsDir;
  const root = path.parse(exeDir()).root.toUpperCase();
  if (root.startsWith('C:')) return documentsDir;
  
  
  const besideExe = path.join(exeDir(), 'files');
  if (hasCourses(besideExe)) return besideExe;
  if (scan.length && scan[0].courses > 0) return scan[0].dir;
  return besideExe;
}

let defaultDirCache = null;
function defaultStorageDir() {
  if (!defaultDirCache) defaultDirCache = computeDefaultStorageDir();
  return defaultDirCache;
}


function isUnsafeStorage(dir) {
  try {
    const d = path.resolve(String(dir));
    if (path.parse(d).root === d) return true;
    const guard = [os.homedir(), app.getPath('appData'), process.env.LOCALAPPDATA, process.env.PROGRAMDATA].filter(Boolean).map((p) => path.resolve(p));
    return guard.some((g) => isInside(g, d)); 
  } catch (_) {
    return false;
  }
}
const customStorage = () => {
  const c = readLib().storageDir;
  return c && !isUnsafeStorage(c) ? c : null;
};
// ───────────── Copie de sécurité « Documents\Skript Draft » ─────────────
// Quel que soit le dossier de sauvegarde choisi, une copie des cours reste toujours dans Documents\Skript Draft (sans rien
// demander). Si le dossier choisi est introuvable (clé USB éjectée, lecteur réseau déconnecté…), l'application travaille sur
// cette copie au lieu de planter ; quand le dossier revient, les fichiers modifiés entre-temps y sont reportés.
const safeDir = () => path.join(app.getPath('documents'), 'Skript Draft');
let storageFallback = false;
let reachCache = { at: 0, dir: '', ok: true };
function customReachable(c) {
  const now = Date.now();
  if (reachCache.dir === c && now - reachCache.at < 3000) return reachCache.ok;
  let ok = false;
  try {
    const d = path.resolve(c);
    if (fss.existsSync(path.parse(d).root)) {
      if (fss.existsSync(d)) ok = fss.statSync(d).isDirectory();
      else {
        fss.mkdirSync(d, { recursive: true });
        ok = true;
      }
    }
  } catch (_) {
    ok = false;
  }
  reachCache = { at: now, dir: c, ok };
  return ok;
}
const storageDir = () => {
  const c = customStorage();
  if (c && !customReachable(c)) {
    storageFallback = true;
    return safeDir();
  }
  storageFallback = false;
  return c || defaultStorageDir();
};
const activeClasseur = () => readLib().classeurs.find((c) => c.id === readLib().active) || readLib().classeurs[0];
const classeurDir = (c) => (c.rel ? path.join(storageDir(), c.rel) : storageDir());
const ROOT = () => classeurDir(activeClasseur());

async function ensureRoot() {
  await fs.mkdir(ROOT(), { recursive: true });
  const entries = await fs.readdir(ROOT());
  if (entries.filter((e) => !e.startsWith('.')).length === 0 && activeClasseur().id === 'main') {
    await fs.mkdir(path.join(ROOT(), 'Mes premiers cours'), { recursive: true });
  }
}

function safeName(name) {
  return String(name || '')
    .replace(/[<>:"/\\|?*\u0000-\u001F]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80)
    .replace(/[. ]+$/, '')
    .replace(/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$/i, '_$1$2');
}

function inRoot(p) {
  const rel = path.relative(ROOT(), p);
  return rel && !rel.startsWith('..') && !path.isAbsolute(rel);
}

async function uniquePath(dir, base, ext = '') {
  let candidate = path.join(dir, base + ext);
  let i = 2;
  while (fss.existsSync(candidate)) {
    candidate = path.join(dir, `${base} (${i})${ext}`);
    i++;
  }
  return candidate;
}

const writeQueues = new Map();
function writeAtomic(file, data) {
  const prev = writeQueues.get(file) || Promise.resolve();
  const job = prev
    .catch(() => {})
    .then(async () => {
      const tmp = file + '.tmp';
      await fs.writeFile(tmp, data);
      await fs.rename(tmp, file);
    });
  writeQueues.set(file, job);
  const clean = () => writeQueues.get(file) === job && writeQueues.delete(file);
  job.then(clean, clean);
  return job;
}

// Sauvegardes automatiques : une copie « .bak » (dernier état sain) + des versions horodatées
// dans un sous-dossier caché « .historique » (nombre et fréquence réglables dans les paramètres).
const lastVersionAt = new Map();
function backupPrefs() {
  const b = (readSettings().backups || {});
  const keep = [1, 3, 5, 10].includes(+b.keep) ? +b.keep : 3;
  const every = b.every === 'open' ? 'open' : [2, 5, 15].includes(+b.every) ? +b.every : 5;
  return { keep, every };
}
async function rollingBackup(file) {
  try {
    const cur = await fs.stat(file).catch(() => null);
    if (!cur || cur.size < 2) return;
    JSON.parse(await fs.readFile(file, 'utf8'));
    const bak = file + '.bak';
    const old = await fs.stat(bak).catch(() => null);
    if (!old || Date.now() - old.mtimeMs >= 120000) await fs.copyFile(file, bak);
    const { keep, every } = backupPrefs();
    const last = lastVersionAt.get(file);
    const due = every === 'open' ? last === undefined : last === undefined || Date.now() - last >= every * 60000;
    if (!due) return;
    lastVersionAt.set(file, Date.now());
    const dir = path.join(path.dirname(file), '.historique');
    await fs.mkdir(dir, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    await fs.copyFile(file, path.join(dir, `${path.basename(file)}.${stamp}.version`));
    const prefix = `${path.basename(file)}.`;
    const mine = (await fs.readdir(dir)).filter((n) => n.startsWith(prefix) && n.endsWith('.version')).sort();
    for (const n of mine.slice(0, Math.max(0, mine.length - keep))) await fs.unlink(path.join(dir, n)).catch(() => {});
  } catch (_) {}
}
async function moveSidecars(from, to) {
  for (const sfx of ['.bak']) {
    try {
      if (fss.existsSync(from + sfx)) await fs.rename(from + sfx, to + sfx);
    } catch (_) {}
  }
}



async function copyTree(src, dest, opts = {}, stats = { copied: 0, skipped: 0 }, depth = 0) {
  if (depth > 40) return stats;
  let entries;
  try {
    entries = await fs.readdir(src, { withFileTypes: true });
  } catch (e) {
    stats.skipped++;
    console.warn('copyTree : dossier illisible ignoré', src, e.code || e.message);
    return stats;
  }
  await fs.mkdir(dest, { recursive: true });
  for (const e of entries) {
    const s = path.join(src, e.name);
    const d = path.join(dest, e.name);
    if (opts.exclude && path.resolve(s) === opts.exclude) continue;
    if (e.isDirectory()) await copyTree(s, d, opts, stats, depth + 1);
    else if (e.isFile()) {
      try {
        if (opts.skipExisting && fss.existsSync(d)) continue;
        await fs.copyFile(s, d);
        stats.copied++;
      } catch (err) {
        stats.skipped++;
        console.warn('copyTree : fichier ignoré', s, err.code || err.message);
      }
    }
  }
  return stats;
}
const rmTree = (p) => fs.rm(p, { recursive: true, force: true, maxRetries: 4, retryDelay: 250 });




async function trashPath(p) {
  const target = path.resolve(String(p || '')); 
  if (!fss.existsSync(target)) return 'trash';
  
  const pending = [...writeQueues.entries()].filter(([f]) => isInside(f, target)).map(([, j]) => j.catch(() => {}));
  if (pending.length) await Promise.all(pending);
  try {
    await shell.trashItem(target);
    return 'trash';
  } catch (e) {
    console.warn('trashItem a échoué, repli sur .corbeille :', target, e && e.message);
  }
  const bin = path.join(storageDir(), '.corbeille');
  await fs.mkdir(bin, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const dest = await uniquePath(bin, `${stamp} ${path.basename(target)}`);
  try {
    await fs.rename(target, dest);
  } catch (e) {
    try {
      await copyTree(target, dest); 
      await rmTree(target);
    } catch (err) {
      throw new Error(`Impossible de supprimer « ${path.basename(target)} » : ${err.code === 'EBUSY' || err.code === 'EPERM' ? 'un autre programme l\'utilise (ferme-le puis réessaie).' : err.message}`);
    }
  }
  return 'internal';
}

const ORDER_FILE = '.skript-order.json';

async function readOrder(dir) {
  try {
    const o = JSON.parse(await fs.readFile(path.join(dir, ORDER_FILE), 'utf8'));
    return Array.isArray(o.order) ? o.order : [];
  } catch (_) {
    return [];
  }
}

async function readFolderMeta(dir) {
  try {
    const m = JSON.parse(await fs.readFile(path.join(dir, FOLDER_META), 'utf8'));
    return m && typeof m === 'object' ? m : {};
  } catch (_) {
    return {};
  }
}

async function readDir(dir, depth = 0) {
  let entries;
  try {
    entries = await fs.readdir(dir, { withFileTypes: true });
  } catch (e) {
    if (depth === 0) throw e; 
    console.warn('readDir : dossier illisible ignoré', dir, e.code || e.message);
    return []; 
  }
  const nodes = [];
  for (const e of entries) {
    if (e.name.startsWith('.')) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) nodes.push({ type: 'folder', name: e.name, fsName: e.name, path: p, meta: await readFolderMeta(p), children: depth < 16 ? await readDir(p, depth + 1) : [] });
    else if (e.isFile() && isCourseName(e.name)) {
      try {
        const st = await fs.stat(p);
        nodes.push({ type: 'file', name: e.name.slice(0, -courseExt(e.name).length), fsName: e.name, path: p, mtime: st.mtimeMs, ctime: st.birthtimeMs || st.ctimeMs });
      } catch (err) {
        console.warn('readDir : fichier illisible ignoré', p, err.code || err.message);
      }
    }
  }
  const order = await readOrder(dir);
  nodes.sort((a, b) => {
    const ia = order.indexOf(a.fsName);
    const ib = order.indexOf(b.fsName);
    if (ia !== -1 || ib !== -1) return (ia === -1 ? 1e6 : ia) - (ib === -1 ? 1e6 : ib);
    if (a.type !== b.type) return a.type === 'folder' ? -1 : 1;
    if (a.type === 'file') return a.ctime - b.ctime || a.name.localeCompare(b.name, 'fr');
    return a.name.localeCompare(b.name, 'fr');
  });
  return nodes;
}

function classeursInfo() {
  const l = readLib();
  return l.classeurs.map((c) => ({ id: c.id, name: c.name, color: c.color || '#7c3aed', active: c.id === l.active }));
}
function storageInfo() {
  const dir = storageDir();
  return { dir, isDefault: !customStorage(), defaultDir: defaultStorageDir(), fallback: storageFallback, configuredDir: readLib().storageDir || null, safeDir: safeDir() };
}
async function listLibrary() {
  await prepareStorage();
  await ensureRoot();
  const c = activeClasseur();
  const storage = storageInfo();
  storage.restored = restoredNotice;
  restoredNotice = 0;
  return { root: ROOT(), tree: await readDir(ROOT()), classeur: { id: c.id, name: c.name, color: c.color }, classeurs: classeursInfo(), storage };
}

function emptyDoc(title) {
  const s = readSettings();
  return {
    app: 'Seyes',
    version: 2,
    title,
    font: s.font || 'inter',
    page: { size: s.pageSize || 'A4', orientation: s.orientation || 'portrait', grid: s.grid || 'seyes', lineMm: s.lineMm || 8, lineSpacing: s.lineSpacing || 1, paraSpacing: s.paraSpacing || 0, textScale: s.textScale || 100, paper: s.paper || 'white', redMargin: s.redMargin !== false },
    doc: { type: 'doc', content: [{ type: 'heading', attrs: { level: 1 }, content: [{ type: 'text', text: title }] }, { type: 'paragraph' }] },
    updatedAt: new Date().toISOString(),
  };
}

const SETTINGS_FILE = () => path.join(app.getPath('userData'), 'settings.json');
let settingsCache = null;
function readSettings() {
  if (settingsCache) return settingsCache;
  try {
    settingsCache = JSON.parse(fss.readFileSync(SETTINGS_FILE(), 'utf8'));
  } catch (_) {
    settingsCache = {};
  }
  return settingsCache;
}
function writeSettings(obj) {
  settingsCache = obj;
  try {
    fss.mkdirSync(path.dirname(SETTINGS_FILE()), { recursive: true });
    fss.writeFileSync(SETTINGS_FILE(), JSON.stringify(obj, null, 2));
  } catch (e) {
    console.error('settings', e);
  }
}

const KEY_FILE = () => path.join(app.getPath('userData'), 'groq.key');
function readKey() {
  try {
    const raw = fss.readFileSync(KEY_FILE());
    if (raw.length && raw[0] === 1 && safeStorage.isEncryptionAvailable()) return safeStorage.decryptString(raw.subarray(1));
    if (raw.length && raw[0] === 0) return raw.subarray(1).toString('utf8');
  } catch (_) {}
  return '';
}
function writeKey(key) {
  if (!key) {
    try {
      fss.unlinkSync(KEY_FILE());
    } catch (_) {}
    return;
  }
  fss.mkdirSync(path.dirname(KEY_FILE()), { recursive: true });
  const enc = safeStorage.isEncryptionAvailable();
  const body = enc ? safeStorage.encryptString(key) : Buffer.from(key, 'utf8');
  fss.writeFileSync(KEY_FILE(), Buffer.concat([Buffer.from([enc ? 1 : 0]), body]));
}

// ───────────── .cahier → .skdt ─────────────
const LEGACY_SIDE = /^(.+?)\.cahier(|\.tmp|\.bak|\..+\.bak|\..+\.version)$/i;
async function convertLegacyExt(dir, depth = 0) {
  if (depth > 20) return 0;
  let entries;
  try {
    entries = await fs.readdir(dir, { withFileTypes: true });
  } catch (_) {
    return 0;
  }
  let n = 0;
  const renamedBase = new Map();
  for (const e of entries) {
    if (e.isDirectory()) n += await convertLegacyExt(path.join(dir, e.name), depth + 1);
  }
  for (const e of entries) {
    if (!e.isFile() || !e.name.toLowerCase().endsWith(LEGACY_EXT)) continue;
    const base = e.name.slice(0, -LEGACY_EXT.length);
    try {
      const to = await uniquePath(dir, base, EXT);
      await fs.rename(path.join(dir, e.name), to);
      renamedBase.set(base, path.basename(to, EXT));
      n++;
    } catch (err) {
      console.warn('[skdt] conversion impossible', e.name, err.code || err.message);
    }
  }
  for (const e of entries) {
    if (!e.isFile()) continue;
    const m = LEGACY_SIDE.exec(e.name);
    if (!m || !m[2]) continue;
    const nb = renamedBase.get(m[1]) || m[1];
    const to = path.join(dir, `${nb}${EXT}${m[2]}`);
    try {
      if (!fss.existsSync(to)) await fs.rename(path.join(dir, e.name), to);
    } catch (_) {}
  }
  // l'ordre d'affichage mémorise les noms de fichiers : on le met à jour
  if (renamedBase.size) {
    try {
      const of = path.join(dir, ORDER_FILE);
      const o = JSON.parse(await fs.readFile(of, 'utf8'));
      if (Array.isArray(o.order)) {
        o.order = o.order.map((x) => {
          const b = String(x).endsWith(LEGACY_EXT) ? String(x).slice(0, -LEGACY_EXT.length) : null;
          return b === null ? x : (renamedBase.get(b) || b) + EXT;
        });
        await writeAtomic(of, JSON.stringify(o));
      }
    } catch (_) {}
  }
  return n;
}
/** Un fichier .cahier ouvert depuis l'extérieur (double-clic) est lui aussi transformé en .skdt. */
function convertExternalLegacy(f) {
  if (!f || !f.toLowerCase().endsWith(LEGACY_EXT)) return f;
  try {
    let to = f.slice(0, -LEGACY_EXT.length) + EXT;
    let i = 2;
    while (fss.existsSync(to)) to = f.slice(0, -LEGACY_EXT.length) + ` (${i++})` + EXT;
    fss.renameSync(f, to);
    for (const sfx of ['.bak', '.tmp']) {
      try {
        if (fss.existsSync(f + sfx) && !fss.existsSync(to + sfx)) fss.renameSync(f + sfx, to + sfx);
      } catch (_) {}
    }
    return to;
  } catch (_) {
    return f;
  }
}

// ───────────── Copie de sécurité : synchronisation ─────────────
const MIRROR_STATE = () => path.join(app.getPath('userData'), 'safe-copy.json');
let mirrorState = null; // { syncedAt, files: [chemins relatifs déjà copiés] }
function readMirrorState() {
  if (mirrorState) return mirrorState;
  try {
    const j = JSON.parse(fss.readFileSync(MIRROR_STATE(), 'utf8'));
    mirrorState = { syncedAt: +j.syncedAt || 0, files: Array.isArray(j.files) ? j.files : [] };
  } catch (_) {
    mirrorState = { syncedAt: 0, files: [] };
  }
  return mirrorState;
}
function writeMirrorState() {
  try {
    fss.mkdirSync(path.dirname(MIRROR_STATE()), { recursive: true });
    fss.writeFileSync(MIRROR_STATE(), JSON.stringify(mirrorState));
  } catch (_) {}
}
const MIRROR_SKIP_DIRS = new Set(['.historique', '.corbeille']);
async function mirrorList(dir, base = dir, out = [], depth = 0) {
  if (depth > 20 || out.length > 80000) return out;
  let entries;
  try {
    entries = await fs.readdir(dir, { withFileTypes: true });
  } catch (_) {
    return out;
  }
  for (const e of entries) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (!MIRROR_SKIP_DIRS.has(e.name)) await mirrorList(p, base, out, depth + 1);
    } else if (e.isFile() && !/\.(bak|tmp|version|corrompu)$/i.test(e.name)) out.push(path.relative(base, p));
  }
  return out;
}
/** Dossier à copier : le dossier de sauvegarde réel, sauf s'il est déjà la copie de sécurité (ou s'ils s'incluent). */
function mirrorSource() {
  if (storageFallback) return null;
  const src = storageDir();
  const safe = safeDir();
  if (isInside(src, safe) || isInside(safe, src)) return null;
  return src;
}
async function copyKeepTime(from, to) {
  await fs.mkdir(path.dirname(to), { recursive: true });
  await fs.copyFile(from, to);
  const st = await fs.stat(from);
  await fs.utimes(to, st.atime, st.mtime).catch(() => {});
}
const sameFile = (a, b) => a && b && a.size === b.size && Math.abs(a.mtimeMs - b.mtimeMs) < 2500;
let restoredNotice = 0;
/** Dossier de sauvegarde de nouveau disponible : on y reporte les fichiers modifiés dans la copie de sécurité pendant son absence. */
async function restoreFromSafe() {
  const src = mirrorSource();
  const st = readMirrorState();
  if (!src || !st.syncedAt) return 0;
  const safe = safeDir();
  if (!isDir(safe)) return 0;
  let n = 0;
  for (const rel of await mirrorList(safe)) {
    const from = path.join(safe, rel);
    const to = path.join(src, rel);
    try {
      const a = await fs.stat(from);
      if (a.mtimeMs <= st.syncedAt) continue; // pas modifié depuis la dernière synchronisation
      const b = await fs.stat(to).catch(() => null);
      if (sameFile(a, b)) continue;
      if (!b || b.mtimeMs <= st.syncedAt) {
        await copyKeepTime(from, to);
      } else if (isCourseName(rel)) {
        // modifié des deux côtés : on garde les deux versions
        const dir = path.dirname(to);
        const base = path.basename(to, path.extname(to));
        await copyKeepTime(from, await uniquePath(dir, `${base} (version hors connexion)`, path.extname(to)));
      } else continue;
      n++;
    } catch (_) {}
  }
  if (n) restoredNotice += n;
  return n;
}
let mirroring = false;
let mirrorAgain = false;
async function syncToSafe() {
  const src = mirrorSource();
  if (!src || !isDir(src)) return;
  if (mirroring) {
    mirrorAgain = true;
    return;
  }
  mirroring = true;
  try {
    const started = Date.now();
    const st = readMirrorState();
    const safe = safeDir();
    const files = await mirrorList(src);
    const here = new Set(files.map((f) => f.toLowerCase()));
    for (const rel of files) {
      try {
        const a = await fs.stat(path.join(src, rel));
        const to = path.join(safe, rel);
        const b = await fs.stat(to).catch(() => null);
        if (!b || (!sameFile(a, b) && a.mtimeMs > b.mtimeMs)) await copyKeepTime(path.join(src, rel), to);
      } catch (_) {}
    }
    // un cours supprimé du dossier de sauvegarde l'est aussi de la copie (corbeille Windows), mais seulement s'il y avait été copié
    const prev = new Set(st.files.map((f) => f.toLowerCase()));
    for (const f of st.files) {
      if (here.has(f.toLowerCase()) || !isCourseName(f)) continue;
      const stale = path.join(safe, f);
      try {
        if (fss.existsSync(stale) && fss.statSync(stale).mtimeMs <= st.syncedAt) await shell.trashItem(stale);
      } catch (_) {}
    }
    void prev;
    mirrorState = { syncedAt: started, files };
    writeMirrorState();
  } catch (e) {
    console.warn('[copie de sécurité]', e && e.message);
  } finally {
    mirroring = false;
    if (mirrorAgain) {
      mirrorAgain = false;
      scheduleMirror(500);
    }
  }
}
let mirrorTimer = null;
function scheduleMirror(delay = 1500) {
  clearTimeout(mirrorTimer);
  mirrorTimer = setTimeout(() => syncToSafe().catch(() => {}), delay);
}
const preparedDirs = new Set();
let wasFallback = null;
async function prepareStorage() {
  const dir = storageDir();
  const fb = storageFallback;
  for (const d of [dir, safeDir()]) {
    if (preparedDirs.has(d.toLowerCase())) continue;
    preparedDirs.add(d.toLowerCase());
    await convertLegacyExt(d).catch((e) => console.warn('[skdt]', e && e.message));
  }
  if (!fb && wasFallback !== false) await restoreFromSafe().catch((e) => console.warn('[copie de sécurité]', e && e.message));
  wasFallback = fb;
  if (!fb) scheduleMirror(1000);
}
// toute opération qui modifie les cours déclenche (après un court délai) la mise à jour de la copie de sécurité
const MIRROR_CHANNELS = new Set(['lib:createFolder', 'lib:createChapter', 'lib:rename', 'lib:move', 'lib:setOrder', 'lib:trash', 'lib:setMeta', 'lib:deleteClasseur', 'lib:createClasseur', 'file:write', 'file:restore', 'tpl:save', 'tpl:delete', 'storage:set']);
{
  const baseHandle = ipcMain.handle.bind(ipcMain);
  ipcMain.handle = (channel, fn) =>
    baseHandle(channel, MIRROR_CHANNELS.has(channel) ? async (...a) => { const r = await fn(...a); reachCache.at = 0; scheduleMirror(); return r; } : fn);
}

ipcMain.handle('app:status', async () => {
  const r = await fetch('https://web.skript-apps.workers.dev/api/app/status/skript-draft');
  if (!r.ok) throw new Error(`Statut ${r.status}`);
  return r.json();
});

ipcMain.handle('lib:list', () => listLibrary());

ipcMain.handle('lib:createFolder', async (_e, parentPath, name) => {
  await ensureRoot();
  const parent = parentPath || ROOT();
  if (parent !== ROOT() && !inRoot(parent)) throw new Error('Chemin invalide');
  const p = await uniquePath(parent, safeName(name) || 'Nouveau dossier');
  await fs.mkdir(p);
  return p;
});

ipcMain.handle('lib:createChapter', async (_e, parentPath, name, content) => {
  const parent = parentPath || ROOT();
  if (parent !== ROOT() && !inRoot(parent)) throw new Error('Chemin invalide');
  const n = safeName(name) || 'Nouveau chapitre';
  const p = await uniquePath(parent, n, EXT);
  const data = content || emptyDoc(path.basename(p, EXT));
  await writeAtomic(p, JSON.stringify(data));
  return p;
});

ipcMain.handle('lib:rename', async (_e, oldPath, newName) => {
  const n = safeName(newName);
  if (!n) throw new Error('Nom vide');
  const fext = courseExt(oldPath);
  const isFile = !!fext;
  const dir = path.dirname(oldPath);
  const target = path.join(dir, n + (isFile ? EXT : ''));
  if (target === oldPath) return oldPath;
  if (fss.existsSync(target)) throw new Error('Ce nom existe déjà');
  if (!inRoot(oldPath)) throw new Error('Chemin invalide');
  await fs.rename(oldPath, target);
  if (isFile) await moveSidecars(oldPath, target);
  return target;
});

ipcMain.handle('lib:move', async (_e, src, destDir) => {
  if (!inRoot(src)) throw new Error('Chemin invalide');
  const dest = destDir || ROOT();
  if (dest !== ROOT() && !inRoot(dest)) throw new Error('Destination invalide');
  const rel = path.relative(src, dest);
  if (rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel))) throw new Error('Impossible de déplacer un dossier dans lui-même');
  if (path.dirname(src) === dest) return src;
  const fext = courseExt(src);
  const isFile = !!fext;
  const base = path.basename(src, isFile ? fext : '');
  const target = await uniquePath(dest, base, isFile ? EXT : '');
  await fs.rename(src, target);
  if (isFile) await moveSidecars(src, target);
  return target;
});

ipcMain.handle('lib:setOrder', async (_e, dir, names) => {
  const d = dir || ROOT();
  if (d !== ROOT() && !inRoot(d)) throw new Error('Chemin invalide');
  await writeAtomic(path.join(d, ORDER_FILE), JSON.stringify({ order: names.map(String) }));
  return true;
});

ipcMain.handle('lib:trash', async (_e, p) => {
  if (!inRoot(p)) throw new Error('Chemin invalide');
  const how = await trashPath(p);
  if (isCourseName(p)) {
    await fs.rm(p + '.bak', { force: true }).catch(() => {});
    await fs.rm(p + '.tmp', { force: true }).catch(() => {});
  }
  return how; 
});

ipcMain.handle('lib:reveal', (_e, p) => shell.showItemInFolder(p || ROOT()));
ipcMain.handle('lib:openRoot', () => shell.openPath(ROOT()));

const newId = () => Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-3);
ipcMain.handle('lib:setActive', async (_e, id) => {
  const l = readLib();
  if (!l.classeurs.some((c) => c.id === id)) throw new Error('Classeur introuvable');
  l.active = id;
  writeLib();
  await ensureRoot();
  return true;
});
ipcMain.handle('lib:createClasseur', async (_e, name, color) => {
  const l = readLib();
  const n = safeName(name) || 'Nouveau classeur';
  const id = newId();
  const rel = path.join('.classeurs', `${n}-${id}`);
  l.classeurs.push({ id, name: n, color: /^#[0-9a-f]{6}$/i.test(color || '') ? color : '#2f5bea', rel });
  l.active = id;
  writeLib();
  await fs.mkdir(classeurDir(activeClasseur()), { recursive: true });
  return id;
});
ipcMain.handle('lib:updateClasseur', (_e, id, patch) => {
  const l = readLib();
  const c = l.classeurs.find((x) => x.id === id);
  if (!c) throw new Error('Classeur introuvable');
  if (patch && patch.name != null) c.name = safeName(patch.name) || c.name;
  if (patch && /^#[0-9a-f]{6}$/i.test(patch.color || '')) c.color = patch.color;
  writeLib();
  return true;
});
ipcMain.handle('lib:deleteClasseur', async (_e, id) => {
  const l = readLib();
  const c = l.classeurs.find((x) => x.id === id);
  if (!c || c.id === 'main') throw new Error('Le classeur principal ne peut pas être supprimé');
  const dir = classeurDir(c);
  if (fss.existsSync(dir)) await trashPath(dir);
  l.classeurs = l.classeurs.filter((x) => x.id !== id);
  if (l.active === id) l.active = 'main';
  writeLib();
  return true;
});

function isInside(child, parent) {
  const rel = path.relative(parent, child);
  return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
}
ipcMain.handle('storage:info', () => storageInfo());


function safeStorageTarget(dir) {
  const d = path.resolve(String(dir));
  if (!isUnsafeStorage(d)) return { dir: d, adjusted: false };
  const sub = path.join(d, 'Skript Draft');
  return { dir: sub, adjusted: true, picked: d };
}
ipcMain.handle('storage:choose', async () => {
  const r = await dialog.showOpenDialog(win, { title: 'Choisir le dossier où enregistrer les cours', defaultPath: storageDir(), properties: ['openDirectory', 'createDirectory'] });
  if (r.canceled || !r.filePaths[0]) return null;
  return safeStorageTarget(r.filePaths[0]);
});
ipcMain.handle('storage:set', async (_e, dir, copy) => {
  const from = storageDir();
  const l = readLib();
  const to = dir ? safeStorageTarget(dir).dir : null;
  if (to && isUnsafeStorage(to)) throw new Error('Ce dossier est trop large : choisis un sous-dossier dédié, par exemple « Cours ».');
  const target = to || defaultStorageDir();
  if (target === from) return storageInfo();
  if (isInside(target, from) || isInside(from, target)) throw new Error('Le nouveau dossier ne peut pas être dans l\'ancien (ni l\'inverse).');
  try {
    await fs.mkdir(target, { recursive: true });
    await fs.access(target, fss.constants.W_OK);
  } catch (_) {
    throw new Error('Impossible d\'écrire dans ce dossier.');
  }
  if (copy && fss.existsSync(from)) {
    
    const st = await copyTree(from, target, { skipExisting: true });
    if (st.skipped) console.warn(`storage:set : ${st.skipped} élément(s) illisible(s) ignoré(s)`);
  }
  l.storageDir = to;
  writeLib();
  await ensureRoot();
  return storageInfo();
});



function migrationStatus() {
  const l = readLib();
  if (l.migration130) return { needed: false };
  if (customStorage()) return { needed: false }; 
  const docs = app.getPath('documents');
  if (!isInside(defaultStorageDir(), docs)) return { needed: false }; 
  const scan = legacyScan();
  const hasLegacy = scan.some((c) => c.name !== 'Skript Draft' && c.files > 0);
  if (!hasLegacy) {
    l.migration130 = 'none';
    writeLib();
    return { needed: false };
  }
  const pick = (c) => ({ name: c.name, dir: c.dir, courses: c.courses, files: c.files, newest: c.newest });
  return {
    needed: true,
    dirs: scan.map(pick),
    recommended: pick(scan[0]),
    target: path.join(docs, 'Skript Draft'),
    backup: path.join(os.homedir(), 'Skript-old (sauvegarde)'),
  };
}
ipcMain.handle('migration:status', () => migrationStatus());
ipcMain.handle('migration:keep', () => {
  const st = migrationStatus();
  if (!st.needed) return storageInfo();
  const l = readLib();
  l.storageDir = storageDir(); 
  l.migration130 = 'kept';
  writeLib();
  defaultDirCache = null;
  return storageInfo();
});
let migrating = false;
ipcMain.handle('migration:run', async () => {
  if (migrating) throw new Error('Une migration est déjà en cours.');
  migrating = true;
  try {
    const st = migrationStatus();
    if (!st.needed) return { ok: true, skipped: true, storage: storageInfo() };
    const docs = app.getPath('documents');
    const cands = legacyScan();
    const winner = cands[0];
    const target = path.join(docs, 'Skript Draft');
    const warnings = [];
    const same = (a, b) => a.files === b.files && a.bytes === b.bytes;

    
    const backupRoot = await uniquePath(os.homedir(), 'Skript-old (sauvegarde)');
    for (const c of cands) {
      const dest = path.join(backupRoot, c.name);
      await copyTree(c.dir, dest);
      if (!same(treeInfo(c.dir), treeInfo(dest))) throw new Error(`La sauvegarde de « ${c.name} » est incomplète : rien n'a été modifié.`);
    }

    
    if (winner.dir !== target) {
      if (isDir(target)) await rmTree(target); 
      await copyTree(winner.dir, target);
      if (!same(treeInfo(winner.dir), treeInfo(target))) {
        await rmTree(target).catch(() => {});
        throw new Error('La copie vers « Skript Draft » est incomplète : tes dossiers d\'origine sont intacts.');
      }
    }

    
    let renamed = true;
    if (winner.dir !== target) {
      try {
        await fs.rename(winner.dir, await uniquePath(docs, 'Skript-old'));
      } catch (e) {
        renamed = false;
        warnings.push(`Impossible de renommer « ${winner.name} » en « Skript-old » (${e.code || e.message}) : il reste en place, ta sauvegarde est dans ${backupRoot}.`);
      }
    }
    for (const c of cands) {
      if (c === winner || c.dir === target) continue;
      try {
        await rmTree(c.dir);
      } catch (e) {
        warnings.push(`Impossible de supprimer « ${c.name} » (${e.code || e.message}) : il est sauvegardé dans ${backupRoot}.`);
      }
    }

    const l = readLib();
    l.storageDir = renamed ? null : target; 
    l.migration130 = 'done';
    writeLib();
    defaultDirCache = null;
    await ensureRoot();
    setTimeout(consolidateLegacyData, 8000);
    return { ok: true, from: winner.dir, to: target, backup: backupRoot, warnings, storage: storageInfo() };
  } finally {
    migrating = false;
  }
});
ipcMain.handle('storage:open', () => shell.openPath(storageDir()));




const IMPORT_EXT = { '.md': 'md', '.markdown': 'md', '.txt': 'txt', '.docx': 'docx', '.pdf': 'pdf' };
const IMPORT_MAX_FILES = 3000;
const IMPORT_MAX_DEPTH = 16;
const IMPORT_MAX_BYTES = 60 * 1024 * 1024;
const IMPORT_SKIP_DIRS = new Set(['node_modules']);
let importRoot = null;

async function scanImportDir(dir, rel, depth, out) {
  let entries;
  try {
    entries = await fs.readdir(dir, { withFileTypes: true });
  } catch (_) {
    out.unreadable++;
    return;
  }
  const collator = new Intl.Collator('fr', { numeric: true, sensitivity: 'base' });
  entries.sort((a, b) => collator.compare(a.name, b.name));
  const folders = [];
  const files = [];
  for (const e of entries) {
    if (e.name.startsWith('.')) continue; 
    if (e.isDirectory()) {
      if (!IMPORT_SKIP_DIRS.has(e.name)) folders.push(e);
    } else if (e.isFile()) files.push(e);
  }
  for (const e of files) {
    const kind = IMPORT_EXT[path.extname(e.name).toLowerCase()];
    if (!kind) {
      out.skipped++;
      continue;
    }
    if (out.fileCount >= IMPORT_MAX_FILES) {
      out.truncated = true;
      continue;
    }
    const full = path.join(dir, e.name);
    let size = 0;
    try {
      size = (await fs.stat(full)).size;
    } catch (_) {}
    if (size > IMPORT_MAX_BYTES) {
      out.tooBig.push(e.name);
      continue;
    }
    out.fileCount++;
    out.entries.push({ type: 'file', kind, name: path.basename(e.name, path.extname(e.name)), fileName: e.name, path: full, parent: rel });
  }
  for (const e of folders) {
    if (depth + 1 > IMPORT_MAX_DEPTH) {
      out.truncated = true;
      continue;
    }
    const childRel = rel ? `${rel}/${e.name}` : e.name;
    out.entries.push({ type: 'folder', name: e.name, rel: childRel, parent: rel });
    await scanImportDir(path.join(dir, e.name), childRel, depth + 1, out);
  }
}

ipcMain.handle('import:pickFolder', async () => {
  const r = await dialog.showOpenDialog(win, { title: 'Choisir le dossier à importer comme classeur', properties: ['openDirectory'] });
  if (r.canceled || !r.filePaths[0]) return null;
  const root = path.resolve(r.filePaths[0]);
  const out = { entries: [], fileCount: 0, skipped: 0, tooBig: [], unreadable: 0, truncated: false };
  await scanImportDir(root, '', 0, out);
  importRoot = root;
  const base = path.basename(root);
  return { root, name: base || root.replace(/[\\/:]+/g, '') || 'Classeur importé', entries: out.entries, skipped: out.skipped, tooBig: out.tooBig, unreadable: out.unreadable, truncated: out.truncated };
});

ipcMain.handle('import:readFile', async (_e, p) => {
  if (!importRoot) throw new Error('Aucun dossier à importer n\'est sélectionné');
  const resolved = path.resolve(String(p || ''));
  const [realFile, realRoot] = await Promise.all([fs.realpath(resolved), fs.realpath(importRoot)]);
  if (realFile === realRoot || !isInside(realFile, realRoot)) throw new Error('Accès au fichier refusé');
  if (!IMPORT_EXT[path.extname(realFile).toLowerCase()]) throw new Error('Type de fichier non pris en charge');
  const st = await fs.stat(realFile);
  if (st.size > IMPORT_MAX_BYTES) throw new Error('Fichier trop volumineux (plus de 60 Mo)');
  return readImportable(resolved);
});
ipcMain.handle('import:end', () => {
  importRoot = null;
  return true;
});

ipcMain.handle('lib:setMeta', async (_e, dirPath, patch) => {
  if (!inRoot(dirPath)) throw new Error('Chemin invalide');
  const cur = await readFolderMeta(dirPath);
  const next = { ...cur, ...(patch || {}) };
  for (const k of Object.keys(next)) if (next[k] === null || next[k] === undefined) delete next[k];
  await writeAtomic(path.join(dirPath, FOLDER_META), JSON.stringify(next));
  return next;
});

// Pendant que le dossier de sauvegarde est absent, un ancien chemin (ex. clé USB) est redirigé vers la copie de sécurité.
function remapMissing(p) {
  try {
    if (!storageFallback) return p;
    const c = customStorage();
    const r = path.resolve(String(p || ''));
    if (c && isInside(r, path.resolve(c))) return path.join(safeDir(), path.relative(path.resolve(c), r));
  } catch (_) {}
  return p;
}
function assertAllowedCahier(p) {
  const resolved = path.resolve(String(remapMissing(p) || ''));
  if (!isCourseName(resolved)) throw new Error('Extension non autorisée');
  if (!inRoot(resolved) && !allowedExternalFiles.has(resolved)) {
    throw new Error('Accès au fichier refusé');
  }
  return resolved;
}

ipcMain.handle('file:read', async (_e, p) => {
  const target = assertAllowedCahier(p);
  const raw = await fs.readFile(target, 'utf8');
  try {
    return JSON.parse(raw);
  } catch (e) {
    const err = new Error('CORRUPT');
    err.code = 'CORRUPT';
    throw err;
  }
});

ipcMain.handle('file:write', async (_e, p, data) => {
  const target = assertAllowedCahier(p);
  await rollingBackup(target);
  await writeAtomic(target, JSON.stringify(data));
  return true;
});

ipcMain.handle('file:backups', async (_e, p) => {
  const target = assertAllowedCahier(p);
  const dir = path.dirname(target);
  const base = path.basename(target);
  const out = [];
  let names = [];
  try {
    names = await fs.readdir(dir);
  } catch (_) {}
  for (const n of names) {
    if (n === base) continue;
    if (!(n.startsWith(base + '.') && /\.(tmp|bak)$/.test(n))) continue;
    const f = path.join(dir, n);
    try {
      const st = await fs.stat(f);
      const j = JSON.parse(await fs.readFile(f, 'utf8'));
      if (j && j.doc && j.doc.type === 'doc') out.push({ path: f, name: n, mtime: st.mtimeMs, size: st.size });
    } catch (_) {}
  }
  try {
    const hdir = path.join(dir, '.historique');
    for (const n of await fs.readdir(hdir)) {
      if (!(n.startsWith(base + '.') && n.endsWith('.version'))) continue;
      const f = path.join(hdir, n);
      try {
        const st = await fs.stat(f);
        const j = JSON.parse(await fs.readFile(f, 'utf8'));
        if (j && j.doc && j.doc.type === 'doc') out.push({ path: f, name: n, mtime: st.mtimeMs, size: st.size, version: true });
      } catch (_) {}
    }
  } catch (_) {}
  return out.sort((a, b) => b.mtime - a.mtime);
});

ipcMain.handle('file:restore', async (_e, p, backup) => {
  const target = assertAllowedCahier(p);
  const resolvedBackup = path.resolve(String(remapMissing(backup) || ''));
  const okDir = path.dirname(resolvedBackup) === path.dirname(target) || path.dirname(resolvedBackup) === path.join(path.dirname(target), '.historique');
  if (!okDir || !path.basename(resolvedBackup).startsWith(path.basename(target) + '.')) {
    throw new Error('Copie invalide');
  }
  const keep = await uniquePath(path.dirname(target), path.basename(target, EXT) + ' (corrompu)', '.corrompu');
  await fs.copyFile(target, keep).catch(() => {});
  await fs.copyFile(resolvedBackup, target);
  return true;
});

// ───────────── Polices personnalisées ─────────────
// Polices installées sous Windows (registre) et fichiers de police (.ttf, .otf, .woff, .woff2) copiés dans « %APPDATA%\Skript Draft\fonts ».
const FONT_DIR = () => path.join(app.getPath('userData'), 'fonts');
const FONT_EXT = new Set(['.ttf', '.otf', '.woff', '.woff2']);
const regQuery = (key) =>
  new Promise((resolve) => {
    require('child_process').execFile('reg', ['query', key], { windowsHide: true, maxBuffer: 16 * 1024 * 1024, encoding: 'utf8' }, (err, out) => resolve(err ? '' : out));
  });
ipcMain.handle('fonts:listSystem', async () => {
  if (process.platform !== 'win32') return [];
  const out = new Set();
  for (const key of ['HKLM\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Fonts', 'HKCU\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Fonts']) {
    const txt = await regQuery(key);
    for (const line of txt.split(/\r?\n/)) {
      const m = /^\s+(.+?)\s+REG_SZ\s+/.exec(line);
      if (!m) continue;
      const name = m[1].replace(/\s*\((TrueType|OpenType|All res)\)\s*$/i, '').trim();
      for (const part of name.split(' & ')) if (part.trim()) out.add(part.trim());
    }
  }
  if (!out.size) {
    try {
      for (const n of await fs.readdir(path.join(process.env.WINDIR || 'C:\\Windows', 'Fonts'))) if (FONT_EXT.has(path.extname(n).toLowerCase())) out.add(path.basename(n, path.extname(n)));
    } catch (_) {}
  }
  return [...out];
});
ipcMain.handle('fonts:pickFile', async () => {
  const r = await dialog.showOpenDialog(win, {
    title: 'Choisir un fichier de police',
    defaultPath: path.join(process.env.WINDIR || 'C:\\Windows', 'Fonts'),
    filters: [{ name: 'Polices (.ttf, .otf, .woff, .woff2)', extensions: ['ttf', 'otf', 'woff', 'woff2'] }],
    properties: ['openFile'],
  });
  if (r.canceled || !r.filePaths[0]) return null;
  const src = r.filePaths[0];
  const ext = path.extname(src).toLowerCase();
  if (!FONT_EXT.has(ext)) throw new Error('Format de police non pris en charge');
  const st = await fs.stat(src);
  if (st.size > 30 * 1024 * 1024) throw new Error('Fichier de police trop volumineux (30 Mo maximum)');
  await fs.mkdir(FONT_DIR(), { recursive: true });
  const name = path.basename(src, ext);
  const file = `${Date.now().toString(36)}-${safeName(name).replace(/\s+/g, '_') || 'police'}${ext}`;
  await fs.copyFile(src, path.join(FONT_DIR(), file));
  const buf = await fs.readFile(path.join(FONT_DIR(), file));
  return { file, name, data: buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) };
});
ipcMain.handle('fonts:readFile', async (_e, file) => {
  const f = path.basename(String(file || ''));
  if (!FONT_EXT.has(path.extname(f).toLowerCase())) throw new Error('Police invalide');
  const buf = await fs.readFile(path.join(FONT_DIR(), f));
  return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
});
ipcMain.handle('fonts:removeFile', async (_e, file) => {
  const f = path.basename(String(file || ''));
  if (!FONT_EXT.has(path.extname(f).toLowerCase())) return false;
  await fs.rm(path.join(FONT_DIR(), f), { force: true }).catch(() => {});
  return true;
});

ipcMain.handle('settings:pickBackgroundImage', async () => {
  const r = await dialog.showOpenDialog(win, {
    title: 'Choisir une image de fond',
    properties: ['openFile'],
    filters: [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp'] }],
  });
  return r.canceled || !r.filePaths[0] ? null : pathToFileURL(r.filePaths[0]).href;
});

ipcMain.handle('file:openDialog', async () => {
  const r = await dialog.showOpenDialog(win, {
    title: 'Ouvrir ou importer un document',
    filters: [
      { name: 'Documents compatibles', extensions: ['skdt', 'cahier', 'docx', 'pdf', 'txt', 'md', 'markdown'] },
      { name: 'Cours Skript Draft', extensions: ['skdt', 'cahier'] },
      { name: 'Word', extensions: ['docx'] },
      { name: 'PDF', extensions: ['pdf'] },
      { name: 'Texte', extensions: ['txt'] },
      { name: 'Markdown', extensions: ['md', 'markdown'] },
    ],
    properties: ['openFile', 'multiSelections'],
  });
  if (r.canceled || !r.filePaths.length) return null;
  const out = [];
  for (const p of r.filePaths) {
    if (isCourseName(p)) allowedExternalFiles.add(path.resolve(p));
    out.push(await readImportable(p));
  }
  return out;
});

ipcMain.handle('file:readImportable', (_e, p) => {
  if (p && isCourseName(p)) allowedExternalFiles.add(path.resolve(p));
  return readImportable(p);
});

async function readImportable(p) {
  const ext = path.extname(p).toLowerCase();
  const name = path.basename(p, ext);
  if (ext === '.docx' || ext === '.pdf') {
    const buf = await fs.readFile(p);
    return { path: p, kind: ext.slice(1), name, data: buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) };
  }
  const text = await fs.readFile(p, 'utf8');
  if (ext === '.cahier' || ext === '.skdt') {
    try {
      return { path: p, kind: 'cahier', name, data: JSON.parse(text) };
    } catch (_) {
      return { path: p, kind: 'cahier', name, data: null, corrupt: true };
    }
  }
  return { path: p, kind: ext === '.txt' ? 'txt' : 'md', name, data: text };
}

ipcMain.handle('file:saveDialog', async (_e, { defaultName, ext, label, data }) => {
  const r = await dialog.showSaveDialog(win, {
    title: 'Enregistrer',
    defaultPath: path.join(app.getPath('documents'), `${safeName(defaultName) || 'cours'}.${ext}`),
    filters: [{ name: label, extensions: [ext] }],
  });
  if (r.canceled || !r.filePath) return null;
  if (typeof data === 'string') await fs.writeFile(r.filePath, data, 'utf8');
  else await fs.writeFile(r.filePath, Buffer.from(data));
  return r.filePath;
});

ipcMain.handle('file:exportPdf', async (_e, defaultName) => {
  const r = await dialog.showSaveDialog(win, {
    title: 'Exporter en PDF',
    defaultPath: path.join(app.getPath('documents'), `${safeName(defaultName) || 'cours'}.pdf`),
    filters: [{ name: 'PDF', extensions: ['pdf'] }],
  });
  if (r.canceled || !r.filePath) return null;
  const pdf = await win.webContents.printToPDF({
    printBackground: true,
    preferCSSPageSize: true,
    margins: { marginType: 'none' },
  });
  await fs.writeFile(r.filePath, pdf);
  shell.openPath(r.filePath);
  return r.filePath;
});

ipcMain.handle('file:print', (_e, size) =>
  new Promise((resolve) => {
    const opts = { printBackground: true, margins: { marginType: 'none' } };
    if (size && size.w && size.h) opts.pageSize = { width: Math.round(size.w * 1000), height: Math.round(size.h * 1000) };
    win.webContents.print(opts, (ok) => resolve(ok));
  })
);

ipcMain.handle('file:backup', async (_e, p, tag) => {
  const target = assertAllowedCahier(p);
  const b = `${target}.${safeName(tag) || 'old'}.bak`;
  if (!fss.existsSync(b)) await fs.copyFile(target, b);
  return b;
});

// ───────────── Détection de dossier synchronisé (cloud / réseau) ─────────────
ipcMain.handle('storage:syncInfo', () => {
  const dir = ROOT();
  const low = dir.toLowerCase().replace(/\\/g, '/');
  const rules = [
    [/\/onedrive[^/]*\//, 'OneDrive'], [/\/google drive\/|\/googledrive\/|\/mon drive\/|\/my drive\//, 'Google Drive'],
    [/\/dropbox[^/]*\//, 'Dropbox'], [/\/nextcloud[^/]*\//, 'Nextcloud'], [/\/icloud[^/]*\//, 'iCloud'], [/\/mega[^/]*\//, 'MEGA'], [/\/pcloud[^/]*\//, 'pCloud'],
  ];
  let provider = '';
  for (const [re, name] of rules) if (re.test(low + '/')) provider = name;
  const network = /^\/\/[^/]/.test(low) || (process.platform === 'win32' && /^\\\\/.test(dir));
  return { dir, provider, network, synced: !!provider || network };
});

// ───────────── Modèles de documents personnalisés (.modeles) ─────────────
const TPL_DIR = () => path.join(storageDir(), '.modeles');
const tplFile = (name) => path.join(TPL_DIR(), `${safeName(name) || 'modele'}${EXT}`);
ipcMain.handle('tpl:list', async () => {
  try {
    const names = (await fs.readdir(TPL_DIR())).filter((n) => n.endsWith(EXT));
    const out = [];
    for (const n of names) {
      const st = await fs.stat(path.join(TPL_DIR(), n)).catch(() => null);
      out.push({ name: n.slice(0, -EXT.length), mtime: st ? st.mtimeMs : 0 });
    }
    return out.sort((a, b) => b.mtime - a.mtime);
  } catch (_) {
    return [];
  }
});
ipcMain.handle('tpl:read', async (_e, name) => JSON.parse(await fs.readFile(tplFile(name), 'utf8')));
ipcMain.handle('tpl:save', async (_e, name, data) => {
  await fs.mkdir(TPL_DIR(), { recursive: true });
  await writeAtomic(tplFile(name), JSON.stringify(data));
  return true;
});
ipcMain.handle('tpl:delete', async (_e, name) => {
  await fs.unlink(tplFile(name)).catch(() => {});
  return true;
});

// ───────────── Capture d'écran rapide (zone) ─────────────
ipcMain.handle('capture:region', async (_e, { hideApp = true } = {}) => {
  if (!win) return null;
  const display = screen.getDisplayMatching(win.getBounds());
  const wasVisible = win.isVisible() && !win.isMinimized();
  const wasMax = win.isMaximized();
  if (hideApp && wasVisible) {
    win.minimize();
    await new Promise((r) => setTimeout(r, 450));
  }
  let shot;
  try {
    const sf = display.scaleFactor || 1;
    const sources = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: Math.round(display.size.width * sf), height: Math.round(display.size.height * sf) } });
    const src = sources.find((s) => String(s.display_id) === String(display.id)) || sources[0];
    if (!src || src.thumbnail.isEmpty()) throw new Error('Capture impossible');
    shot = src.thumbnail;
  } catch (err) {
    if (hideApp && wasVisible) { win.restore(); if (wasMax) win.maximize(); }
    throw err;
  }
  const overlay = new BrowserWindow({
    x: display.bounds.x, y: display.bounds.y, width: display.bounds.width, height: display.bounds.height,
    frame: false, resizable: false, movable: false, skipTaskbar: true, alwaysOnTop: true, show: false, fullscreenable: false, hasShadow: false, backgroundColor: '#000000',
    webPreferences: { preload: path.join(__dirname, 'capture-preload.cjs'), contextIsolation: true, nodeIntegration: false },
  });
  overlay.setAlwaysOnTop(true, 'screen-saver');
  const rect = await new Promise((resolve) => {
    let done = false;
    const finish = (v) => { if (done) return; done = true; ipcMain.removeListener('capture:done', onDone); if (!overlay.isDestroyed()) overlay.destroy(); resolve(v); };
    const onDone = (ev, r) => { if (ev.sender === overlay.webContents) finish(r); };
    ipcMain.on('capture:done', onDone);
    overlay.on('closed', () => finish(null));
    overlay.loadFile(path.join(__dirname, 'capture.html'));
    overlay.webContents.once('did-finish-load', () => {
      overlay.webContents.send('capture:image', { dataUrl: shot.toDataURL(), width: display.bounds.width, height: display.bounds.height });
      overlay.show();
      overlay.focus();
    });
  });
  if (hideApp && wasVisible) { win.restore(); if (wasMax) win.maximize(); }
  win.show();
  win.focus();
  if (!rect || rect.w < 4 || rect.h < 4) return null;
  const ks = shot.getSize().width / display.bounds.width;
  const crop = shot.crop({ x: Math.max(0, Math.round(rect.x * ks)), y: Math.max(0, Math.round(rect.y * ks)), width: Math.max(1, Math.round(rect.w * ks)), height: Math.max(1, Math.round(rect.h * ks)) });
  return crop.toDataURL();
});

ipcMain.handle('settings:get'
, () => readSettings());
ipcMain.handle('settings:set', (_e, obj) => {
  writeSettings(obj || {});
  return true;
});
ipcMain.handle('app:info', () => ({ version: app.getVersion(), electron: process.versions.electron, platform: `${process.platform} ${process.arch}`, root: ROOT(), userData: app.getPath('userData'), portable: !!process.env.PORTABLE_EXECUTABLE_DIR, packaged: app.isPackaged, exeDir: exeDir() }));
ipcMain.handle('app:openSettingsFolder', () => shell.openPath(app.getPath('userData')));
ipcMain.handle('app:openExternal', (_e, raw) => {
  try {
    const u = new URL(String(raw || ''));
    if (['https:', 'http:', 'mailto:'].includes(u.protocol)) return shell.openExternal(u.href);
  } catch (_) {}
});
ipcMain.handle('window:apply', (_e, o) => {
  if (!win) return;
  if (o.maximize) win.maximize();
  else {
    if (win.isMaximized()) win.unmaximize();
    if (o.width && o.height) win.setSize(Math.round(o.width), Math.round(o.height));
  }
});
const SPELL = { fr: ['fr'], en: ['en-US'], es: ['es'], both: ['fr', 'en-US'] };
let autoSpellLang = null; // langue détectée dans le texte (mode « Automatique »)
function applySpellLanguages() {
  try {
    const st = readSettings();
    const ui = ['fr', 'en', 'es'].includes(st.language) ? st.language : 'fr';
    let key;
    if (st.spellLang === 'auto') key = autoSpellLang && SPELL[autoSpellLang] ? autoSpellLang : ui;
    else key = st.spellLang && SPELL[st.spellLang] ? st.spellLang : ui;
    if (win) win.webContents.session.setSpellCheckerLanguages(SPELL[key]);
  } catch (_) {}
}
// Dictionnaires Hunspell (paquets npm dictionary-*) pour le correcteur du volet de correction.
const dictCache = new Map();
ipcMain.handle('spell:dict', async (_e, lang) => {
  const pkg = { fr: 'dictionary-fr', en: 'dictionary-en', es: 'dictionary-es' }[lang];
  if (!pkg) return null;
  if (dictCache.has(lang)) return dictCache.get(lang);
  try {
    const mod = await import(pkg);
    let d = mod.default !== undefined ? mod.default : mod;
    if (typeof d === 'function') d = await new Promise((res, rej) => d((err, dict) => (err ? rej(err) : res(dict))));
    d = await d;
    const dec = (b) => (typeof b === 'string' ? b : Buffer.from(b).toString('utf8'));
    const out = { aff: dec(d.aff), dic: dec(d.dic) };
    dictCache.set(lang, out);
    return out;
  } catch (err) {
    console.warn('[correcteur] dictionnaire indisponible', lang, err.message || err);
    return null;
  }
});
ipcMain.handle('spell:autoLang', (_e, lang) => {
  const next = ['fr', 'en', 'es'].includes(lang) ? lang : null;
  if (next === autoSpellLang) return false;
  autoSpellLang = next;
  applySpellLanguages();
  return true;
});
ipcMain.handle('app:languageChanged', () => {
  applySpellLanguages();
  buildMenu();
  return true;
});
ipcMain.handle('edit:exec', (_e, cmd) => {
  const wc = win && win.webContents;
  if (!wc) return;
  const map = { cut: 'cut', copy: 'copy', paste: 'paste', pasteAndMatchStyle: 'pasteAndMatchStyle', selectAll: 'selectAll', undo: 'undo', redo: 'redo' };
  if (map[cmd]) wc[map[cmd]]();
});
ipcMain.handle('edit:replaceMisspelling', (_e, word) => win && win.webContents.replaceMisspelling(String(word || '')));
ipcMain.handle('edit:addWord', (_e, word) => win && win.webContents.session.addWordToSpellCheckerDictionary(String(word || '')));
ipcMain.handle('window:fullscreen', () => win && win.setFullScreen(!win.isFullScreen()));

const GROQ = 'https://api.groq.com/openai/v1';
ipcMain.handle('ai:hasKey', () => !!readKey());
ipcMain.handle('ai:setKey', (_e, key) => {
  writeKey(String(key || '').trim());
  return true;
});
async function groqFetch(url, opts) {
  const key = readKey();
  if (!key) throw new Error('Aucune clé API enregistrée (Paramètres > IA).');
  let res;
  try {
    res = await fetch(url, { ...opts, signal: AbortSignal.timeout(90000), headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' } });
  } catch (e) {
    if (e && e.name === 'TimeoutError') throw new Error('Groq met trop de temps à répondre : réessaie.');
    throw new Error('Impossible de joindre Groq : vérifie ta connexion internet.');
  }
  if (!res.ok) {
    let msg = '';
    try {
      msg = (await res.json()).error?.message || '';
    } catch (_) {}
    if (res.status === 401) throw new Error('Clé API refusée par Groq : vérifie-la dans Paramètres > IA.');
    if (res.status === 429) throw new Error('Limite gratuite atteinte : attends un moment puis réessaie.');
    throw new Error(`Erreur Groq (${res.status}) ${msg}`.trim());
  }
  return res.json();
}
ipcMain.handle('ai:chat', async (_e, { messages, model, temperature, tools }) => {
  const body = { model: model || 'llama-3.3-70b-versatile', messages, temperature: typeof temperature === 'number' ? temperature : 0.4, max_tokens: 4096 };
  if (Array.isArray(tools) && tools.length) {
    body.tools = tools;
    body.tool_choice = 'auto';
  }
  const data = await groqFetch(`${GROQ}/chat/completions`, { method: 'POST', body: JSON.stringify(body) });
  const msg = data.choices?.[0]?.message || {};
  return { text: msg.content || '', toolCalls: msg.tool_calls || [], usage: data.usage || null };
});
ipcMain.handle('ai:models', async () => {
  const data = await groqFetch(`${GROQ}/models`, { method: 'GET' });
  return (data.data || []).map((m) => m.id).filter((id) => !/whisper|guard|tts|playai|orpheus|embed/i.test(id)).sort();
});

ipcMain.handle('app:pendingOpen', () => {
  const p = pendingOpenPath;
  pendingOpenPath = null;
  return p;
});

function sendMenu(cmd) {
  if (win) win.webContents.send('menu', cmd);
}

const MENU_EN = {
  'Fichier': 'File', 'Nouveau chapitre': 'New chapter', 'Ouvrir…': 'Open…', 'Enregistrer': 'Save', 'Enregistrer une copie (.skdt)…': 'Save a copy (.skdt)…',
  'Exporter en PDF…': 'Export as PDF…', 'Exporter en Word (.docx)…': 'Export as Word (.docx)…', 'Exporter en Markdown (.md)…': 'Export as Markdown (.md)…', 'Exporter en texte (.txt)…': 'Export as text (.txt)…',
  'Imprimer…': 'Print…', 'Quitter': 'Quit', 'Édition': 'Edit', 'Couper': 'Cut', 'Copier': 'Copy', 'Coller': 'Paste', 'Coller sans mise en forme': 'Paste without formatting', 'Tout sélectionner': 'Select all',
  'Affichage': 'View', 'Zoom avant': 'Zoom in', 'Zoom arrière': 'Zoom out', 'Taille réelle': 'Actual size', 'Afficher/masquer le classeur': 'Show/hide the binder', 'Plein écran': 'Full screen',
};
const MENU_ES = {
  'Fichier': 'Archivo', 'Nouveau chapitre': 'Nuevo capítulo', 'Ouvrir…': 'Abrir…', 'Enregistrer': 'Guardar', 'Enregistrer une copie (.skdt)…': 'Guardar una copia (.skdt)…',
  'Exporter en PDF…': 'Exportar como PDF…', 'Exporter en Word (.docx)…': 'Exportar como Word (.docx)…', 'Exporter en Markdown (.md)…': 'Exportar como Markdown (.md)…', 'Exporter en texte (.txt)…': 'Exportar como texto (.txt)…',
  'Imprimer…': 'Imprimir…', 'Quitter': 'Salir', 'Édition': 'Edición', 'Couper': 'Cortar', 'Copier': 'Copiar', 'Coller': 'Pegar', 'Coller sans mise en forme': 'Pegar sin formato', 'Tout sélectionner': 'Seleccionar todo',
  'Affichage': 'Ver', 'Zoom avant': 'Acercar', 'Zoom arrière': 'Alejar', 'Taille réelle': 'Tamaño real', 'Afficher/masquer le classeur': 'Mostrar/ocultar el archivador', 'Plein écran': 'Pantalla completa',
};
function buildMenu() {
  const lang = readSettings().language;
  const T = (k) => (lang === 'en' && MENU_EN[k]) || (lang === 'es' && MENU_ES[k]) || k;
  const template = [
    {
      label: T('Fichier'),
      submenu: [
        { label: T('Nouveau chapitre'), click: () => sendMenu('new-chapter') },
        { label: T('Ouvrir…'), click: () => sendMenu('open') },
        { label: T('Enregistrer'), click: () => sendMenu('save') },
        { label: T('Enregistrer une copie (.skdt)…'), click: () => sendMenu('save-as') },
        { type: 'separator' },
        { label: T('Exporter en PDF…'), click: () => sendMenu('export-pdf') },
        { label: T('Exporter en Word (.docx)…'), click: () => sendMenu('export-docx') },
        { label: T('Exporter en Markdown (.md)…'), click: () => sendMenu('export-md') },
        { label: T('Exporter en texte (.txt)…'), click: () => sendMenu('export-txt') },
        { label: T('Imprimer…'), click: () => sendMenu('print') },
        { type: 'separator' },
        { role: 'quit', label: T('Quitter') },
      ],
    },
    {
      label: T('Édition'),
      submenu: [
        { role: 'cut', label: T('Couper') },
        { role: 'copy', label: T('Copier') },
        { role: 'paste', label: T('Coller') },
        { role: 'pasteAndMatchStyle', label: T('Coller sans mise en forme') },
        { label: T('Tout sélectionner'), accelerator: 'CmdOrCtrl+A', click: () => sendMenu('select-all') },
      ],
    },
    {
      label: T('Affichage'),
      submenu: [
        { role: 'zoomIn', label: T('Zoom avant'), accelerator: 'CmdOrCtrl+=' },
        { role: 'zoomOut', label: T('Zoom arrière') },
        { role: 'resetZoom', label: T('Taille réelle') },
        { label: T('Afficher/masquer le classeur'), click: () => sendMenu('toggle-sidebar') },
        { role: 'togglefullscreen', label: T('Plein écran') },
        ...(isDev ? [{ role: 'toggleDevTools' }, { role: 'reload' }] : []),
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function createWindow() {
  const st = readSettings();
  const wst = st.window || {};
  const bounds = wst.rememberBounds && wst.bounds ? wst.bounds : null;
  win = new BrowserWindow({
    width: bounds ? bounds.width : wst.width || 1400,
    height: bounds ? bounds.height : wst.height || 900,
    x: bounds ? bounds.x : undefined,
    y: bounds ? bounds.y : undefined,
    minWidth: 900,
    minHeight: 600,
    backgroundColor: st.mode === 'amoled' ? '#000000' : st.mode === 'dark' || (st.mode === 'auto' && nativeTheme.shouldUseDarkColors) ? '#12131c' : '#eef0f3',
    title: 'Skript Draft',
    icon: path.join(__dirname, '..', 'build', 'icon.png'),
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      spellcheck: st.spellcheck !== false,
    },
  });

  win.once('ready-to-show', () => {
    const w = (readSettings().window || {});
    if (w.startMaximized !== false && !(w.rememberBounds && w.maximized === false)) win.maximize();
    win.show();
  });

  applySpellLanguages();
  win.webContents.on('context-menu', (_e, params) => {
    win.webContents.send('ctx', {
      x: params.x,
      y: params.y,
      isEditable: params.isEditable,
      misspelledWord: params.misspelledWord || '',
      suggestions: params.dictionarySuggestions || [],
      selectionText: params.selectionText || '',
      linkURL: params.linkURL || '',
      flags: params.editFlags || {},
    });
  });

  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  const isAppUrl = (url) => {
    try {
      const u = new URL(url);
      if (isDev) return u.origin === 'http://localhost:5173';
      if (u.protocol !== 'file:') return false;
      const norm = (p) => path.resolve(p).toLowerCase();
      return norm(fileURLToPath(u)) === norm(path.join(__dirname, '..', 'dist', 'index.html'));
    } catch (_) {
      return false;
    }
  };
  win.webContents.on('will-navigate', (e, url) => {
    if (isAppUrl(url)) return;
    e.preventDefault();
    if (/^https?:/i.test(url)) shell.openExternal(url);
  });

  win.on('close', (e) => {
    try {
      const cur = readSettings();
      if (cur.window && cur.window.rememberBounds) {
        cur.window.maximized = win.isMaximized();
        if (!win.isMaximized()) cur.window.bounds = win.getBounds();
        writeSettings(cur);
      }
    } catch (_) {}
    if (win.__canClose) return;
    e.preventDefault();
    win.webContents.send('menu', 'before-close');
    setTimeout(() => {
      if (win && !win.isDestroyed()) {
        win.__canClose = true;
        win.close();
      }
    }, 6000);
  });

  if (process.env.SEYES_SMOKE) {
    win.webContents.once('did-finish-load', () => {
      setTimeout(async () => {
        const out = process.env.SEYES_SMOKE;
        try {
          await win.webContents.executeJavaScript(process.env.SEYES_SMOKE_JS || '1');
          await new Promise((r) => setTimeout(r, 1500));
          const img = await win.webContents.capturePage();
          await fs.writeFile(path.join(out, 'smoke.png'), img.toPNG());
          const pdf = await win.webContents.printToPDF({ printBackground: true, preferCSSPageSize: true, margins: { marginType: 'none' } });
          await fs.writeFile(path.join(out, 'smoke.pdf'), pdf);
          const lib = await listLibrary();
          await fs.writeFile(path.join(out, 'smoke.json'), JSON.stringify(lib, null, 1));
        } catch (e) {
          await fs.writeFile(path.join(out, 'smoke-error.txt'), String(e && e.stack));
        }
        win.__canClose = true;
        app.quit();
      }, 2500);
    });
  }

  if (isDev) win.loadURL('http://localhost:5173');
  else win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
}

ipcMain.handle('app:closeReady', async () => {
  try {
    clearTimeout(mirrorTimer);
    await Promise.race([syncToSafe(), new Promise((r) => setTimeout(r, 4000))]);
  } catch (_) {}
  if (win && !win.isDestroyed()) {
    win.__canClose = true;
    win.close();
  }
});

function fileFromArgv(argv) {
  let f = argv.find((a) => isCourseName(a) && fss.existsSync(a)) || null;
  f = convertExternalLegacy(f);
  if (f) allowedExternalFiles.add(path.resolve(f));
  return f;
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', (_e, argv) => {
    const f = fileFromArgv(argv);
    if (win) {
      if (win.isMinimized()) win.restore();
      win.focus();
      if (f) win.webContents.send('open-path', f);
    }
  });

  
// ───────────── Fusion et suppression des anciens dossiers (doublons) ─────────────
const sha = async (file) => require('crypto').createHash('sha256').update(await fs.readFile(file)).digest('hex');
async function listFiles(dir, base = dir, out = [], depth = 0) {
  if (depth > 20 || out.length > 80000) return out;
  let entries;
  try { entries = await fs.readdir(dir, { withFileTypes: true }); } catch (_) { return out; }
  for (const e of entries) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) await listFiles(p, base, out, depth + 1);
    else if (e.isFile()) out.push(path.relative(base, p));
  }
  return out;
}
/**
 * Un ancien dossier peut disparaître si « Skript Draft » contient déjà ses cours : tous ses fichiers .cahier existent
 * dans la cible, ou la cible en contient au moins autant. Rien n'est jamais supprimé définitivement : le dossier part
 * à la corbeille de Windows (récupérable).
 */
async function legacyIsRedundant(legacy, target) {
  const norm = (r) => r.toLowerCase().replace(/\.cahier$/, EXT);
  const lf = (await listFiles(legacy)).filter(isCourseName).map(norm);
  const tf = new Set((await listFiles(target)).filter(isCourseName).map(norm));
  if (!lf.length) return true;
  if (!tf.size) return false;
  const present = lf.filter((r) => tf.has(r)).length;
  return present === lf.length || tf.size >= lf.length;
}
async function trashDir(dir) {
  try {
    await shell.trashItem(dir);
    return true;
  } catch (_) {
    return false;
  }
}
async function consolidateLegacyData() {
  try {
    if (migrationStatus().needed) return; // la migration 1.3.0 d'abord (elle a ses propres boîtes de dialogue)
    const appData = app.getPath('appData');
    const docs = app.getPath('documents');
    const home = os.homedir();
    const removed = [];
    // 1. AppData : anciens dossiers « Skript » et « Seyes » (réglages déjà copiés dans « Skript Draft » au démarrage)
    const udTarget = app.getPath('userData');
    for (const n of LEGACY_APPDATA) {
      const dir = path.join(appData, n);
      if (!isDirSync(dir) || path.resolve(dir).toLowerCase() === path.resolve(udTarget).toLowerCase()) continue;
      if (await trashDir(dir)) removed.push(dir);
    }
    // 2. Documents : « Seyes », « Skript », « Skript-old… » et sauvegardes de migration dans le dossier personnel
    const target = storageDir();
    if (isInside(target, docs) && path.basename(target) === 'Skript Draft') {
      const cands = [];
      try {
        for (const e of await fs.readdir(docs, { withFileTypes: true })) if (e.isDirectory() && /^(Seyes|Skript|Skript-old.*)$/i.test(e.name)) cands.push(path.join(docs, e.name));
        for (const e of await fs.readdir(home, { withFileTypes: true })) if (e.isDirectory() && /^Skript-old \(sauvegarde\)/i.test(e.name)) cands.push(path.join(home, e.name));
      } catch (_) {}
      for (const c of cands) {
        if (path.resolve(c).toLowerCase() === path.resolve(target).toLowerCase() || isInside(target, c) || isInside(c, target)) continue;
        if (await legacyIsRedundant(c, target)) {
          if (await trashDir(c)) removed.push(c);
        } else console.warn('[données] dossier conservé (contient des cours absents de « Skript Draft ») :', c);
      }
    }
    if (removed.length) console.log('[données] anciens dossiers mis à la corbeille :', removed.join(' | '));
  } catch (e) {
    console.warn('[données] consolidation impossible', e.message || e);
  }
}
app.whenReady().then(async () => {
    pendingOpenPath = fileFromArgv(process.argv);
    buildMenu();
    createWindow();
    ensureRoot().then(() => setTimeout(consolidateLegacyData, 6000)).catch((e) => console.error('ensureRoot', e));
  });

  app.on('window-all-closed', () => app.quit());
}
