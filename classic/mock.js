// Simulation de l'API Electron pour tester l'interface dans un navigateur (dev uniquement)
export function installMock() {
  if (window.seyes) return;
  const ROOT = 'C:/Users/moi/Documents/Seyes';
  const fsMap = new Map(); // path -> data | null (dossier)
  const dirs = new Set();
  const now = () => Date.now();
  const meta = new Map();
  const mkdir = (p) => {
    dirs.add(p);
    meta.set(p, now());
  };
  const write = (p, d) => {
    fsMap.set(p, JSON.parse(JSON.stringify(d)));
    if (!meta.has(p)) meta.set(p, now() + meta.size);
  };
  mkdir(`${ROOT}/Mathématiques`);
  mkdir(`${ROOT}/Histoire`);
  mkdir(`${ROOT}/Physique-Chimie`);
  const base = (t) => ({ app: 'Seyes', version: 1, title: t, font: 'inter', doc: { type: 'doc', content: [{ type: 'heading', attrs: { level: 1 }, content: [{ type: 'text', text: t }] }, { type: 'paragraph' }] } });
  write(`${ROOT}/Mathématiques/Chapitre 1 - Fonctions.cahier`, base('Chapitre 1 - Fonctions'));
  write(`${ROOT}/Mathématiques/Chapitre 2 - Probabilités.cahier`, base('Chapitre 2 - Probabilités'));
  write(`${ROOT}/Histoire/La Révolution française.cahier`, base('La Révolution française'));

  const dirname = (p) => p.slice(0, p.lastIndexOf('/'));
  const basename = (p) => p.slice(p.lastIndexOf('/') + 1);
  const uniq = (p, ext = '') => {
    let c = p + ext;
    let i = 2;
    while (fsMap.has(c) || dirs.has(c)) c = `${p} (${i++})${ext}`;
    return c;
  };

  window.seyes = {
    __mock: true,
    async listLibrary() {
      const subjects = [...dirs].sort((a, b) => a.localeCompare(b, 'fr')).map((d) => ({
        name: basename(d),
        path: d,
        chapters: [...fsMap.keys()]
          .filter((f) => dirname(f) === d)
          .sort((a, b) => meta.get(a) - meta.get(b))
          .map((f) => ({ name: basename(f).replace(/\.cahier$/, ''), path: f })),
      }));
      return { root: ROOT, subjects };
    },
    async createSubject(name) {
      const p = uniq(`${ROOT}/${name}`);
      mkdir(p);
      return p;
    },
    async createChapter(sp, name, content) {
      const p = uniq(`${sp}/${name}`, '.cahier');
      write(p, content || base(basename(p).replace(/\.cahier$/, '')));
      return p;
    },
    async rename(p, name) {
      if (dirs.has(p)) {
        const np = `${dirname(p)}/${name}`;
        dirs.delete(p);
        dirs.add(np);
        meta.set(np, meta.get(p));
        for (const [f, d] of [...fsMap]) if (dirname(f) === p) {
          fsMap.delete(f);
          fsMap.set(`${np}/${basename(f)}`, d);
          meta.set(`${np}/${basename(f)}`, meta.get(f));
        }
        return np;
      }
      const np = `${dirname(p)}/${name}.cahier`;
      const d = fsMap.get(p);
      fsMap.delete(p);
      fsMap.set(np, d);
      meta.set(np, meta.get(p));
      return np;
    },
    async trash(p) {
      dirs.delete(p);
      fsMap.delete(p);
      for (const f of [...fsMap.keys()]) if (dirname(f) === p) fsMap.delete(f);
      return true;
    },
    async reveal() {},
    async openRoot() {},
    async readFile(p) {
      return JSON.parse(JSON.stringify(fsMap.get(p)));
    },
    async writeFile(p, d) {
      write(p, d);
      return true;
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
    async pendingOpen() {
      return null;
    },
    async closeReady() {},
    onMenu() {},
    onOpenPath() {},
  };
}

