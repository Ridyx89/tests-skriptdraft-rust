// Extensions TipTap ajoutées en 1.4.0 :
//   Cloze (masquage), TableOfContents (sommaire dynamique), WikiLink ([[ ]]),
//   HeadingNumbering (numérotation des titres), TableExtras (bordures, alignement vertical,
//   colonnes égales), ParagraphIndents (retraits au millimètre), Revision (mode révision),
//   TypewriterFocus (mode machine à écrire), ClipboardWatch (historique), ExtraTyping (flèches, exposants, indices).
import { isBlocked } from './feature-lock.js';
import { Node, Mark, Extension, mergeAttributes } from '@tiptap/core';
import { Plugin, PluginKey, TextSelection } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import { TableMap } from '@tiptap/pm/tables';

// ───────────────────────── Numérotation des titres ─────────────────────────
export const NUMBERING_MODES = [
  ['none', 'Aucune'],
  ['classic', 'Classique (I. / A. / 1.)'],
  ['numeric', 'Numérique (1. / 1.1. / 1.1.1.)'],
  ['mixed', 'Mixte (1. / a) / •)'],
];
const roman = (n) => {
  const t = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
  let r = '';
  for (const [v, s] of t) while (n >= v) ((r += s), (n -= v));
  return r;
};
const alpha = (n, upper) => {
  let s = '';
  while (n > 0) {
    const m = (n - 1) % 26;
    s = String.fromCharCode((upper ? 65 : 97) + m) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
};

/** Renvoie Map<position du titre, étiquette> ; le titre 1 placé en tête du chapitre n'est pas numéroté. */
export function computeHeadingNumbers(doc, mode) {
  const out = new Map();
  if (!mode || mode === 'none') return out;
  let a = 0;
  let b = 0;
  let c = 0;
  doc.descendants((node, pos) => {
    if (node.type.name !== 'heading') return node.isBlock && !node.isTextblock;
    if (!node.textContent.trim()) return false;
    const level = node.attrs.level;
    if (pos === 0 && level === 1) return false;
    if (level === 1) ((a += 1), (b = 0), (c = 0));
    else if (level === 2) ((b += 1), (c = 0));
    else c += 1;
    let label = '';
    if (mode === 'classic') label = level === 1 ? `${roman(a)}.` : level === 2 ? `${alpha(Math.max(b, 1), true)}.` : `${Math.max(c, 1)}.`;
    else if (mode === 'numeric') label = level === 1 ? `${a}.` : level === 2 ? `${a}.${b}.` : `${a}.${b}.${c}.`;
    else label = level === 1 ? `${a}.` : level === 2 ? `${alpha(Math.max(b, 1), false)})` : '•';
    out.set(pos, label);
    return false;
  });
  return out;
}

export const HeadingNumbering = Extension.create({
  name: 'headingNumbering',
  addOptions: () => ({ getMode: () => 'none' }),
  addProseMirrorPlugins() {
    const getMode = this.options.getMode;
    const key = new PluginKey('headingNumbering');
    const build = (doc) => {
      const nums = computeHeadingNumbers(doc, getMode());
      const decos = [];
      nums.forEach((label, pos) => {
        const n = doc.nodeAt(pos);
        if (n) decos.push(Decoration.node(pos, pos + n.nodeSize, { class: 'hn', 'data-num': label }));
      });
      return { set: DecorationSet.create(doc, decos), mode: getMode() };
    };
    return [
      new Plugin({
        key,
        state: {
          init: (_c, st) => build(st.doc),
          apply: (tr, prev, _o, st) => (tr.docChanged || tr.getMeta('seyesRelayout') || prev.mode !== getMode() ? build(st.doc) : prev),
        },
        props: { decorations: (st) => key.getState(st).set },
      }),
    ];
  },
});

// ───────────────────────── Cloze (texte masquable) ─────────────────────────
export const Cloze = Mark.create({
  name: 'cloze',
  inclusive: false,
  excludes: '',
  parseHTML: () => [{ tag: 'span[data-cloze]' }],
  renderHTML: ({ HTMLAttributes }) => ['span', mergeAttributes(HTMLAttributes, { 'data-cloze': '1', class: 'cloze' }), 0],
  addCommands() {
    return {
      setCloze: () => ({ commands }) => commands.setMark(this.name),
      unsetCloze: () => ({ commands }) => commands.unsetMark(this.name),
      toggleCloze: () => ({ commands }) => commands.toggleMark(this.name),
    };
  },
});

// ───────────────────────── Sommaire dynamique ─────────────────────────
export const TableOfContents = Node.create({
  name: 'tableOfContents',
  group: 'block',
  atom: true,
  selectable: true,
  draggable: false,
  parseHTML: () => [{ tag: 'div[data-type="toc"]' }],
  renderHTML: ({ HTMLAttributes }) => ['div', mergeAttributes(HTMLAttributes, { 'data-type': 'toc', class: 'toc-block' }), 'Sommaire'],
  addCommands() {
    return { insertTableOfContents: () => ({ commands }) => commands.insertContent({ type: this.name }) };
  },
  addNodeView() {
    return ({ editor }) => {
      const dom = document.createElement('div');
      dom.className = 'toc-block';
      dom.contentEditable = 'false';
      let timer = 0;
      const render = () => {
        const mode = (editor.view && editor.options.editorProps && 0) || 0;
        void mode;
        const doc = editor.state.doc;
        const items = [];
        doc.descendants((node, pos) => {
          if (node.type.name === 'heading' && node.textContent.trim()) items.push({ level: node.attrs.level, text: node.textContent.trim(), pos });
          return node.isBlock && !node.isTextblock;
        });
        const nums = computeHeadingNumbers(doc, editor.storage.headingNumberingMode || 'none');
        dom.replaceChildren();
        const title = document.createElement('div');
        title.className = 'toc-title';
        title.textContent = 'Sommaire';
        dom.append(title);
        if (!items.length) {
          const empty = document.createElement('div');
          empty.className = 'toc-empty';
          empty.textContent = 'Ajoute des titres (Titre 1, 2, 3) : ils apparaîtront ici automatiquement.';
          dom.append(empty);
          return;
        }
        for (const it of items) {
          const a = document.createElement('a');
          a.className = `toc-entry toc-l${it.level}`;
          a.href = '#';
          const label = nums.get(it.pos);
          if (label) {
            const n = document.createElement('span');
            n.className = 'toc-num';
            n.textContent = label;
            a.append(n);
          }
          a.append(document.createTextNode(it.text));
          a.addEventListener('mousedown', (e) => e.preventDefault());
          a.addEventListener('click', (e) => {
            e.preventDefault();
            let pos = it.pos;
            const cur = editor.state.doc.nodeAt(pos);
            if (!cur || cur.type.name !== 'heading') {
              editor.state.doc.descendants((n, p) => {
                if (n.type.name === 'heading' && n.textContent.trim() === it.text && Math.abs(p - it.pos) < 2000) pos = p;
                return true;
              });
            }
            const el = editor.view.nodeDOM(pos);
            if (el && el.scrollIntoView) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
          });
          dom.append(a);
        }
      };
      const schedule = () => {
        clearTimeout(timer);
        timer = setTimeout(render, 120);
      };
      editor.on('update', schedule);
      window.addEventListener('seyes:relayout', schedule);
      render();
      return {
        dom,
        update: (n) => n.type.name === 'tableOfContents',
        stopEvent: (e) => !!(e.target && e.target.closest && e.target.closest('a')),
        ignoreMutation: () => true,
        destroy: () => {
          clearTimeout(timer);
          editor.off('update', schedule);
          window.removeEventListener('seyes:relayout', schedule);
        },
      };
    };
  },
});

// ───────────────────────── Liens internes [[ ]] ─────────────────────────
export const WikiLink = Node.create({
  name: 'wikiLink',
  group: 'inline',
  inline: true,
  atom: true,
  selectable: true,
  addOptions: () => ({ onOpen: null, getQuery: null }),
  addAttributes: () => ({
    path: { default: '' },
    label: { default: '' },
  }),
  parseHTML: () => [
    {
      tag: 'a[data-type="wikilink"]',
      getAttrs: (el) => ({ path: el.getAttribute('data-path') || '', label: el.getAttribute('data-label') || el.textContent || '' }),
    },
  ],
  renderHTML: ({ node, HTMLAttributes }) => ['a', mergeAttributes(HTMLAttributes, { 'data-type': 'wikilink', 'data-path': node.attrs.path, 'data-label': node.attrs.label, class: 'wikilink', href: '#' }), node.attrs.label || node.attrs.path],
  renderText: ({ node }) => `[[${node.attrs.label || node.attrs.path}]]`,
  addProseMirrorPlugins() {
    const editor = this.editor;
    const opts = this.options;
    const key = new PluginKey('wikiLinkSuggest');
    let open = false;
    const detect = (state) => {
      const { selection } = state;
      if (isBlocked('wikilink') || !selection.empty) return null;
      const $f = selection.$from;
      if (!$f.parent.isTextblock) return null;
      const before = $f.parent.textBetween(0, $f.parentOffset, undefined, '\ufffc');
      const m = before.match(/\[\[([^[\]\n]{0,60})$/);
      if (!m) return null;
      return { from: $f.pos - m[0].length, to: $f.pos, query: m[1] };
    };
    return [
      new Plugin({
        key,
        view: () => ({
          update(view) {
            const st = detect(view.state);
            if (!st) {
              if (open) {
                open = false;
                opts.getQuery && opts.getQuery({ type: 'close' });
              }
              return;
            }
            open = true;
            let rect;
            try {
              rect = view.coordsAtPos(st.to);
            } catch (_) {
              return;
            }
            opts.getQuery && opts.getQuery({
              type: 'update',
              query: st.query,
              rect,
              choose: (item) => {
                const cur = detect(editor.state) || st;
                editor.chain().focus().insertContentAt({ from: cur.from, to: cur.to }, [{ type: 'wikiLink', attrs: { path: item.path, label: item.label } }, { type: 'text', text: ' ' }]).run();
              },
            });
          },
          destroy() {
            if (open) opts.getQuery && opts.getQuery({ type: 'close' });
            open = false;
          },
        }),
        props: {
          handleKeyDown(view, e) {
            if (!open || !opts.getQuery) return false;
            if (['ArrowDown', 'ArrowUp', 'Enter', 'Tab', 'Escape'].includes(e.key)) {
              const handled = opts.getQuery({ type: 'key', key: e.key });
              if (handled) {
                e.preventDefault();
                return true;
              }
            }
            return false;
          },
          handleClickOn(view, pos, node, nodePos, event) {
            if (node.type.name !== 'wikiLink') return false;
            event.preventDefault();
            opts.onOpen && opts.onOpen(node.attrs, event);
            return true;
          },
        },
      }),
    ];
  },
});

// ───────────────────────── Tableaux : bordures, alignement vertical, colonnes égales ─────────────────────────
const BORDER_STYLES = new Set(['solid', 'dashed', 'dotted', 'double', 'none']);
const safeColor = (c) => (/^#[0-9a-fA-F]{3,8}$/.test(c || '') ? c : '#1b2333');

export const TableExtras = Extension.create({
  name: 'tableExtras',
  addGlobalAttributes() {
    return [
      {
        types: ['tableCell', 'tableHeader'],
        attributes: {
          borders: {
            default: null,
            parseHTML: (el) => {
              try {
                return JSON.parse(el.getAttribute('data-borders') || 'null');
              } catch (_) {
                return null;
              }
            },
            renderHTML: (attrs) => {
              const b = attrs.borders;
              if (!b || typeof b !== 'object') return {};
              const side = (v) => (v && v.w > 0 && BORDER_STYLES.has(v.s) && v.s !== 'none' ? `${Math.max(1, Math.min(6, +v.w || 1))}px ${v.s} ${safeColor(v.c)}` : 'none');
              return {
                'data-borders': JSON.stringify(b),
                style: `border-top:${side(b.t)};border-right:${side(b.r)};border-bottom:${side(b.b)};border-left:${side(b.l)}`,
              };
            },
          },
          vAlign: {
            default: null,
            parseHTML: (el) => el.getAttribute('data-valign') || null,
            renderHTML: (attrs) => (['top', 'middle', 'bottom'].includes(attrs.vAlign) ? { 'data-valign': attrs.vAlign, style: `vertical-align:${attrs.vAlign}` } : {}),
          },
        },
      },
    ];
  },
  addCommands() {
    const findTable = (state) => {
      const { $from } = state.selection;
      for (let d = $from.depth; d > 0; d--) if ($from.node(d).type.name === 'table') return { node: $from.node(d), pos: $from.before(d) };
      return null;
    };
    return {
      /** layout : all | outer | horizontal | none ; style : solid | dashed | dotted | double ; width 1-4 ; color */
      setTableBorders: ({ layout = 'all', style = 'solid', width = 1, color = '#1b2333' } = {}) => ({ state, dispatch }) => {
        const t = findTable(state);
        if (!t) return false;
        const map = TableMap.get(t.node);
        const tr = state.tr;
        const seen = new Set();
        const spec = { s: BORDER_STYLES.has(style) ? style : 'solid', w: Math.max(1, Math.min(4, +width || 1)), c: color };
        const none = { s: 'none', w: 0, c: color };
        for (let i = 0; i < map.map.length; i++) {
          const rel = map.map[i];
          if (seen.has(rel)) continue;
          seen.add(rel);
          const cell = t.node.nodeAt(rel);
          const rect = map.findCell(rel);
          const top = rect.top === 0;
          const bottom = rect.bottom === map.height;
          const left = rect.left === 0;
          const right = rect.right === map.width;
          let b;
          if (layout === 'none') b = { t: none, r: none, b: none, l: none };
          else if (layout === 'outer') b = { t: top ? spec : none, r: right ? spec : none, b: bottom ? spec : none, l: left ? spec : none };
          else if (layout === 'horizontal') b = { t: spec, r: none, b: spec, l: none };
          else b = { t: spec, r: spec, b: spec, l: spec };
          tr.setNodeMarkup(t.pos + 1 + rel, undefined, { ...cell.attrs, borders: b });
        }
        dispatch && dispatch(tr);
        return true;
      },
      setCellVAlign: (value) => ({ state, dispatch }) => {
        const t = findTable(state);
        if (!t) return false;
        const sel = state.selection;
        const cells = [];
        if (sel.$anchorCell) {
          sel.forEachCell((cell, pos) => cells.push([cell, pos]));
        } else {
          const { $from } = sel;
          for (let d = $from.depth; d > 0; d--) {
            const n = $from.node(d);
            if (n.type.name === 'tableCell' || n.type.name === 'tableHeader') {
              cells.push([n, $from.before(d)]);
              break;
            }
          }
        }
        if (!cells.length) return false;
        const tr = state.tr;
        for (const [cell, pos] of cells) tr.setNodeMarkup(pos, undefined, { ...cell.attrs, vAlign: value });
        dispatch && dispatch(tr);
        return true;
      },
      equalizeColumns: () => ({ state, dispatch, view }) => {
        const t = findTable(state);
        if (!t) return false;
        const map = TableMap.get(t.node);
        const wrapper = view.nodeDOM(t.pos);
        const z = window.__seyesZoom || 1;
        const holder = wrapper && wrapper.getBoundingClientRect ? wrapper : null;
        const avail = Math.max(120, (view.dom.clientWidth - parseFloat(getComputedStyle(view.dom).paddingLeft || 0) - parseFloat(getComputedStyle(view.dom).paddingRight || 0)) || (holder ? holder.getBoundingClientRect().width / z : 600));
        const w = Math.floor(avail / map.width);
        const tr = state.tr;
        const seen = new Set();
        for (let i = 0; i < map.map.length; i++) {
          const rel = map.map[i];
          if (seen.has(rel)) continue;
          seen.add(rel);
          const cell = t.node.nodeAt(rel);
          tr.setNodeMarkup(t.pos + 1 + rel, undefined, { ...cell.attrs, colwidth: Array(cell.attrs.colspan || 1).fill(w) });
        }
        dispatch && dispatch(tr);
        return true;
      },
    };
  },
});

// ───────────────────────── Retraits au millimètre (règle) ─────────────────────────
export const ParagraphIndents = Extension.create({
  name: 'paragraphIndents',
  addOptions: () => ({ getAuto: () => 0 }),
  addGlobalAttributes() {
    const num = (name, css, data) => ({
      default: null,
      parseHTML: (el) => {
        const v = parseFloat(el.getAttribute(data));
        return Number.isFinite(v) ? v : null;
      },
      renderHTML: (attrs) => (Number.isFinite(+attrs[name]) && attrs[name] !== null ? { [data]: String(attrs[name]), style: `${css}:${Math.max(-30, Math.min(150, +attrs[name]))}mm` } : {}),
    });
    return [
      {
        types: ['paragraph', 'heading'],
        attributes: { leftMm: num('leftMm', 'margin-left', 'data-left-mm'), firstMm: num('firstMm', 'text-indent', 'data-first-mm') },
      },
    ];
  },
  addCommands() {
    return {
      setParagraphIndents: ({ leftMm, firstMm } = {}) => ({ state, dispatch }) => {
        const { from, to } = state.selection;
        const tr = state.tr;
        state.doc.nodesBetween(from, to, (node, pos) => {
          if (node.type.name !== 'paragraph' && node.type.name !== 'heading') return true;
          const attrs = { ...node.attrs };
          if (leftMm !== undefined) attrs.leftMm = leftMm;
          if (firstMm !== undefined) attrs.firstMm = firstMm;
          tr.setNodeMarkup(pos, undefined, attrs);
          return false;
        });
        dispatch && dispatch(tr);
        return true;
      },
    };
  },
});

// ───────────────────────── Mode révision (cache-réponse) ─────────────────────────
export const revisionKey = new PluginKey('seyesRevision');

function collectItems(doc, hide) {
  const items = [];
  const wantHl = hide === 'highlight' || hide === 'full';
  doc.descendants((node, pos) => {
    if (node.type.name === 'frame' && hide === 'full') {
      items.push({ from: pos, to: pos + node.nodeSize, type: 'block' });
      return false;
    }
    if (node.isText) {
      const m = node.marks.find((x) => x.type.name === 'cloze') || (wantHl ? node.marks.find((x) => x.type.name === 'highlight') : null);
      if (m) {
        const last = items[items.length - 1];
        if (last && last.type === 'inline' && last.to === pos && last.kind === m.type.name) last.to = pos + node.nodeSize;
        else items.push({ from: pos, to: pos + node.nodeSize, type: 'inline', kind: m.type.name });
      }
    }
    return true;
  });
  return items;
}

export const Revision = Extension.create({
  name: 'revision',
  addOptions: () => ({ getConfig: () => ({}) }),
  addCommands() {
    return {
      setRevisionMode: (on) => ({ tr, dispatch }) => {
        dispatch && dispatch(tr.setMeta(revisionKey, { on: !!on, reset: true }));
        return true;
      },
      revealAllMarked: () => ({ tr, dispatch }) => {
        dispatch && dispatch(tr.setMeta(revisionKey, { all: 'reveal' }));
        return true;
      },
      remaskAllMarked: () => ({ tr, dispatch }) => {
        dispatch && dispatch(tr.setMeta(revisionKey, { all: 'mask' }));
        return true;
      },
    };
  },
  addProseMirrorPlugins() {
    const getConfig = this.options.getConfig;
    const editor = this.editor;
    const timers = new Map();
    const build = (doc, on, revealed) => {
      if (!on) return { on, revealed, items: [], set: DecorationSet.empty };
      const hide = (getConfig() || {}).hide || 'marked';
      const items = collectItems(doc, hide);
      const decos = items.map((it) => {
        const shown = revealed.has(it.from);
        if (it.type === 'block') return Decoration.node(it.from, it.to, { class: shown ? 'rev-shown-block' : 'rev-hide-block' });
        return Decoration.inline(it.from, it.to, { class: shown ? 'rev-shown' : 'rev-hide' });
      });
      return { on, revealed, items, set: DecorationSet.create(doc, decos) };
    };
    return [
      new Plugin({
        key: revisionKey,
        state: {
          init: () => ({ on: false, revealed: new Set(), items: [], set: DecorationSet.empty }),
          apply(tr, prev, _o, st) {
            const meta = tr.getMeta(revisionKey);
            let { on, revealed } = prev;
            let dirty = tr.docChanged;
            if (meta) {
              if (meta.on !== undefined) {
                on = meta.on;
                revealed = new Set();
                dirty = true;
              }
              if (meta.all === 'reveal') {
                revealed = new Set(collectItems(st.doc, (getConfig() || {}).hide || 'marked').map((i) => i.from));
                dirty = true;
              }
              if (meta.all === 'mask') {
                revealed = new Set();
                dirty = true;
              }
              if (meta.toggle !== undefined) {
                revealed = new Set(revealed);
                if (revealed.has(meta.toggle)) revealed.delete(meta.toggle);
                else revealed.add(meta.toggle);
                dirty = true;
              }
              if (meta.mask !== undefined) {
                revealed = new Set(revealed);
                revealed.delete(meta.mask);
                dirty = true;
              }
            }
            if (tr.docChanged && on) revealed = new Set();
            if (!dirty && !tr.getMeta('seyesRelayout')) return prev;
            return build(st.doc, on, revealed);
          },
        },
        props: {
          decorations: (st) => revisionKey.getState(st).set,
          editable: (st) => !revisionKey.getState(st).on,
          handleClick(view, pos, event) {
            const st = revisionKey.getState(view.state);
            if (!st.on) return false;
            const it = st.items.find((i) => pos >= i.from && pos <= i.to);
            if (!it) return false;
            event.preventDefault();
            view.dispatch(view.state.tr.setMeta(revisionKey, { toggle: it.from }).setMeta('addToHistory', false));
            const auto = +((getConfig() || {}).auto || 0);
            clearTimeout(timers.get(it.from));
            if (auto > 0 && !revisionKey.getState(view.state).revealed.has(it.from) === false) {
              timers.set(
                it.from,
                setTimeout(() => {
                  if (!editor.isDestroyed) editor.view.dispatch(editor.state.tr.setMeta(revisionKey, { mask: it.from }).setMeta('addToHistory', false));
                }, auto * 1000)
              );
            }
            return true;
          },
        },
      }),
    ];
  },
});

export const revisionInfo = (editor) => {
  const st = editor && revisionKey.getState(editor.state);
  return st ? { on: st.on, total: st.items.length, revealed: st.revealed.size } : { on: false, total: 0, revealed: 0 };
};

// ───────────────────────── Mode Focus / machine à écrire ─────────────────────────
export const TypewriterFocus = Extension.create({
  name: 'typewriterFocus',
  addOptions: () => ({ getConfig: () => ({}) }),
  addProseMirrorPlugins() {
    const getConfig = this.options.getConfig;
    const key = new PluginKey('typewriterFocus');
    let raf = 0;
    return [
      new Plugin({
        key,
        state: {
          init: () => DecorationSet.empty,
          apply(tr, prev, _o, st) {
            const cfg = getConfig() || {};
            if (!cfg.dim) return DecorationSet.empty;
            if (!tr.docChanged && !tr.selectionSet && prev !== DecorationSet.empty) return prev.map(tr.mapping, tr.doc);
            const $f = st.selection.$from;
            if ($f.depth < 1) return DecorationSet.empty;
            return DecorationSet.create(st.doc, [Decoration.node($f.before(1), $f.after(1), { class: 'tw-active' })]);
          },
        },
        props: { decorations: (st) => key.getState(st) },
        view: () => ({
          update(view, prevState) {
            const cfg = getConfig() || {};
            if (!cfg.typewriter || !view.hasFocus()) return;
            if (prevState.selection.eq(view.state.selection) && prevState.doc === view.state.doc) return;
            cancelAnimationFrame(raf);
            raf = requestAnimationFrame(() => {
              const scroller = document.getElementById('scroller');
              if (!scroller || !view.state.selection.empty) return;
              let c;
              try {
                c = view.coordsAtPos(view.state.selection.head);
              } catch (_) {
                return;
              }
              const r = scroller.getBoundingClientRect();
              const delta = c.top + (c.bottom - c.top) / 2 - (r.top + r.height / 2);
              if (Math.abs(delta) > 6) scroller.scrollBy({ top: delta, behavior: document.documentElement.dataset.anim === 'off' ? 'auto' : 'smooth' });
            });
          },
          destroy: () => cancelAnimationFrame(raf),
        }),
      }),
    ];
  },
});

// ───────────────────────── Historique du presse-papiers ─────────────────────────
export const ClipboardWatch = Extension.create({
  name: 'clipboardWatch',
  addOptions: () => ({ onCopy: null }),
  addProseMirrorPlugins() {
    const cb = this.options.onCopy;
    const capture = (view) => {
      const { selection } = view.state;
      if (selection.empty || !cb) return;
      const slice = selection.content();
      const names = new Set();
      slice.content.descendants((n) => {
        names.add(n.type.name);
        return true;
      });
      const text = slice.content.textBetween(0, slice.content.size, ' ', ' ').replace(/\s+/g, ' ').trim();
      let kind = 'text';
      if (names.has('table')) kind = 'table';
      else if (names.has('drawing')) kind = 'drawing';
      else if (names.has('image')) kind = 'image';
      else if (names.has('blockMath') || names.has('inlineMath')) kind = 'math';
      if (!text && kind === 'text') return;
      cb({ kind, text: text.slice(0, 140), json: slice.content.toJSON(), openStart: slice.openStart, time: Date.now() });
    };
    return [
      new Plugin({
        props: {
          handleDOMEvents: {
            copy: (view) => (capture(view), false),
            cut: (view) => (capture(view), false),
          },
        },
      }),
    ];
  },
});

// ───────────────────────── Remplacements à la frappe : flèches, exposants, indices ─────────────────────────
const SUP = { 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹', '-': '⁻', '+': '⁺', n: 'ⁿ' };
const SUB = { 0: '₀', 1: '₁', 2: '₂', 3: '₃', 4: '₄', 5: '₅', 6: '₆', 7: '₇', 8: '₈', 9: '₉' };

export function transformWord(word, cfg) {
  let w = word;
  if (cfg.superscript) w = w.replace(/\^(-?[0-9n+]{1,4})/g, (_m, s) => [...s].map((ch) => SUP[ch] || ch).join(''));
  if (cfg.chemSub) w = w.replace(/(\p{Lu}\p{Ll}?|\))_(\d{1,3})/gu, (_m, el, d) => el + [...d].map((ch) => SUB[ch]).join(''));
  return w;
}

export const ExtraTyping = Extension.create({
  name: 'extraTyping',
  addOptions: () => ({ getConfig: () => ({}) }),
  addProseMirrorPlugins() {
    const getConfig = this.options.getConfig;
    return [
      new Plugin({
        props: {
          handleTextInput(view, from, to, text) {
            const cfg = getConfig() || {};
            const { state } = view;
            if (!state.selection.empty || from !== to) return false;
            const $f = state.doc.resolve(from);
            if (!$f.parent.isTextblock || $f.parent.type.name === 'codeBlock') return false;
            const before = $f.parent.textBetween(0, $f.parentOffset, undefined, '\ufffc');
            const replace = (len, str, extra = '') => {
              const tr = state.tr.insertText(str + extra, from - len, to);
              view.dispatch(tr);
              return true;
            };
            if (cfg.arrows) {
              if (text === '>') {
                if (before.endsWith('<-')) return replace(2, '↔');
                if (before.endsWith('<=')) return replace(2, '⇔');
                if (before.endsWith('-')) return replace(1, '→');
                if (before.endsWith('=')) return replace(1, '⇒');
              }
              if (text === ' ' && before.endsWith('<-')) return replace(2, '←', ' ');
            }
            if ((cfg.superscript || cfg.chemSub) && /^[\s.,;:!?)]$/.test(text)) {
              const m = before.match(/\S+$/);
              if (m) {
                const out = transformWord(m[0], cfg);
                if (out !== m[0]) return replace(m[0].length, out, text);
              }
            }
            return false;
          },
        },
      }),
    ];
  },
});

export { TextSelection };




// ───────────────────────── Curseur personnalisé (couleur, épaisseur, bloc, clignotement) ─────────────────────────
// Le curseur natif du navigateur ne permet ni l'épaisseur ni l'animation : on le masque et on dessine le nôtre.
export const CustomCaret = Extension.create({
  name: 'customCaret',
  addProseMirrorPlugins() {
    let el = null;
    let raf = 0;
    return [
      new Plugin({
        view: (view) => {
          el = document.createElement('div');
          el.className = 'custom-caret';
          el.setAttribute('aria-hidden', 'true');
          const host = view.dom.parentElement;
          host.append(el);
          const draw = () => {
            raf = 0;
            const root = document.documentElement;
            const { selection } = view.state;
            const ok = view.hasFocus() && view.editable && selection.empty && view.dom.isConnected;
            if (!ok) {
              el.style.display = 'none';
              root.dataset.caretCustom = 'off';
              return;
            }
            let c;
            try {
              c = view.coordsAtPos(selection.head);
            } catch (_) {
              el.style.display = 'none';
              root.dataset.caretCustom = 'off';
              return;
            }
            const z = window.__seyesZoom || 1;
            const hr = host.getBoundingClientRect();
            const height = Math.max(8, (c.bottom - c.top) / z);
            const width = root.dataset.caretWidth;
            let w = width === 'thin' ? 1 : width === 'thick' ? 3 : 2;
            if (width === 'block') {
              let next = null;
              try {
                next = view.coordsAtPos(Math.min(selection.head + 1, view.state.doc.content.size));
              } catch (_) {}
              const dw = next && next.top === c.top ? (next.left - c.left) / z : 0;
              w = dw > 3 && dw < 60 ? dw : height * 0.55;
            }
            el.style.display = 'block';
            el.style.left = `${(c.left - hr.left) / z}px`;
            el.style.top = `${(c.top - hr.top) / z}px`;
            el.style.height = `${height}px`;
            el.style.width = `${w}px`;
            el.dataset.shape = width === 'block' ? 'block' : 'bar';
            // on relance l'animation à chaque déplacement pour que le curseur reste visible pendant la frappe
            el.style.animation = 'none';
            void el.offsetWidth;
            el.style.animation = '';
            root.dataset.caretCustom = 'on';
          };
          const schedule = () => {
            if (!raf) raf = requestAnimationFrame(draw);
          };
          const onEvt = () => schedule();
          view.dom.addEventListener('focus', onEvt);
          view.dom.addEventListener('blur', onEvt);
          window.addEventListener('seyes:relayout', onEvt);
          window.addEventListener('seyes:settings', onEvt);
          window.addEventListener('resize', onEvt);
          const scroller = document.getElementById('scroller');
          if (scroller) scroller.addEventListener('scroll', onEvt, { passive: true });
          schedule();
          return {
            update: schedule,
            destroy() {
              cancelAnimationFrame(raf);
              view.dom.removeEventListener('focus', onEvt);
              view.dom.removeEventListener('blur', onEvt);
              window.removeEventListener('seyes:relayout', onEvt);
              window.removeEventListener('seyes:settings', onEvt);
              window.removeEventListener('resize', onEvt);
              if (scroller) scroller.removeEventListener('scroll', onEvt);
              el.remove();
              document.documentElement.dataset.caretCustom = 'off';
            },
          };
        },
      }),
    ];
  },
});
