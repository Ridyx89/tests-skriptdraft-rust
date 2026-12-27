// des fonctions sont bloquées : seule l'interface principale sait les appliquer
try {
  if (JSON.parse(localStorage.getItem('skript:locks') || '[]').length) location.replace('./index.html');
} catch (_) {}
import { api } from './api.js';
import './styles.css';
import { EditorState } from '@tiptap/pm/state';
import { generateJSON } from '@tiptap/core';
import { installMock } from './mock.js';
import { createEditor, relayout, fileToDataUrl, PAGE } from './editor.js';
import { buildToolbar, icon, menu, closePopover } from './toolbar.js';
import { h, promptModal, confirmModal, toast } from './modal.js';
import { openMathDialog } from './math-dialog.js';
import { toClassic, fromClassic } from './keep.js';
import { exportDocx, exportMarkdown, markdownToHtml, docxToHtml } from './io.js';

installMock();

const WELCOME_HTML = `
<h1>Bienvenue dans Seyes</h1>
<p>Seyes est ton cahier numérique : tu écris tes cours sur une vraie page à <strong>grands carreaux</strong>, et tout est <mark data-color="#fff27a">enregistré automatiquement</mark>.</p>
<h2>1. Organiser ses cours</h2>
<p>À gauche, le <strong>classeur</strong> : une <em>matière</em> par dossier, un <em>chapitre</em> par cours. Survole une matière et clique sur <strong>+</strong> pour ajouter un chapitre, ou sur <strong>…</strong> pour la renommer.</p>
<h2>2. Mettre en forme</h2>
<ul>
<li><p><strong>Gras</strong> (Ctrl+B), <em>italique</em> (Ctrl+I), <u>souligné</u> (Ctrl+U), <s>barré</s></p></li>
<li><p>Surligneurs : <mark data-color="#fff27a">jaune</mark>, <mark data-color="#b8f5c8">vert</mark>, <mark data-color="#ffc2e2">rose</mark>, <mark data-color="#bfe6ff">bleu</mark> (Ctrl+Maj+H)</p></li>
<li><p>Couleurs : <span style="color:#1a4fd6">bleu stylo</span>, <span style="color:#d32f2f">rouge</span>, <span style="color:#2e7d32">vert</span></p></li>
<li><p>Indices et exposants : H<sub>2</sub>O, m<sup>2</sup></p></li>
</ul>
<h3>Raccourcis malins</h3>
<p>Tape <code>-</code> puis espace pour une liste, <code>1.</code> pour une liste numérotée, <code>##</code> pour un titre.</p>
<blockquote><p><strong>À retenir :</strong> l'encadré sert pour les définitions et les propriétés importantes.</p></blockquote>
<h2>3. Formules de maths</h2>
<p>Appuie sur <strong>Ctrl+M</strong> : par exemple <span data-type="inline-math" data-latex="\\Delta = b^2 - 4ac"></span>. Clique sur une formule pour la modifier.</p>
<div data-type="block-math" data-latex="x = \\frac{-b \\pm \\sqrt{\\Delta}}{2a}"></div>
<h2>4. Tableaux et images</h2>
<table><tr><th><p>Raccourci</p></th><th><p>Action</p></th></tr><tr><td><p>Ctrl+V</p></td><td><p>Coller une capture d'écran</p></td></tr><tr><td><p>Ctrl+E</p></td><td><p>Exporter en PDF</p></td></tr><tr><td><p>Ctrl+P</p></td><td><p>Imprimer</p></td></tr></table>
<h2>5. Mes devoirs</h2>
<ul data-type="taskList"><li data-type="taskItem" data-checked="true"><p>Installer Seyes</p></li><li data-type="taskItem" data-checked="false"><p>Créer ma première matière</p></li></ul>
<p></p>`;
const logoUrl = new URL('./logo.svg', import.meta.url).href;

// ============ État ============
const state = {
  path: null, // fichier .cahier ouvert
  subjectPath: null,
  subjectName: '',
  name: '',
  external: false,
  data: null,
  font: 'inter',
  dirty: false,
  saving: false,
  library: { subjects: [] },
  collapsed: new Set(JSON.parse(localStorage.getItem('seyes:collapsed') || '[]')),
};
const SUBJECT_COLORS = ['#3b6fe0', '#e5484d', '#30a46c', '#f76b15', '#8e4ec6', '#0d9488', '#d6409f', '#ca8a04', '#64748b'];
const colorFor = (name) => {
  let x = 0;
  for (const ch of name) x = (x * 31 + ch.charCodeAt(0)) >>> 0;
  return SUBJECT_COLORS[x % SUBJECT_COLORS.length];
};

