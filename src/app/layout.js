import { saveAsTemplate } from './templates.js';
import { setupOutline } from './outline.js';
import { setupAudio } from './audio.js';
import { setupTopbar } from './topbar.js';
import '../password.js';
import { APP_VERSION } from '../changelog.js';
import { LOGO_SVG } from './logo.js';
import { api, editor, state } from './core.js';
import { classeurMenu, newChapter, newFolder, plusMenu, renameItem, toggleSidebar } from './library-actions.js';
import { collapseAll, renderTree } from './library.js';
import { comboLabel } from './shortcuts-setup.js';
import { confirmModal, h } from '../modal.js';
import { createFindBar } from '../find.js';
import { createNotificationCenter } from '../notifications.js';
import { exportMd, exportPdf, exportTxt, exportWord, importDocuments, openFile, printDoc, saveCopy } from './import-export.js';
import { icon, menu } from '../toolbar.js';
import { openSettingsUI, toggleAi } from './app-actions.js';
import { openWhatsNew } from '../settings-ui.js';
import { saveNow } from './document.js';
import { setZoom, zoom } from './pages.js';
import { showContextMenu } from '../ctxmenu.js';

export let app, pageStyle, tree, filterInput, classeurBtn, plusBtn, brandLogo, notifCenter, sidebar, crumbs, docCrumb, saveState, fileBtn, sideToggle, topbar, tabHost, aiTopBtn, toolbarEl, tablebarEl, pagesEl, editorEl, paper, scroller, welcomeLogo, welcome, pagesInfo, wordsInfo, zoomRange, zoomVal, statusbar, spellBtn, findBar, mainCol;

