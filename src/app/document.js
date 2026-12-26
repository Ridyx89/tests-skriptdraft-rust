import { EditorState } from '@tiptap/pm/state';
import { FORMAT_VERSION, migrate } from '../format.js';
import { baseOf, dirOf, SEP } from './paths.js';
import { ann, api, editor, state, toolbar } from './core.js';
import { crumbs, docCrumb, paper, saveState, scroller, welcome } from './layout.js';
import { getSettings, localeOf } from '../settings.js';
import { h, openModal, toast } from '../modal.js';
import { lastKey, refreshLibrary, renderTree } from './library.js';
import { refreshLook, updateStatus } from './pages.js';

export let saveTimer = null;

export function setSaveState(kind, txt) {
  saveState.className = `save-state ${kind}${state.path ? '' : ' hidden'}`;
  saveState.querySelector('.txt').textContent = txt;
  window.dispatchEvent(new CustomEvent('seyes:savestate', { detail: { kind } }));
}

// Délai d'écriture : plus long dans un dossier synchronisé (OneDrive, Dropbox…) pour éviter les conflits.
export const autosaveDelay = () => {
  const base = getSettings().autosaveMs || 700;
  return state.sync && state.sync.synced && getSettings().syncAdapt !== false ? Math.max(base, 2500) : base;
};

export function markDirty() {
  if (!state.path || state.readOnly) return;
  state.dirty = true;
  setSaveState('saving', 'Modifications…');
  window.dispatchEvent(new Event('seyes:edited'));
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => saveNow(), autosaveDelay());
}

export function snapshot() {
  const base = { ...(state.data || {}) };
  delete base.origVersion;
  delete base.readOnly;
  return { ...base, app: 'Seyes', version: FORMAT_VERSION, title: state.name, font: state.font, writing: state.writing, page: state.page, annotations: ann ? ann.list() : state.annotations, doc: editor.getJSON(), updatedAt: new Date().toISOString() };
}

export let saveChain = Promise.resolve();

const saveTimes = [];
export function saveNow(manual = false) {
  if (manual) {
    const now = Date.now();
    while (saveTimes.length && now - saveTimes[0] >= 1000) saveTimes.shift();
    if (saveTimes.length >= 2) {
      toast('Trop de sauvegardes : 2 par seconde maximum', 'error');
      return Promise.resolve();
    }
    saveTimes.push(now);
  }
  clearTimeout(saveTimer);
  saveChain = saveChain.then(() => doSave(manual)).catch(() => {});
  return saveChain;
}

export async function doSave(manual) {
  if (!state.path || state.readOnly) {
    if (manual && state.readOnly) toast('Ce cours vient d\'une version plus récente : il est en lecture seule', 'error');
    return;
  }
  if (!state.dirty && !manual) return;
  const path = state.path;
  try {
    state.saving = true;
    setSaveState('saving', 'Enregistrement…');
    ann && ann.flush && (state.annotations = ann.list());
    state.dirty = false;
    if (state.sync && state.sync.synced && getSettings().syncAdapt !== false && state.data && state.data.updatedAt) {
      // verrou de sécurité : si le client de synchronisation a déposé une version plus récente, on la garde dans l'historique
      try {
        const disk = await api.readFile(path);
        if (disk && disk.updatedAt && disk.updatedAt > state.data.updatedAt) {
          await api.backupFile(path, 'sync-conflit');
          toast('Une version plus récente est arrivée par la synchronisation : elle est conservée dans l’historique du cours', 'error');
        }
      } catch (_) {}
    }
    state.data = snapshot();
    await api.writeFile(path, state.data);
    if (!state.dirty) setSaveState('', 'Enregistré');
    if (manual) toast('Cours enregistré ✓');
  } catch (e) {
    state.dirty = true;
    setSaveState('error', 'Erreur d\'enregistrement');
    toast('Impossible d\'enregistrer : ' + (e.message || e), 'error');
  } finally {
    state.saving = false;
  }
}

export function loadContent(json) {
  let doc;
  try {
    doc = editor.schema.nodeFromJSON(json && json.type === 'doc' ? json : { type: 'doc', content: [{ type: 'paragraph' }] });
  } catch (e) {
    console.error(e);
    state.readOnly = true;
    toast('Ce cours contient des éléments inconnus (version plus récente ?). Il est ouvert vide, sans écraser le fichier.', 'error');
    doc = editor.schema.nodeFromJSON({ type: 'doc', content: [{ type: 'paragraph' }] });
  }
  editor.view.updateState(EditorState.create({ doc, plugins: editor.state.plugins }));
  editor.setEditable(!state.readOnly);
  updateStatus();
  toolbar.refresh();
}

