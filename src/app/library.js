import { blocked } from '../feature-lock.js';
import { api, colorFor, state } from './core.js';
import { baseOf, dirOf, inside, sepOf } from './paths.js';
import { deleteItem, newChapter, newFolder, renameItem, renderClasseurBtn, subjectSettings } from './library-actions.js';
import { h, toast } from '../modal.js';
import { icon, menu } from '../toolbar.js';
import { exportSubjectPack, importDocuments } from './import-export.js';
import { openPath, saveNow, updateCrumbs } from './document.js';
import { showContextMenu } from '../ctxmenu.js';
import { tree } from './layout.js';

export const lastKey = () => `seyes:last:${state.classeur.id}`;

export const collapsedKey = () => `seyes:collapsed:${state.classeur.id}`;

export const toRel = (p) => (p.startsWith(state.root) ? p.slice(state.root.length).replace(/^[\\/]/, '') : p);

export const fromRel = (rel) => (rel ? `${state.root}${sepOf(state.root)}${rel.replace(/[\\/]/g, sepOf(state.root))}` : state.root);

export function loadCollapsed() {
  try {
    const raw = JSON.parse(localStorage.getItem(collapsedKey()) || localStorage.getItem('seyes:collapsed') || '[]');
    state.collapsed = new Set(raw.map((p) => (p.startsWith(state.root) ? p : fromRel(p))));
  } catch (_) {
    state.collapsed = new Set();
  }
}

export function saveCollapsed() {
  localStorage.setItem(collapsedKey(), JSON.stringify([...state.collapsed].map(toRel)));
}

export const flat = new Map();

export function indexTree(nodes, parentPath) {
  for (const n of nodes) {
    flat.set(n.path, { node: n, parentPath });
    if (n.children) indexTree(n.children, n.path);
  }
}

export const siblingsOf = (parentPath) => (parentPath === state.root ? state.tree : flat.get(parentPath)?.node.children || []);

export const countFiles = (n) => (n.type === 'file' ? 1 : (n.children || []).reduce((a, c) => a + countFiles(c), 0));

export async function refreshLibrary(opts = {}) {
  const lib = await api.listLibrary();
  state.root = lib.root;
  state.tree = lib.tree || [];
  if (lib.classeur) state.classeur = lib.classeur;
  state.classeurs = lib.classeurs || [];
  state.storage = lib.storage || null;
  loadCollapsed();
  renderClasseurBtn();
  flat.clear();
  indexTree(state.tree, state.root);
  updateCollapseButton();
  window.dispatchEvent(new Event('seyes:library'));
  if (opts.noRender) return; 
  renderTree(!!opts.flip);
  if (state.path && !state.external) updateCrumbs();
}

export function collapseAll() {
  const folders = [...flat].filter(([, { node }]) => node.type === 'folder').map(([p]) => p);
  const hasExpanded = hasVisibleExpandedFolder(state.tree);
  state.collapsed = new Set(hasExpanded ? folders : []);
  saveCollapsed();
  renderTree();
  updateCollapseButton();
}

function updateCollapseButton() {
  const button = document.getElementById('collapse-folders');
  if (!button) return;
  const folders = [...flat.values()].some(({ node }) => node.type === 'folder');
  const expand = folders && !hasVisibleExpandedFolder(state.tree);
  button.title = expand ? 'Tout déplier' : 'Tout replier';
  button.setAttribute('aria-label', button.title);
  button.disabled = folders.length === 0;
  button.classList.toggle('expand-all', expand);
}

function hasVisibleExpandedFolder(nodes) {
  for (const node of nodes) {
    if (node.type !== 'folder') continue;
    if (!state.collapsed.has(node.path)) return true;
  }
  return false;
}

export function remapPath(oldP, newP) {
  window.dispatchEvent(new CustomEvent('seyes:remap', { detail: { from: oldP, to: newP } }));
  if (state.path && inside(state.path, oldP)) {
    state.path = newP + state.path.slice(oldP.length);
    localStorage.setItem(lastKey(), state.path);
    state.name = baseOf(state.path).replace(/\.(skdt|cahier)$/i, '');
  }
  if (state.targetDir && inside(state.targetDir, oldP)) state.targetDir = newP + state.targetDir.slice(oldP.length);
  const col = [...state.collapsed].map((c) => (inside(c, oldP) ? newP + c.slice(oldP.length) : c));
  state.collapsed = new Set(col);
  saveCollapsed();
}

