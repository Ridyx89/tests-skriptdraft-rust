// Onglets de documents ouverts : navigation multi-cours (aperçu / épinglage, ctrl+Tab, restauration).
import { isBlocked } from '../feature-lock.js';
import { api, colorFor, state } from './core.js';
import { closeDoc, openPath, saveNow } from './document.js';
import { flat, fromRel, renderTree, toRel } from './library.js';
import { getSettings } from '../settings.js';
import { h, openModal } from '../modal.js';
import { icon } from '../toolbar.js';
import { mainCol, toolbarEl, tree } from './layout.js';
import { showContextMenu } from '../ctxmenu.js';
import { SEP } from './paths.js';

let bar;
let saveKind = '';
let list = []; // [{ path, pinned }]
const isUnsaved = () => !!(state.path && !state.readOnly && (state.dirty || state.saving || saveKind === 'saving' || saveKind === 'error'));

/** Message de validation avant de fermer un document non enregistré (ou en cours d'enregistrement). */
function confirmClose(names) {
  return new Promise((resolve) => {
    if (!isUnsaved()) return resolve(true);
    openModal({
      title: 'Fermer ce document ?',
      body: h('p', { class: 'modal-text' }, state.saving || saveKind === 'saving' ? `« ${state.name} » est en cours d’enregistrement. Ferme-le quand l’enregistrement est terminé pour ne rien perdre.` : `« ${state.name} » contient des modifications qui ne sont pas encore enregistrées.`),
      onClose: (v) => resolve(v === 'save' ? 'save' : v === 'discard' ? true : false),
      actions: [
        { label: 'Annuler', run: (close) => close(null) },
        { label: 'Fermer quand même', danger: true, run: (close) => close('discard') },
        { label: 'Enregistrer et fermer', primary: true, run: (close) => close('save') },
      ],
    });
    void names;
  });
}
const guardClose = async (paths) => {
  if (!paths.includes(state.path)) return true;
  const r = await confirmClose();
  if (r === 'save') {
    await saveNow(true);
    return true;
  }
  return r === true;
};
const key = () => `seyes:tabs:${state.classeur.id}`;
const nameOf = (p) => p.split(/[\\/]/).pop().replace(/\.(skdt|cahier)$/i, '');
const subjectOf = (p) => {
  const rel = toRel(p).split(SEP);
  return rel.length > 1 ? rel[0] : '';
};

function persist() {
  try {
    localStorage.setItem(key(), JSON.stringify({ tabs: list.map((t) => ({ rel: toRel(t.path), pinned: t.pinned })), active: state.path ? toRel(state.path) : '' }));
  } catch (_) {}
}

export function pinTab(path = state.path) {
  const t = list.find((x) => x.path === path);
  if (t && !t.pinned) {
    t.pinned = true;
    render();
  }
}

function register(path, preview) {
  if (isBlocked('multi-tabs')) list = list.filter((x) => x.path === path);
  let t = list.find((x) => x.path === path);
  if (t) {
    if (!preview) t.pinned = true;
  } else {
    const prevIdx = list.findIndex((x) => !x.pinned);
    t = { path, pinned: !preview };
    if (preview && prevIdx >= 0) list[prevIdx] = t; // l'aperçu est remplacé au clic suivant
    else {
      if (prevIdx >= 0 && !preview) {
        /* un nouvel onglet épinglé n'écrase pas l'aperçu */
      }
      const at = list.findIndex((x) => x.path === state.path);
      if (getSettings().tabOpenPos === 'next' && at >= 0) list.splice(at + 1, 0, t);
      else list.push(t);
    }
  }
  render(true);
}

async function closeTab(path) {
  const i = list.findIndex((t) => t.path === path);
  if (i < 0) return;
  if (!(await guardClose([path]))) return;
  const el = bar.querySelector(`[data-path="${CSS.escape(path)}"]`);
  const wasActive = state.path === path;
  list.splice(i, 1);
  if (el && document.documentElement.dataset.anim !== 'off') {
    el.classList.add('closing');
    await new Promise((r) => setTimeout(r, 200));
  }
  if (wasActive) {
    const next = list[Math.min(i, list.length - 1)];
    if (next) await openPath(next.path);
    else closeDoc();
  }
  render();
}

async function closeMany(paths) {
  if (!(await guardClose(paths))) return;
  const keepActive = paths.includes(state.path);
  list = list.filter((t) => !paths.includes(t.path));
  if (keepActive) {
    if (list[0]) await openPath(list[0].path);
    else closeDoc();
  }
  render();
}

function reveal(path) {
  const parts = toRel(path).split(SEP);
  let acc = fromRel('');
  for (let i = 0; i < parts.length - 1; i++) {
    acc = fromRel(parts.slice(0, i + 1).join(SEP));
    state.collapsed.delete(acc);
  }
  const side = document.getElementById('sidebar');
  if (side) side.classList.remove('searching');
  document.documentElement.classList.remove('no-sidebar');
  document.getElementById('app')?.classList.remove('no-sidebar');
  renderTree();
  requestAnimationFrame(() => {
    const row = tree.querySelector(`.row[data-path="${CSS.escape(path)}"]`);
    if (row) {
      row.scrollIntoView({ block: 'center', behavior: 'smooth' });
      row.classList.add('flash');
      setTimeout(() => row.classList.remove('flash'), 1400);
    }
  });
}

