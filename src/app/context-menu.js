import { checkWords, rememberWord, suggestWord } from '../spell-engine.js';
import { cropObject, uncrop } from '../crop.js';
import { isBlocked } from '../feature-lock.js';
import { isDarkSheet } from '../format.js';
import { getSettings } from '../settings.js';
import { lexicalAt } from '../lexical.js';
import { docLanguage } from './spell-lang.js';
import { mediaExtraItems } from '../media-extras.js';
import { openShapeDialog } from '../shapes.js';
import { NodeSelection } from '@tiptap/pm/state';
import { PAGE } from '../editor.js';
import { actions } from './toolbar-setup.js';
import { ai, ann, api, editor, state } from './core.js';
import { changeCase, insertDate, insertLink, insertMath, newDrawing, pickImage } from './insert.js';
import { closeContextMenu, showContextMenu } from '../ctxmenu.js';
import { framePopover } from './frame.js';
import { headerFooterDialog } from './header-footer.js';
import { importDocuments } from './import-export.js';
import { indentLess, indentMore } from './app-actions.js';
import { newChapter, newFolder } from './library-actions.js';
import { scroller, topbar, tree } from './layout.js';
import { selectAllSmart } from './commands.js';

export let ctxTarget;

function replaceWordAt(p, replacement) {
  const hit = editor.view.posAtCoords({ left: p.x, top: p.y });
  if (!hit) return;
  const $p = editor.state.doc.resolve(hit.pos);
  const text = $p.parent.textBetween(0, $p.parent.content.size, ' ', '\ufffc');
  const at = [...text.matchAll(/\p{L}[\p{L}'’-]*/gu)].find((w) => w[0] === p.misspelledWord && w.index <= $p.parentOffset && $p.parentOffset <= w.index + w[0].length);
  if (at) editor.chain().focus().insertContentAt({ from: $p.start() + at.index, to: $p.start() + at.index + at[0].length }, replacement).run();
}

/** Mot mal orthographié sous le curseur, avec ses suggestions. */
async function spellingAt(x, y) {
  if (isBlocked('spell-suggest')) return {};
  const s = getSettings();
  const hit = editor.view.posAtCoords({ left: x, top: y });
  if (!hit || s.spellcheck === false) return {};
  const $p = editor.state.doc.resolve(hit.pos);
  if (!$p.parent.isTextblock || $p.parent.type.name === 'codeBlock') return {};
  const text = $p.parent.textBetween(0, $p.parent.content.size, ' ', '\ufffc');
  const m = [...text.matchAll(/\p{L}[\p{L}'’-]*/gu)].find((w) => w.index <= $p.parentOffset && $p.parentOffset <= w.index + w[0].length);
  if (!m || m[0].length < 2) return {};
  const word = m[0].replace(/’/g, "'");
  const langs = s.spellLang === 'both' ? ['fr', 'en'] : ['fr', 'en', 'es'].includes(s.spellLang) ? [s.spellLang] : [s.spellLang === 'auto' ? docLanguage() : s.language || 'fr'];
  try {
    const checked = await checkWords([word], langs);
    if (!checked.available || !checked.bad.includes(word)) return {};
    return { misspelledWord: m[0], suggestions: await suggestWord(word, checked.langs) };
  } catch (_) {
    return {};
  }
}


function mediaAt(dom) {
  let found = null;
  editor.state.doc.descendants((node, pos) => {
    if (found) return false;
    if (['image', 'drawing', 'shape'].includes(node.type.name) && editor.view.nodeDOM(pos) === dom) found = { node, pos };
    return !found;
  });
  return found;
}


function isResized(m, dom) {
  const a = m.node.attrs;
  if (m.node.type.name === 'shape') return false;
  if (m.node.type.name === 'drawing') return (!!(+a.dw) && Math.round(+a.dw) !== Math.round(+a.w || 0)) || !!(+a.dh);
  const img = dom.querySelector('img');
  const nw = (img && img.naturalWidth) || 0;
  const nh = (img && img.naturalHeight) || 0;
  const w = +a.width || 0;
  const h = +a.height || 0;
  if (!w && !h) return false;
  if (!nw || !nh) return true; 
  return Math.abs((w || nw) - nw) > 1 || Math.abs((h || nh) - nh) > 1;
}


function mediaItems(m, dom) {
  const isDrawing = m.node.type.name === 'drawing';
  const isShape = m.node.type.name === 'shape';
  return [
    { title: isShape ? 'Forme' : isDrawing ? 'Dessin' : 'Image' },
    isShape ? { icon: 'Pencil', label: 'Modifier le texte et l’apparence…', run: () => openShapeDialog(editor, m.pos) } : null,
    { icon: 'Crop', label: isShape ? 'Rogner la forme' : isDrawing ? 'Rogner le dessin' : 'Rogner l’image', run: () => cropObject(editor, m.pos) },
    m.node.attrs.crop ? { icon: 'Undo2', label: 'Annuler le rognage', run: () => uncrop(editor, m.pos) } : null,
    ...mediaExtraItems(editor, m.pos),
    {
      icon: 'Maximize2',
      label: 'Rétablir la taille d\'origine',
      disabled: isShape || !isResized(m, dom),
      run: () => {
        const pos = m.pos;
        const node = editor.state.doc.nodeAt(pos);
        if (!node || node.type !== m.node.type) return;
        const attrs = isDrawing ? { ...node.attrs, dw: null, dh: null } : { ...node.attrs, width: null, height: null };
        const tr = editor.state.tr.setNodeMarkup(pos, undefined, attrs);
        editor.view.dispatch(tr.setSelection(NodeSelection.create(tr.doc, pos)));
        editor.commands.focus();
      },
    },
    '-',
  ].filter(Boolean);
}

let ctxLex = null;
function computeLex(p) {
  ctxLex = null;
  try {
    const hit = editor.view.posAtCoords({ left: p.x, top: p.y });
    if (!hit) return;
    const $p = editor.state.doc.resolve(hit.pos);
    if (!$p.parent.isTextblock || $p.parent.type.name === 'codeBlock') return;
    const text = $p.parent.textBetween(0, $p.parent.content.size, ' ', '\ufffc');
    if (docLanguage() !== 'fr') return;
    const r = lexicalAt(text, $p.parentOffset, getSettings().lexical || {});
    if (r) ctxLex = { ...r, base: $p.start() };
  } catch (_) {}
}

export function editorContextItems(p) {
  const ed = editor;
  const hasSel = !ed.state.selection.empty;
  const editable = ed.isEditable;
  const items = [];
  if (ctxLex && editable && ctxLex.suggestions.length) {
    const lx = ctxLex;
    items.push({ title: lx.kind === 'synonym' ? 'Lexique — synonymes' : `Lexique — ${lx.msg}` });
    lx.suggestions.slice(0, 6).forEach((sg) => items.push({ icon: 'BookA', label: sg, run: () => ed.chain().focus().insertContentAt({ from: lx.base + lx.from, to: lx.base + lx.to }, sg).run() }));
    items.push({ icon: 'SpellCheck', label: 'Ouvrir le correcteur…', run: () => window.dispatchEvent(new Event('spellcheck:toggle')) });
    items.push('-');
  }
  if (p.misspelledWord) {
    items.push({ title: 'Orthographe' });
    if (p.suggestions.length) p.suggestions.slice(0, 5).forEach((sg) => items.push({ icon: 'SpellCheck', label: sg, run: () => (window.__TAURI__ ? replaceWordAt(p, sg) : api.replaceMisspelling(sg)) }));
    else items.push({ label: 'Aucune suggestion', disabled: true });
    items.push({ icon: 'BookPlus', label: `Ajouter « ${p.misspelledWord} » au dictionnaire`, run: () => (window.__TAURI__ ? rememberWord(p.misspelledWord) : api.addToDictionary(p.misspelledWord)) });
    items.push('-');
  }
  if (editable) {
    const c = () => ed.chain().focus();
    items.push({
      row: [
        { icon: 'Bold', title: 'Gras', active: ed.isActive('bold'), run: () => c().toggleBold().run() },
        { icon: 'Italic', title: 'Italique', active: ed.isActive('italic'), run: () => c().toggleItalic().run() },
        { icon: 'Underline', title: 'Souligné', active: ed.isActive('underline'), run: () => c().toggleUnderline().run() },
        { icon: 'Strikethrough', title: 'Barré', active: ed.isActive('strike'), run: () => c().toggleStrike().run() },
        { icon: 'Highlighter', title: 'Surligner', active: ed.isActive('highlight'), run: () => c().toggleHighlight({ color: '#fff27a' }).run() },
        { icon: 'Eraser', title: 'Effacer la mise en forme', run: () => c().unsetAllMarks().run() },
      ],
    });
    items.push('-');
  }
  items.push({ icon: 'Scissors', label: 'Couper', kbd: 'Ctrl+X', disabled: !hasSel || !editable, run: () => api.editExec('cut') });
  items.push({ icon: 'Copy', label: 'Copier', kbd: 'Ctrl+C', disabled: !hasSel, run: () => api.editExec('copy') });
  if (editable) {
    items.push({ icon: 'ClipboardPaste', label: 'Coller', kbd: 'Ctrl+V', run: () => api.editExec('paste') });
    items.push({ icon: 'ClipboardType', label: 'Coller sans mise en forme', run: () => api.editExec('pasteAndMatchStyle') });
  }
  if (editable) items.push({ icon: 'EyeOff', label: 'Masquer pour réviser', disabled: !hasSel, run: () => ed.chain().focus().toggleCloze().run() });
  items.push({ icon: 'TextSelect', label: 'Tout sélectionner', kbd: 'Ctrl+A', run: () => selectAllSmart() });
  if (!editable) return items;
  items.push('-');
  const c = () => ed.chain().focus();
  if (ed.isActive('link')) {
    items.push({ icon: 'ExternalLink', label: 'Ouvrir le lien', run: () => api.openExternal(ed.getAttributes('link').href) });
    items.push({ icon: 'Unlink', label: 'Retirer le lien', run: () => c().unsetLink().run() });
  }
  items.push({
    icon: 'Type',
    label: 'Mise en forme',
    items: [
      { label: 'Texte normal', run: () => c().setParagraph().run() },
      { label: 'Titre 1', kbd: 'Ctrl+Alt+1', run: () => c().toggleHeading({ level: 1 }).run() },
      { label: 'Titre 2', kbd: 'Ctrl+Alt+2', run: () => c().toggleHeading({ level: 2 }).run() },
      { label: 'Titre 3', kbd: 'Ctrl+Alt+3', run: () => c().toggleHeading({ level: 3 }).run() },
      '-',
      { icon: 'List', label: 'Liste à puces', run: () => c().toggleBulletList().run() },
      { icon: 'ListOrdered', label: 'Liste numérotée', run: () => c().toggleOrderedList().run() },
      { icon: 'ListTodo', label: 'Liste à cocher', run: () => c().toggleTaskList().run() },
      '-',
      { icon: 'AlignLeft', label: 'Aligner à gauche', run: () => c().setTextAlign('left').run() },
      { icon: 'AlignCenter', label: 'Centrer', run: () => c().setTextAlign('center').run() },
      { icon: 'AlignRight', label: 'Aligner à droite', run: () => c().setTextAlign('right').run() },
      { icon: 'AlignJustify', label: 'Justifier', run: () => c().setTextAlign('justify').run() },
      '-',
      { icon: 'IndentIncrease', label: 'Augmenter le retrait', run: indentMore },
      { icon: 'IndentDecrease', label: 'Diminuer le retrait', run: indentLess },
      { icon: 'CaseUpper', label: 'MAJUSCULES', run: () => changeCase('upper') },
      { icon: 'CaseLower', label: 'minuscules', run: () => changeCase('lower') },
    ],
  });
  items.push({
    icon: 'Plus',
    label: 'Insérer',
    items: [
      { icon: 'Sigma', label: 'Formule', kbd: 'Ctrl+M', run: () => insertMath() },
      { icon: 'Table', label: 'Tableau 3 × 3', run: () => c().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run() },
      { icon: 'Image', label: 'Image…', run: () => pickImage() },
      { icon: 'PenTool', label: 'Dessin', run: () => newDrawing('pen') },
      { icon: 'Link', label: 'Lien…', kbd: 'Ctrl+K', run: () => insertLink() },
      { icon: 'CalendarDays', label: 'Date du jour', run: () => insertDate() },
      { icon: 'Minus', label: 'Séparateur', run: () => c().setHorizontalRule().run() },
      { icon: 'FileInput', label: 'Saut de page', run: () => c().insertPageBreak().run() },
      { icon: 'Frame', label: 'Encadrer le bloc', run: () => framePopover(topbar) },
      { icon: 'StickyNote', label: 'Annotation dans la marge ici', run: () => ann.addAt(p.x, p.y) },
    ],
  });
  if (ed.isActive('table')) {
    items.push({
      icon: 'Table',
      label: 'Tableau',
      items: [
        { label: 'Ajouter une ligne au-dessus', run: () => c().addRowBefore().run() },
        { label: 'Ajouter une ligne en dessous', run: () => c().addRowAfter().run() },
        { label: 'Ajouter une colonne à gauche', run: () => c().addColumnBefore().run() },
        { label: 'Ajouter une colonne à droite', run: () => c().addColumnAfter().run() },
        '-',
        { label: 'Supprimer la ligne', run: () => c().deleteRow().run() },
        { label: 'Supprimer la colonne', run: () => c().deleteColumn().run() },
        { label: 'Supprimer le tableau', danger: true, run: () => c().deleteTable().run() },
      ],
    });
  }
  const online = navigator.onLine;
  items.push({
    icon: 'Sparkles',
    label: online ? 'Demander à l\'IA' : 'IA (pas de connexion internet)',
    disabled: !online,
    items: [
      { label: 'Corriger', run: () => ai.quick('correct') },
      { label: 'Reformuler', run: () => ai.quick('rephrase') },
      { label: 'Simplifier', run: () => ai.quick('simplify') },
      { label: 'Résumer', run: () => ai.quick('summary') },
      { label: 'Expliquer', run: () => ai.quick('explain') },
      { label: 'Traduire', run: () => ai.quick('translate') },
    ],
  });
  if (hasSel) items.push({ icon: 'Search', label: 'Rechercher la sélection', kbd: 'Ctrl+F', run: () => actions.find(false) });
  return items;
}

export function initContextMenu() {


  ctxTarget = null;

  document.addEventListener(
    'contextmenu',
    (e) => {
      ctxTarget = e.target;
      if (e.target.closest && e.target.closest('.ProseMirror, .note-body')) return;
      e.preventDefault();
      const field = e.target.closest && e.target.closest('input[type=text], input:not([type]), textarea');
      if (field) {
        const has = field.selectionStart !== field.selectionEnd;
        showContextMenu(e.clientX, e.clientY, [
          { icon: 'Scissors', label: 'Couper', kbd: 'Ctrl+X', disabled: !has, run: () => api.editExec('cut') },
          { icon: 'Copy', label: 'Copier', kbd: 'Ctrl+C', disabled: !has, run: () => api.editExec('copy') },
          { icon: 'ClipboardPaste', label: 'Coller', kbd: 'Ctrl+V', run: () => api.editExec('paste') },
          '-',
          { icon: 'TextSelect', label: 'Tout sélectionner', kbd: 'Ctrl+A', run: () => selectAllSmart() },
        ]);
        return;
      }
      closeContextMenu();
    },
    true
  );

  tree.addEventListener('contextmenu', (e) => {
    if (isBlocked('context-menu')) return;
    e.preventDefault();
    showContextMenu(e.clientX, e.clientY, [
      { title: state.classeur.name },
      { icon: 'FolderPlus', label: 'Nouvelle matière', run: () => newFolder() },
      { icon: 'FilePlus', label: 'Nouveau chapitre', run: () => newChapter() },
      { icon: 'FileUp', label: 'Importer un document…', run: () => importDocuments() },
      '-',
      { icon: 'FolderOpen', label: 'Ouvrir le dossier du classeur', run: () => api.openRoot() },
    ]);
  });

  scroller.addEventListener('contextmenu', (e) => {
    if (isBlocked('context-menu')) return;
    if (e.target.closest('.ProseMirror, .note')) return;
    e.preventDefault();
    if (!state.path) return;
    const x = e.clientX;
    const y = e.clientY;
    showContextMenu(x, y, [
      { icon: 'StickyNote', label: 'Ajouter une annotation ici', run: () => ann.addAt(x, y) },
      { icon: 'PanelTop', label: 'En-tête et pied de page…', run: () => headerFooterDialog() },
      { icon: 'Moon', label: isDarkSheet(state.page) ? 'Feuille claire' : 'Feuille sombre', run: () => actions.toggleSheet() },
    ]);
  });

  api.onContextMenu(async (p) => {
    // WebView2 et WebKit ne transmettent pas le mot fautif : on le cherche avec nos dictionnaires
    if (window.__TAURI__ && !p.misspelledWord && ctxTarget?.closest?.('.ProseMirror')) Object.assign(p, await spellingAt(p.x, p.y));
    if (isBlocked('context-menu')) return;
    if (!ctxTarget || !(ctxTarget.closest && ctxTarget.closest('.ProseMirror, .note-body'))) return;
    if (ctxTarget.closest('.note-body')) return;
    if (!state.path) return;
    if (p.misspelledWord && ctxTarget.closest('.ProseMirror')) {
      const hit = editor.view.posAtCoords({ left: p.x, top: p.y });
      if (hit) {
        const $pos = editor.state.doc.resolve(hit.pos);
        const before = $pos.parent.textBetween(0, $pos.parentOffset, '\n', '\ufffc');
        const after = $pos.parent.textBetween($pos.parentOffset, $pos.parent.content.size, '\n', '\ufffc');
        const left = before.match(/[\p{L}\p{N}]+(?:['’\-][\p{L}\p{N}]+)*$/u)?.[0] || '';
        const right = after.match(/^[\p{L}\p{N}]+(?:['’\-][\p{L}\p{N}]+)*/u)?.[0] || '';
        const word = left + right;
        if (word.toLocaleLowerCase() === p.misspelledWord.toLocaleLowerCase()) {
          window.dispatchEvent(new CustomEvent('spellcheck:misspelling', { detail: { word, suggestions: p.suggestions, from: hit.pos - left.length, to: hit.pos + right.length } }));
        }
      }
    }
    
    const mediaDom = ctxTarget.closest('.media');
    const media = mediaDom && editor.isEditable ? mediaAt(mediaDom) : null;
    if (media) editor.view.dispatch(editor.state.tr.setSelection(NodeSelection.create(editor.state.doc, media.pos)));
    if (ctxTarget.closest('.ProseMirror')) computeLex(p);
    else ctxLex = null;
    const items = editorContextItems(p);
    if (media) items.unshift(...mediaItems(media, mediaDom));
    const pt = ann.pointToPage(p.x, p.y);
    if (ann.inMargin(pt)) {
      const textBottom = PAGE.TOP + PAGE.LINE * PAGE.LINES;
      const extra = [{ icon: 'StickyNote', label: 'Ajouter une annotation ici', run: () => ann.addAt(p.x, p.y) }];
      if (pt.y < PAGE.TOP || pt.y > textBottom) extra.push({ icon: 'PanelTop', label: 'En-tête et pied de page…', run: () => headerFooterDialog() });
      showContextMenu(p.x, p.y, [...extra, '-', ...items]);
    } else showContextMenu(p.x, p.y, items);
  });
}
