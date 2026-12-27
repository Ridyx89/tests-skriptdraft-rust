import { blocked } from '../feature-lock.js';
import { api, editor, state } from './core.js';
import { closePopover } from '../toolbar.js';
import { docxToHtml, exportDocx, exportMarkdown, exportText, markdownToHtml, textToHtml } from '../io.js';
import { flat, refreshLibrary } from './library.js';
import { folderDefaults } from './library-actions.js';
import { generateJSON } from '@tiptap/core';
import { getSettings, localeOf } from '../settings.js';
import { h, openModal, toast } from '../modal.js';
import { isDarkSheet, newDocument, pageGeometry } from '../format.js';
import { closeDoc, loadContent, offerRecovery, openPath, saveNow, snapshot } from './document.js';
import { migrate } from '../format.js';
import { refreshLook } from './pages.js';
import { paper } from './layout.js';
import { pdfToHtml } from '../pdfimport.js';

export const exportName = () => state.name || 'cours';

export const needDoc = () => (state.path ? true : (toast('Ouvre un chapitre d\'abord'), false));


export const cleanError = (e) => String((e && e.message) || e || 'erreur inconnue').replace(/^Error invoking remote method '[^']+': (Error: )?/, '');





export async function fileToCahier(f, dir, { quiet = false } = {}) {
  let html;
  if (f.kind === 'docx') html = await docxToHtml(f.data);
  else if (f.kind === 'pdf') {
    if (!quiet) toast(`Lecture du PDF « ${f.name} »…`);
    html = await pdfToHtml(f.data, quiet ? undefined : (i, n) => n > 8 && i % 5 === 0 && toast(`PDF : page ${i} sur ${n}…`));
  } else if (f.kind === 'txt') html = textToHtml(f.data);
  else html = markdownToHtml(f.data);
  let doc = generateJSON(html, editor.extensionManager.extensions);
  const first = doc.content && doc.content[0];
  if (!first || first.type !== 'heading') doc = { ...doc, content: [{ type: 'heading', attrs: { level: 1 }, content: [{ type: 'text', text: f.name }] }, ...(doc.content || [])] };
  return { ...newDocument(f.name, { ...getSettings(), ...folderDefaults(dir || state.root) }), doc };
}

export async function importOne(f, dir) {
  if (f.kind === 'cahier') {
    if (f.corrupt) return offerRecovery(f.path, !flat.has(f.path));
    await openPath(f.path, { external: !flat.has(f.path) });
    return null;
  }
  const data = await fileToCahier(f, dir);
  return api.createChapter(dir === state.root ? null : dir, f.name, data);
}

export async function importFiles(files) {
  files = (files || []).filter(Boolean);
  if (!files.length) return;
  const dir = state.targetDir || state.root;
  let last = null;
  let ok = 0;
  for (const f of files) {
    try {
      const p = await importOne(f, dir);
      if (p) (last = p), ok++;
    } catch (e) {
      console.error(e);
      toast(`Import de « ${f.name} » impossible : ${cleanError(e)}`, 'error');
    }
  }
  if (last) {
    state.collapsed.delete(dir);
    await refreshLibrary();
    await openPath(last);
    toast(ok > 1 ? `${ok} documents importés dans le classeur ✓` : `« ${files.length === 1 ? files[0].name : 'Document'} » importé dans le classeur ✓`, 'success');
  }
}

export async function importDocuments() {
  let list;
  try {
    list = await api.openDialog();
  } catch (e) {
    console.error(e);
    toast(`Impossible d'ouvrir le fichier : ${cleanError(e)}`, 'error');
    return;
  }
  if (list) await importFiles(list);
}

export const openFile = importDocuments;

export const IMPORTABLE = /\.(skdt|cahier|docx|pdf|txt|md|markdown)$/i;

export async function saveCopy() {
  if (blocked('save-copy')) return;
  if (!needDoc()) return;
  await saveNow();
  const p = await api.saveDialog({ defaultName: exportName(), ext: 'skdt', label: 'Cours Skript', data: JSON.stringify(snapshot()) });
  if (p) toast('Copie enregistrée ✓');
}

export async function prepareForPrint() {
  closePopover();
  await saveNow();
  editor.commands.blur();
  await document.fonts.ready;
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
}

