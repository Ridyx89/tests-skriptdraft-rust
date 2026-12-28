import { parseCrop } from './crop-math.js';
import { isBlocked } from './feature-lock.js';
import { Node, Mark, Extension, mergeAttributes, wrappingInputRule } from '@tiptap/core';
import { Plugin, TextSelection } from '@tiptap/pm/state';
import { TableMap, CellSelection } from '@tiptap/pm/tables';
import Image from '@tiptap/extension-image';
import { sanitizeSvg } from './drawing-core.js';
import { createMediaView, ALL_HANDLES } from './media-resize.js';

/** Reste-t-il assez de place pour décaler la puce d'un cran ? Non s'il resterait moins de 5 carreaux avant la marge virtuelle de droite. */
export function listIndentRoom(view, squares = 5) {
  try {
    const { $from } = view.state.selection;
    const at = view.domAtPos($from.pos).node;
    const li = (at.nodeType === 3 ? at.parentElement : at).closest('li');
    if (!li) return true;
    const z = window.__seyesZoom || 1;
    const cs = getComputedStyle(view.dom);
    const pr = view.dom.getBoundingClientRect();
    const right = pr.right - (parseFloat(cs.paddingRight) || 0) * z;
    const step = (parseFloat(getComputedStyle(li.parentElement).paddingLeft) || 0) * z;
    const probe = document.createElement('div');
    probe.style.cssText = 'position:absolute;visibility:hidden;height:0;width:var(--L, 8mm)';
    view.dom.parentElement.appendChild(probe);
    const sq = probe.getBoundingClientRect().width || 30 * z;
    probe.remove();
    return right - li.getBoundingClientRect().left - step >= squares * sq;
  } catch (_) {
    return true;
  }
}

export const BULLET_STYLES = [
  ['disc', '•', 'Disque'],
  ['circle', '◦', 'Cercle'],
  ['square', '▪', 'Carré plein'],
  ['dash', '–', 'Tiret'],
  ['arrow', '➤', 'Flèche'],
  ['arrow2', '→', 'Flèche fine'],
  ['check', '✓', 'Coche'],
  ['star', '★', 'Étoile'],
  ['diamond', '◆', 'Losange'],
  ['box', '□', 'Case vide'],
  ['heart', '♥', 'Cœur'],
  ['pencil', '✎', 'Crayon'],
  ['plus', '+', 'Plus'],
  ['bolt', '⚡', 'Éclair'],
];
export const ORDERED_STYLES = [
  ['decimal-dot', '1.', '1. 2. 3.'],
  ['decimal-paren', '1)', '1) 2) 3)'],
  ['upper-roman-dot', 'I.', 'I. II. III.'],
  ['upper-roman-paren', 'I)', 'I) II) III)'],
  ['lower-roman-dot', 'i.', 'i. ii. iii.'],
  ['lower-roman-paren', 'i)', 'i) ii) iii)'],
  ['lower-alpha-dot', 'a.', 'a. b. c.'],
  ['lower-alpha-paren', 'a)', 'a) b) c)'],
  ['upper-alpha-dot', 'A.', 'A. B. C.'],
  ['upper-alpha-paren', 'A)', 'A) B) C)'],
  ['decimal-both', '(1)', '(1) (2) (3)'],
  ['decimal-ord', '1°', '1° 2° 3°'],
  ['decimal-dash', '1 -', '1 - 2 - 3 -'],
  ['decimal-leading', '01.', '01. 02. 03.'],
];
const BULLET_CHAR = Object.fromEntries(BULLET_STYLES.map(([k, c]) => [k, c]));

