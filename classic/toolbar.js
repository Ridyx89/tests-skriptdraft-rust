// Barre d'outils de mise en forme
import { createElement, icons } from 'lucide';
import { h } from './modal.js';

export function icon(name) {
  const node = icons[name];
  if (!node) return document.createTextNode('');
  const el = createElement(node);
  el.classList.add('lucide');
  return el;
}

// ---------- Popovers ----------
let openPop = null;
export function closePopover() {
  if (openPop) {
    openPop.remove();
    openPop = null;
  }
}
export function popover(anchor, content, { align = 'left' } = {}) {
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
  setTimeout(() => {
    const off = (e) => {
      if (!el.contains(e.target)) {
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
    const b = h('button', { class: `menu-item ${it.danger ? 'danger' : ''}` }, it.icon ? icon(it.icon) : null, it.label, it.kbd ? h('span', { class: 'kbd' }, it.kbd) : null);
    b.addEventListener('click', () => {
      closePopover();
      it.run();
    });
    list.append(b);
  }
  return popover(anchor, list, opts);
}

// ---------- Couleurs ----------
export const TEXT_COLORS = [
  ['Noir', '#1b2333'],
  ['Bleu stylo', '#1a4fd6'],
  ['Rouge', '#d32f2f'],
  ['Vert', '#2e7d32'],
  ['Violet', '#7b3fc4'],
  ['Orange', '#e8710a'],
  ['Turquoise', '#0e8a8a'],
  ['Gris', '#7a8496'],
];
export const HIGHLIGHTS = [
  ['Jaune', '#fff27a'],
  ['Vert', '#b8f5c8'],
  ['Rose', '#ffc2e2'],
  ['Bleu', '#bfe6ff'],
  ['Orange', '#ffd7a8'],
  ['Violet', '#e2d4ff'],
  ['Rouge', '#ffc9c9'],
];

export function buildToolbar({ root, tablebar, editor, actions }) {
  const registry = []; // { el, active?, enabled? }
  const ed = () => editor();

  const sep = () => h('div', { class: 'tb-sep' });
  const group = (...c) => h('div', { class: 'tb-group' }, ...c);
  const btn = (iconName, title, run, opts = {}) => {
    const b = h('button', { class: 'tb-btn', title, type: 'button' }, iconName ? icon(iconName) : null, opts.text || null);
    b.addEventListener('mousedown', (e) => e.preventDefault()); // garde la sélection
    b.addEventListener('click', () => run(b));
    registry.push({ el: b, ...opts });
    return b;
  };

  // --- Annuler / rétablir
  const undo = btn('Undo2', 'Annuler (Ctrl+Z)', () => ed().chain().focus().undo().run(), { enabled: (e) => e.can().undo() });
  const redo = btn('Redo2', 'Rétablir (Ctrl+Y)', () => ed().chain().focus().redo().run(), { enabled: (e) => e.can().redo() });

  // --- Style de paragraphe
  const styleSel = h(
    'select',
    { class: 'tb-select style-select', title: 'Style du paragraphe' },
    h('option', { value: 'p' }, 'Texte normal'),
    h('option', { value: 'h1' }, 'Titre 1'),
    h('option', { value: 'h2' }, 'Titre 2'),
    h('option', { value: 'h3' }, 'Titre 3'),
    h('option', { value: 'quote' }, 'Encadré'),
    h('option', { value: 'code' }, 'Code')
  );
  styleSel.addEventListener('change', () => {
    const c = ed().chain().focus();
    const v = styleSel.value;
    if (v === 'p') c.setParagraph();
    else if (v === 'quote') {
      if (!ed().isActive('blockquote')) c.setParagraph().setBlockquote();
    } else if (v === 'code') c.setCodeBlock();
    else c.setHeading({ level: +v[1] });
    if (v !== 'quote' && ed().isActive('blockquote')) c.lift('blockquote');
    c.run();
  });

  // --- Police (pour tout le document)
  const fontSel = h(
    'select',
    { class: 'tb-select font-select', title: 'Police du cours' },
    h('option', { value: 'inter' }, 'Moderne'),
    h('option', { value: 'kalam' }, 'Manuscrite'),
    h('option', { value: 'lora' }, 'Classique'),
    h('option', { value: 'mono' }, 'Code')
  );
  fontSel.addEventListener('change', () => actions.setFont(fontSel.value));

  // --- Mise en forme
  const mark = (iconName, title, name, cmd) => btn(iconName, title, () => ed().chain().focus()[cmd]().run(), { active: (e) => e.isActive(name) });
  const bold = mark('Bold', 'Gras (Ctrl+B)', 'bold', 'toggleBold');
  const italic = mark('Italic', 'Italique (Ctrl+I)', 'italic', 'toggleItalic');
  const underline = mark('Underline', 'Souligné (Ctrl+U)', 'underline', 'toggleUnderline');
  const strike = mark('Strikethrough', 'Barré', 'strike', 'toggleStrike');
  const sub = mark('Subscript', 'Indice (H₂O)', 'subscript', 'toggleSubscript');
  const sup = mark('Superscript', 'Exposant (m²)', 'superscript', 'toggleSuperscript');

  // --- Couleur du texte
  let textColor = TEXT_COLORS[2][1];
  const colorBar = h('span', { class: 'swatch-bar' });
  colorBar.style.background = textColor;
  const colorBtn = btn('Baseline', 'Couleur du texte', () => ed().chain().focus().setColor(textColor).run());
  colorBtn.append(colorBar);
  const colorCaret = btn('ChevronDown', 'Choisir la couleur du texte', (b) => {
    const grid = h('div', { class: 'swatches' });
    for (const [name, c] of TEXT_COLORS) {
      const s = h('div', { class: 'swatch', title: name });
      s.style.background = c;
      s.addEventListener('mousedown', (e) => e.preventDefault());
      s.onclick = () => {
        textColor = c;
        colorBar.style.background = c;
        if (c === TEXT_COLORS[0][1]) ed().chain().focus().unsetColor().run();
        else ed().chain().focus().setColor(c).run();
        closePopover();
      };
      grid.append(s);
    }
    popover(b, h('div', {}, h('div', { class: 'pop-title' }, 'Couleur du texte'), grid));
  });
  colorCaret.classList.add('tb-caret');

  // --- Surligneur
  let hl = HIGHLIGHTS[0][1];
  const hlBar = h('span', { class: 'swatch-bar' });
  hlBar.style.background = hl;
  const hlBtn = btn('Highlighter', 'Surligner (Ctrl+Maj+H)', () => {
    const e = ed();
    if (e.isActive('highlight', { color: hl })) e.chain().focus().unsetHighlight().run();
    else e.chain().focus().setHighlight({ color: hl }).run();
  }, { active: (e) => e.isActive('highlight') });
  hlBtn.append(hlBar);
  const hlCaret = btn('ChevronDown', 'Choisir la couleur du surligneur', (b) => {
    const grid = h('div', { class: 'swatches' });
    for (const [name, c] of HIGHLIGHTS) {
      const s = h('div', { class: 'swatch', title: name });
      s.style.background = c;
      s.addEventListener('mousedown', (e) => e.preventDefault());
      s.onclick = () => {
        hl = c;
        hlBar.style.background = c;
        ed().chain().focus().setHighlight({ color: c }).run();
        closePopover();
      };
      grid.append(s);
    }
    const none = h('div', { class: 'swatch none', title: 'Retirer le surlignage' }, icon('Eraser'));
    none.addEventListener('mousedown', (e) => e.preventDefault());
    none.onclick = () => {
      ed().chain().focus().unsetHighlight().run();
      closePopover();
    };
    grid.append(none);
    popover(b, h('div', {}, h('div', { class: 'pop-title' }, 'Surligneur'), grid));
  });
  hlCaret.classList.add('tb-caret');

  // --- Listes & alignement
  const bullet = btn('List', 'Liste à puces', () => ed().chain().focus().toggleBulletList().run(), { active: (e) => e.isActive('bulletList') });
  const ordered = btn('ListOrdered', 'Liste numérotée', () => ed().chain().focus().toggleOrderedList().run(), { active: (e) => e.isActive('orderedList') });
  const tasks = btn('ListTodo', 'Liste à cocher', () => ed().chain().focus().toggleTaskList().run(), { active: (e) => e.isActive('taskList') });
  const ALIGNS = [
    ['left', 'AlignLeft', 'Aligner à gauche'],
    ['center', 'AlignCenter', 'Centrer'],
    ['right', 'AlignRight', 'Aligner à droite'],
    ['justify', 'AlignJustify', 'Justifier'],
  ];
  const currentAlign = (e) => (ALIGNS.find(([v]) => v !== 'left' && e.isActive({ textAlign: v })) || ALIGNS[0]);
  const alignBtn = btn('AlignLeft', 'Alignement', (b) => {
    const list = h('div', {});
    for (const [v, ic, title] of ALIGNS) {
      const it = h('button', { class: 'menu-item', style: 'min-width:170px' }, icon(ic), title);
      it.addEventListener('mousedown', (e) => e.preventDefault());
      it.onclick = () => {
        ed().chain().focus().setTextAlign(v).run();
        closePopover();
      };
      list.append(it);
    }
    popover(b, list);
  });
  alignBtn.append(icon('ChevronDown'));
  alignBtn.lastChild.style.cssText = 'width:12px;height:12px;margin-left:-2px';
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

  // --- Insertion
  const tableBtn = btn('Table', 'Insérer un tableau', (b) => {
    const COLS = 8;
    const ROWS = 8;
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
    popover(b, h('div', {}, h('div', { class: 'pop-title' }, 'Tableau'), grid, label));
  });
  const imgBtn = btn('Image', 'Insérer une image (ou colle une capture avec Ctrl+V)', () => actions.pickImage());
  const mathBtn = btn('Sigma', 'Insérer une formule (Ctrl+M)', () => actions.insertMath(), { active: (e) => e.isActive('inlineMath') || e.isActive('blockMath') });
  const quoteBtn = btn('TextQuote', 'Encadré « à retenir »', () => ed().chain().focus().toggleBlockquote().run(), { active: (e) => e.isActive('blockquote') });
  const codeBtn = btn('SquareCode', 'Bloc de code', () => ed().chain().focus().toggleCodeBlock().run(), { active: (e) => e.isActive('codeBlock') });
  const hrBtn = btn('Minus', 'Trait de séparation', () => ed().chain().focus().setHorizontalRule().run());
  const clearBtn = btn('RemoveFormatting', 'Effacer la mise en forme', () => ed().chain().focus().unsetAllMarks().setParagraph().run());

  root.append(
    group(undo, redo),
    sep(),
    group(styleSel),
    sep(),
    group(fontSel),
    sep(),
    group(bold, italic, underline, strike, sub, sup),
    sep(),
    group(h('div', { class: 'tb-split' }, colorBtn, colorCaret), h('div', { class: 'tb-split' }, hlBtn, hlCaret)),
    sep(),
    group(bullet, ordered, tasks),
    sep(),
    group(alignBtn),
    sep(),
    group(tableBtn, imgBtn, mathBtn, quoteBtn, codeBtn, hrBtn),
    sep(),
    group(clearBtn)
  );

  // --- Barre contextuelle des tableaux
  const tbtn = (iconName, label, run, cls = '') => {
    const b = h('button', { class: `tb-btn ${cls}`, type: 'button' }, icon(iconName), label);
    b.addEventListener('mousedown', (e) => e.preventDefault());
    b.addEventListener('click', run);
    return b;
  };
  const c = () => ed().chain().focus();
  tablebar.append(
    h('div', { class: 'tb-title' }, icon('Table'), 'Tableau'),
    tbtn('ArrowDownFromLine', 'Ligne dessous', () => c().addRowAfter().run()),
    tbtn('ArrowUpFromLine', 'Ligne dessus', () => c().addRowBefore().run()),
    tbtn('ArrowRightFromLine', 'Colonne à droite', () => c().addColumnAfter().run()),
    tbtn('ArrowLeftFromLine', 'Colonne à gauche', () => c().addColumnBefore().run()),
    sep(),
    tbtn('TableCellsMerge', 'Fusionner', () => c().mergeOrSplit().run()),
    tbtn('Rows3', 'En-tête', () => c().toggleHeaderRow().run()),
    sep(),
    tbtn('Trash2', 'Suppr. ligne', () => c().deleteRow().run(), 'danger'),
    tbtn('Trash2', 'Suppr. colonne', () => c().deleteColumn().run(), 'danger'),
    tbtn('Grid2x2X', 'Supprimer le tableau', () => c().deleteTable().run(), 'danger')
  );

  // --- Mise à jour de l'état des boutons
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
    tablebar.classList.toggle('show', e.isActive('table'));
  }

  return {
    refresh,
    setFontValue: (f) => (fontSel.value = f),
  };
}