export function askPrintOptions(title, okLabel) {
  return new Promise((resolve) => {
    const g = h('input', { type: 'checkbox' });
    g.checked = state.page.grid !== 'none';
    const m = h('input', { type: 'checkbox' });
    m.checked = state.page.redMargin !== false && state.page.grid !== 'none';
    const d = h('input', { type: 'checkbox' });
    d.checked = false;
    openModal({
      title,
      body: h('div', { class: 'set-body' }, h('label', { class: 'chk big' }, g, 'Afficher les carreaux (le quadrillage de la page)'), h('label', { class: 'chk big' }, m, 'Afficher la marge rouge'), isDarkSheet(state.page) ? h('label', { class: 'chk big' }, d, 'Garder la feuille sombre (sinon la feuille est imprimée en clair)') : null, h('p', { class: 'set-note' }, 'Sans carreaux, tu obtiens une page blanche : pratique pour imprimer économiquement ou partager.')),
      onClose: resolve,
      actions: [{ label: 'Annuler', run: (close) => close(null) }, { label: okLabel, primary: true, run: (close) => close({ grid: g.checked, margin: m.checked, dark: d.checked }) }],
    });
  });
}

export const setPrintLook = (o) => {
  if (!o) {
    delete paper.dataset.printGrid;
    delete paper.dataset.printMargin;
    delete paper.dataset.printSheet;
  } else {
    paper.dataset.printSheet = o.dark ? 'dark' : 'light';
    paper.dataset.printGrid = o.grid ? 'on' : 'off';
    paper.dataset.printMargin = o.margin ? 'on' : 'off';
  }
};

export async function exportPdf() {
  if (!needDoc()) return;
  const o = await askPrintOptions('Exporter en PDF', 'Exporter');
  if (!o) return;
  await prepareForPrint();
  setPrintLook(o);
  try {
    const p = await api.exportPdf(exportName());
    if (p) toast('PDF exporté ✓');
  } catch (e) {
    toast('Export PDF impossible : ' + (e.message || e), 'error');
  } finally {
    setPrintLook(null);
  }
}

export async function printDoc() {
  if (!needDoc()) return;
  const o = await askPrintOptions('Imprimer', 'Imprimer');
  if (!o) return;
  await prepareForPrint();
  setPrintLook(o);
  try {
    const g = pageGeometry(state.page);
    await api.print({ w: g.W, h: g.H });
  } finally {
    setPrintLook(null);
  }
}

export async function exportWord() {
  if (blocked('export-docx')) return;
  if (!needDoc()) return;
  try {
    const g = pageGeometry(state.page);
    const buf = await exportDocx(editor.getJSON(), { title: state.name, font: state.font, page: { w: g.W, h: g.H } });
    const p = await api.saveDialog({ defaultName: exportName(), ext: 'docx', label: 'Document Word', data: buf });
    if (p) toast('Document Word exporté ✓');
  } catch (e) {
    console.error(e);
    toast('Export Word impossible : ' + (e.message || e), 'error');
  }
}

export async function exportMd() {
  if (blocked('export-md')) return;
  if (!needDoc()) return;
  const p = await api.saveDialog({ defaultName: exportName(), ext: 'md', label: 'Markdown', data: exportMarkdown(editor.getHTML()) });
  if (p) toast('Markdown exporté ✓');
}

export async function exportTxt() {
  if (blocked('export-txt')) return;
  if (!needDoc()) return;
  const p = await api.saveDialog({ defaultName: exportName(), ext: 'txt', label: 'Texte brut', data: exportText(editor.getJSON(), state.name) });
  if (p) toast('Texte exporté ✓');
}

