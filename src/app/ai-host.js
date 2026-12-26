import { FONTS as FONTS_LIST } from '../fonts.js';
import { newDocument, PAGE_SIZES } from '../format.js';
import { aiHost, api, editor, state } from './core.js';
import { exportMd, exportPdf, exportTxt, exportWord } from './import-export.js';
import { flat, refreshLibrary } from './library.js';
import { folderDefaults } from './library-actions.js';
import { generateJSON } from '@tiptap/core';
import { getSettings, updateSettings } from '../settings.js';
import { markdownToHtml } from '../io.js';
import { openPath } from './document.js';
import { pick } from './shortcuts-setup.js';
import { setFont, setPage } from './pages.js';

export function initAiHost() {
  Object.assign(aiHost, {
    setPageSettings(a) {
      const patch = {};
      const set = (k, v) => v !== undefined && (patch[k] = v);
      set('grid', pick(a.grid, ['seyes', 'small', 'lines', 'dots', 'none']));
      set('size', pick(a.size, Object.keys(PAGE_SIZES)));
      set('orientation', pick(a.orientation, ['portrait', 'landscape']));
      set('paper', pick(a.paper, ['white', 'cream', 'blue', 'green', 'gray', 'night']));
      set('sheet', pick(a.sheet, ['light', 'dark']));
      set('numPos', pick(a.numPos, ['top', 'bottom', 'none']));
      if (+a.lineMm >= 4 && +a.lineMm <= 14) patch.lineMm = Math.round(+a.lineMm);
      if (a.font && FONTS_LIST.some((f) => f.id === a.font)) setFont(a.font, true);
      if (!Object.keys(patch).length && !a.font) return 'Erreur : aucun réglage valide.';
      if (Object.keys(patch).length) setPage(patch);
      return 'Page modifiée.';
    },
    listLibrary() {
      const lines = [`Classeur actif : ${state.classeur.name} (autres : ${state.classeurs.filter((c) => !c.active).map((c) => c.name).join(', ') || 'aucun'})`];
      const walk = (nodes, d) => nodes.forEach((n) => (lines.push(`${'  '.repeat(d)}${n.type === 'folder' ? '📁' : '📄'} ${n.name}`), n.children && walk(n.children, d + 1)));
      walk(state.tree, 0);
      return lines.join('\n');
    },
    async openChapter(name) {
      const q = name.trim().toLowerCase();
      const hits = [...flat.values()].filter((x) => x.node.type === 'file' && x.node.name.toLowerCase() === q);
      const list = hits.length ? hits : [...flat.values()].filter((x) => x.node.type === 'file' && x.node.name.toLowerCase().includes(q));
      if (!list.length) return `Erreur : aucun chapitre nommé « ${name} ».`;
      await openPath(list[0].node.path);
      return `Chapitre « ${list[0].node.name} » ouvert.`;
    },
    async createChapter(name, folder, md) {
      if (!name) return 'Erreur : nom manquant.';
      let dir = state.targetDir || state.root;
      if (folder) {
        const f = [...flat.values()].find((x) => x.node.type === 'folder' && x.node.name.toLowerCase() === folder.toLowerCase());
        if (!f) return `Erreur : matière « ${folder} » introuvable (utilise list_library, ou create_folder).`;
        dir = f.node.path;
      }
      let data = newDocument(name, { ...getSettings(), ...folderDefaults(dir) });
      if (md) data = { ...data, doc: generateJSON(markdownToHtml(md), editor.extensionManager.extensions) };
      const p = await api.createChapter(dir === state.root ? null : dir, name, data);
      await refreshLibrary();
      await openPath(p);
      return `Chapitre « ${name} » créé et ouvert.`;
    },
    async createFolder(name) {
      if (!name) return 'Erreur : nom manquant.';
      await api.createFolder(null, name);
      await refreshLibrary();
      return `Matière « ${name} » créée.`;
    },
    setTheme(mode) {
      if (!['light', 'dark', 'amoled'].includes(mode)) return 'Erreur : thème inconnu.';
      updateSettings({ mode });
      return 'Thème changé.';
    },
    exportDoc(fmt) {
      const run = { pdf: exportPdf, docx: exportWord, md: exportMd, txt: exportTxt }[fmt];
      if (!run) return 'Erreur : format inconnu (pdf, docx, md, txt).';
      run();
      return 'Export lancé (l\'utilisateur doit confirmer).';
    },
  });
}
