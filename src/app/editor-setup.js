import { guardEditor } from '../feature-lock.js';
import { editorHooks } from './features-140.js';
import { docLanguage } from './spell-lang.js';
import { ai, aiHost, ann, editor, setAi, setAnn, setEditor, setSpellPanel, state, toolbar } from './core.js';
import { app, editorEl, paper } from './layout.js';
import { createAiPanel } from '../ai.js';
import { createAnnotations } from '../annotations.js';
import { createEditor } from '../editor.js';
import { createSpellPanel } from '../spellcheck.js';
import { editDrawingAt, editMath } from './insert.js';
import { getSettings } from '../settings.js';
import { markDirty } from './document.js';
import { openSettingsUI } from './app-actions.js';
import { pageCount, renderPages, updateStatus, zoom } from './pages.js';

export let raf;

export function initEditor() {


  raf = 0;

  setEditor(createEditor({
    element: editorEl,
    onUpdate: () => {
      markDirty();
      updateStatus();
    },
    onSelection: () => {
      toolbar && toolbar.refresh();
      updateStatus();
      if (!raf) raf = requestAnimationFrame(() => ((raf = 0), ai && ai.el.classList.contains('show') && ai.refreshScope()));
    },
    onPages: (n) => renderPages(n),
    onMathClick: ({ latex, pos, block }) => editMath({ latex, pos, block }),
    onDrawEdit: (pos) => editDrawingAt(pos),
    autocorrect: () => {
      // la langue de correction choisie (anglais, espagnol…) décide aussi des règles de ponctuation : pas d'espace avant « ; : ! ? » en anglais / espagnol
      const sl = getSettings().spellLang;
      const lang = sl === 'fr' || sl === 'en' || sl === 'es' ? sl : sl === 'auto' ? docLanguage() : getSettings().language;
      return { ...(getSettings().autocorrect || {}), lang };
    },
    writing: () => state.writing,
    ...editorHooks,
  }));

  guardEditor(editor);
  window.__editor = editor;

  setAnn(createAnnotations({
    paper,
    getPages: () => pageCount || 1,
    getZoom: () => zoom / 100,
    canEdit: () => !!state.path && !state.readOnly,
    onChange: (list) => {
      state.annotations = list;
      markDirty();
    },
  }));

  paper.append(ann.el);

  setAi(createAiPanel({ getEditor: () => editor, host: aiHost }));
  const spellPanel = createSpellPanel({ editor, onOpen: () => ai.close(true) });
  setSpellPanel(spellPanel);

  ai.el.addEventListener('open-settings', (e) => openSettingsUI(e.detail));

  app.append(ai.el);
  app.append(spellPanel.el);
  window.addEventListener('spellcheck:toggle', () => spellPanel.toggle());
  window.addEventListener('spellcheck:close', () => spellPanel.close(true));
}