function tabMenu(e, t) {
  e.preventDefault();
  const i = list.findIndex((x) => x.path === t.path);
  showContextMenu(e.clientX, e.clientY, [
    { icon: 'X', label: 'Fermer', run: () => closeTab(t.path) },
    { icon: 'XCircle', label: 'Fermer les autres', run: () => closeMany(list.filter((x) => x.path !== t.path).map((x) => x.path)) },
    { icon: 'ArrowRightToLine', label: 'Fermer à droite', run: () => closeMany(list.slice(i + 1).map((x) => x.path)) },
    '-',
    { icon: 'Pin', label: t.pinned ? 'Onglet épinglé' : 'Épingler l’onglet', run: () => pinTab(t.path) },
    { icon: 'FolderSearch', label: 'Afficher dans le classeur', run: () => reveal(t.path) },
  ]);
}

function render(scrollToActive = false) {
  if (!bar) return;
  list = list.filter((t) => t.path);
  bar.classList.toggle('empty', list.length === 0);
  bar.replaceChildren(
    ...list.map((t) => {
      const sub = subjectOf(t.path);
      const el = h('div', { class: `doc-tab ${t.path === state.path ? 'active' : ''} ${t.pinned ? '' : 'preview'} ${t.path === state.path && isUnsaved() ? 'dirty' : ''}`, 'data-path': t.path, role: 'tab', title: `${sub ? `${sub} › ` : ''}${nameOf(t.path)}` },
        h('span', { class: 'tab-dot', style: `background:${(flat.get(sub ? fromRel(sub) : '') && flat.get(fromRel(sub)).node.meta && flat.get(fromRel(sub)).node.meta.color) || colorFor(sub || nameOf(t.path))}` }),
        icon('FileText'),
        h('span', { class: 'tab-title' }, nameOf(t.path)),
        sub ? h('span', { class: 'tab-sub' }, sub) : null,
        h('span', { class: 'tab-led', title: 'Enregistrement en cours' }),
        h('button', { class: 'tab-x', type: 'button', title: 'Fermer (Ctrl+W)', 'aria-label': 'Fermer', onclick: (e) => (e.stopPropagation(), closeTab(t.path)) }, icon('X')));
      el.addEventListener('click', () => t.path !== state.path && openPath(t.path));
      el.addEventListener('dblclick', () => (getSettings().tabClose === 'quick' ? closeTab(t.path) : pinTab(t.path)));
      el.addEventListener('auxclick', (e) => {
        if (e.button === 1) {
          e.preventDefault();
          closeTab(t.path);
        }
      });
      el.addEventListener('mousedown', (e) => e.button === 1 && e.preventDefault());
      el.addEventListener('contextmenu', (e) => tabMenu(e, t));
      return el;
    })
  );
  if (scrollToActive) {
    const a = bar.querySelector('.doc-tab.active');
    if (a) a.scrollIntoView({ inline: 'nearest', block: 'nearest', behavior: 'smooth' });
  }
  persist();
}

function cycle(dir) {
  if (list.length < 2) return;
  const i = Math.max(0, list.findIndex((t) => t.path === state.path));
  openPath(list[(i + dir + list.length) % list.length].path);
}

export function initDocTabs() {
  bar = h('div', { class: 'doc-tabs empty', role: 'tablist', 'aria-label': 'Documents ouverts' });
  mainCol.insertBefore(bar, toolbarEl);
  bar.addEventListener('wheel', (e) => {
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      bar.scrollLeft += e.deltaY;
      e.preventDefault();
    }
  }, { passive: false });

  window.addEventListener('seyes:opened', (e) => {
    const { path, preview, external } = e.detail || {};
    if (!path || external) return;
    register(path, !!preview);
  });
  window.addEventListener('seyes:edited', () => state.path && pinTab(state.path));
  window.addEventListener('seyes:savestate', (e) => {
    saveKind = (e.detail && e.detail.kind) || '';
    bar.querySelectorAll('.doc-tab').forEach((t) => t.classList.toggle('dirty', t.dataset.path === state.path && (saveKind === 'saving' || saveKind === 'error')));
  });
  window.addEventListener('seyes:closed', () => render());
  window.addEventListener('seyes:remap', (e) => {
    const { from, to } = e.detail;
    for (const t of list) if (t.path === from || t.path.startsWith(from + '/') || t.path.startsWith(from + '\\')) t.path = to + t.path.slice(from.length);
    render();
  });
  let restored = false;
  window.addEventListener('seyes:library', () => {
    if (!restored) {
      restored = true;
      try {
        const saved = JSON.parse(localStorage.getItem(key()) || 'null');
        if (saved && Array.isArray(saved.tabs)) list = saved.tabs.map((t) => ({ path: fromRel(String(t.rel || '').replace(/\.cahier$/i, '.skdt')), pinned: t.pinned !== false })).filter((t) => flat.has(t.path));
      } catch (_) {}
    }
    const before = list.length;
    list = list.filter((t) => flat.has(t.path) || t.path === state.path);
    if (before !== list.length || restored) render();
  });
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey && e.key === 'Tab') {
      e.preventDefault();
      e.stopPropagation();
      cycle(e.shiftKey ? -1 : 1);
    } else if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'w' && state.path && !document.querySelector('.modal-overlay')) {
      e.preventDefault();
      e.stopPropagation();
      closeTab(state.path);
    }
  }, true);
  window.addEventListener('seyes:settings', () => render());
  window.__docTabs = { reveal, pinTab };
  void api;
}