export const ListStyle = Extension.create({
  name: 'listStyle',
  addGlobalAttributes() {
    return [
      {
        types: ['bulletList', 'orderedList'],
        attributes: {
          listStyle: {
            default: null,
            parseHTML: (el) => el.getAttribute('data-ls') || null,
            renderHTML: (a) => (a.listStyle ? { 'data-ls': a.listStyle } : {}),
          },
          bulletChar: {
            default: null,
            parseHTML: (el) => el.getAttribute('data-bullet') || null,
            renderHTML: (a) => {
              const c = a.bulletChar ? String(a.bulletChar).replace(/["'\\<>&]/g, '').slice(0, 3) : '';
              if (c) return { 'data-bullet': c, style: `list-style-type:"${c}  "` };
              if (a.listStyle && BULLET_CHAR[a.listStyle]) return { style: `list-style-type:"${BULLET_CHAR[a.listStyle]}  "` };
              return {};
            },
          },
        },
      },
    ];
  },
});

const rv = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };
function romanToInt(s) {
  let t = 0;
  const u = s.toUpperCase();
  for (let i = 0; i < u.length; i++) t += rv[u[i]] < (rv[u[i + 1]] || 0) ? -rv[u[i]] : rv[u[i]];
  return t;
}
export const AutoLists = Extension.create({
  name: 'autoLists',
  addInputRules() {
    const ol = this.editor.schema.nodes.orderedList;
    const ul = this.editor.schema.nodes.bulletList;
    const sfx = (c) => (c === ')' ? 'paren' : 'dot');
    return [
      wrappingInputRule({ find: /^\s*([IVX]{1,4})([.)])\s$/, type: ol, getAttributes: (m) => ({ start: romanToInt(m[1]), listStyle: `upper-roman-${sfx(m[2])}` }) }),
      wrappingInputRule({ find: /^\s*([ivx]{1,4})([.)])\s$/, type: ol, getAttributes: (m) => ({ start: romanToInt(m[1]), listStyle: `lower-roman-${sfx(m[2])}` }) }),
      wrappingInputRule({ find: /^\s*([a-hj-uw-z])([.)])\s$/, type: ol, getAttributes: (m) => ({ start: m[1].charCodeAt(0) - 96, listStyle: `lower-alpha-${sfx(m[2])}` }) }),
      wrappingInputRule({ find: /^\s*([A-HJ-UW-Z])([.)])\s$/, type: ol, getAttributes: (m) => ({ start: m[1].charCodeAt(0) - 64, listStyle: `upper-alpha-${sfx(m[2])}` }) }),
      wrappingInputRule({ find: /^\s*(\d{1,3})\)\s$/, type: ol, getAttributes: (m) => ({ start: +m[1], listStyle: 'decimal-paren' }) }),
      wrappingInputRule({ find: /^\s*(?:->|→)\s$/, type: ul, getAttributes: () => ({ listStyle: 'arrow' }) }),
      wrappingInputRule({ find: /^\s*•\s$/, type: ul, getAttributes: () => ({ listStyle: 'disc' }) }),
    ];
  },
});

export const TabKey = Extension.create({
  name: 'tabKey',
  priority: 1000, 
  addKeyboardShortcuts() {
    const inList = () => this.editor.isActive('listItem') || this.editor.isActive('taskItem');
    const inTable = () => this.editor.isActive('table');
    const listType = () => (this.editor.isActive('taskItem') ? 'taskItem' : 'listItem');
    return {
      
      Tab: () => {
        if (isBlocked('tab-key')) return true;
        const { $from, empty } = this.editor.state.selection;
        if (inList()) {
          // début de puce (ou sélection) : on décale la puce ; ailleurs : tabulation dans le texte. La touche ne quitte jamais la feuille.
          if ((!empty || $from.parentOffset === 0) && (inTable() || listIndentRoom(this.editor.view)) && this.editor.commands.sinkListItem(listType())) return true;
          if (!empty) return true;
        }
        return this.editor.commands.command(({ tr }) => {
          tr.insertText('\t');
          return true;
        });
      },
      'Shift-Tab': () => {
        if (inList()) {
          this.editor.commands.liftListItem(listType());
          return true;
        }
        return this.editor.commands.command(({ tr, state }) => {
          const { from, empty } = state.selection;
          if (!empty || from < 1) return true;
          if (state.doc.textBetween(from - 1, from) === '\t') tr.delete(from - 1, from);
          return true;
        });
      },
    };
  },
  addProseMirrorPlugins() {
    return [
      new Plugin({
        props: {
          
          handleTripleClick(view, pos) {
            const $pos = view.state.doc.resolve(pos);
            if (!$pos.parent.isTextblock) return false;
            for (let d = $pos.depth; d > 0; d--) {
              const t = $pos.node(d).type.name;
              if (t === 'tableCell' || t === 'tableHeader') {
                view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, $pos.start(), $pos.end())));
                return true;
              }
            }
            return false;
          },
        },
      }),
    ];
  },
});