export function updateCrumbs() {
  crumbs.replaceChildren();
  let parts = [];
  if (state.external) parts = ['Fichier externe'];
  else if (state.path) {
    const rel = state.path.slice(state.root.length).replace(/^[\\/]/, '');
    parts = rel.split(SEP);
    parts.pop();
  }
  parts.forEach((x) => crumbs.append(h('span', { class: 'subject-name' }, x), h('span', { class: 'sep' }, '›')));
  docCrumb.textContent = state.name + (state.readOnly ? ' (lecture seule)' : '');
  crumbs.append(docCrumb);
}

export async function openPath(p, { external = false, preview = false } = {}) {
  if (state.path === p) {
    if (!preview) window.dispatchEvent(new CustomEvent('seyes:opened', { detail: { path: p, preview: false, same: true } }));
    return;
  }
  await saveNow();
  try {
    const raw = await api.readFile(p);
    const data = migrate(raw);
    if (data.origVersion < FORMAT_VERSION && !data.readOnly) {
      try {
        await api.backupFile(p, `v${data.origVersion}`);
      } catch (_) {}
    }
    state.path = p;
    state.data = data;
    state.dirty = false;
    state.external = external;
    state.readOnly = !!data.readOnly;
    state.name = baseOf(p).replace(/\.(skdt|cahier)$/i, '');
    state.page = data.page;
    state.annotations = data.annotations || [];
    ann.set(state.annotations);
    state.font = data.font || 'inter';
    state.writing = data.writing && typeof data.writing === 'object' ? { font: String(data.writing.font || ''), size: +data.writing.size || 0 } : { font: '', size: 0 };
    if (!external) state.targetDir = dirOf(p);
    updateCrumbs();
    document.title = `${state.name} — Skript Draft`;
    loadContent(data.doc);
    await refreshLook();
    welcome.classList.remove('show');
    crumbs.classList.remove('hidden');
    setSaveState('', state.readOnly ? 'Lecture seule' : 'Enregistré');
    if (state.readOnly) toast('Cours créé par une version plus récente de Skript : lecture seule', 'error');
    if (!external) localStorage.setItem(lastKey(), p);
    scroller.scrollTop = 0;
    paper.classList.remove('opening');
    void paper.offsetWidth;
    paper.classList.add('opening');
    renderTree();
    window.dispatchEvent(new CustomEvent('seyes:opened', { detail: { path: p, preview, external } }));
    setTimeout(() => editor.commands.focus('end'), 30);
  } catch (e) {
    console.error(e);
    if (/CORRUPT/.test(String(e && (e.code || e.message)))) return offerRecovery(p, external);
    toast('Impossible d\'ouvrir ce fichier', 'error');
  }
}

export async function offerRecovery(p, external) {
  let list = [];
  try {
    list = await api.findBackups(p);
  } catch (_) {}
  const fmt = (ms) => new Date(ms).toLocaleString(localeOf());
  if (!list.length) {
    openModal({
      title: 'Ce cours est illisible',
      body: h('div', { class: 'set-body' }, h('p', { class: 'modal-text' }, 'Le fichier est abîmé et aucune copie de secours n\'a été trouvée à côté. Rien n\'a été modifié : tu peux le récupérer dans l\'explorateur (ou dans la corbeille) avant de le supprimer.')),
      actions: [{ label: 'Afficher le fichier', run: (close) => (api.reveal(p), close()) }, { label: 'Fermer', primary: true, run: (close) => close() }],
    });
    return;
  }
  const best = list[0];
  openModal({
    title: 'Ce cours est abîmé : restaurer une copie ?',
    body: h('div', { class: 'set-body' }, h('p', { class: 'modal-text' }, `Le fichier n'est pas lisible, mais une copie de secours du ${fmt(best.mtime)} a été trouvée (${best.name}, ${Math.max(1, Math.round(best.size / 1024))} Ko). Elle remplacera le cours ; le fichier abîmé est gardé à côté (extension « .corrompu »).`)),
    actions: [
      { label: 'Plus tard', run: (close) => close() },
      {
        label: 'Restaurer cette copie',
        primary: true,
        run: async (close) => {
          close();
          try {
            await api.restoreBackup(p, best.path);
            toast('Copie de secours restaurée ✓');
            await refreshLibrary();
            await openPath(p, { external });
          } catch (e) {
            toast('Restauration impossible : ' + (e.message || e), 'error');
          }
        },
      },
    ],
  });
}

export function closeDoc() {
  state.path = null;
  state.data = null;
  state.dirty = false;
  state.readOnly = false;
  state.annotations = [];
  ann.set([]);
  state.name = '';
  crumbs.replaceChildren();
  document.title = 'Skript Draft';
  loadContent(null);
  welcome.classList.add('show');
  crumbs.classList.add('hidden');
  saveState.classList.add('hidden');
  localStorage.removeItem(lastKey());
  renderTree();
  window.dispatchEvent(new Event('seyes:closed'));
}
