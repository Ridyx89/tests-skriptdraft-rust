import { applyTemplate, pickTemplate } from './templates.js';
import { FONTS as FONTS_LIST } from '../fonts.js';
import { api, colorFor, editor, state, SUBJECT_COLORS } from './core.js';
import { app, classeurBtn } from './layout.js';
import { closeDoc, markDirty, openPath, saveNow, saveTimer, updateCrumbs } from './document.js';
import { colorField } from '../colorpicker.js';
import { comboLabel } from './shortcuts-setup.js';
import { confirmModal, h, openModal, promptModal, toast } from '../modal.js';
import { dirOf, inside } from './paths.js';
import { flat, lastKey, refreshLibrary, remapPath } from './library.js';
import { getSettings } from '../settings.js';
import { icon, menu } from '../toolbar.js';
import { cleanError, fileToCahier, importDocuments } from './import-export.js';
import { newDocument } from '../format.js';

export async function newFolder(parent) {
  const where = parent || state.root;
  const pn = parent && flat.get(parent)?.node.name;
  const name = await promptModal(pn ? `Nouveau sous-dossier dans « ${pn} »` : 'Nouvelle matière', '', pn ? 'Ex : Algèbre, Chapitre 2…' : 'Ex : Mathématiques, Histoire…', { emptyAs: pn ? undefined : 'Nouvelle matière', fileName: true });
  if (!name) return;
  try {
    const p = await api.createFolder(where === state.root ? null : where, name);
    state.collapsed.delete(where);
    state.targetDir = p;
    await refreshLibrary();
    toast(`« ${name} » créé`);
    return p;
  } catch (e) {
    toast(e.message || 'Erreur', 'error');
  }
}

export function folderDefaults(dir) {
  let cur = dir;
  while (cur && cur !== state.root) {
    const n = flat.get(cur)?.node;
    if (n && n.meta && n.meta.defaults) return n.meta.defaults;
    cur = dirOf(cur);
  }
  return {};
}

let creating = false;
export async function newChapter(dirPath) {
  // une seule fenêtre : Entrée redéclenchait le bouton resté actif derrière elle
  if (creating) return;
  creating = true;
  document.activeElement?.blur?.();
  try {
    await createNewChapter(dirPath);
  } finally {
    creating = false;
  }
}

async function createNewChapter(dirPath) {
  const dir = dirPath || state.targetDir || (state.path && !state.external ? dirOf(state.path) : null) || state.root;
  const dn = flat.get(dir)?.node.name;
  const tpl = await pickTemplate();
  if (tpl === null) return;
  const name = await promptModal(`Nouveau chapitre${dn ? ` — ${dn}` : ''}`, '', 'Ex : Chapitre 3 - Les vecteurs', { fileName: true, emptyAs: 'Nouveau chapitre', emptyNotice: 'Aucun nom saisi : le chapitre s’appelle « Nouveau chapitre »' });
  if (!name) return;
  try {
    const p = await api.createChapter(dir === state.root ? null : dir, name, applyTemplate(newDocument(name, { ...getSettings(), ...folderDefaults(dir) }), tpl, name));
    state.collapsed.delete(dir);
    await refreshLibrary();
    await openPath(p);
    setTimeout(() => editor.commands.focus('end'), 50);
  } catch (e) {
    toast(e.message || 'Erreur', 'error');
  }
}

export function renderClasseurBtn() {
  const c = state.classeur;
  classeurBtn.replaceChildren(h('span', { class: 'cl-dot', style: `background:${c.color || '#7c3aed'}` }), h('span', { class: 'cl-name' }, c.name), icon('ChevronsUpDown'));
}