export function buildLayout() {


  app = document.getElementById('app');



  pageStyle = h('style', { id: 'page-style' });

  document.head.append(pageStyle);



  tree = h('div', { id: 'tree' });



  filterInput = h('input', { class: 'tree-filter', placeholder: 'Filtrer les cours…', spellcheck: 'false' });

  filterInput.addEventListener('input', () => {
    state.filter = filterInput.value.trim().toLowerCase();
    renderTree();
  });



  classeurBtn = h('button', { class: 'classeur-btn', title: 'Changer de classeur' });

  classeurBtn.addEventListener('click', () => classeurMenu(classeurBtn));



  plusBtn = h('button', { class: 'icon-btn plus', title: 'Ajouter… (matière, dossier, chapitre, import, classeur)' }, icon('Plus'));

  plusBtn.addEventListener('click', () => plusMenu(plusBtn));



  brandLogo = h('div', { class: 'brand-logo', style: 'overflow:hidden;flex:none' });

  brandLogo.innerHTML = LOGO_SVG.replace('width="512" height="512"', 'width="36" height="36"');



  notifCenter = createNotificationCenter({ icon, showContextMenu, confirm: confirmModal });



  sidebar = h(
    'aside',
    { id: 'sidebar' },
    h('div', { class: 'brand' }, brandLogo, h('div', {}, h('div', { class: 'brand-name' }, 'Skript Draft'), h('div', { class: 'brand-sub' }, 'Mon cahier numérique'))),
    classeurBtn,
    h('div', { class: 'side-title' }, h('span', {}, 'Matières'), h('div', { class: 'side-tools' }, plusBtn, h('button', { id: 'collapse-folders', class: 'icon-btn', title: 'Tout replier', 'aria-label': 'Tout replier', onclick: () => collapseAll() }, icon('ChevronsUp')))),
    h('div', { class: 'tree-search' }, icon('Search'), filterInput),
    tree,
    h(
      'div',
      { class: 'side-footer' },
      h('button', { class: 'side-btn primary', onclick: () => newChapter() }, icon('FilePlus'), 'Nouveau chapitre'),
      h('button', { class: 'side-btn', onclick: (ev) => courseMenu(ev.currentTarget) }, icon('FileCog'), 'Ce cours'),
      h('button', { class: 'side-btn', onclick: (ev) => menu(ev.currentTarget, [
        { icon: 'FileUp', label: 'Importer un document', run: () => importDocuments() },
        { icon: 'FolderOpen', label: 'Ouvrir le dossier du classeur', run: () => api.openRoot() },
        ...(window.__TAURI__ ? ['-', { icon: 'Minimize2', label: 'Mode simplifié', run: async () => { await saveNow(); location.href = './classic.html'; } }] : []),
      ]) }, icon('Ellipsis'), 'Plus'),
      notifCenter.button,
      h('button', { class: 'side-btn', onclick: () => openSettingsUI() }, icon('Settings'), 'Paramètres')
    )
  );



  crumbs = h('div', { class: 'crumbs hidden' });



  docCrumb = h('span', { class: 'doc-name', title: 'Cliquer pour renommer' });

  docCrumb.addEventListener('click', () => state.path && !state.external && renameItem(state.path, state.name, true));



  saveState = h('div', { class: 'save-state' }, h('span', { class: 'led' }), h('span', { class: 'txt' }, 'Enregistré'));



  fileBtn = h('button', { class: 'top-btn' }, icon('FileText'), 'Fichier', icon('ChevronDown'));

  fileBtn.addEventListener('click', () =>
    menu(
      fileBtn,
      [
        { icon: 'FilePlus', label: 'Nouveau chapitre', kbd: comboLabel('new-chapter'), run: () => newChapter() },
        { icon: 'FolderPlus', label: 'Nouveau dossier', kbd: comboLabel('new-folder'), run: () => newFolder() },
        { icon: 'FolderOpen', label: 'Ouvrir / importer un fichier…', kbd: comboLabel('open'), run: () => openFile() },
        '-',
        { icon: 'Save', label: 'Enregistrer', kbd: comboLabel('save'), run: () => saveNow(true) },
        { icon: 'LayoutTemplate', label: 'Enregistrer ce cours comme modèle…', run: () => saveAsTemplate() },
        { icon: 'Download', label: 'Enregistrer une copie (.skdt)…', kbd: comboLabel('save-as'), run: () => saveCopy() },
        '-',
        { icon: 'FileDown', label: 'Exporter en PDF…', kbd: comboLabel('export-pdf'), run: () => exportPdf() },
        { icon: 'FileType', label: 'Exporter en Word (.docx)…', run: () => exportWord() },
        { icon: 'FileOutput', label: 'Exporter en Markdown (.md)…', run: () => exportMd() },
        { icon: 'FileText', label: 'Exporter en texte (.txt)…', run: () => exportTxt() },
        '-',
        { icon: 'Printer', label: 'Imprimer…', kbd: comboLabel('print'), run: () => printDoc() },
        '-',
        { icon: 'Settings', label: 'Paramètres…', kbd: comboLabel('settings'), run: () => openSettingsUI() },
        { icon: 'Info', label: 'Nouveautés', run: () => openWhatsNew(APP_VERSION) },
      ],
      { align: 'right' }
    )
  );



  sideToggle = h('button', { class: 'icon-btn', title: 'Afficher/masquer le classeur (Ctrl+\\)', onclick: () => toggleSidebar() }, icon('PanelLeft'));

  tabHost = h('nav', { class: 'rb-tab-host', 'aria-label': 'Onglets du ruban' });

  aiTopBtn = h('button', { class: 'top-btn ai-top-btn', title: 'Assistant IA (Ctrl+J)', type: 'button', onclick: () => toggleAi() }, icon('Sparkles'), 'IA');


  topbar = h(
    'header',
    { class: 'topbar' },
    sideToggle,
    crumbs,
    tabHost,
    h('div', { class: 'spacer' }),
    saveState,
    aiTopBtn,
    fileBtn,
    h('button', { class: 'top-btn', title: 'Imprimer', onclick: () => printDoc() }, icon('Printer')),
    h('button', { class: 'top-btn primary', title: 'Exporter en PDF', onclick: () => exportPdf() }, icon('FileDown'), 'PDF')
  );



  toolbarEl = h('div', { class: 'ribbon' });



  tablebarEl = h('div', { class: 'tablebar' });



  pagesEl = h('div', { id: 'pages' });



  editorEl = h('div', { id: 'editor' });



  paper = h('div', { id: 'paper' }, pagesEl, editorEl);



  scroller = h('div', { id: 'scroller' }, paper);



  welcomeLogo = h('div', { style: 'width:64px;height:64px;margin:0 auto;border-radius:14px;overflow:hidden' });

  welcomeLogo.innerHTML = LOGO_SVG.replace('width="512" height="512"', 'width="64" height="64"');



  welcome = h(
    'div',
    { class: 'welcome' },
    h(
      'div',
      { class: 'welcome-card' },
      welcomeLogo,
      h('h2', {}, 'Bienvenue dans Skript Draft'),
      h('p', {}, 'Crée un dossier dans le classeur (une matière, par exemple), puis un chapitre pour commencer à écrire ton cours. Tout est enregistré automatiquement.'),
      h('button', { class: 'top-btn', onclick: () => newFolder() }, icon('FolderPlus'), 'Nouveau dossier'),
      h('button', { class: 'top-btn primary', onclick: () => newChapter() }, icon('FilePlus'), 'Nouveau chapitre')
    )
  );



  pagesInfo = h('span', {}, 'Page 1 sur 1');



  wordsInfo = h('span', {}, '0 mot');
  spellBtn = h('button', { class: 'top-btn sm spell-open-btn', type: 'button', onclick: () => window.dispatchEvent(new Event('spellcheck:toggle')) }, icon('SpellCheck'), 'Correction orthographique');



  zoomRange = h('input', { type: 'range', min: '50', max: '200', step: '1', value: '100' });



  zoomVal = h('span', { class: 'zv', title: 'Choisir le zoom (50 à 200 %)' }, '100 %');



  statusbar = h(
    'div',
    { class: 'statusbar' },
    pagesInfo,
    wordsInfo,
    spellBtn,
    h('div', { class: 'spacer' }),
    h('div', { class: 'zoom' }, h('button', { onclick: () => setZoom(zoom - 10) }, '−'), zoomRange, h('button', { onclick: () => setZoom(zoom + 10) }, '+'), zoomVal)
  );



  findBar = createFindBar(() => editor);



  mainCol = h('div', { id: 'main' }, topbar, toolbarEl, findBar.el, h('div', { style: 'position:relative;flex:1;display:flex;min-height:0' }, scroller, welcome), statusbar);

  scroller.style.flex = '1';

  app.append(sidebar, mainCol);
  setupOutline(sidebar, editorEl);
  setupAudio();
  setTimeout(setupTopbar, 0);
  const narrow = window.matchMedia('(max-width: 980px)');
  const adapt = () => app.classList.toggle('no-sidebar', narrow.matches || localStorage.getItem('seyes:sidebar') === '0');
  narrow.addEventListener('change', adapt);
  if (narrow.matches) adapt();

  if (localStorage.getItem('seyes:sidebar') === '0') app.classList.add('no-sidebar');
}

