import { cropObject } from './crop.js';
import { createElement, icons } from 'lucide';
import { getExtraCommands } from './command-registry.js';
import { h, toast } from './modal.js';
import { customSelect } from './selectui.js';
import { openShapeGallery } from './shapes.js';
import { mediaExtraItems, openFrameDialog, editLink } from './media-extras.js';
import { showContextMenu } from './ctxmenu.js';
import { openAddFontDialog } from './custom-fonts.js';
import { FONTS, FONT_CATS, FONT_SIZES, TEXT_COLORS, HIGHLIGHTS, TEXT_COLOR_GROUPS, HIGHLIGHT_GROUPS, fontById } from './fonts.js';
import { BULLET_STYLES, ORDERED_STYLES } from './extensions.js';
import { SHAPE_TOOLS } from './drawing.js';
import { PAGE_SIZES, isDarkSheet } from './format.js';
import { colorPickerPanel, colorField, getRecentColors, pushRecentColor } from './colorpicker.js';

export { TEXT_COLORS, HIGHLIGHTS, TEXT_COLOR_GROUPS, HIGHLIGHT_GROUPS };

const ICON_ALT = {
  BookPlus: ['Plus'], GraduationCap: ['BookOpen'],
  SquareFunction: ['FunctionSquare', 'Sigma'], Columns3: ['Columns'], SearchCode: ['Search'], BookA: ['Book'], Package: ['Box'], SearchX: ['Search'], XCircle: ['CircleX', 'X'], ArrowRightToLine: ['ArrowRight'], Pin: ['MapPin'], LayoutTemplate: ['Layout'], ClipboardList: ['Clipboard'], AlignVerticalJustifyStart: ['AlignStartHorizontal'], AlignVerticalJustifyCenter: ['AlignCenterHorizontal'], AlignVerticalJustifyEnd: ['AlignEndHorizontal'],
  Wand2: ['WandSparkles', 'Wand'], AlertTriangle: ['TriangleAlert'], TextSelect: ['TextSelection', 'TextCursorInput'], Undo2: ['Undo'], ClipboardType: ['ClipboardPaste'],
  Unlink: ['Link2Off', 'LinkOff'], FileInput: ['FileDown'], CalendarDays: ['Calendar'], FolderSearch: ['Folder'], IndentIncrease: ['Indent'], IndentDecrease: ['Outdent'],
  FolderCog: ['FolderCog2', 'Settings'], SpellCheck: ['SpellCheck2', 'Check'], SlidersHorizontal: ['Sliders'], HardDrive: ['Hdd'], StickyNote: ['Sticker', 'NotebookPen'], PanelTop: ['PanelTopClose', 'LayoutTemplate'],
};
export function icon(name) {
  const node = icons[name] || (ICON_ALT[name] || []).map((n) => icons[n]).find(Boolean);
  if (!node) return document.createTextNode('');
  const el = createElement(node);
  el.classList.add('lucide');
  el.dataset.icon = name;
  return el;
}

let openPop = null;
let openAnchor = null;
export function closePopover() {
  if (openPop) {
    const el = openPop;
    openPop = null;
    openAnchor = null;
    el.classList.add('closing');
    setTimeout(() => el.remove(), 160);
  }
}
// bouton des favoris qui a déclenché l'outil : le menu s'ouvre à son niveau
let favoriteAnchor = null;
export function popover(anchor, content, { align = 'left' } = {}) {
  if (favoriteAnchor) anchor = favoriteAnchor;
  if (openPop && openAnchor === anchor) {
    closePopover();
    return null;
  }
  closePopover();
  const el = h('div', { class: 'popover' }, content);
  document.body.append(el);
  const r = anchor.getBoundingClientRect();
  const w = el.offsetWidth;
  let left = align === 'right' ? r.right - w : r.left;
  left = Math.max(8, Math.min(left, window.innerWidth - w - 8));
  let top = r.bottom + 6;
  if (top + el.offsetHeight > window.innerHeight - 8) top = Math.max(8, r.top - el.offsetHeight - 6);
  el.style.left = `${left}px`;
  el.style.top = `${top}px`;
  openPop = el;
  openAnchor = anchor;
  setTimeout(() => {
    const off = (e) => {
      if (!el.contains(e.target) && !anchor.contains(e.target)) {
        if (openPop === el) closePopover();
        document.removeEventListener('mousedown', off, true);
      }
    };
    document.addEventListener('mousedown', off, true);
  });
  return el;
}
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closePopover();
});
window.addEventListener('resize', closePopover);

export function menu(anchor, items, opts) {
  const list = h('div', {});
  for (const it of items) {
    if (it === '-') {
      list.append(h('div', { class: 'menu-sep' }));
      continue;
    }
    if (it.title) {
      list.append(h('div', { class: 'pop-sub' }, it.title));
      continue;
    }
    const sw = it.swatch ? h('span', { class: 'ctx-swatch', style: `background:${it.swatch}` }) : null;
    const b = h('button', { class: `menu-item ${it.danger ? 'danger' : ''} ${it.on ? 'on' : ''}` }, sw || (it.icon ? icon(it.icon) : null), it.label, it.preview || null, it.kbd ? h('span', { class: 'kbd' }, it.kbd) : null);
    b.addEventListener('mousedown', (e) => e.preventDefault());
    b.addEventListener('click', () => {
      closePopover();
      it.run();
    });
    list.append(b);
  }
  return popover(anchor, list, opts);
}