// ============ Squelette de l'interface ============
const app = document.getElementById('app');
const tree = h('div', { id: 'tree' });
const sidebar = h(
  'aside',
  { id: 'sidebar' },
  h('div', { class: 'brand' }, h('img', { class: 'brand-logo', src: logoUrl, alt: '' }), h('div', {}, h('div', { class: 'brand-name' }, 'Seyes'), h('div', { class: 'brand-sub' }, 'Mon cahier numérique'))),
  h('div', { class: 'side-title' }, h('span', {}, 'Classeur'), h('button', { class: 'icon-btn', title: 'Nouvelle matière', onclick: () => newSubject() }, icon('FolderPlus'))),
  tree,
  h(
    'div',
    { class: 'side-footer' },
    h('button', { class: 'side-btn primary', onclick: () => newChapter() }, icon('FilePlus'), 'Nouveau chapitre'),
    h('button', { class: 'side-btn', onclick: () => api.openRoot() }, icon('FolderOpen'), 'Ouvrir le dossier du classeur')
  )
);

const subjectCrumb = h('span', { class: 'subject-name' });
const docCrumb = h('span', { class: 'doc-name', title: 'Cliquer pour renommer' });
docCrumb.addEventListener('click', () => state.path && !state.external && renameItem(state.path, state.name, true));
const crumbs = h('div', { class: 'crumbs hidden' }, subjectCrumb, h('span', { class: 'sep' }, '›'), docCrumb);
const saveState = h('div', { class: 'save-state' }, h('span', { class: 'led' }), h('span', { class: 'txt' }, 'Enregistré'));
const fileBtn = h('button', { class: 'top-btn' }, icon('FileText'), 'Fichier', icon('ChevronDown'));
fileBtn.addEventListener('click', () =>
  menu(
    fileBtn,
    [
      { icon: 'FilePlus', label: 'Nouveau chapitre', kbd: 'Ctrl+N', run: () => newChapter() },
      { icon: 'FolderOpen', label: 'Ouvrir un fichier…', kbd: 'Ctrl+O', run: () => openFile() },
      '-',
      { icon: 'Save', label: 'Enregistrer', kbd: 'Ctrl+S', run: () => saveNow(true) },
      { icon: 'Download', label: 'Enregistrer une copie (.cahier)…', kbd: 'Ctrl+Maj+S', run: () => saveCopy() },
      '-',
      { icon: 'FileDown', label: 'Exporter en PDF…', kbd: 'Ctrl+E', run: () => exportPdf() },
      { icon: 'FileType', label: 'Exporter en Word (.docx)…', run: () => exportWord() },
      { icon: 'FileOutput', label: 'Exporter en Markdown (.md)…', run: () => exportMd() },
      '-',
      { icon: 'Printer', label: 'Imprimer…', kbd: 'Ctrl+P', run: () => printDoc() },
    ],
    { align: 'right' }
  )
);
const sideToggle = h('button', { class: 'icon-btn', title: 'Afficher/masquer le classeur (Ctrl+\\)', onclick: () => toggleSidebar() }, icon('PanelLeft'));
const topbar = h(
  'header',
  { class: 'topbar' },
  sideToggle,
  crumbs,
  h('div', { class: 'spacer' }),
  saveState,
  fileBtn,
  h('button', { class: 'top-btn', title: 'Imprimer (Ctrl+P)', onclick: () => printDoc() }, icon('Printer')),
  h('button', { class: 'top-btn primary', title: 'Exporter en PDF (Ctrl+E)', onclick: () => exportPdf() }, icon('FileDown'), 'PDF')
);
const toolbarEl = h('div', { class: 'toolbar' });
const tablebarEl = h('div', { class: 'tablebar' });
const pagesEl = h('div', { id: 'pages' });
const editorEl = h('div', { id: 'editor' });
const paper = h('div', { id: 'paper', 'data-font': 'inter' }, pagesEl, editorEl);
const scroller = h('div', { id: 'scroller' }, paper);
const welcome = h(
  'div',
  { class: 'welcome' },
  h(
    'div',
    { class: 'welcome-card' },
    h('img', { src: logoUrl, alt: '' }),
    h('h2', {}, 'Bienvenue dans Seyes'),
    h('p', {}, 'Crée une matière dans le classeur, puis un chapitre pour commencer à écrire ton cours. Tout est enregistré automatiquement.'),
    h('button', { class: 'top-btn', onclick: () => newSubject() }, icon('FolderPlus'), 'Nouvelle matière'),
    h('button', { class: 'top-btn primary', onclick: () => newChapter() }, icon('FilePlus'), 'Nouveau chapitre')
  )
);
const pagesInfo = h('span', {}, 'Page 1 sur 1');
const wordsInfo = h('span', {}, '0 mot');
const zoomRange = h('input', { type: 'range', min: '50', max: '200', step: '10', value: '100' });
const zoomVal = h('span', { class: 'zv', title: 'Revenir à 100 %' }, '100 %');
const statusbar = h(
  'div',
  { class: 'statusbar' },
  pagesInfo,
  wordsInfo,
  h('div', { class: 'spacer' }),
  h('div', { class: 'zoom' }, h('button', { onclick: () => setZoom(zoom - 10) }, '−'), zoomRange, h('button', { onclick: () => setZoom(zoom + 10) }, '+'), zoomVal)
);
const mainCol = h('div', { id: 'main' }, topbar, toolbarEl, tablebarEl, h('div', { style: 'position:relative;flex:1;display:flex;min-height:0' }, scroller, welcome), statusbar);
scroller.style.flex = '1';
app.append(sidebar, mainCol);
if (localStorage.getItem('seyes:sidebar') === '0') app.classList.add('no-sidebar');