export function classeurMenu(anchor) {
  menu(anchor, [
    ...state.classeurs.map((c) => ({ swatch: c.color, label: c.name, on: c.id === state.classeur.id, run: () => switchClasseur(c.id) })),
    '-',
    { icon: 'Plus', label: 'Nouveau classeur…', run: () => newClasseur() },
    { icon: 'FolderInput', label: 'Importer un dossier comme classeur…', run: () => importFolderAsClasseur() },
    { icon: 'Palette', label: 'Nom et couleur de ce classeur…', run: () => editClasseur() },
    ...(state.classeur.id !== 'main' ? [{ icon: 'Trash2', label: 'Supprimer ce classeur…', danger: true, run: () => deleteClasseur() }] : []),
  ]);
}

export async function switchClasseur(id) {
  if (id === state.classeur.id) return;
  await saveNow();
  try {
    clearTimeout(saveTimer);
    await api.setActiveClasseur(id);
    closeDoc();
    state.targetDir = null;
    await refreshLibrary();
    const all = [...flat.values()].filter((x) => x.node.type === 'file').map((x) => x.node.path);
    const last = localStorage.getItem(lastKey());
    if (last && all.includes(last)) await openPath(last);
    else if (all.length) await openPath(all[0]);
    toast(`Classeur « ${state.classeur.name} »`);
  } catch (e) {
    toast(e.message || 'Erreur', 'error');
  }
}

export function classeurDialog({ title, name = '', color = '#2f5bea', ok }) {
  return new Promise((resolve) => {
    const nameIn = h('input', { class: 'input', type: 'text', value: name, placeholder: 'Ex : Lycée, Fac, Perso…', spellcheck: 'false' });
    let col = color;
    const picker = colorField(col, (c) => (col = c));
    const m = openModal({
      title,
      body: h('div', { class: 'set-body' }, h('label', { class: 'field' }, h('span', { class: 'field-lab' }, 'Nom du classeur'), nameIn), h('div', { class: 'field' }, h('span', { class: 'field-lab' }, 'Couleur'), picker)),
      onClose: resolve,
      actions: [{ label: 'Annuler', run: (c) => c(null) }, { label: ok, primary: true, run: (c) => c({ name: nameIn.value.trim() || 'Nouveau classeur', color: col }) }],
    });
    setTimeout(() => nameIn.focus(), 20);
    nameIn.addEventListener('keydown', (e) => e.key === 'Enter' && m.box.querySelector('.btn-primary').click());
  });
}

export async function newClasseur() {
  const r = await classeurDialog({ title: 'Nouveau classeur', ok: 'Créer' });
  if (!r) return;
  try {
    await saveNow();
    await api.createClasseur(r.name, r.color);
    closeDoc();
    state.targetDir = null;
    await refreshLibrary();
    toast(`Classeur « ${r.name} » créé`);
  } catch (e) {
    toast(e.message || 'Erreur', 'error');
  }
}

async function reopenLastDoc() {
  const all = [...flat.values()].filter((x) => x.node.type === 'file').map((x) => x.node.path);
  const last = localStorage.getItem(lastKey());
  if (last && all.includes(last)) await openPath(last);
  else if (all.length) await openPath(all[0]);
}

const plural = (n, one, many) => (n > 1 ? many : one);