async function protect(scope) {
  const { toast } = await import('../modal.js');
  const { toggleProtection } = await import('../protect.js');
  const { editor } = await import('./core.js');
  const done = toggleProtection(editor, scope);
  toast(done === null ? 'Sélectionne d’abord du texte ou des cellules' : done ? 'Protection activée' : 'Protection retirée');
}

async function coursePassword(action) {
  const { state } = await import('./core.js');
  const { toast } = await import('../modal.js');
  if (!state.path) return toast('Ouvre d’abord un cours.', 'error');
  try {
    await saveNow();
    const message = await window.seyes[action](state.path);
    if (message) toast(message);
    await (await import('./library.js')).refreshLibrary();
  } catch (e) {
    toast(e.message, 'error');
  }
}

async function courseMenu(anchor) {
  const { state } = await import('./core.js');
  let locked = false;
  if (window.__TAURI__ && state.path) locked = await window.seyes.isLocked(state.path).catch(() => false);
  const password = !window.__TAURI__ || !state.path ? [] : locked
    ? [{ icon: 'LockOpen', label: 'Supprimer le mot de passe', run: () => coursePassword('removePassword') }, { icon: 'KeyRound', label: 'Changer le mot de passe', run: () => coursePassword('changePassword') }]
    : [{ icon: 'Lock', label: 'Protéger par mot de passe', run: () => coursePassword('addPassword') }];
  menu(anchor, [
    { icon: 'Shield', label: 'Protéger la sélection', run: () => protect('selection') },
    { icon: 'ShieldCheck', label: 'Protéger la feuille', run: () => protect('sheet') },
    ...password,
  ]);
}
