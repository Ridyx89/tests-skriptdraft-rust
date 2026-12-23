// Mode simplifié : présente à l'interface de Seyes 1.0.0 les fonctions qu'elle attend.
const base = window.seyes;
let menu = null;
let writes = Promise.resolve();
const saved = new Set();

export const api = {
  async listLibrary() {
    const lib = await base.listLibrary();
    const subjects = lib.tree
      .filter((n) => n.type === 'folder')
      .map((f) => ({ name: f.name, path: f.path, chapters: f.children.filter((c) => c.type === 'file') }));
    return { root: lib.root, subjects };
  },
  createSubject: async (name) => base.createFolder((await base.listLibrary()).root, name),
  createChapter: (...a) => base.createChapter(...a),
  rename: (...a) => base.rename(...a),
  trash: (p) => base.trash(p),
  readFile: (p) => base.readFile(p),
  writeFile(p, data) {
    writes = writes.then(async () => {
      // l'ancien éditeur ignore les éléments récents : copie du cours avant la première écriture
      if (!saved.has(p)) {
        await base.backupFile(p, `avant-simplifie-${Date.now()}`);
        saved.add(p);
      }
      return base.writeFile(p, data);
    });
    const done = writes;
    writes = writes.catch(() => {});
    return done;
  },
  openDialog: () => base.openDialog(),
  saveDialog: (o) => base.saveDialog(o),
  exportPdf: (name) => base.exportPdf(name),
  print: () => base.print(),
  openRoot: () => base.openRoot(),
  reveal: (p) => base.reveal(p),
  closeReady: async () => {
    await writes;
    return base.closeReady();
  },
  onMenu: (cb) => {
    menu = cb;
    base.onMenu(cb);
  },
  onOpenPath: () => {},
  pendingOpen: async () => null,
};

const back = document.createElement('button');
back.textContent = 'Mode classique';
back.style.cssText = 'position:fixed; right:14px; bottom:14px; z-index:9999; padding:9px 14px; border-radius:10px; border:0; background:#7c3aed; color:#fff; font:600 13px system-ui; cursor:pointer;';
back.onclick = async () => {
  back.disabled = true;
  menu?.('save');
  await new Promise((r) => setTimeout(r, 400));
  await writes;
  location.href = './index.html';
};
document.body.append(back);