export async function importFolderAsClasseur() {
  let scan;
  try {
    scan = await api.pickImportFolder();
  } catch (e) {
    console.error(e);
    toast(`Import du dossier impossible : ${cleanError(e)}`, 'error');
    return;
  }
  if (!scan) return;
  const endImport = () => api.endImport().catch(() => {});
  const files = scan.entries.filter((e) => e.type === 'file');
  const folders = scan.entries.filter((e) => e.type === 'folder');
  if (!files.length) {
    await endImport();
    toast(`Aucun document importable (.md, .txt, .docx, .pdf) dans « ${scan.name} »`, 'warning');
    return;
  }

  const previousId = state.classeur.id;
  let classeurId = null;
  let ok = 0;
  let firstPath = null;
  const failed = [];
  try {
    await saveNow();
    toast(`Import du dossier « ${scan.name} »…`);
    classeurId = await api.createClasseur(scan.name, colorFor(scan.name));
    closeDoc();
    state.targetDir = null;
    await refreshLibrary();

    
    const dirs = new Map([['', null]]);
    for (const f of folders) {
      try {
        dirs.set(f.rel, await api.createFolder(dirs.get(f.parent) ?? null, f.name));
      } catch (e) {
        console.error(e);
        dirs.set(f.rel, dirs.get(f.parent) ?? null); 
      }
    }

    
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      toast(`Import : ${i + 1} sur ${files.length} · ${f.fileName}…`);
      try {
        const data = await api.readImportFile(f.path);
        const dir = dirs.get(f.parent) ?? null;
        const doc = await fileToCahier({ ...data, name: f.name }, dir || state.root, { quiet: true });
        const p = await api.createChapter(dir, f.name, doc);
        if (!firstPath) firstPath = p;
        ok++;
      } catch (e) {
        console.error(e);
        failed.push({ name: f.fileName, reason: cleanError(e).slice(0, 90) });
      }
    }
    await endImport();

    if (!ok) {
      
      await api.deleteClasseur(classeurId).catch(() => {});
      await api.setActiveClasseur(previousId).catch(() => {});
      closeDoc();
      state.targetDir = null;
      await refreshLibrary();
      await reopenLastDoc();
      toast(`Import du dossier « ${scan.name} » impossible : aucun document n'a pu être converti${failed.length ? ` (${failed[0].name} : ${failed[0].reason})` : ''}`, 'error');
      return;
    }

    await refreshLibrary();
    if (firstPath) await openPath(firstPath);
    toast(`Classeur « ${scan.name} » importé : ${ok} document${plural(ok, '', 's')} ✓`, 'success');
  } catch (e) {
    console.error(e);
    await endImport();
    try {
      await refreshLibrary();
    } catch (_) {}
    toast(`Import du dossier « ${scan.name} » interrompu : ${cleanError(e)}`, 'error');
  }

  if (failed.length) {
    const list = failed.slice(0, 4).map((x) => `${x.name} (${x.reason})`).join(', ') + (failed.length > 4 ? '…' : '');
    toast(`${failed.length} fichier${plural(failed.length, '', 's')} non importé${plural(failed.length, '', 's')} : ${list}`, 'error');
  }
  const notes = [];
  if (scan.tooBig && scan.tooBig.length) notes.push(`trop volumineux (plus de 60 Mo) : ${scan.tooBig.slice(0, 3).join(', ')}${scan.tooBig.length > 3 ? '…' : ''}`);
  if (scan.truncated) notes.push('dossier très volumineux, une partie des fichiers n\'a pas été prise en compte');
  if (scan.unreadable) notes.push(`${scan.unreadable} dossier${plural(scan.unreadable, '', 's')} illisible${plural(scan.unreadable, '', 's')}`);
  if (notes.length) toast(`Import de « ${scan.name} » incomplet : ${notes.join(' ; ')}`, 'warning');
}

export async function editClasseur() {
  const c = state.classeur;
  const r = await classeurDialog({ title: 'Nom et couleur du classeur', name: c.name, color: c.color || '#2f5bea', ok: 'Enregistrer' });
  if (!r) return;
  try {
    await api.updateClasseur(c.id, r);
    await refreshLibrary();
  } catch (e) {
    toast(e.message || 'Erreur', 'error');
  }
}

export async function deleteClasseur() {
  const c = state.classeur;
  if (!(await confirmModal('Supprimer ce classeur ?', `Le classeur « ${c.name} » et tous ses cours seront envoyés à la corbeille de Windows.`))) return;
  try {
    const wasDirty = state.dirty;
    clearTimeout(saveTimer);
    state.dirty = false;
    try {
      await api.deleteClasseur(c.id);
    } catch (err) {
      state.dirty = wasDirty; 
      if (wasDirty) markDirty();
      throw err;
    }
    state.path = null;
    closeDoc();
    state.targetDir = null;
    await refreshLibrary();
    toast('Classeur supprimé');
  } catch (e) {
    toast(e.message || 'Erreur', 'error');
  }
}