export const Indent = Extension.create({
  name: 'indent',
  addGlobalAttributes() {
    return [
      {
        types: ['paragraph', 'heading'],
        attributes: {
          indent: {
            default: 0,
            parseHTML: (el) => +el.getAttribute('data-indent') || 0,
            renderHTML: (a) => (a.indent ? { 'data-indent': a.indent, style: `margin-left:calc(var(--L) * ${a.indent})` } : {}),
          },
        },
      },
    ];
  },
  addCommands() {
    const shift = (d) => () => ({ tr, state }) => {
      let changed = false;
      state.doc.nodesBetween(state.selection.from, state.selection.to, (node, pos) => {
        if (node.type.name === 'paragraph' || node.type.name === 'heading') {
          const cur = node.attrs.indent || 0;
          const next = Math.max(0, Math.min(8, cur + d));
          if (next !== cur) {
            tr.setNodeMarkup(pos, undefined, { ...node.attrs, indent: next });
            changed = true;
          }
          return false;
        }
        return true;
      });
      return changed;
    };
    return { indentBlock: shift(1), outdentBlock: shift(-1) };
  },
});

const LINE_TYPES = ['paragraph', 'bulletList', 'orderedList', 'taskList', 'blockquote', 'codeBlock'];
const SPACE_TYPES = ['paragraph', 'bulletList', 'orderedList', 'taskList'];
// Titres 1-3, code, « À retenir » et encadrés : l'espace avant / après est une marge extérieure, indépendante pour chacun des deux côtés
const EXTRA_SPACE_TYPES = ['heading', 'codeBlock', 'blockquote', 'frame'];
const ALL_SPACE_TYPES = [...SPACE_TYPES, ...EXTRA_SPACE_TYPES];
const num = (v, min, max) => (v !== null && v !== undefined && v !== '' && Number.isFinite(+v) && +v >= min && +v <= max ? +v : null);