export function initImportExport() {
  window.addEventListener('dragover', (e) => {
    if ([...(e.dataTransfer?.types || [])].includes('Files')) {
      e.preventDefault();
      document.body.classList.add('drop-file');
    }
  });

  window.addEventListener('dragleave', (e) => {
    if (!e.relatedTarget) document.body.classList.remove('drop-file');
  });

  window.addEventListener('drop', async (e) => {
    if (e.dataTransfer?.files?.length && blocked('drop-file')) return e.preventDefault();
    document.body.classList.remove('drop-file');
    const all = [...(e.dataTransfer?.files || [])];
    const files = all.filter((f) => IMPORTABLE.test(f.name));
    const ignored = all.filter((f) => !IMPORTABLE.test(f.name));
    
    if (ignored.length && !e.defaultPrevented) {
      const names = ignored.slice(0, 3).map((f) => f.name).join(', ') + (ignored.length > 3 ? '…' : '');
      toast(`Format non pris en charge : ${names} (formats acceptés : .skdt, .docx, .pdf, .txt, .md)`, 'warning');
    }
    if (!files.length) return;
    e.preventDefault();
    const out = [];
    for (const f of files) {
      const path = api.pathForFile(f);
      if (!path) {
        toast(`Impossible de lire « ${f.name} » : fichier introuvable`, 'error');
        continue;
      }
      try {
        const r = await api.readImportable(path);
        if (r) out.push(r);
        else toast(`Import de « ${f.name} » impossible : fichier illisible`, 'error');
      } catch (err) {
        console.error(err);
        toast(`Import de « ${f.name} » impossible : ${cleanError(err)}`, 'error');
      }
    }
    await importFiles(out);
  });
}


// ───────────── Export « Pack Cours » : toute une matière en un PDF unique ─────────────
const orderedChapters = (node) => {
  const out = [];
  const walk = (n) => (n.children || []).forEach((c) => (c.type === 'file' ? out.push(c) : walk(c)));
  walk(node);
  return out;
};

export async function exportSubjectPack(node) {
  const chapters = orderedChapters(node);
  if (!chapters.length) return toast('Cette matière ne contient aucun chapitre');
  const o = await askPrintOptions(`Exporter toute la matière « ${node.name} »`, 'Exporter');
  if (!o) return;
  await saveNow();
  const orig = { path: state.path, name: state.name, data: state.data, page: state.page, font: state.font, writing: state.writing, readOnly: state.readOnly, dirty: state.dirty };
  toast(`Assemblage de ${chapters.length} chapitre${chapters.length > 1 ? 's' : ''}…`);
  try {
    const docs = [];
    for (const c of chapters) {
      try {
        docs.push({ name: c.name, data: migrate(await api.readFile(c.path)) });
      } catch (_) {
        toast(`« ${c.name} » est illisible : il est ignoré`, 'error');
      }
    }
    if (!docs.length) return;
    const date = new Date().toLocaleDateString(localeOf(), { day: 'numeric', month: 'long', year: 'numeric' });
    const center = { textAlign: 'center' };
    const t = (text) => (text ? [{ type: 'text', text }] : undefined);
    const cover = [
      ...Array.from({ length: 7 }, () => ({ type: 'paragraph' })),
      { type: 'heading', attrs: { level: 1, ...center }, content: t(node.name) },
      { type: 'paragraph', attrs: center, content: t(state.classeur.name) },
      { type: 'paragraph', attrs: center },
      { type: 'paragraph', attrs: center, content: t(`${docs.length} chapitre${docs.length > 1 ? 's' : ''}`) },
      { type: 'paragraph', attrs: center, content: t(date) },
      { type: 'paragraph' },
      ...docs.map((d, i) => ({ type: 'paragraph', attrs: center, content: t(`${i + 1}. ${d.name}`) })),
      { type: 'pageBreak' },
    ];
    const body = [];
    docs.forEach((d, i) => {
      const nodes = (d.data.doc && d.data.doc.content) || [];
      body.push(...nodes);
      if (i < docs.length - 1) body.push({ type: 'pageBreak' });
    });
    const first = docs[0].data;
    state.readOnly = true; // aucune sauvegarde pendant l'assemblage
    state.name = node.name;
    state.page = { ...first.page, headingNumbering: first.page.headingNumbering || 'none' };
    state.font = first.font || state.font;
    loadContent({ type: 'doc', content: [...cover, ...body] });
    await refreshLook();
    if (window.__seyesGuardNow) window.__seyesGuardNow();
    await prepareForPrint();
    setPrintLook(o);
    const p = await api.exportPdf(`${node.name} — pack de cours`);
    if (p) toast('Pack de cours exporté ✓');
  } catch (e) {
    toast('Export de la matière impossible : ' + cleanError(e), 'error');
  } finally {
    setPrintLook(null);
    Object.assign(state, { name: orig.name, page: orig.page, font: orig.font, writing: orig.writing, readOnly: orig.readOnly });
    if (orig.path) {
      state.path = null;
      state.dirty = false;
      await openPath(orig.path);
    } else {
      closeDoc();
    }
  }
}