// ============ Pages (fond Seyès) ============
let pageCount = 0;
function renderPages(n) {
  pageCount = n;
  paper.style.setProperty('--pages', n);
  pagesEl.replaceChildren();
  for (let i = 0; i < n; i++) {
    const p = h('div', { class: 'page' }, h('div', { class: 'page-num' }, `${i + 1} / ${n}`));
    p.style.top = `calc(${i} * (var(--P) + var(--G)))`;
    pagesEl.append(p);
  }
  updateStatus();
}

// ============ Éditeur ============
let editor;
editor = createEditor({
  element: editorEl,
  onUpdate: () => {
    markDirty();
    updateStatus();
  },
  onSelection: () => toolbar.refresh(),
  onPages: (n) => renderPages(n),
  onMathClick: ({ latex, pos, block }) => editMath({ latex, pos, block }),
  onMathShortcut: () => insertMath(),
});
window.__editor = editor; // pratique pour déboguer

const toolbar = buildToolbar({
  root: toolbarEl,
  tablebar: tablebarEl,
  editor: () => editor,
  actions: {
    setFont: (f) => setFont(f, true),
    pickImage,
    insertMath,
  },
});
renderPages(1);

// Calage du texte sur les lignes Seyès selon la police
function calibrate() {
  const probe = h('div', { class: 'ProseMirror', style: 'position:absolute;visibility:hidden;left:0;top:0;width:150mm;padding:0;min-height:0' });
  const mk = (tag) => {
    const el = document.createElement(tag);
    const mark = document.createElement('span');
    mark.style.cssText = 'display:inline-block;width:1px;height:0;vertical-align:baseline';
    el.append('Hxg', mark);
    probe.append(el);
    return [el, mark];
  };
  const items = { p: mk('p'), h1: mk('h1'), h2: mk('h2'), h3: mk('h3') };
  paper.append(probe);
  const base = (k) => {
    const [el, mark] = items[k];
    const cs = getComputedStyle(el);
    return mark.getBoundingClientRect().top - el.getBoundingClientRect().top - parseFloat(cs.paddingTop);
  };
  const z = window.__seyesZoom || 1;
  const b = base('p') / z;
  const L = (PAGE.LINE * 96) / 25.4;
  paper.style.setProperty('--b', `${b.toFixed(2)}px`);
  // le grand titre est décalé avec du padding (et non `top`) pour ne pas couvrir la ligne suivante
  const s1 = L + b - base('h1') / z;
  paper.style.setProperty('--h1-pt', `${(((s1 % L) + L) % L).toFixed(2)}px`);
  paper.style.setProperty('--h2-shift', `${(b - base('h2') / z).toFixed(2)}px`);
  paper.style.setProperty('--h3-shift', `${(b - base('h3') / z).toFixed(2)}px`);
  probe.remove();
}

