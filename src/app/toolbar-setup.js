import { blocked } from '../feature-lock.js';
import { FONTS as FONTS_LIST } from '../fonts.js';
import { isDarkSheet } from '../format.js';
import { ann, api, editor, setToolbar, state, toolbar } from './core.js';
import { buildToolbar } from '../toolbar.js';
import { changeCase, editDrawing, formatPainter, lockPainter, fractionPopover, insertDate, insertLink, insertMath, insertToc, newDrawing, pickImage, symbolsPopover } from './insert.js';
import { cycleTheme, indentLess, indentMore, openSettingsUI, toggleAi } from './app-actions.js';
import { aiTopBtn, findBar, paper, tabHost, tablebarEl, toolbarEl } from './layout.js';
import { frameCfg, framePopover } from './frame.js';
import { headerFooterDialog } from './header-footer.js';
import { importDocuments, needDoc } from './import-export.js';
import { markDirty } from './document.js';
import { openZoomDialog, setFont, setPage, setZoom, zoom } from './pages.js';
import { spacingMenu } from './spacing.js';
import { toast } from '../modal.js';
import { toggleSidebar } from './library-actions.js';

export let actions;

export function initToolbar() {


  actions = {
    setFont: (f) => setFont(f, true),
    setWriting: (p) => {
      const next = { ...state.writing };
      if ('font' in p) next.font = FONTS_LIST.some((f) => f.id === p.font) ? p.font : '';
      if ('size' in p) next.size = +p.size > 0 ? +p.size : 0;
      state.writing = next;
      markDirty();
    },
    setPage,
    toggleMargin: () => !blocked('toggle-margin') && setPage({ redMargin: state.page.redMargin === false }),
    toggleGrid: () => !blocked('toggle-grid') && paper.classList.toggle('hide-grid'),
    toggleSidebar,
    zoom: (d) => !(d < 0 && blocked('zoom-out')) && !(d > 0 && blocked('zoom-in')) && setZoom(d === 0 ? 100 : zoom + d),
    zoomDialog: () => !blocked('zoom-dialog') && openZoomDialog(),
    cycleTheme,
    toggleAi: () => toggleAi(),
    importDocument: () => importDocuments(),
    addAnnotation: () => (!blocked('annotation-new') && needDoc() ? (ann.startPlacing(), toast('Clique sur la feuille (de préférence dans une marge) pour poser l\'annotation')) : null),
    headerFooter: () => headerFooterDialog(),
    toggleGuides: () => !blocked('toggle-guides') && setPage({ guides: state.page.guides === false }),
    toggleSheet: () => {
      if (blocked('toggle-sheet')) return;
      const dark = isDarkSheet(state.page);
      setPage({ sheet: dark ? 'light' : 'dark', ...(dark && state.page.paper === 'night' ? { paper: 'white' } : {}) });
    },
    fullscreen: () => api.toggleFullscreen(),
    openSettings: (t) => openSettingsUI(t),
    pickImage,
    insertMath: () => insertMath(),
    fractionPopover,
    symbolsPopover,
    insertLink,
    insertDate,
    insertToc,
    newDrawing,
    editDrawing,
    framePopover,
    frameConfig: () => frameCfg,
    formatPainter,
    lockPainter,
    captureScreen: () => window.dispatchEvent(new Event('seyes:capture')),
    toggleClozeSel: () => editor.chain().focus().toggleCloze().run(),
    clipboardHistory: () => window.dispatchEvent(new Event('seyes:clipboard')),
    toggleZen: () => window.dispatchEvent(new Event('seyes:zen-toggle')),
    toggleRevision: () => window.dispatchEvent(new Event('seyes:revision-toggle')),
    changeCase,
    indent: indentMore,
    outdent: indentLess,
    spacingMenu,
    find: (replace) => {
      const { from, to, empty } = editor.state.selection;
      findBar.open(replace, empty ? '' : editor.state.doc.textBetween(from, to, ' ').slice(0, 80));
    },
  };

  setToolbar(buildToolbar({ root: toolbarEl, tabHost, aiTopBtn, tablebar: tablebarEl, editor: () => editor, actions }));

  toolbar.refresh();
}