export const BlockSpacing = Extension.create({
  name: 'blockSpacing',
  addGlobalAttributes() {
    return [
      {
        types: LINE_TYPES,
        attributes: {
          lineSpacing: {
            default: null,
            parseHTML: (el) => num(el.getAttribute('data-lh'), 0.5, 5),
            renderHTML: (a) => {
              const rule = a.lineRule === 'exact' || a.lineRule === 'atleast' ? a.lineRule : null;
              const pt = num(a.lineValue, 1, 300);
              if (rule && pt) {
                const lhv = rule === 'exact' ? `${pt}pt` : `max(${pt}pt, var(--L))`;
                return { 'data-lr': rule, 'data-lv': pt, style: `--lhv:${lhv};--lht:calc((${lhv} - var(--L)) / 2)` };
              }
              const m = num(a.lineSpacing, 0.5, 5);
              return m ? { 'data-lh': m, style: `--lhv:calc(${m} * var(--L));--lht:calc(${+(m - 1).toFixed(4)} * var(--L) / 2)` } : {};
            },
          },
          lineRule: {
            default: null,
            parseHTML: (el) => (['exact', 'atleast'].includes(el.getAttribute('data-lr')) ? el.getAttribute('data-lr') : null),
            renderHTML: () => ({}),
          },
          lineValue: {
            default: null,
            parseHTML: (el) => num(el.getAttribute('data-lv'), 1, 300),
            renderHTML: () => ({}),
          },
        },
      },
      {
        types: EXTRA_SPACE_TYPES,
        attributes: {
          spaceBefore: {
            default: null,
            parseHTML: (el) => num(el.getAttribute('data-xsb'), 0, 200),
            renderHTML: (a) => (num(a.spaceBefore, 0, 200) !== null ? { 'data-xsb': num(a.spaceBefore, 0, 200), style: `--xsb:${num(a.spaceBefore, 0, 200)}pt` } : {}),
          },
          spaceAfter: {
            default: null,
            parseHTML: (el) => num(el.getAttribute('data-xsa'), 0, 200),
            renderHTML: (a) => (num(a.spaceAfter, 0, 200) !== null ? { 'data-xsa': num(a.spaceAfter, 0, 200), style: `--xsa:${num(a.spaceAfter, 0, 200)}pt` } : {}),
          },
        },
      },
      {
        types: SPACE_TYPES,
        attributes: {
          spaceBefore: {
            default: null,
            parseHTML: (el) => num(el.getAttribute('data-sb'), 0, 200),
            renderHTML: (a) => (num(a.spaceBefore, 0, 200) !== null ? { 'data-sb': num(a.spaceBefore, 0, 200), style: `--sb:${num(a.spaceBefore, 0, 200)}pt` } : {}),
          },
          spaceAfter: {
            default: null,
            parseHTML: (el) => num(el.getAttribute('data-sa'), 0, 200),
            renderHTML: (a) => (num(a.spaceAfter, 0, 200) !== null ? { 'data-sa': num(a.spaceAfter, 0, 200), style: `--sa:${num(a.spaceAfter, 0, 200)}pt` } : {}),
          },
        },
      },
    ];
  },
  addCommands() {
    const LINE_KEYS = ['lineSpacing', 'lineRule', 'lineValue'];
    const SPACE_KEYS = ['spaceBefore', 'spaceAfter'];
    return {
      
      setBlockSpacing: (patch, opts = {}) => ({ tr, state }) => {
        let changed = false;
        const from = opts.all ? 0 : state.selection.from;
        const to = opts.all ? state.doc.content.size : state.selection.to;
        state.doc.nodesBetween(from, to, (node, pos, parent) => {
          if (parent !== state.doc) return true;
          const next = { ...node.attrs };
          for (const k of LINE_KEYS) if (k in patch && LINE_TYPES.includes(node.type.name)) next[k] = patch[k];
          for (const k of SPACE_KEYS) if (k in patch && ALL_SPACE_TYPES.includes(node.type.name)) next[k] = patch[k];
          if (JSON.stringify(next) !== JSON.stringify(node.attrs)) {
            tr.setNodeMarkup(pos, undefined, next);
            changed = true;
          }
          return false;
        });
        return changed;
      },
    };
  },
});

export const FRAME_STYLES = [
  ['solid', 'Trait plein'],
  ['dashed', 'Tirets'],
  ['dotted', 'Pointillés'],
  ['double', 'Double'],
  ['groove', 'Rainuré'],
  ['ridge', 'Relief'],
  ['inset', 'Creux'],
  ['outset', 'Bombé'],
];
export const FRAME_SIDES = [
  ['all', 'Tout autour'],
  ['tb', 'Haut et bas'],
  ['lr', 'Gauche et droite'],
  ['top', 'Haut'],
  ['bottom', 'Bas'],
  ['left', 'Gauche'],
  ['right', 'Droite'],
];
const FRAME_SHADOWS = { none: '', soft: '0 2px 8px rgba(0,0,0,.18)', strong: '0 4px 14px rgba(0,0,0,.35)', hard: '3px 3px 0 rgba(0,0,0,.35)' };