async function setFont(f, userAction = false) {
  state.font = f;
  paper.dataset.font = f;
  toolbar.setFontValue(f);
  try {
    await document.fonts.load(`16px ${getComputedStyle(editor.view.dom).fontFamily.split(',')[0]}`);
    await document.fonts.load(`bold 16px ${getComputedStyle(editor.view.dom).fontFamily.split(',')[0]}`);
  } catch (_) {}
  calibrate();
  relayout(editor);
  if (userAction) {
    markDirty();
    editor.commands.focus();
  }
}

// ============ Zoom ============
let zoom = 100;
function setZoom(v) {
  zoom = Math.max(50, Math.min(200, Math.round(v / 10) * 10));
  window.__seyesZoom = zoom / 100;
  paper.style.zoom = zoom / 100;
  zoomRange.value = zoom;
  zoomVal.textContent = `${zoom} %`;
  localStorage.setItem('seyes:zoom', zoom);
  relayout(editor);
}
zoomRange.addEventListener('input', () => setZoom(+zoomRange.value));
zoomVal.addEventListener('click', () => setZoom(100));
scroller.addEventListener(
  'wheel',
  (e) => {
    if (e.ctrlKey) {
      e.preventDefault();
      setZoom(zoom + (e.deltaY < 0 ? 10 : -10));
    }
  },
  { passive: false }
);

