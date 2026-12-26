// Création de l'éditeur TipTap + moteur de mise en page « cahier »
import { Editor, Extension } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import { KeptBlock, KeptInline, KeptMark } from './keep.js';
import { TextStyle, Color } from '@tiptap/extension-text-style';
import Highlight from '@tiptap/extension-highlight';
import TextAlign from '@tiptap/extension-text-align';
import { TableKit } from '@tiptap/extension-table';
import Image from '@tiptap/extension-image';
import { TaskList, TaskItem } from '@tiptap/extension-list';
import { InlineMath, BlockMath } from '@tiptap/extension-mathematics';
import { Placeholder } from '@tiptap/extensions';
import Subscript from '@tiptap/extension-subscript';
import Superscript from '@tiptap/extension-superscript';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';

// ---------- Géométrie de la page (en mm) ----------
export const PAGE = {
  W: 210, // largeur A4
  H: 297, // hauteur A4
  TOP: 16, // marge haute avant la 1re ligne
  LINE: 8, // un grand carreau Seyès
  LINES: 33, // lignes d'écriture par page (33 × 8 = 264 mm)
};
export const mm = (x) => (x * 96) / 25.4;
const LPX = mm(PAGE.LINE);
const CPX = mm(PAGE.LINE * PAGE.LINES);

const layoutKey = new PluginKey('seyesLayout');
const LIST_TYPES = new Set(['bulletList', 'orderedList', 'taskList']);
const CENTERED = new Set(['blockMath', 'image']);

function decoHeight(el) {
  let h = 0;
  el.querySelectorAll?.('.layout-deco').forEach((d) => (h += d.getBoundingClientRect().height));
  return h;
}
const sigOf = (items) => items.map((i) => `${i.kind}${i.before ? 'b' : ''}${i.pos}:${i.px.toFixed(1)}`).join('|');

function makeSpacer(kind, px) {
  const el = document.createElement('div');
  el.className = `layout-deco layout-${kind}`;
  el.contentEditable = 'false';
  if (kind === 'break') el.style.height = `calc(${px.toFixed(2)}px + var(--page-extra))`;
  else el.style.height = `${px.toFixed(2)}px`;
  return el;
}

/**
 * Plugin de mise en page :
 *  1) recale chaque bloc (tableau, image, formule…) sur la grille de 8 mm
 *  2) insère des sauts de page visuels pour que le texte ne déborde jamais
 *     dans les marges entre deux feuilles A4.
 */
function layoutPlugin(onPages) {
  let raf = 0;
  let lastPages = 0;

  function measure(view) {
    raf = 0;
    if (!view.dom.isConnected) return;
    const items = [];
    let y = 0;
    let pages = 1;
    const z = window.__seyesZoom || 1; // le zoom CSS agrandit les mesures
    const H = (el) => (el.getBoundingClientRect().height - decoHeight(el)) / z;

    let prevHeading = null; // un titre ne doit jamais rester seul en bas de page
    const place = (pos, h, isHeading = false) => {
      if (y > 0.5 && y + h > CPX + 0.5) {
        if (prevHeading && prevHeading.y > 0.5 && prevHeading.n === items.length && prevHeading.h + h <= CPX) {
          items.push({ kind: 'break', pos: prevHeading.pos, px: CPX - prevHeading.y });
          y = prevHeading.h;
        } else {
          items.push({ kind: 'break', pos, px: CPX - y });
          y = 0;
        }
        pages++;
      }
      prevHeading = isHeading ? { pos, y, h, n: items.length } : null;
      y += h;
      while (y > CPX + 0.5) {
        y -= CPX;
        pages++;
      }
    };

    view.state.doc.forEach((node, offset) => {
      const el = view.nodeDOM(offset);
      if (!el || el.nodeType !== 1) return;
      const h = H(el);
      const rest = h % LPX;
      const snap = rest > 0.6 && LPX - rest > 0.6 ? LPX - rest : 0;
      const full = h + snap;

      if (LIST_TYPES.has(node.type.name) && y + full > CPX + 0.5) {
        // Liste longue : on peut couper entre deux éléments
        node.forEach((child, childOffset) => {
          const pos = offset + 1 + childOffset;
          const cel = view.nodeDOM(pos);
          if (!cel || cel.nodeType !== 1) return;
          place(pos, H(cel));
        });
        if (snap) y += snap;
      } else {
        place(offset, full, node.type.name === 'heading');
      }
      if (snap) {
        if (CENTERED.has(node.type.name)) {
          // formule / image : on répartit l'espace au-dessus et en dessous
          items.push({ kind: 'snap', pos: offset, px: snap / 2, before: true });
          items.push({ kind: 'snap', pos: offset + node.nodeSize, px: snap / 2 });
        } else items.push({ kind: 'snap', pos: offset + node.nodeSize, px: snap });
      }
    });

    const sig = sigOf(items);
    if (sig !== layoutKey.getState(view.state).sig) {
      const tr = view.state.tr.setMeta(layoutKey, items).setMeta('addToHistory', false);
      view.dispatch(tr);
    }
    if (pages !== lastPages) {
      lastPages = pages;
      onPages(pages);
    }
  }

  const schedule = (view) => {
    if (!raf) raf = requestAnimationFrame(() => measure(view));
  };

  return new Plugin({
    key: layoutKey,
    state: {
      init: () => ({ set: DecorationSet.empty, sig: '' }),
      apply(tr, prev) {
        const items = tr.getMeta(layoutKey);
        if (items) {
          const set = DecorationSet.create(
            tr.doc,
            items
              .filter((i) => i.pos <= tr.doc.content.size)
              .map((i) =>
                Decoration.widget(i.pos, () => makeSpacer(i.kind, i.px), {
                  side: i.before ? 1 : i.kind === 'snap' ? -2 : -1,
                  key: `${i.kind}${i.before ? 'b' : ''}-${i.px.toFixed(1)}`,
                  ignoreSelection: true,
                })
              )
          );
          return { set, sig: sigOf(items) };
        }
        if (!tr.docChanged) return prev;
        return { set: prev.set.map(tr.mapping, tr.doc), sig: prev.sig };
      },
    },
    props: {
      decorations: (state) => layoutKey.getState(state).set,
    },
    view(view) {
      const onLoad = (e) => {
        if (e.target && e.target.tagName === 'IMG') schedule(view);
      };
      view.dom.addEventListener('load', onLoad, true);
      const ro = new ResizeObserver(() => schedule(view));
      ro.observe(view.dom);
      schedule(view);
      return {
        update: () => schedule(view),
        destroy: () => {
          view.dom.removeEventListener('load', onLoad, true);
          ro.disconnect();
          if (raf) cancelAnimationFrame(raf);
          raf = 0;
        },
      };
    },
  });
}