export let dragNode = null;

export const clearDrop = () => document.querySelectorAll('.drop-before,.drop-after,.drop-into').forEach((r) => r.classList.remove('drop-before', 'drop-after', 'drop-into'));

export const zoneFor = (e, row, node) => {
  const r = row.getBoundingClientRect();
  const y = (e.clientY - r.top) / r.height;
  if (node.type === 'folder') return y < 0.25 ? 'before' : y > 0.75 ? 'after' : 'into';
  return y < 0.5 ? 'before' : 'after';
};

export const canDrop = (src, target, zone) => {
  if (!src || src.path === target.path) return false;
  if (inside(target.path, src.path)) return false;
  if (zone === 'into' && target.type !== 'folder') return false;
  return true;
};

export async function moveNode(src, destDir, before) {
  try {
    await saveNow();
    let newPath = src.path;
    if (dirOf(src.path) !== destDir) {
      newPath = await api.move(src.path, destDir);
      remapPath(src.path, newPath);
    }
    if (before) {
      await refreshLibrary({ noRender: true });
      const names = siblingsOf(destDir).map((n) => n.fsName).filter((n) => n !== baseOf(newPath));
      let idx = names.indexOf(before.target.fsName);
      if (idx < 0) idx = names.length;
      names.splice(before.zone === 'after' ? idx + 1 : idx, 0, baseOf(newPath));
      await api.setOrder(destDir === state.root ? null : destDir, names);
    }
    state.collapsed.delete(destDir);
    await refreshLibrary({ flip: true });
  } catch (e) {
    toast(e.message || 'Déplacement impossible', 'error');
    await refreshLibrary();
  }
}

export async function dropOn(src, target, zone) {
  if (zone === 'into') return moveNode(src, target.path, null);
  const parent = flat.get(target.path)?.parentPath || state.root;
  return moveNode(src, parent, { target, zone });
}

export async function stepNode(node, dir) {
  
  const parent = dirOf(node.path);
  if (parent !== state.root && !flat.has(parent)) return;
  const names = siblingsOf(parent).map((n) => n.fsName);
  const i = names.indexOf(baseOf(node.path));
  const j = i + dir;
  if (i < 0 || j < 0 || j >= names.length) return;
  [names[i], names[j]] = [names[j], names[i]];
  await api.setOrder(parent === state.root ? null : parent, names);
  await refreshLibrary({ flip: true });
}