export const Frame = Node.create({
  name: 'frame',
  group: 'block',
  content: 'block+',
  defining: true,
  addAttributes() {
    const a = (key, def, html = key) => ({ default: def, parseHTML: (el) => el.getAttribute(`data-${html}`) ?? def, renderHTML: (at) => ({ [`data-${html}`]: at[key] }) });
    return {
      color: a('color', '#3b6fe0'),
      width: a('width', '2'),
      style: a('style', 'solid', 'bstyle'),
      radius: a('radius', '6'),
      fill: a('fill', ''),
      fillAlpha: a('fillAlpha', '100', 'falpha'),
      pad: a('pad', '0'),
      shadow: a('shadow', 'none'),
      sides: a('sides', 'all'),
    };
  },
  parseHTML() {
    return [{ tag: 'div[data-type="frame"]' }];
  },
  renderHTML({ node, HTMLAttributes }) {
    const a = node.attrs;
    const clamp = (v, lo, hi, d) => Math.max(lo, Math.min(hi, Number.isFinite(+v) && v !== '' ? +v : d));
    const safe = (c) => (/^#[0-9a-fA-F]{3,8}$/.test(c || '') ? c : '');
    const w = clamp(a.width, 1, 12, 2);
    const st = FRAME_STYLES.some(([k]) => k === a.style) ? a.style : 'solid';
    const col = safe(a.color) || '#3b6fe0';
    const sides = FRAME_SIDES.some(([k]) => k === a.sides) ? a.sides : 'all';
    const ww = st === 'double' ? Math.max(3, w) : w;
    let css = `border-radius:${clamp(a.radius, 0, 40, 0)}px;`;
    const fill = safe(a.fill);
    const alpha = clamp(a.fillAlpha, 5, 100, 100);
    if (fill) css += `background-color:${alpha >= 100 ? fill : `color-mix(in srgb, ${fill} ${alpha}%, transparent)`};`;
    const pad = clamp(a.pad, 0, 15, 0);
    if (pad) css += `padding-left:${pad}mm;padding-right:${pad}mm;`;
    if (FRAME_SHADOWS[a.shadow]) css += `box-shadow:${FRAME_SHADOWS[a.shadow]};`;
    if (sides === 'all') {
      css += `outline:${ww}px ${st} ${col};outline-offset:-${ww}px;`;
    } else {
      
      const list = { tb: ['top', 'bottom'], lr: ['left', 'right'], top: ['top'], bottom: ['bottom'], left: ['left'], right: ['right'] }[sides];
      const layers = [];
      for (const side of list) {
        const horiz = side === 'top' || side === 'bottom';
        const along = horiz ? 'to right' : 'to bottom';
        const across = horiz ? 'to bottom' : 'to right';
        let img;
        if (st === 'dashed') img = `repeating-linear-gradient(${along}, ${col} 0 ${ww * 3}px, transparent ${ww * 3}px ${ww * 5}px)`;
        else if (st === 'dotted') img = `repeating-linear-gradient(${along}, ${col} 0 ${ww}px, transparent ${ww}px ${ww * 2}px)`;
        else if (st === 'double') img = `repeating-linear-gradient(${across}, ${col} 0 ${ww / 3}px, transparent ${ww / 3}px ${(ww * 2) / 3}px, ${col} ${(ww * 2) / 3}px ${ww}px)`;
        else img = `linear-gradient(${col}, ${col})`;
        const size = horiz ? `100% ${ww}px` : `${ww}px 100%`;
        const pos = side === 'top' ? '0 0' : side === 'bottom' ? '0 100%' : side === 'left' ? '0 0' : '100% 0';
        layers.push([img, size, pos]);
      }
      css += `background-image:${layers.map((l) => l[0]).join(',')};background-size:${layers.map((l) => l[1]).join(',')};background-position:${layers.map((l) => l[2]).join(',')};background-repeat:no-repeat;`;
    }
    return ['div', mergeAttributes(HTMLAttributes, { 'data-type': 'frame', style: css }), 0];
  },
  addCommands() {
    return {
      setFrame: (attrs) => ({ commands }) => commands.wrapIn(this.name, attrs),
      unsetFrame: () => ({ commands }) => commands.lift(this.name),
      updateFrame: (attrs) => ({ commands }) => commands.updateAttributes(this.name, attrs),
    };
  },
});


export const CellBackground = Extension.create({
  name: 'cellBackground',
  addGlobalAttributes() {
    const safe = (c) => (/^#[0-9a-fA-F]{3,8}$/.test(c || '') ? c : '');
    return [
      {
        types: ['tableCell', 'tableHeader'],
        attributes: {
          background: {
            default: null,
            parseHTML: (el) => safe(el.getAttribute('data-bg')) || null,
            renderHTML: (a) => (safe(a.background) ? { 'data-bg': a.background, style: `background-color:${a.background}` } : {}),
          },
        },
      },
    ];
  },
  addCommands() {
    return {
      
      setCellBackground: ({ color, scope = 'cell' }) => ({ tr, state }) => {
        const { selection } = state;
        const $a = selection.$anchor;
        let d = $a.depth;
        while (d > 0 && !['tableCell', 'tableHeader'].includes($a.node(d).type.name)) d--;
        if (d < 2) return false;
        const table = $a.node(d - 2);
        const tableStart = $a.start(d - 2);
        const map = TableMap.get(table);
        const anchorRel = (selection instanceof CellSelection ? selection.$anchorCell.pos : $a.before(d)) - tableStart;
        const headRel = (selection instanceof CellSelection ? selection.$headCell.pos : $a.before(d)) - tableStart;
        const rect = map.rectBetween(anchorRel, headRel);
        if (scope === 'row') (rect.left = 0), (rect.right = map.width);
        if (scope === 'column') (rect.top = 0), (rect.bottom = map.height);
        for (const rel of map.cellsInRect(rect)) {
          const cell = table.nodeAt(rel);
          if (cell) tr.setNodeMarkup(tableStart + rel, undefined, { ...cell.attrs, background: color || null });
        }
        return true;
      },
    };
  },
});

export const Boxed = Mark.create({
  name: 'boxed',
  addAttributes() {
    return { color: { default: '#d32f2f', parseHTML: (el) => el.getAttribute('data-color') || '#d32f2f' } };
  },
  parseHTML() {
    return [{ tag: 'span[data-type="boxed"]' }];
  },
  renderHTML({ mark, HTMLAttributes }) {
    const c = /^#[0-9a-fA-F]{3,8}$/.test(mark.attrs.color) ? mark.attrs.color : '#d32f2f';
    return ['span', mergeAttributes(HTMLAttributes, { 'data-type': 'boxed', 'data-color': c, style: `border:1.5px solid ${c};border-radius:3px;padding:0 .2em` }), 0];
  },
  addCommands() {
    return {
      toggleBoxed: (attrs) => ({ commands }) => commands.toggleMark(this.name, attrs),
    };
  },
});

export const PageBreak = Node.create({
  name: 'pageBreak',
  group: 'block',
  atom: true,
  selectable: true,
  parseHTML() {
    return [{ tag: 'div[data-type="page-break"]' }];
  },
  renderHTML() {
    return ['div', { 'data-type': 'page-break', class: 'page-break' }];
  },
  addCommands() {
    return { insertPageBreak: () => ({ commands }) => commands.insertContent([{ type: 'pageBreak' }, { type: 'paragraph' }]) };
  },
});

export const Drawing = Node.create({
  name: 'drawing',
  group: 'block',
  atom: true,
  draggable: true,
  addOptions: () => ({ onEdit: () => {} }),
  addAttributes() {
    const numAttr = (name) => (el) => +el.getAttribute(name) || null;
    return {
      svg: { default: '', parseHTML: (el) => el.getAttribute('data-svg') || '', renderHTML: (a) => ({ 'data-svg': a.svg }) },
      w: { default: 600, parseHTML: (el) => +el.getAttribute('data-w') || 600, renderHTML: (a) => ({ 'data-w': a.w }) },
      h: { default: 300, parseHTML: (el) => +el.getAttribute('data-h') || 300, renderHTML: (a) => ({ 'data-h': a.h }) },
      
      dw: { default: null, parseHTML: numAttr('data-dw'), renderHTML: (a) => (a.dw ? { 'data-dw': a.dw } : {}) },
      dh: { default: null, parseHTML: numAttr('data-dh'), renderHTML: (a) => (a.dh ? { 'data-dh': a.dh } : {}) },
      rot: { default: null, parseHTML: numAttr('data-rot'), renderHTML: (a) => (a.rot ? { 'data-rot': a.rot } : {}) },
    };
  },
  parseHTML() {
    return [{ tag: 'div[data-type="drawing"]' }];
  },
  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-type': 'drawing' })];
  },
  addNodeView() {
    const opts = this.options;
    return ({ node, getPos, editor }) => {
      let lastSvg = null;
      return createMediaView({
        editor,
        node,
        getPos,
        kind: 'drawing',
        handles: ALL_HANDLES, // 8 points : un par sommet et un au milieu de chaque arête
        keepRatio: false,
        title: 'Double-clic pour modifier le dessin',
        onDoubleClick: (pos) => opts.onEdit(pos),
        mount(body, n) {
          if (lastSvg === n.attrs.svg) return;
          lastSvg = n.attrs.svg;
          body.innerHTML = sanitizeSvg(n.attrs.svg);
          const root = body.firstElementChild;
          if (root && root.tagName.toLowerCase() === 'svg') root.setAttribute('preserveAspectRatio', 'none'); // le dessin suit librement les 8 poignées
        },
        read(n) {
          const c = parseCrop(n.attrs.crop);
          const w0 = (+n.attrs.w || 600) * (c ? c.w : 1);
          const h0 = (+n.attrs.h || 300) * (c ? c.h : 1);
          const w = +n.attrs.dw || w0;
          return { w, h: +n.attrs.dh || (w * h0) / w0, rot: +n.attrs.rot || 0 };
        },
        write: (n, b) => ({ ...n.attrs, dw: b.w, dh: b.h, rot: b.rot || null }),
      });
    };
  },
  addCommands() {
    return { insertDrawing: (attrs) => ({ commands }) => commands.insertContent([{ type: 'drawing', attrs }, { type: 'paragraph' }]) };
  },
});


export const SeyesImage = Image.extend({
  addAttributes() {
    const numAttr = (name) => (el) => +el.getAttribute(name) || null;
    return {
      ...this.parent?.(),
      width: { default: null, parseHTML: numAttr('width'), renderHTML: (a) => (a.width ? { width: a.width } : {}) },
      height: { default: null, parseHTML: numAttr('height'), renderHTML: (a) => (a.height ? { height: a.height } : {}) },
      rotate: { default: null, parseHTML: numAttr('data-rotate'), renderHTML: (a) => (a.rotate ? { 'data-rotate': a.rotate } : {}) },
    };
  },
  addNodeView() {
    return ({ node, getPos, editor }) => {
      let view;
      view = createMediaView({
        editor,
        node,
        getPos,
        kind: 'image',
        mount(body, n) {
          let img = body.firstChild;
          if (!img) {
            img = document.createElement('img');
            img.draggable = false;
            img.addEventListener('load', () => view && view.refresh());
            body.append(img);
          }
          if (img.getAttribute('src') !== n.attrs.src) img.setAttribute('src', n.attrs.src || '');
          img.alt = n.attrs.alt || '';
          if (n.attrs.title) img.title = n.attrs.title;
          else img.removeAttribute('title');
        },
        read(n, body) {
          const img = body.firstChild;
          const nw = (img && img.naturalWidth) || 0;
          const nh = (img && img.naturalHeight) || 0;
          const w = +n.attrs.width || nw || 300;
          const h = +n.attrs.height || (+n.attrs.width && nw ? (w * nh) / nw : nh) || 200;
          return { w, h, rot: +n.attrs.rotate || 0 };
        },
        write: (n, b) => ({ ...n.attrs, width: b.w, height: b.h, rotate: b.rot || null }),
      });
      return view;
    };
  },
});