export function relayout(editor) {
  // force une nouvelle mesure (après changement de police, zoom, etc.)
  editor.view.dispatch(editor.state.tr.setMeta('addToHistory', false).setMeta('seyesRelayout', Date.now()));
}

// ---------- Images : coller / glisser-déposer ----------
const MAX_IMG = 1600;
export function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const src = reader.result;
      const img = new window.Image();
      img.onload = () => {
        if (img.naturalWidth <= MAX_IMG) return resolve(src);
        const scale = MAX_IMG / img.naturalWidth;
        const c = document.createElement('canvas');
        c.width = MAX_IMG;
        c.height = Math.round(img.naturalHeight * scale);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL(file.type === 'image/png' ? 'image/png' : 'image/jpeg', 0.9));
      };
      img.onerror = () => resolve(src);
      img.src = src;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

const ImageDrop = Extension.create({
  name: 'imageDrop',
  addProseMirrorPlugins() {
    const editor = this.editor;
    const insertFiles = (files, pos) => {
      const imgs = [...files].filter((f) => f.type.startsWith('image/'));
      if (!imgs.length) return false;
      (async () => {
        for (const f of imgs) {
          const src = await fileToDataUrl(f);
          const chain = editor.chain().focus();
          if (pos != null) chain.insertContentAt(pos, { type: 'image', attrs: { src } });
          else chain.setImage({ src });
          chain.run();
        }
      })();
      return true;
    };
    return [
      new Plugin({
        props: {
          handlePaste: (_view, event) => {
            const files = event.clipboardData?.files;
            if (files && files.length) {
              event.preventDefault();
              return insertFiles(files);
            }
            return false;
          },
          handleDrop: (view, event) => {
            const files = event.dataTransfer?.files;
            if (files && files.length) {
              event.preventDefault();
              const coords = view.posAtCoords({ left: event.clientX, top: event.clientY });
              return insertFiles(files, coords?.pos);
            }
            return false;
          },
        },
      }),
    ];
  },
});

// Raccourcis maison
const Shortcuts = Extension.create({
  name: 'seyesShortcuts',
  addOptions: () => ({ onMath: () => {} }),
  addKeyboardShortcuts() {
    return {
      'Mod-m': () => {
        this.options.onMath();
        return true;
      },
      'Mod-Shift-h': () => this.editor.chain().focus().toggleHighlight({ color: '#fff27a' }).run(),
    };
  },
});

export function createEditor({ element, onUpdate, onSelection, onPages, onMathClick, onMathShortcut }) {
  return new Editor({
    element,
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
        link: { openOnClick: false, autolink: true, defaultProtocol: 'https' },
      }),
      TextStyle,
      Color,
      Highlight.configure({ multicolor: true }),
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
      TableKit.configure({ table: { resizable: false } }),
      Image.configure({
        allowBase64: true,
        resize: { enabled: true, directions: ['bottom-right', 'bottom-left', 'right', 'left'], minWidth: 60, minHeight: 30, alwaysPreserveAspectRatio: true },
      }),
      TaskList,
      TaskItem.configure({ nested: true }),
      Subscript,
      Superscript,
      InlineMath.configure({
        katexOptions: { throwOnError: false, strict: false },
        onClick: (node, pos) => onMathClick({ latex: node.attrs.latex, pos, block: false }),
      }),
      BlockMath.configure({
        katexOptions: { throwOnError: false, strict: false, displayMode: true },
        onClick: (node, pos) => onMathClick({ latex: node.attrs.latex, pos, block: true }),
      }),
      Placeholder.configure({
        placeholder: ({ node, pos }) => {
          if (node.type.name === 'heading' && pos === 0) return 'Titre du chapitre';
          return pos <= 1 ? 'Commence à écrire ton cours…' : '';
        },
      }),
      KeptBlock,
      KeptInline,
      KeptMark,
      ImageDrop,
      Shortcuts.configure({ onMath: onMathShortcut }),
      Extension.create({
        name: 'seyesLayout',
        addProseMirrorPlugins: () => [layoutPlugin(onPages)],
      }),
    ],
    editorProps: {
      attributes: { spellcheck: 'true', lang: 'fr' },
    },
    content: '',
    onUpdate: ({ editor, transaction }) => {
      if (transaction.docChanged) onUpdate(editor);
    },
    onSelectionUpdate: ({ editor }) => onSelection(editor),
    onTransaction: ({ editor }) => onSelection(editor),
  });
}