// ============ Barre d'état ============
function updateStatus() {
  const text = editor ? editor.state.doc.textBetween(0, editor.state.doc.content.size, ' ', ' ') : '';
  const words = (text.match(/[\p{L}\p{N}’'-]+/gu) || []).length;
  wordsInfo.textContent = `${words.toLocaleString('fr-FR')} mot${words > 1 ? 's' : ''}`;
  pagesInfo.textContent = `${pageCount} page${pageCount > 1 ? 's' : ''}`;
}

// ============ Sauvegarde ============
let saveTimer = null;
function setSaveState(kind, txt) {
  saveState.className = `save-state ${kind}${state.path ? '' : ' hidden'}`;
  saveState.querySelector('.txt').textContent = txt;
}
function markDirty() {
  if (!state.path) return;
  state.dirty = true;
  setSaveState('saving', 'Modifications…');
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => saveNow(), 700);
}
function snapshot() {
  return {
    ...(state.data || {}),
    app: 'Seyes',
    version: 1,
    title: state.name,
    font: state.font,
    doc: editor.getJSON(),
    updatedAt: new Date().toISOString(),
  };
}
async function saveNow(manual = false) {
  clearTimeout(saveTimer);
  if (!state.path) return;
  if (!state.dirty && !manual) return;
  try {
    state.saving = true;
    setSaveState('saving', 'Enregistrement…');
    state.data = snapshot();
    await api.writeFile(state.path, state.data);
    state.dirty = false;
    setSaveState('', 'Enregistré');
    if (manual) toast('Cours enregistré ✓');
  } catch (e) {
    setSaveState('error', 'Erreur d\'enregistrement');
    toast('Impossible d\'enregistrer : ' + (e.message || e), 'error');
  } finally {
    state.saving = false;
  }
}

// ============ Ouverture d'un document ============
function loadContent(json) {
  const doc = editor.schema.nodeFromJSON(json && json.type === 'doc' ? json : { type: 'doc', content: [{ type: 'paragraph' }] });
  // nouvel état = historique d'annulation vierge pour chaque cours
  editor.view.updateState(EditorState.create({ doc, plugins: editor.state.plugins }));
  updateStatus();
  toolbar.refresh();
}

async function openPath(p, { external = false } = {}) {
  if (state.path === p) return;
  await saveNow();
  try {
    const data = await api.readFile(p);
    // contenu préparé et vérifié AVANT de déclarer le cours ouvert
    const safe = (node) => {
      try {
        const converted = toClassic(node, editor.schema);
        editor.schema.nodeFromJSON(converted).check();
        return converted;
      } catch (_) {
        return { type: 'keptBlock', attrs: { json: JSON.stringify(node) } };
      }
    };
    if (!Array.isArray(data?.doc?.content)) throw new Error('Cours illisible');
    const content = { type: 'doc', content: data.doc.content.map(safe) };
    editor.schema.nodeFromJSON(content).check();
    state.path = p;
    state.data = data;
    state.dirty = false;
    state.external = external;
    const parts = p.replace(/\\/g, '/').split('/');
    state.name = parts.pop().replace(/\.cahier$/i, '');
    state.subjectName = external ? 'Fichier externe' : parts.pop();
    state.subjectPath = external ? null : p.slice(0, p.replace(/\\/g, '/').lastIndexOf('/'));
    subjectCrumb.textContent = state.subjectName;
    docCrumb.textContent = state.name;
    document.title = `${state.name} — Seyes`;
    loadContent(content);
    await setFont(data.font || 'inter');
    welcome.classList.remove('show');
    crumbs.classList.remove('hidden');
    setSaveState('', 'Enregistré');
    if (!external) localStorage.setItem('seyes:last', p);
    scroller.scrollTop = 0;
    renderTree();
    setTimeout(() => editor.commands.focus('end'), 30);
  } catch (e) {
    // rien ne doit pouvoir être enregistré par-dessus ce fichier
    if (state.path === p) closeDoc();
    toast('Impossible d\'ouvrir ce fichier. Il n’a pas été modifié.', 'error');
    console.error(e);
  }
}

function closeDoc() {
  state.path = null;
  state.data = null;
  state.dirty = false;
  subjectCrumb.textContent = '';
  docCrumb.textContent = '';
  document.title = 'Seyes';
  loadContent(null);
  welcome.classList.add('show');
  crumbs.classList.add('hidden');
  saveState.classList.add('hidden');
  localStorage.removeItem('seyes:last');
  renderTree();
}

// ============ Classeur ============
async function refreshLibrary() {
  try {
    state.library = await api.listLibrary();
  } catch (e) {
    toast(`Impossible de lire les cours : ${e.message}`, 'error');
    throw e;
  }
  renderTree();
}

function renderTree() {
  tree.replaceChildren();
  const subjects = state.library.subjects || [];
  if (!subjects.length) {
    tree.append(h('div', { class: 'empty-subject', style: 'padding:10px' }, 'Aucune matière. Clique sur ', icon('FolderPlus'), ' pour en créer une.'));
  }
  for (const s of subjects) {
    const collapsed = state.collapsed.has(s.path);
    const row = h(
      'div',
      { class: 'row subject-row' },
      icon('ChevronDown'),
      s.meta?.icon ? folderIcon({ ...s.meta, color: s.meta.color || colorFor(s.name) }) : h('span', { class: 'dot', style: `background:${s.meta?.color || colorFor(s.name)}` }),
      h('span', { class: 'label', title: s.name }, s.name)
    );
    row.firstChild.classList.add('chev');
    const add = h('button', { class: 'icon-btn', title: 'Nouveau chapitre dans cette matière' }, icon('Plus'));
    add.addEventListener('click', (e) => {
      e.stopPropagation();
      newChapter(s.path);
    });
    const more = h('button', { class: 'icon-btn', title: 'Options' }, icon('Ellipsis'));
    more.addEventListener('click', (e) => {
      e.stopPropagation();
      row.classList.add('menu-open');
      menu(more, [
        { icon: 'FilePlus', label: 'Nouveau chapitre', run: () => newChapter(s.path) },
        { icon: 'Pencil', label: 'Renommer la matière', run: () => renameItem(s.path, s.name, false) },
        { icon: 'FolderSearch', label: 'Afficher dans l\'explorateur', run: () => api.reveal(s.path) },
        '-',
        { icon: 'Trash2', label: 'Supprimer la matière', danger: true, run: () => deleteItem(s.path, s.name, false, s.chapters.length) },
      ]);
      const obs = new MutationObserver(() => {
        if (!document.querySelector('.popover')) {
          row.classList.remove('menu-open');
          obs.disconnect();
        }
      });
      obs.observe(document.body, { childList: true });
    });
    row.append(h('div', { class: 'row-actions' }, add, more));
    const chapters = h('div', { class: 'chapters' });
    const addItem = (c, into, depth) => {
      if (c.type === 'folder') {
        const open = !state.collapsed.has(c.path);
        const frow = h('div', { class: 'row chapter-row', style: `padding-left:${14 * depth + 14}px` }, icon(open ? 'ChevronDown' : 'ChevronRight'), folderIcon(c.meta), h('span', { class: 'label', title: c.name }, c.name));
        const add = h('button', { class: 'icon-btn', title: 'Nouveau chapitre' }, icon('Plus'));
        add.addEventListener('click', async (e) => {
          e.stopPropagation();
          await api.createChapter(c.path, 'Nouveau chapitre');
          await refreshLibrary();
        });
        frow.append(h('div', { class: 'row-actions' }, add));
        frow.addEventListener('click', () => {
          if (open) state.collapsed.add(c.path);
          else state.collapsed.delete(c.path);
          localStorage.setItem('seyes:collapsed', JSON.stringify([...state.collapsed]));
          refreshLibrary();
        });
        into.append(frow);
        if (open) c.children.forEach((child) => addItem(child, into, depth + 1));
        return;
      }
      const crow = h('div', { class: `row chapter-row ${c.path === state.path ? 'active' : ''}` }, icon('FileText'), h('span', { class: 'label', title: c.name }, c.name));
      const cmore = h('button', { class: 'icon-btn', title: 'Options' }, icon('Ellipsis'));
      cmore.addEventListener('click', (e) => {
        e.stopPropagation();
        menu(cmore, [
          { icon: 'Pencil', label: 'Renommer', run: () => renameItem(c.path, c.name, true) },
          { icon: 'FolderSearch', label: 'Afficher dans l\'explorateur', run: () => api.reveal(c.path) },
          '-',
          { icon: 'Trash2', label: 'Supprimer le chapitre', danger: true, run: () => deleteItem(c.path, c.name, true) },
        ]);
      });
      crow.append(h('div', { class: 'row-actions' }, cmore));
      crow.addEventListener('click', () => openPath(c.path));
      crow.addEventListener('dblclick', () => renameItem(c.path, c.name, true));
      if (depth) crow.style.paddingLeft = `${14 * depth + 30}px`;
      into.append(crow);
    };
    s.chapters.forEach((c) => addItem(c, chapters, 0));
    if (!s.chapters.length) chapters.append(h('div', { class: 'empty-subject' }, 'Aucun chapitre'));
    const wrap = h('div', { class: `subject ${collapsed ? 'collapsed' : ''}` }, row, chapters);
    row.addEventListener('click', () => {
      if (state.collapsed.has(s.path)) state.collapsed.delete(s.path);
      else state.collapsed.add(s.path);
      localStorage.setItem('seyes:collapsed', JSON.stringify([...state.collapsed]));
      wrap.classList.toggle('collapsed');
    });
    tree.append(wrap);
  }
}

async function newSubject() {
  const name = await promptModal('Nouvelle matière', '', 'Ex : Mathématiques');
  if (!name) return;
  try {
    const p = await api.createSubject(name);
    state.collapsed.delete(p);
    await refreshLibrary();
    toast(`Matière « ${name} » créée`);
    return p;
  } catch (e) {
    toast(e.message || 'Erreur', 'error');
  }
}

async function newChapter(subjectPath) {
  let sp = subjectPath || state.subjectPath || state.library.subjects?.[0]?.path;
  if (!sp) {
    sp = await newSubject();
    if (!sp) return;
  }
  const subj = state.library.subjects.find((s) => s.path === sp);
  const name = await promptModal(`Nouveau chapitre${subj ? ` — ${subj.name}` : ''}`, '', 'Ex : Chapitre 3 - Les vecteurs');
  if (!name) return;
  try {
    const p = await api.createChapter(sp, name);
    state.collapsed.delete(sp);
    await refreshLibrary();
    await openPath(p);
    // place le curseur sous le titre
    setTimeout(() => editor.commands.focus('end'), 50);
  } catch (e) {
    toast(e.message || 'Erreur', 'error');
  }
}

async function renameItem(p, current, isChapter) {
  const name = await promptModal(isChapter ? 'Renommer le chapitre' : 'Renommer la matière', current);
  if (!name || name === current) return;
  try {
    if (state.path && state.path.startsWith(p)) await saveNow();
    const np = await api.rename(p, name);
    if (state.path === p) {
      state.path = np;
      state.name = name;
      docCrumb.textContent = name;
      document.title = `${name} — Seyes`;
      localStorage.setItem('seyes:last', np);
    } else if (state.path && !isChapter && state.subjectPath === p) {
      state.path = np + state.path.slice(p.length);
      state.subjectPath = np;
      state.subjectName = name;
      subjectCrumb.textContent = name;
      localStorage.setItem('seyes:last', state.path);
    }
    await refreshLibrary();
  } catch (e) {
    toast(e.message || 'Impossible de renommer', 'error');
  }
}

async function deleteItem(p, name, isChapter, count = 0) {
  const ok = await confirmModal(
    isChapter ? 'Supprimer ce chapitre ?' : 'Supprimer cette matière ?',
    isChapter
      ? `« ${name} » sera envoyé à la corbeille de Windows (tu pourras le récupérer).`
      : `La matière « ${name} »${count ? ` et ses ${count} chapitre${count > 1 ? 's' : ''}` : ''} seront envoyés à la corbeille de Windows.`
  );
  if (!ok) return;
  try {
    const affectsOpen = state.path && (state.path === p || (!isChapter && state.subjectPath === p));
    if (affectsOpen) {
      clearTimeout(saveTimer);
      state.dirty = false;
      state.path = null;
    }
    await api.trash(p);
    if (affectsOpen) closeDoc();
    await refreshLibrary();
    toast('Envoyé à la corbeille');
  } catch (e) {
    toast(e.message || 'Impossible de supprimer', 'error');
  }
}

function toggleSidebar() {
  app.classList.toggle('no-sidebar');
  localStorage.setItem('seyes:sidebar', app.classList.contains('no-sidebar') ? '0' : '1');
}

// ============ Images & formules ============
function pickImage() {
  const input = h('input', { type: 'file', accept: 'image/*', multiple: 'true' });
  input.addEventListener('change', async () => {
    for (const f of input.files) {
      const src = await fileToDataUrl(f);
      editor.chain().focus().setImage({ src }).run();
    }
  });
  input.click();
}

async function insertMath() {
  const { from, to, empty } = editor.state.selection;
  const selected = empty ? '' : editor.state.doc.textBetween(from, to, ' ');
  const res = await openMathDialog({ latex: selected, block: false });
  editor.commands.focus();
  if (!res || res.delete) return;
  const chain = editor.chain().focus();
  if (!empty) chain.deleteSelection();
  if (res.block) chain.insertBlockMath({ latex: res.latex });
  else chain.insertInlineMath({ latex: res.latex });
  chain.run();
}

async function editMath({ latex, pos, block }) {
  const res = await openMathDialog({ latex, block, editing: true });
  // remet le curseur juste après la formule (évite de la remplacer par erreur)
  if (!res) return editor.chain().focus().setTextSelection(Math.min(pos + 1, editor.state.doc.content.size)).run();
  const chain = editor.chain().setNodeSelection(pos);
  if (res.delete) {
    chain.deleteSelection().focus().run();
    return;
  }
  if (res.block === block) {
    if (block) chain.updateBlockMath({ latex: res.latex, pos });
    else chain.updateInlineMath({ latex: res.latex, pos });
    chain.setTextSelection(pos + 1);
  } else {
    chain.deleteSelection();
    if (res.block) chain.insertBlockMath({ latex: res.latex });
    else chain.insertInlineMath({ latex: res.latex });
  }
  chain.focus().run();
}

// ============ Fichiers ============
const exportName = () => state.name || 'cours';

async function openFile() {
  const f = await api.openDialog();
  if (!f) return;
  try {
    if (f.kind === 'cahier') {
      // si le fichier fait partie du classeur, on l'ouvre normalement
      const inLib = state.library.subjects.some((s) => s.chapters.some((c) => c.path === f.path));
      return openPath(f.path, { external: !inLib });
    }
    const html = f.kind === 'docx' ? await docxToHtml(f.data) : markdownToHtml(f.data);
    const doc = generateJSON(html, editor.extensionManager.extensions);
    let sp = state.subjectPath || state.library.subjects?.[0]?.path;
    if (!sp) sp = await api.createSubject('Importés');
    const p = await api.createChapter(sp, f.name, { app: 'Seyes', version: 1, title: f.name, font: 'inter', doc });
    await refreshLibrary();
    await openPath(p);
    toast(`« ${f.name} » importé dans le classeur`);
  } catch (e) {
    console.error(e);
    toast('Import impossible : ' + (e.message || e), 'error');
  }
}

async function saveCopy() {
  if (!state.path) return toast('Ouvre un chapitre d\'abord');
  await saveNow();
  const p = await api.saveDialog({ defaultName: exportName(), ext: 'cahier', label: 'Cahier Seyes', data: JSON.stringify(snapshot()) });
  if (p) toast('Copie enregistrée ✓');
}

async function prepareForPrint() {
  closePopover();
  await saveNow();
  editor.commands.blur();
  await document.fonts.ready;
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
}

async function exportPdf() {
  if (!state.path) return toast('Ouvre un chapitre d\'abord');
  await prepareForPrint();
  try {
    const p = await api.exportPdf(exportName());
    if (p) toast('PDF exporté ✓');
  } catch (e) {
    toast('Export PDF impossible : ' + (e.message || e), 'error');
  }
}

async function printDoc() {
  if (!state.path) return toast('Ouvre un chapitre d\'abord');
  await prepareForPrint();
  await api.print();
}

async function exportWord() {
  if (!state.path) return toast('Ouvre un chapitre d\'abord');
  try {
    const buf = await exportDocx(editor.getJSON(), { title: state.name, font: state.font });
    const p = await api.saveDialog({ defaultName: exportName(), ext: 'docx', label: 'Document Word', data: buf });
    if (p) toast('Document Word exporté ✓');
  } catch (e) {
    console.error(e);
    toast('Export Word impossible : ' + (e.message || e), 'error');
  }
}

async function exportMd() {
  if (!state.path) return toast('Ouvre un chapitre d\'abord');
  const md = exportMarkdown(editor.getHTML());
  const p = await api.saveDialog({ defaultName: exportName(), ext: 'md', label: 'Markdown', data: md });
  if (p) toast('Markdown exporté ✓');
}

// ============ Raccourcis & menu ============
const commands = {
  'new-chapter': () => newChapter(),
  open: () => openFile(),
  save: () => saveNow(true),
  'save-as': () => saveCopy(),
  'export-pdf': () => exportPdf(),
  'export-docx': () => exportWord(),
  'export-md': () => exportMd(),
  print: () => printDoc(),
  'toggle-sidebar': () => toggleSidebar(),
  'before-close': async () => {
    await saveNow();
    api.closeReady();
  },
};
api.onMenu((cmd) => commands[cmd] && commands[cmd]());
api.onOpenPath((p) => openPath(p, { external: !p.replace(/\\/g, '/').includes('/Seyes/') }));

document.addEventListener('keydown', (e) => {
  if (!(e.ctrlKey || e.metaKey)) return;
  const k = e.key.toLowerCase();
  // dans un navigateur (sans menu Electron), on gère nous-mêmes les raccourcis
  if (api.__mock) {
    if (k === 's') {
      e.preventDefault();
      e.shiftKey ? saveCopy() : saveNow(true);
    } else if (k === 'p') {
      e.preventDefault();
      printDoc();
    } else if (k === 'e') {
      e.preventDefault();
      exportPdf();
    } else if (k === 'n') {
      e.preventDefault();
      newChapter();
    }
  }
  if (k === '\\') {
    e.preventDefault();
    toggleSidebar();
  }
});
window.addEventListener('beforeunload', () => {
  if (state.dirty) saveNow();
});

// ============ Démarrage ============
(async function start() {
  const z = +localStorage.getItem('seyes:zoom') || 100;
  await document.fonts.ready;
  await setFont('inter');
  if (z !== 100) setZoom(z);
  await refreshLibrary();
  if (!localStorage.getItem('seyes:welcomed')) {
    localStorage.setItem('seyes:welcomed', '1');
    const hasChapters = state.library.subjects.some((s) => s.chapters.length);
    if (!hasChapters) {
      const sp = state.library.subjects[0]?.path || (await api.createSubject('Mes premiers cours'));
      const doc = generateJSON(WELCOME_HTML, editor.extensionManager.extensions);
      const p = await api.createChapter(sp, 'Bienvenue dans Seyes', { app: 'Seyes', version: 1, title: 'Bienvenue dans Seyes', font: 'inter', doc });
      localStorage.setItem('seyes:last', p);
      await refreshLibrary();
    }
  }
  const pending = await api.pendingOpen();
  const last = localStorage.getItem('seyes:last');
  const all = state.library.subjects.flatMap((s) => s.chapters.map((c) => c.path));
  if (pending) await openPath(pending, { external: !all.includes(pending) });
  else if (last && all.includes(last)) await openPath(last);
  else if (all.length) await openPath(all[0]);
  else closeDoc();
})();


function folderIcon(meta) {
  let el;
  try {
    el = icon(meta?.icon || 'Folder');
  } catch (_) {
    el = icon('Folder');
  }
  if (meta?.color) el.style.color = meta.color;
  return el;
}