export function plusMenu(anchor) {
  const sel = state.targetDir && flat.get(state.targetDir)?.node.name;
  menu(anchor, [
    { icon: 'FolderPlus', label: 'Nouvelle matière', kbd: comboLabel('new-folder'), run: () => newFolder() },
    ...(sel ? [{ icon: 'FolderTree', label: `Nouveau sous-dossier dans « ${sel} »`, run: () => newFolder(state.targetDir) }] : []),
    { icon: 'FilePlus', label: sel ? `Nouveau chapitre dans « ${sel} »` : 'Nouveau chapitre', kbd: comboLabel('new-chapter'), run: () => newChapter() },
    '-',
    { icon: 'FileUp', label: 'Importer un document (.txt, .docx, .pdf)…', kbd: comboLabel('import'), run: () => importDocuments() },
    '-',
    { icon: 'Library', label: 'Nouveau classeur…', run: () => newClasseur() },
    { icon: 'FolderInput', label: 'Importer un dossier comme classeur…', run: () => importFolderAsClasseur() },
  ]);
}

export const SUBJECT_ICONS = ['Folder', 'BookOpen', 'Calculator', 'FlaskConical', 'Atom', 'Globe', 'Languages', 'Landmark', 'Music', 'Palette', 'Code', 'Dna', 'Leaf', 'Scale', 'Dumbbell', 'Brain', 'Microscope', 'Hammer', 'Camera', 'Heart', 'Star', 'Rocket', 'Pi', 'Compass'];

export function subjectSettings(n) {
  const meta = n.meta || {};
  const def = meta.defaults || {};
  let color = meta.color || colorFor(n.name);
  let ico = meta.icon || 'Folder';
  const nameIn = h('input', { class: 'input', type: 'text', value: n.name, spellcheck: 'false' });
  const picker = colorField(color, (c) => (color = c));
  const swatches = h('div', { class: 'swatches tight' });
  for (const c of SUBJECT_COLORS) {
    const sw = h('button', { class: 'swatch', type: 'button', title: c });
    sw.style.background = c;
    sw.onclick = () => (color = c, picker.setValue(c));
    swatches.append(sw);
  }
  const icons = h('div', { class: 'icon-grid' });
  const mkIcons = () => {
    icons.replaceChildren(...SUBJECT_ICONS.map((i) => {
      const b = h('button', { class: `ig ${i === ico ? 'on' : ''}`, type: 'button', title: i }, icon(i));
      b.onclick = () => (ico = i, mkIcons());
      return b;
    }));
  };
  mkIcons();
  const sel = (opts, val) => {
    const el = h('select', { class: 'input' }, h('option', { value: '' }, 'Réglage général'), ...opts.map(([v, l]) => h('option', { value: v }, l)));
    el.value = val == null ? '' : String(val);
    return el;
  };
  const fontSel = sel(FONT_OPTIONS(), def.font);
  const gridSel = sel([['seyes', 'Seyès'], ['small', 'Petits carreaux'], ['lines', 'Lignes'], ['dots', 'Points'], ['none', 'Aucun']], def.grid);
  const paperSel = sel([['white', 'Blanc'], ['cream', 'Crème'], ['blue', 'Bleuté'], ['green', 'Vert doux'], ['gray', 'Gris clair'], ['night', 'Nuit']], def.paper);
  const mmSel = sel([4, 5, 6, 7, 8, 9, 10, 12].map((x) => [x, `${x} mm`]), def.lineMm);
  const body = h(
    'div',
    { class: 'set-body' },
    h('label', { class: 'field' }, h('span', { class: 'field-lab' }, 'Nom'), nameIn),
    h('div', { class: 'field' }, h('span', { class: 'field-lab' }, 'Couleur'), swatches, picker),
    h('div', { class: 'field' }, h('span', { class: 'field-lab' }, 'Icône'), icons),
    h('div', { class: 'set-sub' }, 'Réglages des nouveaux chapitres de cette matière'),
    h('div', { class: 'grid2' }, h('label', { class: 'field' }, h('span', { class: 'field-lab' }, 'Police'), fontSel), h('label', { class: 'field' }, h('span', { class: 'field-lab' }, 'Quadrillage'), gridSel), h('label', { class: 'field' }, h('span', { class: 'field-lab' }, 'Papier'), paperSel), h('label', { class: 'field' }, h('span', { class: 'field-lab' }, 'Carreaux'), mmSel)),
    h('p', { class: 'set-note' }, 'Ces réglages ne changent pas les chapitres déjà créés.')
  );
  openModal({
    title: `Paramètres — ${n.name}`,
    body,
    actions: [
      { label: 'Annuler', run: (c) => c() },
      {
        label: 'Enregistrer',
        primary: true,
        run: async (close) => {
          close();
          try {
            const defaults = {};
            if (fontSel.value) defaults.font = fontSel.value;
            if (gridSel.value) defaults.grid = gridSel.value;
            if (paperSel.value) defaults.paper = paperSel.value;
            if (mmSel.value) defaults.lineMm = +mmSel.value;
            let path = n.path;
            const nn = nameIn.value.trim();
            await api.setFolderMeta(path, { color, icon: ico, defaults: Object.keys(defaults).length ? defaults : null });
            if (nn && nn !== n.name) {
              if (state.path && inside(state.path, path)) await saveNow();
              const np = await api.rename(path, nn);
              remapPath(path, np);
              if (state.path) updateCrumbs();
            }
            await refreshLibrary();
          } catch (e) {
            toast(e.message || 'Erreur', 'error');
          }
        },
      },
    ],
  });
}