export function attachDnd(row, node) {
  row.draggable = true;
  row.addEventListener('dragstart', (e) => {
    if (blocked('tree-drag')) return e.preventDefault();
    dragNode = node;
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', node.path);
    row.classList.add('dragging');
  });
  row.addEventListener('dragend', () => {
    dragNode = null;
    clearDrop();
    row.classList.remove('dragging');
  });
  row.addEventListener('dragover', (e) => {
    if (!dragNode) return;
    const z = zoneFor(e, row, node);
    if (!canDrop(dragNode, node, z)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    clearDrop();
    row.classList.add(`drop-${z}`);
  });
  row.addEventListener('dragleave', (e) => {
    if (!row.contains(e.relatedTarget)) row.classList.remove('drop-before', 'drop-after', 'drop-into');
  });
  row.addEventListener('drop', async (e) => {
    e.preventDefault();
    e.stopPropagation();
    const z = zoneFor(e, row, node);
    clearDrop();
    if (dragNode && canDrop(dragNode, node, z)) await dropOn(dragNode, node, z);
  });
}

export function matches(node) {
  if (!state.filter) return true;
  if (node.name.toLowerCase().includes(state.filter)) return true;
  return node.type === 'folder' && node.children.some(matches);
}

export function folderItems(n) {
  const isSubject = dirOf(n.path) === state.root;
  return [
    { title: n.name },
    { icon: 'FilePlus', label: 'Nouveau chapitre ici', run: () => newChapter(n.path) },
    { icon: 'FolderPlus', label: 'Nouveau sous-dossier', run: () => newFolder(n.path) },
    { icon: 'FileUp', label: 'Importer un document ici…', run: () => ((state.targetDir = n.path), importDocuments()) },
    '-',
    { icon: 'Palette', label: isSubject ? 'Paramètres de la matière…' : 'Paramètres du dossier…', run: () => subjectSettings(n) },
    { icon: 'Pencil', label: 'Renommer', run: () => renameItem(n.path, n.name, false) },
    { icon: 'ArrowUp', label: 'Monter', run: () => stepNode(n, -1) },
    { icon: 'ArrowDown', label: 'Descendre', run: () => stepNode(n, 1) },
    { icon: 'FolderSearch', label: 'Afficher dans l\'explorateur', run: () => api.reveal(n.path) },
    '-',
    { icon: 'Package', label: 'Exporter toute la matière (PDF)…', run: () => exportSubjectPack(n) },
    '-',
    { icon: 'Trash2', label: 'Supprimer le dossier', danger: true, run: () => deleteItem(n.path, n.name, false, countFiles(n)) },
  ];
}

export function chapterItems(n) {
  return [
    { title: n.name },
    { icon: 'FileText', label: 'Ouvrir', run: () => openPath(n.path) },
    { icon: 'Pencil', label: 'Renommer', run: () => renameItem(n.path, n.name, true) },
    { icon: 'ArrowUp', label: 'Monter', run: () => stepNode(n, -1) },
    { icon: 'ArrowDown', label: 'Descendre', run: () => stepNode(n, 1) },
    { icon: 'FolderSearch', label: 'Afficher dans l\'explorateur', run: () => api.reveal(n.path) },
    '-',
    { icon: 'Trash2', label: 'Supprimer le chapitre', danger: true, run: () => deleteItem(n.path, n.name, true) },
  ];
}

export function folderMenu(btn, row, n) {
  row.classList.add('menu-open');
  menu(btn, folderItems(n).filter((i) => !i.title));
  const obs = new MutationObserver(() => {
    if (!document.querySelector('.popover')) {
      row.classList.remove('menu-open');
      obs.disconnect();
    }
  });
  obs.observe(document.body, { childList: true });
}

export function renderNodes(nodes, container, depth) {
  for (const n of nodes) {
    if (!matches(n)) continue;
    if (n.type === 'folder') {
      const collapsed = state.collapsed.has(n.path) && !state.filter;
      const row = h('div', { 'data-path': n.path, class: `row folder-row ${state.targetDir === n.path ? 'selected' : ''}`, style: `padding-left:${8 + depth * 14}px` }, icon('ChevronDown'), icon((n.meta && n.meta.icon) || 'Folder'), h('span', { class: 'label', title: n.name }, n.name));
      row.firstChild.classList.add('chev');
      row.querySelector('svg.lucide:nth-of-type(2)')?.style.setProperty('color', (n.meta && n.meta.color) || colorFor(n.name));
      const add = h('button', { class: 'icon-btn', title: 'Nouveau chapitre dans ce dossier' }, icon('Plus'));
      add.addEventListener('click', (e) => (e.stopPropagation(), newChapter(n.path)));
      const sub = h('button', { class: 'icon-btn', title: 'Nouveau sous-dossier' }, icon('FolderPlus'));
      sub.addEventListener('click', (e) => (e.stopPropagation(), newFolder(n.path)));
      const more = h('button', { class: 'icon-btn', title: 'Options' }, icon('Ellipsis'));
      more.addEventListener('click', (e) => (e.stopPropagation(), folderMenu(more, row, n)));
      row.append(h('div', { class: 'row-actions' }, add, sub, more));
      const kids = h('div', { class: 'children' });
      renderNodes(n.children, kids, depth + 1);
      if (!n.children.length) kids.append(h('div', { class: 'empty-subject', style: `padding-left:${30 + depth * 14}px` }, 'Dossier vide'));
      const wrap = h('div', { class: `subject ${collapsed ? 'collapsed' : ''}` }, row, kids);
      row.addEventListener('click', () => {
        state.targetDir = n.path;
        if (state.collapsed.has(n.path)) state.collapsed.delete(n.path);
        else state.collapsed.add(n.path);
        saveCollapsed();
        wrap.classList.toggle('collapsed');
        updateCollapseButton();
        tree.querySelectorAll('.folder-row.selected').forEach((r) => r.classList.remove('selected'));
        row.classList.add('selected');
      });
      row.addEventListener('dblclick', (e) => (e.preventDefault(), renameItem(n.path, n.name, false)));
      row.addEventListener('contextmenu', (e) => (e.preventDefault(), e.stopPropagation(), showContextMenu(e.clientX, e.clientY, folderItems(n))));
      attachDnd(row, n);
      container.append(wrap);
    } else {
      const row = h('div', { 'data-path': n.path, class: `row chapter-row ${n.path === state.path ? 'active' : ''} ${n.locked ? 'has-lock' : ''}`, style: `padding-left:${30 + depth * 14}px` }, icon('FileText'), h('span', { class: 'label', title: n.name }, n.name), n.locked ? h('span', { title: 'Cours protégé par mot de passe', style: 'display:inline-flex; opacity:.65;' }, icon('Lock')) : '');
      const more = h('button', { class: 'icon-btn', title: 'Options' }, icon('Ellipsis'));
      more.addEventListener('click', (e) => {
        e.stopPropagation();
        menu(more, chapterItems(n).filter((i) => !i.title));
      });
      row.append(h('div', { class: 'row-actions' }, more));
      row.addEventListener('click', () => openPath(n.path, { preview: true }));
      row.addEventListener('dblclick', () => openPath(n.path, { preview: false }));
      row.addEventListener('auxclick', (e) => e.button === 1 && (e.preventDefault(), openPath(n.path, { preview: false })));
      row.addEventListener('contextmenu', (e) => (e.preventDefault(), e.stopPropagation(), showContextMenu(e.clientX, e.clientY, chapterItems(n))));
      attachDnd(row, n);
      container.append(row);
    }
  }
}

export 
function renderTree(flip = false) {
  if (!flip) delete tree.dataset.silent; 
  const before = new Map();
  if (flip) tree.querySelectorAll('.row[data-path]').forEach((r) => before.set(r.dataset.path, r.getBoundingClientRect().top));
  renderTreeNodes();
  if (!flip) return;
  tree.dataset.silent = '1';
  const moved = [];
  if (document.documentElement.dataset.anim !== 'off') {
    tree.querySelectorAll('.row[data-path]').forEach((r) => {
      const old = before.get(r.dataset.path);
      if (old == null) return;
      const d = old - r.getBoundingClientRect().top;
      if (Math.abs(d) < 1) return;
      r.style.transition = 'none';
      r.style.transform = `translateY(${d}px)`;
      moved.push(r);
    });
  }
  
  const end = () => moved.forEach((r) => (r.style.transition = r.style.transform = ''));
  if (!moved.length) return end();
  void tree.offsetHeight;
  requestAnimationFrame(() => {
    moved.forEach((r) => {
      r.style.transition = 'transform 0.3s cubic-bezier(0.2, 0.8, 0.2, 1)';
      r.style.transform = '';
    });
    setTimeout(end, 340);
  });
}

export function renderTreeNodes() {
  tree.replaceChildren();
  if (!state.tree.length) tree.append(h('div', { class: 'empty-subject', style: 'padding:10px' }, 'Aucun dossier. Clique sur ', icon('FolderPlus'), ' pour en créer un.'));
  renderNodes(state.tree, tree, 0);
  if (state.filter && !tree.children.length) tree.append(h('div', { class: 'empty-subject', style: 'padding:10px' }, 'Aucun résultat'));
}

export function initLibrary() {
  tree.addEventListener('dragover', (e) => {
    if (dragNode && e.target === tree) {
      e.preventDefault();
      tree.classList.add('drop-root');
    }
  });

  tree.addEventListener('dragleave', (e) => e.target === tree && tree.classList.remove('drop-root'));

  tree.addEventListener('drop', async (e) => {
    tree.classList.remove('drop-root');
    if (dragNode && e.target === tree) {
      e.preventDefault();
      await moveNode(dragNode, state.root, null);
    }
  });
}