export function buildToolbar({ root, tabHost, aiTopBtn, tablebar, editor, actions }) {
  const registry = [];
  const ed = () => editor();
  const sep = () => h('div', { class: 'tb-sep' });
  const group = (label, ...c) => h('div', { class: 'rb-group' }, h('div', { class: 'rb-items' }, ...c), h('div', { class: 'rb-label' }, label));
  const btn = (iconName, title, run, opts = {}) => {
    const b = h('button', { class: `tb-btn ${opts.cls || ''}`, title, type: 'button' }, iconName ? icon(iconName) : null, opts.text || null);
    b.addEventListener('mousedown', (e) => e.preventDefault());
    b.addEventListener('click', () => run(b));
    registry.push({ el: b, ...opts });
    return b;
  };
  const big = (iconName, label, title, run, opts = {}) => btn(iconName, title, run, { ...opts, text: label, cls: 'big' });
  const split = (main, caret) => h('div', { class: 'tb-split' }, main, caret);
  const caretBtn = (title, run) => {
    const c = btn('ChevronDown', title, run);
    c.classList.add('tb-caret');
    return c;
  };
  const select = (title, cls, options, onChange) => {
    const s = h('select', { class: `tb-select ${cls}`, title });
    for (const o of options) {
      if (o.group) s.append(h('optgroup', { label: o.group }, ...o.items.map(([v, l]) => h('option', { value: v }, l))));
      else s.append(h('option', { value: o[0] }, o[1]));
    }
    s.addEventListener('change', () => onChange(s.value));
    return s;
  };
  
  const swatchGrid = (list, onPick, { none, custom, recent } = {}) => {
    const grouped = list.length > 0 && Array.isArray(list[0][1]);
    const swatch = (name, c) => {
      const s = h('div', { class: 'swatch', title: name });
      s.style.background = c;
      s.addEventListener('mousedown', (e) => e.preventDefault());
      s.onclick = () => (recent && pushRecentColor(recent, c), onPick(c), closePopover());
      return s;
    };
    const grid = (arr) => h('div', { class: 'swatches' }, ...arr.map(([n, c]) => swatch(n, c)));
    const box = h('div', { class: grouped ? 'swatch-groups' : '' });
    const recents = recent ? getRecentColors(recent) : [];
    if (recents.length) box.append(h('div', { class: 'pop-sub' }, 'Dernières couleurs utilisées'), grid(recents.map((c) => [c, c])));
    if (grouped) {
      if (none) {
        const nb = h('button', { class: 'custom-color', type: 'button' }, icon('Eraser'), none);
        nb.addEventListener('mousedown', (e) => e.preventDefault());
        nb.onclick = () => (onPick(null), closePopover());
        box.append(nb);
      }
      for (const [label, arr] of list) box.append(h('div', { class: 'pop-sub' }, label), grid(arr));
    } else {
      const g = grid(list);
      if (none) {
        const n = h('div', { class: 'swatch none', title: none }, icon('Eraser'));
        n.addEventListener('mousedown', (e) => e.preventDefault());
        n.onclick = () => (onPick(null), closePopover());
        g.append(n);
      }
      box.append(g);
    }
    if (custom) {
      const open = h('button', { class: 'custom-color', type: 'button' }, h('span', { class: 'cc-rainbow' }), 'Couleur personnalisée…');
      open.addEventListener('mousedown', (e) => e.preventDefault());
      open.addEventListener('click', () => {
        box.replaceChildren(colorPickerPanel({ onDone: (c) => (recent && pushRecentColor(recent, c), onPick(c), closePopover()) }));
      });
      box.append(open);
    }
    return box;
  };

  const undo = btn('Undo2', 'Annuler (Ctrl+Z)', () => ed().chain().focus().undo().run(), { enabled: (e) => e.can().undo() });
  const redo = btn('Redo2', 'Rétablir (Ctrl+Y)', () => ed().chain().focus().redo().run(), { enabled: (e) => e.can().redo() });
  const painter = btn('Paintbrush', 'Pinceau : copie la mise en forme du texte sélectionné, puis clique à nouveau sur un autre texte (double-clic : pinceau verrouillé)', () => actions.formatPainter(painter));
  painter.addEventListener('dblclick', () => actions.lockPainter(painter));
  const clipBtn = btn('ClipboardList', 'Historique du presse-papiers (Ctrl+Maj+V)', () => actions.clipboardHistory());
  const clozeBtn = big('EyeOff', 'Masquer', 'Masquer pour réviser : cache la sélection derrière un cache cliquable', () => actions.toggleClozeSel(), { active: (e) => e.isActive('cloze') });
  const revBtn = big('GraduationCap', 'Mode révision', 'Activer ou désactiver le mode révision (masque / interroge)', () => actions.toggleRevision(), { active: () => document.documentElement.dataset.revision === 'on' });

  const fontOpts = (withDefault) => [...(withDefault ? [['', 'Police du cours']] : []), ...FONT_CATS.map((c) => ({ group: c, items: FONTS.filter((f) => f.cat === c).map((f) => [f.id, f.label, f.family]) }))];
  const sizeOpts = (auto, unit = '') => [[auto ? '' : '0', 'Auto'], ...FONT_SIZES.map((n) => [String(n), `${n}${unit}`])];
  const addFontFooter = { label: '＋ Ajouter une police…', onClick: () => openAddFontDialog() };
  const selFont = customSelect({ title: 'Police de la sélection', cls: 'font-select', kind: 'font', options: fontOpts(true), footer: addFontFooter, onChange: (v) => {
    actions.setWriting && actions.setWriting({ font: v });
    if (!v) ed().chain().focus().unsetFontFamily().run();
    else ed().chain().focus().setFontFamily(fontById(v).family).run();
  } });
  const selSize = customSelect({ title: 'Taille du texte', cls: 'size-select', kind: 'size', options: sizeOpts(true), onChange: (v) => {
    actions.setWriting && actions.setWriting({ size: +v || 0 });
    if (!v) ed().chain().focus().unsetFontSize().run();
    else ed().chain().focus().setFontSize(`${+v * (4 / 3)}px`).run();
  } });
  const mark = (iconName, title, name, cmd) => btn(iconName, title, () => ed().chain().focus()[cmd]().run(), { active: (e) => e.isActive(name) });
  const bold = mark('Bold', 'Gras (Ctrl+B)', 'bold', 'toggleBold');
  const italic = mark('Italic', 'Italique (Ctrl+I)', 'italic', 'toggleItalic');
  const underline = mark('Underline', 'Souligné (Ctrl+U)', 'underline', 'toggleUnderline');
  const strike = mark('Strikethrough', 'Barré', 'strike', 'toggleStrike');
  const sub = mark('Subscript', 'Indice (H₂O)', 'subscript', 'toggleSubscript');
  const sup = mark('Superscript', 'Exposant (m²)', 'superscript', 'toggleSuperscript');
  const caseBtn = btn('CaseSensitive', 'Majuscules / minuscules', (b) =>
    menu(b, [
      { label: 'MAJUSCULES', run: () => actions.changeCase('upper') },
      { label: 'minuscules', run: () => actions.changeCase('lower') },
      { label: 'Première Lettre En Majuscule', run: () => actions.changeCase('title') },
      { label: 'Première lettre de la phrase', run: () => actions.changeCase('sentence') },
    ])
  );

  let textColor = TEXT_COLORS[2][1];
  const colorBar = h('span', { class: 'swatch-bar' });
  colorBar.style.background = textColor;
  const colorBtn = btn('Baseline', 'Couleur du texte', () => ed().chain().focus().setColor(textColor).run());
  colorBtn.append(colorBar);
  const setTextColor = (c) => {
    if (!c) return ed().chain().focus().unsetColor().run();
    textColor = c;
    colorBar.style.background = c;
    ed().chain().focus().setColor(c).run();
  };
  const colorCaret = caretBtn('Choisir la couleur du texte', (b) => popover(b, h('div', {}, h('div', { class: 'pop-title' }, 'Couleur du texte'), swatchGrid(TEXT_COLOR_GROUPS, setTextColor, { none: 'Couleur automatique', custom: true, recent: 'text' }))));

  let hl = HIGHLIGHTS[0][1];
  const hlBar = h('span', { class: 'swatch-bar' });
  hlBar.style.background = hl;
  const hlBtn = btn('Highlighter', 'Surligner (Ctrl+Maj+H)', () => {
    const e = ed();
    if (e.isActive('highlight', { color: hl })) e.chain().focus().unsetHighlight().run();
    else e.chain().focus().setHighlight({ color: hl }).run();
  }, { active: (e) => e.isActive('highlight') });
  hlBtn.append(hlBar);
  const hlCaret = caretBtn('Choisir la couleur du surligneur', (b) =>
    popover(b, h('div', {}, h('div', { class: 'pop-title' }, 'Surligneur'), swatchGrid(HIGHLIGHT_GROUPS, (c) => {
      if (!c) return ed().chain().focus().unsetHighlight().run();
      hl = c;
      hlBar.style.background = c;
      ed().chain().focus().setHighlight({ color: c }).run();
    }, { none: 'Retirer le surlignage', custom: true, recent: 'highlight' })))
  );
  const boxedBtn = btn('SquareDashed', 'Entourer les mots sélectionnés', () => ed().chain().focus().toggleBoxed({ color: actions.frameConfig().color }).run(), { active: (e) => e.isActive('boxed') });
  const clearBtn = btn('RemoveFormatting', 'Effacer la mise en forme', () => ed().chain().focus().unsetAllMarks().setParagraph().run());

  const bullet = btn('List', 'Liste à puces', () => ed().chain().focus().toggleBulletList().run(), { active: (e) => e.isActive('bulletList') });
  const bulletCaret = caretBtn('Style de puces', (b) => {
    const grid = h('div', { class: 'glyph-grid' });
    const apply = (attrs) => {
      const e = ed();
      if (!e.isActive('bulletList')) e.chain().focus().toggleBulletList().run();
      e.chain().focus().updateAttributes('bulletList', attrs).run();
      closePopover();
    };
    for (const [key, ch, label] of BULLET_STYLES) {
      const g = h('button', { class: 'glyph', title: label, type: 'button' }, ch);
      g.addEventListener('mousedown', (e) => e.preventDefault());
      g.onclick = () => apply({ listStyle: key, bulletChar: null });
      grid.append(g);
    }
    const own = h('input', { class: 'input sm', maxlength: '2', placeholder: 'Ma puce : ex ☞' });
    const okBtn = h('button', { class: 'top-btn sm', type: 'button' }, 'OK');
    okBtn.onclick = () => own.value.trim() && apply({ listStyle: 'custom', bulletChar: own.value.trim().slice(0, 2) });
    own.addEventListener('keydown', (e) => e.key === 'Enter' && okBtn.click());
    popover(b, h('div', {}, h('div', { class: 'pop-title' }, 'Puces'), grid, h('div', { class: 'row-gap' }, own, okBtn)));
  });
  const ordered = btn('ListOrdered', 'Liste numérotée', () => ed().chain().focus().toggleOrderedList().run(), { active: (e) => e.isActive('orderedList') });
  const orderedCaret = caretBtn('Style de numérotation', (b) => {
    const list = h('div', {}, h('div', { class: 'pop-title' }, 'Numérotation'));
    for (const [key, , sample] of ORDERED_STYLES) {
      const it = h('button', { class: 'menu-item', type: 'button' }, sample);
      it.addEventListener('mousedown', (e) => e.preventDefault());
      it.onclick = () => {
        const e = ed();
        if (!e.isActive('orderedList')) e.chain().focus().toggleOrderedList().run();
        e.chain().focus().updateAttributes('orderedList', { listStyle: key }).run();
        closePopover();
      };
      list.append(it);
    }
    popover(b, list);
  });
  const tasks = btn('ListTodo', 'Liste à cocher', () => ed().chain().focus().toggleTaskList().run(), { active: (e) => e.isActive('taskList') });
  const outdent = btn('IndentDecrease', 'Diminuer le retrait (Maj+Tab dans une liste)', () => actions.outdent());
  const indent = btn('IndentIncrease', 'Augmenter le retrait (Tab dans une liste)', () => actions.indent());
  const ALIGNS = [['left', 'AlignLeft', 'Aligner à gauche'], ['center', 'AlignCenter', 'Centrer'], ['right', 'AlignRight', 'Aligner à droite'], ['justify', 'AlignJustify', 'Justifier']];
  const currentAlign = (e) => ALIGNS.find(([v]) => v !== 'left' && e.isActive({ textAlign: v })) || ALIGNS[0];
  const alignBtn = btn('AlignLeft', 'Alignement', (b) => {
    const list = h('div', {});
    for (const [v, ic, title] of ALIGNS) {
      const it = h('button', { class: 'menu-item', style: 'min-width:170px' }, icon(ic), title);
      it.addEventListener('mousedown', (e) => e.preventDefault());
      it.onclick = () => (ed().chain().focus().setTextAlign(v).run(), closePopover());
      list.append(it);
    }
    popover(b, list);
  });
  let lastAlignIcon = 'AlignLeft';
  registry.push({
    el: alignBtn,
    active: (e) => {
      const ic = currentAlign(e)[1];
      if (ic !== lastAlignIcon) {
        alignBtn.firstChild.replaceWith(icon(ic));
        lastAlignIcon = ic;
      }
      return ic !== 'AlignLeft';
    },
  });

  const applyStyle = (v) => {
    const c = ed().chain().focus();
    if (v === 'p') c.setParagraph();
    else if (v === 'quote') {
      if (!ed().isActive('blockquote')) c.setParagraph().setBlockquote();
    } else if (v === 'code') c.setCodeBlock();
    else c.setHeading({ level: +v[1] });
    if (v !== 'quote' && ed().isActive('blockquote')) c.lift('blockquote');
    c.run();
  };
  const styleSel = select('Style du paragraphe', 'style-select', [['p', 'Texte normal'], ['h1', 'Titre 1'], ['h2', 'Titre 2'], ['h3', 'Titre 3'], ['quote', 'À retenir'], ['code', 'Code']], applyStyle);
  const styleLabel = h('span', { class: 'style-select-label' }, 'Texte normal');
  const styleBtn = h('button', { class: 'tb-btn style-select-button', type: 'button', title: 'Style du paragraphe' }, icon('Text'), styleLabel, icon('ChevronDown'));
  styleBtn.addEventListener('mousedown', (e) => e.preventDefault());
  styleBtn.addEventListener('click', () => {
    const preview = (cls, sample) => h('span', { class: `menu-preview style-preview ${cls}` }, sample);
    menu(styleBtn, [
      { label: 'Texte normal', preview: preview('preview-normal', 'Aa'), on: styleSel.value === 'p', run: () => applyStyle('p') },
      { label: 'Titre 1', preview: preview('preview-h1', 'Titre'), on: styleSel.value === 'h1', run: () => applyStyle('h1') },
      { label: 'Titre 2', preview: preview('preview-h2', 'Titre'), on: styleSel.value === 'h2', run: () => applyStyle('h2') },
      { label: 'Titre 3', preview: preview('preview-h3', 'Titre'), on: styleSel.value === 'h3', run: () => applyStyle('h3') },
      { label: 'À retenir', preview: preview('preview-quote', 'À retenir'), on: styleSel.value === 'quote', run: () => applyStyle('quote') },
      { label: 'Code', preview: preview('preview-code', 'const…'), on: styleSel.value === 'code', run: () => applyStyle('code') },
    ]);
  });
  const quoteBtn = btn('TextQuote', 'Encadré « à retenir »', () => ed().chain().focus().toggleBlockquote().run(), { active: (e) => e.isActive('blockquote') });
  const codeBtn = btn('SquareCode', 'Bloc de code', () => ed().chain().focus().toggleCodeBlock().run(), { active: (e) => e.isActive('codeBlock') });
  const spacingBtn = btn('ArrowUpDown', 'Interligne et espacement des paragraphes', (b) => actions.spacingMenu(b));
  const frameBtn = btn('Frame', 'Encadrer le bloc (bordure, fond…)', (b) => actions.framePopover(b), { active: (e) => e.isActive('frame') });
  const findBtn = big('Search', 'Rechercher', 'Rechercher (Ctrl+F)', () => actions.find(false));
  const replBtn = big('Replace', 'Remplacer', 'Remplacer (Ctrl+H)', () => actions.find(true));

  const homePane = h(
    'div',
    { class: 'rb-pane' },
    group('Annuler', undo, redo, painter, clipBtn),
    group('Police', h('div', { class: 'rb-col' }, h('div', { class: 'rb-row' }, selFont, selSize), h('div', { class: 'rb-row' }, bold, italic, underline, strike, sub, sup, caseBtn, split(colorBtn, colorCaret), split(hlBtn, hlCaret), boxedBtn, clearBtn))),
    group('Paragraphe', h('div', { class: 'rb-col' }, h('div', { class: 'rb-row' }, split(bullet, bulletCaret), split(ordered, orderedCaret), tasks, outdent, indent), h('div', { class: 'rb-row' }, alignBtn, spacingBtn))),
    group('Styles', h('div', { class: 'rb-col' }, h('div', { class: 'rb-row' }, styleBtn), h('div', { class: 'rb-row' }, quoteBtn, codeBtn, frameBtn))),
    group('Édition', findBtn, replBtn),
    group('Révision', clozeBtn, revBtn)
  );

  const tableBtn = big('Table', 'Tableau', 'Insérer un tableau', (b) => {
    const COLS = 8, ROWS = 8;
    const grid = h('div', { class: 'grid-picker' });
    const label = h('div', { class: 'grid-label' }, 'Choisis la taille');
    const cells = [];
    for (let r = 0; r < ROWS; r++)
      for (let c = 0; c < COLS; c++) {
        const d = h('div', {});
        d.addEventListener('mouseenter', () => {
          cells.forEach((x) => x.el.classList.toggle('on', x.r <= r && x.c <= c));
          label.textContent = `${c + 1} × ${r + 1}`;
        });
        d.addEventListener('mousedown', (e) => e.preventDefault());
        d.addEventListener('click', () => {
          ed().chain().focus().insertTable({ rows: r + 1, cols: c + 1, withHeaderRow: true }).run();
          closePopover();
        });
        cells.push({ el: d, r, c });
        grid.append(d);
      }
    const n15 = (v) => Math.max(1, Math.min(15, Math.round(+v) || 1));
    const rIn = h('input', { class: 'input sm', type: 'number', min: '1', max: '15', step: '1', value: '3', 'aria-label': 'Nombre de lignes' });
    const cIn = h('input', { class: 'input sm', type: 'number', min: '1', max: '15', step: '1', value: '3', 'aria-label': 'Nombre de colonnes' });
    const go = h('button', { class: 'top-btn sm primary', type: 'button' }, 'Insérer');
    const doInsert = () => {
      ed().chain().focus().insertTable({ rows: n15(rIn.value), cols: n15(cIn.value), withHeaderRow: true }).run();
      closePopover();
    };
    go.addEventListener('mousedown', (e) => e.preventDefault());
    go.onclick = doInsert;
    for (const i of [rIn, cIn]) {
      i.addEventListener('change', () => (i.value = String(n15(i.value))));
      i.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          doInsert();
        }
      });
    }
    grid.addEventListener('mouseover', (e) => {
      const i = cells.findIndex((x) => x.el === e.target);
      if (i >= 0) {
        rIn.value = String(cells[i].r + 1);
        cIn.value = String(cells[i].c + 1);
      }
    });
    const sizeRow = h('div', { class: 'tbl-size' }, h('label', {}, h('span', {}, 'Lignes'), rIn), h('label', {}, h('span', {}, 'Colonnes'), cIn), go);
    popover(b, h('div', {}, h('div', { class: 'pop-title' }, 'Tableau'), grid, label, h('div', { class: 'pop-sub' }, 'Ou choisis le nombre (1 à 15)'), sizeRow));
  });
  const imgBtn = big('Image', 'Image', 'Insérer une image (ou colle une capture avec Ctrl+V)', () => actions.pickImage());
  const drawBtn = big('PenTool', 'Dessin', 'Insérer un dessin', () => actions.newDrawing('pen'));
  const mathBtn = big('Sigma', 'Formule', 'Insérer une formule (Ctrl+M)', () => actions.insertMath(), { active: (e) => e.isActive('inlineMath') || e.isActive('blockMath') });
  const fracBtn = big('Divide', 'Fraction', 'Fraction : tu choisis ce qu\'il y a en haut et en bas', (b) => actions.fractionPopover(b));
  const symBtn = big('Omega', 'Symboles', 'Caractères spéciaux', (b) => actions.symbolsPopover(b));
  const linkBtn = big('Link', 'Lien', 'Insérer un lien (Ctrl+K)', () => actions.insertLink(), { active: (e) => e.isActive('link') });
  const dateBtn = big('CalendarDays', 'Date', 'Insérer la date du jour', () => actions.insertDate());
  const hrBtn = big('Minus', 'Séparateur', 'Trait de séparation', () => ed().chain().focus().setHorizontalRule().run());
  const pbBtn = big('FileInput', 'Saut de page', 'Saut de page (Ctrl+Entrée)', () => ed().chain().focus().insertPageBreak().run());
  const tocBtn = big('ListTree', 'Sommaire', 'Insérer une table des matières à partir des titres', () => actions.insertToc());
  const importBtn = big('FileUp', 'Importer', 'Importer un document (.txt, .docx, .pdf, .md) comme nouveau chapitre', () => actions.importDocument());
  const noteBtn = big('StickyNote', 'Annotation', 'Poser une annotation dans une marge (ou double-clic dans la marge)', () => actions.addAnnotation());
  const hfBtn = big('PanelTop', 'En-tête / pied', 'Modifier l\'en-tête, le pied de page et le numéro de page', () => actions.headerFooter());
  const shapesBtn = big('Shapes', 'Formes', 'Insérer une forme : zone de texte, flèches, bulles, symboles, organigrammes, étoiles…', (b) => openShapeGallery(b, (id) => ed().chain().focus().insertShape(id).run()));
  const captureBtn = big('Crop', 'Capture', 'Capture d\'écran : trace une zone à l\'écran, elle est insérée dans le cours', () => actions.captureScreen());
  const captureHide = btn('EyeOff', 'Masquer Skript Draft pendant la capture', () => window.dispatchEvent(new Event('seyes:capture-toggle-hide')), { text: ' Masquer l’app' });
  captureHide.dataset.captureHide = '1';
  const insertPane = h(
    'div',
    { class: 'rb-pane' },
    group('Document', importBtn),
    group('Objets', tableBtn, imgBtn, drawBtn, shapesBtn, captureBtn, h('div', { class: 'rb-col' }, captureHide)),
    group('Maths et symboles', mathBtn, fracBtn, symBtn),
    group('Texte', linkBtn, dateBtn, tocBtn),
    group('Mise en page', hrBtn, pbBtn, big('Frame', 'Encadré', 'Encadrer le bloc', (b) => actions.framePopover(b))),
    group('Marges et pages', noteBtn, hfBtn)
  );

  const drawTools = SHAPE_TOOLS.filter(([id]) => !['select', 'eraser'].includes(id)).map(([id, ic, title]) => {
    const b = btn(ic, title, () => actions.newDrawing(id));
    if (!b.querySelector('svg')) b.textContent = title.slice(0, 3);
    return b;
  });
  const editDraw = big('PencilRuler', 'Modifier', 'Modifier le dessin sélectionné (ou double-clic dessus)', () => actions.editDrawing(), { enabled: (e) => e.isActive('drawing') });
  const existingDrawingGroup = group('Dessin existant', editDraw);
  existingDrawingGroup.hidden = true;
  const drawPane = h(
    'div',
    { class: 'rb-pane' },
    group('Formes et traits', h('div', { class: 'rb-grid' }, ...drawTools)),
    existingDrawingGroup,
    group('Encadrer', big('Frame', 'Bloc encadré', 'Encadrer le bloc de texte (style, couleur, fond)', (b) => actions.framePopover(b), { active: (e) => e.isActive('frame') }), big('SquareDashed', 'Mots encadrés', 'Entourer les mots sélectionnés', () => ed().chain().focus().toggleBoxed({ color: actions.frameConfig().color }).run(), { active: (e) => e.isActive('boxed') }))
  );

  const mk = (label, el) => h('label', { class: 'rb-field' }, h('span', {}, label), el);
  const sizeSel = select('Format de la feuille', 'w-size', Object.entries(PAGE_SIZES).map(([k, v]) => [k, v.label]), (v) => actions.setPage({ size: v }));
  const orPortrait = btn('RectangleVertical', 'Portrait', () => actions.setPage({ orientation: 'portrait' }), { text: ' Portrait' });
  const orLand = btn('RectangleHorizontal', 'Paysage', () => actions.setPage({ orientation: 'landscape' }), { text: ' Paysage' });
  const gridSel = select('Type de quadrillage', 'w-grid', [['seyes', 'Seyès (grands carreaux)'], ['small', 'Petits carreaux'], ['lines', 'Lignes'], ['dots', 'Points'], ['none', 'Aucun']], (v) => actions.setPage({ grid: v }));
  const lineSel = select('Taille des carreaux', 'w-mm', [4, 5, 6, 7, 8, 9, 10, 12, 14].map((n) => [String(n), `${n} mm`]), (v) => actions.setPage({ lineMm: +v }));
  const lsSel = select('Interligne', 'w-ls', [['1', 'Simple (1 ligne)'], ['2', 'Double (2 lignes)']], (v) => actions.setPage({ lineSpacing: +v }));
  const psSel = select('Espacement des paragraphes', 'w-ps', [['0', 'Aucun'], ['1', '1 ligne']], (v) => actions.setPage({ paraSpacing: +v }));
  const tsSel = select('Taille du texte par rapport aux carreaux', 'w-ts', [70, 80, 90, 100, 110, 120, 130, 150].map((n) => [String(n), `${n} %`]), (v) => actions.setPage({ textScale: +v }));
  const fsSel = customSelect({ title: 'Taille d\'écriture par défaut du cours', cls: 'w-fs', kind: 'size', options: sizeOpts(false, ' pt'), onChange: (v) => actions.setPage({ fontSize: +v }) });
  const docFont = customSelect({ title: 'Police du cours', cls: 'font-select', kind: 'font', options: fontOpts(false), footer: addFontFooter, onChange: (v) => actions.setFont(v) });
  window.addEventListener('seyes:fonts', () => {
    selFont.setOptions(fontOpts(true));
    docFont.setOptions(fontOpts(false));
  });
  const paperSel = select('Couleur du papier', 'w-paper', [['white', 'Blanc'], ['cream', 'Crème'], ['blue', 'Bleuté'], ['green', 'Vert doux'], ['gray', 'Gris clair'], ['night', 'Nuit']], (v) => actions.setPage({ paper: v }));
  const marginBtn = btn('PanelLeft', 'Afficher ou masquer la marge rouge', () => actions.toggleMargin(), { text: ' Marge' });
  const guidesBtn = btn('Frame', 'Afficher ou masquer les marges (haut, bas, droite)', () => actions.toggleGuides(), { text: ' Marges' });
  const mrSel = select('Largeur de la marge de droite', 'w-mm', [6, 8, 10, 12, 15, 18, 22, 28, 35].map((n) => [String(n), `${n} mm`]), (v) => actions.setPage({ marginRight: +v }));
  const numSel = select('Numéro de page', 'w-num', [['bottom', 'En bas'], ['top', 'En haut'], ['none', 'Aucun']], (v) => actions.setPage({ numPos: v }));
  const sheetBtn = btn('Moon', 'Feuille d\'écriture sombre (le texte noir devient blanc et inversement)', () => actions.toggleSheet(), { text: ' Feuille sombre' });
  const hnSel = select('Numérotation automatique des titres', 'w-num', [['none', 'Aucune'], ['classic', 'I. / A. / 1.'], ['numeric', '1. / 1.1.'], ['mixed', '1. / a) / •']], (v) => actions.setPage({ headingNumbering: v }));
  const layoutPane = h(
    'div',
    { class: 'rb-pane' },
    group('Feuille', h('div', { class: 'rb-col' }, mk('Format', sizeSel), h('div', { class: 'rb-row' }, orPortrait, orLand))),
    group('Carreaux', h('div', { class: 'rb-col' }, mk('Quadrillage', gridSel), h('div', { class: 'rb-row' }, mk('Taille', lineSel), marginBtn))),
    group('Texte', h('div', { class: 'rb-col' }, mk('Police du cours', docFont), h('div', { class: 'rb-row' }, mk('Taille', tsSel), mk('Écriture', fsSel)))),
    group('Espacement', h('div', { class: 'rb-col' }, mk('Interligne', lsSel), mk('Paragraphes', psSel))),
	group('Marges', h('div', { class: 'rb-col' }, marginBtn, guidesBtn)),
    group('Numérotation', h('div', { class: 'rb-col' }, mk('Numéro de page', numSel), h('div', { class: 'rb-row' }, btn('PanelTop', 'En-tête et pied de page', () => actions.headerFooter(), { text: ' En-tête / pied' })))),
    group('Papier', h('div', { class: 'rb-col' }, mk('Couleur', paperSel), h('div', { class: 'rb-row' }, sheetBtn))),
    group('Titres', h('div', { class: 'rb-col' }, mk('Numérotation', hnSel)))
  );

  const zoomBtn = btn('Maximize', 'Choisir le zoom (50 à 200 %)', () => actions.zoomDialog(), { text: ' 100 %' });
  const aiBtn = big('Sparkles', 'Assistant IA', 'Assistant IA (Ctrl+J)', () => actions.toggleAi());
  const viewPane = h(
    'div',
    { class: 'rb-pane' },
    group('Zoom', btn('ZoomOut', 'Zoom arrière', () => actions.zoom(-10)), zoomBtn, btn('ZoomIn', 'Zoom avant', () => actions.zoom(10))),
    group('Page', big('Moon', 'Feuille sombre', 'Feuille d\'écriture sombre', () => actions.toggleSheet()), big('Grid3x3', 'Carreaux', 'Afficher ou masquer les carreaux à l\'écran', () => actions.toggleGrid()), big('PanelLeft', 'Classeur', 'Afficher ou masquer le classeur (Ctrl+\\)', () => actions.toggleSidebar())),
    group('Révision et focus', big('EyeOff', 'Mode révision', 'Masquer / interroger : cache les zones à retenir', () => actions.toggleRevision()), big('Focus', 'Mode focus', 'Masquer tout sauf le document en cours d’édition', () => actions.toggleZen())),
    group('Interface', big('Sun', 'Thème', 'Changer de thème (clair / sombre / AMOLED)', () => actions.cycleTheme()), aiBtn, big('Maximize2', 'Plein écran', 'Plein écran (F11)', () => actions.fullscreen()), big('Settings', 'Paramètres', 'Paramètres (Ctrl+,)', () => actions.openSettings()))
  );

  const mediaWidth = h('input', { class: 'input sm object-width', type: 'number', min: '1', max: '500', step: '1', 'aria-label': 'Largeur de l’objet en millimètres' });
  const setMediaWidth = () => {
    const e = ed();
    const sel = e && e.state.selection;
    const node = sel && sel.node;
    if (!node || !['image', 'drawing', 'shape'].includes(node.type.name)) return;
    const px = Math.max(4, Math.min(1889, (+mediaWidth.value || 1) * (96 / 25.4)));
    if (node.type.name === 'shape') {
      const ow = +node.attrs.w || 150;
      const oh = +node.attrs.h || 110;
      e.chain().focus().updateAttributes('shape', { w: px, h: (px * oh) / ow }).run();
    } else if (node.type.name === 'image') {
      const img = e.view.nodeDOM(sel.from)?.querySelector?.('img');
      const oldWidth = +node.attrs.width || img?.naturalWidth || 160;
      const oldHeight = +node.attrs.height || img?.naturalHeight || 100;
      e.chain().focus().updateAttributes('image', { width: px, height: px * oldHeight / oldWidth }).run();
    } else {
      e.chain().focus().updateAttributes('drawing', { dw: px }).run();
    }
  };
  mediaWidth.addEventListener('change', setMediaWidth);
  mediaWidth.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      setMediaWidth();
    }
  });
  const rotateMedia = (delta) => {
    const e = ed();
    const node = e && e.state.selection.node;
    if (!node || !['image', 'drawing', 'shape'].includes(node.type.name)) return;
    const key = node.type.name === 'image' ? 'rotate' : 'rot';
    e.chain().focus().updateAttributes(node.type.name, { [key]: ((+node.attrs[key] || 0) + delta + 360) % 360 }).run();
  };
  const resetMedia = () => {
    const e = ed();
    const node = e && e.state.selection.node;
    if (!node || !['image', 'drawing', 'shape'].includes(node.type.name)) return;
    const attrs = node.type.name === 'image' ? { width: null, height: null, rotate: null } : node.type.name === 'shape' ? { w: null, h: null, rot: null } : { dw: null, dh: null, rot: null };
    e.chain().focus().updateAttributes(node.type.name, attrs).run();
  };
  const objectPane = h(
    'div',
    { class: 'rb-pane' },
    group('Taille et rotation', h('label', { class: 'rb-field object-width-field' }, h('span', {}, 'Largeur (mm)'), mediaWidth), btn('RotateCcw', 'Pivoter de 90°', () => rotateMedia(90)), btn('RotateCw', 'Pivoter de −90°', () => rotateMedia(-90)), btn('RotateCcw', 'Rétablir la taille et la rotation', resetMedia, { text: ' Rétablir' }), btn('Crop', 'Rogner l’objet', () => {
      const e = ed();
      if (e?.state.selection.node) cropObject(e, e.state.selection.from);
    }, { text: ' Rogner' })),
    group('Disposition', ...[['WrapText', 'Habillage', 0], ['Layers', 'Plan', 1], ['Frame', 'Style', 2]].map(([ic, label, idx]) => big(ic, label, `${label} de l’objet sélectionné`, (b) => {
      const e = ed();
      const sel = e && e.state.selection;
      if (!sel || !sel.node) return;
      const r = b.getBoundingClientRect();
      const item = mediaExtraItems(e, sel.from)[idx];
      if (item && item.items) showContextMenu(r.left, r.bottom + 4, item.items);
    })), big('Link', 'Lien', 'Ajouter ou modifier le lien de l’objet', () => { const e = ed(); if (e && e.state.selection.node) editLink(e, e.state.selection.from); })),
    group('Dessin', editDraw)
  );
  tablebar.classList.add('rb-pane', 'rb-context-pane');
  const favoritesPane = h('div', { class: 'rb-pane favorites-pane' });
  const regularTabs = [
    ['home', 'Accueil', homePane],
    ['insert', 'Insertion', insertPane],
    ['draw', 'Dessin', drawPane],
    ['layout', 'Mise en page', layoutPane],
    ['view', 'Affichage', viewPane],
    ['favorites', '★ Favoris', favoritesPane],
  ];
  const TABS = [...regularTabs, ['table', 'Tableau', tablebar], ['object', 'Objet / Dessin', objectPane]];
  const strip = h('div', { class: 'rb-tabs' });
  const tabPill = h('div', { class: 'rb-pill', 'aria-hidden': 'true' });
  strip.append(tabPill);
  const body = h('div', { class: 'rb-body' });
  const tabBtns = {};
  let leaveTimer = 0;
  let enterTimer = 0;
  let slideTimer = 0;
  let tabSeq = 0;
  let lastRegularTab = 'home';
  const placePill = (id) => {
    const activeTab = tabBtns[id];
    tabPill.style.width = `${activeTab.offsetWidth}px`;
    tabPill.style.transform = `translateX(${activeTab.offsetLeft - 3}px)`;
  };
  // Changement d'onglet en trois temps : fondu de sortie, glissement (pastille + hauteur du ruban), fondu d'entrée.
  function showTab(id) {
    if (!TABS.some(([key]) => key === id)) return;
    if (regularTabs.some(([key]) => key === id)) lastRegularTab = id;
    const seq = ++tabSeq;
    clearTimeout(leaveTimer);
    clearTimeout(slideTimer);
    clearTimeout(enterTimer);
    for (const [, , pane] of TABS) pane.classList.remove('rb-fade-out', 'rb-fade-in', 'rb-hidden', 'tab-leaving', 'tab-enter-left', 'tab-enter-right');
    body.style.height = '';
    body.classList.remove('rb-sliding');
    const active = TABS.find(([, , pane]) => pane.classList.contains('show'));
    const target = TABS.find(([key]) => key === id);
    const settle = () => {
      for (const [k, , pane] of TABS) {
        pane.classList.toggle('show', k === id);
        tabBtns[k].classList.toggle('on', k === id);
      }
      placePill(id);
    };
    if (regularTabs.some(([key]) => key === id)) {
      try {
        localStorage.setItem('seyes:tab', id);
      } catch (_) {}
    }
    const animated = active && active[0] !== id && document.documentElement.dataset.anim !== 'off';
    if (!animated) return settle();
    const k = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--anim-k')) || 1;
    const T_OUT = 170 * k;
    const T_SLIDE = 300 * k;
    const T_IN = 230 * k;
    const oldPane = active[2];
    const newPane = target[2];
    oldPane.style.setProperty('--rb-t', `${T_OUT}ms`);
    oldPane.classList.add('rb-fade-out');
    leaveTimer = setTimeout(() => {
      if (seq !== tabSeq) return;
      const h0 = body.offsetHeight;
      body.style.height = `${h0}px`;
      oldPane.classList.remove('rb-fade-out');
      newPane.classList.add('rb-hidden');
      settle();
      body.style.height = '';
      const h1 = body.offsetHeight;
      body.style.height = `${h0}px`;
      void body.offsetHeight;
      body.style.setProperty('--rb-t', `${T_SLIDE}ms`);
      body.classList.add('rb-sliding');
      body.style.height = `${h1}px`;
      tabPill.style.transitionDuration = `${T_SLIDE}ms`;
      slideTimer = setTimeout(() => {
        if (seq !== tabSeq) return;
        body.classList.remove('rb-sliding');
        body.style.height = '';
        tabPill.style.transitionDuration = '';
        newPane.style.setProperty('--rb-t', `${T_IN}ms`);
        newPane.classList.remove('rb-hidden');
        newPane.classList.add('rb-fade-in');
        enterTimer = setTimeout(() => newPane.classList.remove('rb-fade-in'), T_IN + 40);
      }, T_SLIDE + 20);
    }, T_OUT + 10);
  }
  for (const [id, label, pane] of TABS) {
    const contextual = id === 'table' || id === 'object';
    const t = h('button', { class: `rb-tab ${contextual ? 'rb-context-tab' : ''}`, type: 'button', 'aria-label': label }, label);
    t.addEventListener('mousedown', (e) => e.preventDefault());
    t.addEventListener('click', () => showTab(id));
    tabBtns[id] = t;
    strip.append(t);
    body.append(pane);
  }
  // Le « filtre » (pastille) de l'onglet ouvert suit la taille réelle des onglets : après un changement de langue,
  // les libellés changent de largeur et la pastille restait décalée jusqu'au prochain changement d'onglet.
  const replacePill = () => {
    if (body.classList.contains('rb-sliding')) return;
    const cur = TABS.find(([k]) => tabBtns[k].classList.contains('on'));
    if (!cur || !tabBtns[cur[0]].offsetWidth) return;
    tabPill.style.transition = 'none';
    placePill(cur[0]);
    void tabPill.offsetWidth;
    tabPill.style.transition = '';
  };
  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(() => replacePill());
    ro.observe(strip);
    for (const k of Object.keys(tabBtns)) ro.observe(tabBtns[k]);
  }
  window.addEventListener('seyes:settings', () => requestAnimationFrame(() => requestAnimationFrame(replacePill)));
  const commandBtn = h('button', { class: 'rb-utility-btn', type: 'button', title: 'Rechercher une commande (Alt+Q ou Ctrl+Maj+P)', 'aria-label': 'Rechercher une commande' }, icon('Search'));
  const drawerBtn = h('button', { class: 'rb-utility-btn ribbon-toggle', type: 'button', title: 'Replier le tiroir du ruban', 'aria-label': 'Replier le tiroir du ruban' }, icon('ChevronUp'));
  strip.append(commandBtn, drawerBtn);
  root.append(body);
  tabHost.append(strip);
  const savedTab = localStorage.getItem('seyes:tab') || 'home';
  showTab(regularTabs.some(([id]) => id === savedTab) ? savedTab : 'home');
  if (localStorage.getItem('seyes:ribbon-collapsed') === '1') root.classList.add('collapsed');
  drawerBtn.addEventListener('click', () => {
    const collapsed = root.classList.toggle('collapsed');
    drawerBtn.replaceChildren(icon(collapsed ? 'ChevronDown' : 'ChevronUp'));
    drawerBtn.title = collapsed ? 'Déplier le tiroir du ruban' : 'Replier le tiroir du ruban';
    drawerBtn.setAttribute('aria-label', drawerBtn.title);
    localStorage.setItem('seyes:ribbon-collapsed', collapsed ? '1' : '0');
  });

  const favoriteIds = new Set(JSON.parse(localStorage.getItem('seyes:ribbon-favorites') || '[]'));
  const getCommands = () => [
    ...document.querySelectorAll('.topbar .top-btn'),
    ...root.querySelectorAll('.rb-pane:not(.favorites-pane) .tb-btn'),
  ].filter((el) => el.title && !el.disabled);
  const wrapDom = (el) => ({ id: el.title, title: el.title, label: el.textContent.trim() || el.title, sub: el.closest('.rb-pane') ? 'Ruban' : 'Barre supérieure', iconNode: el.querySelector('svg:not([data-icon^="Chevron"])') || el.previousElementSibling?.querySelector('svg') || el.querySelector('svg'), run: () => el.click() });
  const allCommands = () => {
    const dom = getCommands().map(wrapDom);
    const seen = new Set(dom.map((c) => c.id));
    const extra = getExtraCommands().filter((c) => !seen.has(c.id)).map((c) => ({ ...c, title: c.title || c.label }));
    return [...dom, ...extra];
  };
  const cmdIcon = (c) => (c.iconNode ? c.iconNode.cloneNode(true) : icon(c.icon || 'Zap'));
  const refreshFavorites = () => {
    favoritesPane.replaceChildren();
    const commands = allCommands();
    const pinned = [...favoriteIds].slice(0, 20).map((id) => commands.find((c) => c.id === id)).filter(Boolean);
    if (!pinned.length) {
      favoritesPane.append(h('div', { class: 'rb-empty-favorites' }, 'Épingle tes outils depuis la palette de commandes.'));
      return;
    }
    favoritesPane.append(h('div', { class: 'rb-fav-icons' }, ...pinned.map((c) => {
      const b = h('button', { class: 'tb-btn favorite-command icon-only', type: 'button', title: c.label, 'aria-label': c.label }, cmdIcon(c));
      b.addEventListener('mousedown', (e) => e.preventDefault());
      b.addEventListener('click', () => {
        favoriteAnchor = b;
        try {
          c.run();
        } finally {
          favoriteAnchor = null;
        }
      });
      return b;
    })));
  };
  refreshFavorites();
  const palette = h('div', { class: 'command-palette' });
  const paletteInput = h('input', { class: 'input command-input', type: 'search', placeholder: 'Que voulez-vous faire ?', 'aria-label': 'Rechercher une commande' });
  const paletteResults = h('div', { class: 'command-results', role: 'listbox' });
  const drawPalette = () => {
    const norm = (t) => String(t || '').toLocaleLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const query = norm(paletteInput.value.trim());
    const commands = allCommands();
    const matches = commands.filter((c) => norm(`${c.title} ${c.label} ${c.sub || ''} ${c.keywords || ''}`).includes(query)).slice(0, query ? 40 : 24);
    // on garde la position de défilement : épingler un outil en bas de la liste ne doit pas ramener en haut
    const keepScroll = paletteResults.scrollTop;
    const keepOuter = palette.scrollTop;
    paletteResults.replaceChildren();
    if (!matches.length) paletteResults.append(h('div', { class: 'command-empty' }, 'Aucune commande trouvée'));
    for (const command of matches) {
      const row = h('div', { class: 'command-row' });
      const run = h('button', { class: 'command-result', type: 'button', role: 'option' }, cmdIcon(command), h('span', {}, command.label), h('small', {}, command.sub || ''));
      run.addEventListener('click', () => {
        closePopover();
        command.run();
      });
      const isPinned = favoriteIds.has(command.id);
      const atCapacity = !isPinned && favoriteIds.size >= 20;
      const pin = h('button', { class: `command-pin ${isPinned ? 'on' : ''}`, type: 'button', title: isPinned ? 'Retirer des favoris' : 'Épingler dans Favoris', 'aria-label': isPinned ? 'Retirer des favoris' : 'Épingler dans Favoris' }, icon(isPinned ? 'PinOff' : 'Pin'));
      pin.addEventListener('click', (e) => {
        e.stopPropagation();
        if (favoriteIds.has(command.id)) favoriteIds.delete(command.id);
        else if (atCapacity) return toast('Favoris pleins : 20 outils maximum. Retire-en un pour en ajouter un autre.', 'error');
        else favoriteIds.add(command.id);
        localStorage.setItem('seyes:ribbon-favorites', JSON.stringify([...favoriteIds]));
        refreshFavorites();
        drawPalette();
      });
      row.append(run, pin);
      paletteResults.append(row);
    }
    paletteResults.scrollTop = keepScroll;
    palette.scrollTop = keepOuter;
  };
  palette.append(paletteInput, paletteResults);
  palette.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target === paletteInput) {
      e.preventDefault();
      paletteResults.querySelector('.command-result')?.click();
      return;
    }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const results = [...paletteResults.querySelectorAll('.command-result')];
    if (!results.length) return;
    e.preventDefault();
    const current = results.indexOf(document.activeElement);
    const next = e.key === 'ArrowDown'
      ? (current + 1) % results.length
      : (current <= 0 ? results.length - 1 : current - 1);
    results[next].focus();
  });
  const openPalette = () => {
    drawPalette();
    popover(commandBtn, palette);
    paletteInput.focus();
  };
  commandBtn.addEventListener('click', openPalette);
  paletteInput.addEventListener('input', drawPalette);
  document.addEventListener('keydown', (e) => {
    if ((e.altKey && e.key.toLowerCase() === 'q') || (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'p')) {
      e.preventDefault();
      openPalette();
    }
  });
  const tbtn = (iconName, label, run, cls = '') => {
    const b = h('button', { class: `tb-btn ${cls}`, type: 'button' }, icon(iconName), label);
    b.addEventListener('mousedown', (e) => e.preventDefault());
    b.addEventListener('click', run);
    return b;
  };
  const c = () => ed().chain().focus();
  let cellScope = 'cell';
  tablebar.append(
    h('div', { class: 'tb-title' }, icon('Table'), 'Tableau'),
    tbtn('ArrowDownFromLine', 'Ligne dessous', () => c().addRowAfter().run()),
    tbtn('ArrowUpFromLine', 'Ligne dessus', () => c().addRowBefore().run()),
    tbtn('ArrowRightFromLine', 'Colonne à droite', () => c().addColumnAfter().run()),
    tbtn('ArrowLeftFromLine', 'Colonne à gauche', () => c().addColumnBefore().run()),
    sep(),
    tbtn('TableCellsMerge', 'Fusionner', () => c().mergeOrSplit().run()),
    tbtn('Rows3', 'En-tête', () => c().toggleHeaderRow().run()),
    tbtn('PaintBucket', 'Surligner…', (e) => {
      const anchor = e.currentTarget;
      const segs = [['cell', 'Case'], ['row', 'Ligne'], ['column', 'Colonne']].map(([k, l]) => {
        const el = h('button', { class: `seg ${cellScope === k ? 'on' : ''}`, type: 'button' }, l);
        el.addEventListener('mousedown', (ev) => ev.preventDefault());
        el.onclick = () => {
          cellScope = k;
          segs.forEach((x) => x.el.classList.toggle('on', x.k === k));
        };
        return { k, el };
      });
      popover(
        anchor,
        h(
          'div',
          {},
          h('div', { class: 'pop-title' }, 'Surligner dans le tableau'),
          h('div', { class: 'seg-group' }, ...segs.map((x) => x.el)),
          swatchGrid(HIGHLIGHT_GROUPS, (col) => c().setCellBackground({ color: col, scope: cellScope }).run(), { none: 'Retirer le fond', custom: true, recent: 'highlight' })
        )
      );
    }),
    sep(),
    tbtn('Trash2', 'Suppr. ligne', () => c().deleteRow().run(), 'danger'),
    tbtn('Trash2', 'Suppr. colonne', () => c().deleteColumn().run(), 'danger'),
    tbtn('Grid2x2X', 'Supprimer le tableau', () => c().deleteTable().run(), 'danger')
  );
  {
    const bd = { layout: 'all', style: 'solid', width: 1, color: '#1b2333' };
    const bordersBtn = tbtn('Grid3x3', 'Bordures', (e) => {
      const anchor = e.currentTarget;
      const apply = () => c().setTableBorders({ ...bd }).run();
      const group = (title, opts, key, num) => {
        const wrap = h('div', { class: 'seg-group' });
        const els = opts.map(([v, l]) => {
          const el = h('button', { class: `seg ${bd[key] === v ? 'on' : ''}`, type: 'button' }, l);
          el.addEventListener('mousedown', (ev) => ev.preventDefault());
          el.onclick = () => {
            bd[key] = num ? +v : v;
            els.forEach((x) => x.classList.toggle('on', x === el));
            apply();
          };
          wrap.append(el);
          return el;
        });
        return h('div', {}, h('h5', {}, title), wrap);
      };
      const color = colorField(bd.color, (c) => ((bd.color = c), apply()), { recent: 'border' });
      popover(anchor, h('div', { class: 'tb-bord-pop' },
        group('Disposition', [['all', 'Toutes'], ['outer', 'Extérieures'], ['horizontal', 'Horizontales'], ['none', 'Aucune']], 'layout'),
        group('Style', [['solid', 'Plein'], ['dashed', 'Tirets'], ['dotted', 'Pointillés'], ['double', 'Double']], 'style'),
        group('Épaisseur', [[1, '1 px'], [2, '2 px'], [3, '3 px'], [4, '4 px']], 'width', true),
        h('div', {}, h('h5', {}, 'Couleur'), color)));
    });
    tablebar.append(
      sep(),
      bordersBtn,
      tbtn('AlignVerticalJustifyStart', 'Haut', () => c().setCellVAlign('top').run()),
      tbtn('AlignVerticalJustifyCenter', 'Centré', () => c().setCellVAlign('middle').run()),
      tbtn('AlignVerticalJustifyEnd', 'Bas', () => c().setCellVAlign('bottom').run()),
      tbtn('Columns3', 'Égaliser les colonnes', () => c().equalizeColumns().run())
    );
  }
  refreshFavorites();

  const bubble = h('div', { class: 'selection-bubble', role: 'toolbar', 'aria-label': 'Mise en forme de la sélection' });
  const bubbleAction = (ic, label, run) => {
    const b = h('button', { type: 'button', title: label, 'aria-label': label }, icon(ic));
    b.addEventListener('mousedown', (e) => e.preventDefault());
    b.addEventListener('click', run);
    bubble.append(b);
  };
  bubbleAction('Bold', 'Gras', () => ed().chain().focus().toggleBold().run());
  bubbleAction('Italic', 'Italique', () => ed().chain().focus().toggleItalic().run());
  bubbleAction('Underline', 'Souligné', () => ed().chain().focus().toggleUnderline().run());
  bubbleAction('Highlighter', 'Surligner', () => ed().chain().focus().setHighlight({ color: hl }).run());
  bubbleAction('Baseline', 'Couleur du texte', () => ed().chain().focus().setColor(textColor).run());
  bubbleAction('Sigma', 'Insérer une formule', () => actions.insertMath());
  const askAi = h('button', { class: 'selection-ai', type: 'button', title: 'Demander à l’IA' }, icon('Sparkles'), 'IA');
  askAi.addEventListener('mousedown', (e) => e.preventDefault());
  askAi.addEventListener('click', () => actions.toggleAi());
  bubble.append(askAi);
  document.body.append(bubble);
  document.addEventListener('contextmenu', () => bubble.classList.remove('show'), true);
  // La bulle n'apparaît qu'à la FIN de la sélection (souris relâchée, Maj relâchée), jamais pendant.
  let pointerDown = false;
  let keySelecting = false;
  document.addEventListener('mousedown', (ev) => {
    if (ev.target.closest && ev.target.closest('.ProseMirror')) {
      pointerDown = true;
      bubble.classList.remove('show');
    }
  }, true);
  document.addEventListener('mouseup', () => {
    if (!pointerDown) return;
    pointerDown = false;
    setTimeout(() => ed() && updateBubble(ed()), 0);
  }, true);
  document.addEventListener('keydown', (ev) => {
    if (ev.shiftKey && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown'].includes(ev.key) && ev.target.closest && ev.target.closest('.ProseMirror')) {
      keySelecting = true;
      bubble.classList.remove('show');
    }
  }, true);
  document.addEventListener('keyup', (ev) => {
    if (keySelecting && (ev.key === 'Shift' || !ev.shiftKey)) {
      keySelecting = false;
      setTimeout(() => ed() && updateBubble(ed()), 0);
    }
  }, true);
  const updateBubble = (e) => {
    const selection = e.state.selection;
    if (pointerDown || keySelecting) {
      bubble.classList.remove('show');
      return;
    }
    if (selection.empty || !selection.$from.sameParent(selection.$to) || selection.$from.parent.type.name !== 'paragraph' && selection.$from.parent.type.name !== 'heading') {
      bubble.classList.remove('show');
      return;
    }
    const start = e.view.coordsAtPos(selection.from);
    const end = e.view.coordsAtPos(selection.to);
    bubble.classList.add('show');
    bubble.style.left = `${Math.max(8, Math.min((start.left + end.right) / 2 - bubble.offsetWidth / 2, window.innerWidth - bubble.offsetWidth - 8))}px`;
    bubble.style.top = `${Math.max(8, start.top - bubble.offsetHeight - 10)}px`;
  };

  const familyToId = (fam) => {
    if (!fam) return '';
    const first = String(fam).split(',')[0].replace(/['"]/g, '').trim().toLowerCase();
    return (FONTS.find((f) => f.family.split(',')[0].replace(/['"]/g, '').trim().toLowerCase() === first) || {}).id || '';
  };

  function refresh() {
    const e = ed();
    if (!e) return;
    for (const r of registry) {
      if (r.active) r.el.classList.toggle('active', !!r.active(e));
      if (r.enabled) r.el.disabled = !r.enabled(e);
    }
    let v = 'p';
    if (e.isActive('heading', { level: 1 })) v = 'h1';
    else if (e.isActive('heading', { level: 2 })) v = 'h2';
    else if (e.isActive('heading', { level: 3 })) v = 'h3';
    else if (e.isActive('codeBlock')) v = 'code';
    else if (e.isActive('blockquote')) v = 'quote';
    if (styleSel.value !== v) styleSel.value = v;
    styleLabel.textContent = ({ p: 'Texte normal', h1: 'Titre 1', h2: 'Titre 2', h3: 'Titre 3', quote: 'À retenir', code: 'Code' })[v];
    const ts = e.getAttributes('textStyle');
    const fid = familyToId(ts.fontFamily);
    if (selFont.value !== fid) selFont.value = fid;
    const sz = ts.fontSize ? String(Math.round(parseFloat(ts.fontSize) * 0.75)) : '';
    if (selSize.value !== sz) selSize.value = sz;
    const selectedNode = e.state.selection.node;
    const media = selectedNode && ['image', 'drawing', 'shape'].includes(selectedNode.type.name) ? selectedNode : null;
    const inTable = e.isActive('table');
    const inObject = !!media;
    existingDrawingGroup.hidden = !(media && media.type.name === 'drawing');
    tabBtns.table.hidden = !inTable;
    tabBtns.object.hidden = !inObject;
    tabBtns.object.textContent = media && media.type.name === 'drawing' ? 'Dessin' : media && media.type.name === 'shape' ? 'Forme' : 'Image / Dessin';
    tablebar.classList.toggle('show', inTable && tabBtns.table.classList.contains('on'));
    if (media) {
      const currentWidth = media.type.name === 'image' ? (+media.attrs.width || 160) : media.type.name === 'shape' ? (+media.attrs.w || 150) : (+media.attrs.dw || +media.attrs.w || 600);
      mediaWidth.value = String(Math.max(1, Math.round(currentWidth * 25.4 / 96)));
    }
    if (inTable && !tabBtns.table.classList.contains('on')) showTab('table');
    else if (inObject && !tabBtns.object.classList.contains('on')) showTab('object');
    else if (!inTable && !inObject && (tabBtns.table.classList.contains('on') || tabBtns.object.classList.contains('on'))) showTab(lastRegularTab);
    updateBubble(e);
  }

  return {
    refresh,
    showTab,
    setFontValue: (f) => (docFont.value = f),
    setZoomLabel(pct, label) {
      const shown = label || pct;
      const lab = zoomBtn.querySelector('.btn-text') || zoomBtn.lastChild;
      if (lab && lab.nodeType === 3) lab.textContent = ` ${shown} %`;
      else if (lab) lab.textContent = ` ${shown} %`;
      zoomBtn.title = `Choisir le zoom (50 à 200 %) — actuellement ${shown} %`;
    },
    setOnline(on) {
      aiBtn.classList.toggle('offline', !on);
      aiBtn.setAttribute('aria-disabled', on ? 'false' : 'true');
      aiBtn.title = on ? 'Assistant IA (Ctrl+J)' : 'Pas de connexion internet';
      aiBtn.dataset.offline = on ? '' : '1';
      aiTopBtn.classList.toggle('offline', !on);
      aiTopBtn.setAttribute('aria-disabled', on ? 'false' : 'true');
      aiTopBtn.title = on ? 'Assistant IA (Ctrl+J)' : 'Pas de connexion internet';
      aiTopBtn.dataset.offline = on ? '' : '1';
    },
    setPageValues(p) {
      sizeSel.value = p.size;
      gridSel.value = p.grid;
      lineSel.value = String(p.lineMm);
      lsSel.value = (p.lineRule || 'multiple') === 'multiple' && [1, 2].includes(+p.lineSpacing) ? String(p.lineSpacing) : '';
      psSel.value = (+p.spaceBefore || 0) + (+p.spaceAfter || 0) > 0 ? '1' : '0';
      fsSel.value = [...fsSel.options].some((o) => o.value === String(p.fontSize || 0)) ? String(p.fontSize || 0) : '0';
      tsSel.value = [...tsSel.options].some((o) => o.value === String(p.textScale)) ? String(p.textScale) : '100';
      paperSel.value = p.paper;
      hnSel.value = p.headingNumbering || 'none';
      orPortrait.classList.toggle('active', p.orientation !== 'landscape');
      orLand.classList.toggle('active', p.orientation === 'landscape');
      marginBtn.classList.toggle('active', p.redMargin !== false);
      guidesBtn.classList.toggle('active', p.guides !== false);
      numSel.value = p.numPos || 'bottom';
      sheetBtn.classList.toggle('active', isDarkSheet(p));
    },
  };
}