export function FONT_OPTIONS() {
  return FONTS_LIST.map((f) => [f.id, f.label]);
}

export async function renameItem(p, current, isChapter) {
  const name = await promptModal(isChapter ? 'Renommer le chapitre' : 'Renommer le dossier', current, '', { fileName: true });
  if (!name || name === current) return;
  try {
    if (state.path && inside(state.path, p)) await saveNow();
    const np = await api.rename(p, name);
    remapPath(p, np);
    if (state.path) {
      updateCrumbs();
      document.title = `${state.name} — Skript`;
    }
    await refreshLibrary();
  } catch (e) {
    toast(e.message || 'Impossible de renommer', 'error');
  }
}

export async function deleteItem(p, name, isChapter, count = 0) {
  const ok = await confirmModal(
    isChapter ? 'Supprimer ce chapitre ?' : 'Supprimer ce dossier ?',
    isChapter ? `« ${name} » sera envoyé à la corbeille de Windows (tu pourras le récupérer).` : `Le dossier « ${name} »${count ? ` et ses ${count} chapitre${count > 1 ? 's' : ''}` : ''} seront envoyés à la corbeille de Windows.`
  );
  if (!ok) return;
  try {
    const affectsOpen = state.path && inside(state.path, p);
    const wasDirty = state.dirty;
    if (affectsOpen) {
      clearTimeout(saveTimer);
      state.dirty = false;
    }
    let how = 'trash';
    try {
      how = await api.trash(p);
    } catch (err) {
      if (affectsOpen) {
        state.dirty = wasDirty; 
        if (wasDirty) markDirty();
      }
      throw err;
    }
    if (affectsOpen) {
      state.path = null;
      closeDoc();
    }
    if (state.targetDir && inside(state.targetDir, p)) state.targetDir = null;
    await refreshLibrary();
    toast(how === 'internal' ? 'Corbeille Windows indisponible : déplacé dans le dossier caché « .corbeille » du dossier des cours' : 'Envoyé à la corbeille');
  } catch (e) {
    toast(cleanError(e) || 'Impossible de supprimer', 'error');
  }
}

export function toggleSidebar() {
  app.classList.toggle('no-sidebar');
  localStorage.setItem('seyes:sidebar', app.classList.contains('no-sidebar') ? '0' : '1');
}
