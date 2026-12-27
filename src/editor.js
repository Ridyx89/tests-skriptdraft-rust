import { blocked, isBlocked } from './feature-lock.js';
import { t } from './i18n.js';
import { AutoCorrect } from './autocorrect.js';
import { SpellFlash } from './spellcheck.js';
import { Editor, Extension } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import Code from '@tiptap/extension-code';
import CodeBlock from '@tiptap/extension-code-block';
import { TextStyle, Color, FontFamily, FontSize } from '@tiptap/extension-text-style';
import Highlight from '@tiptap/extension-highlight';
import TextAlign from '@tiptap/extension-text-align';
import { TableKit } from '@tiptap/extension-table';
import { TaskList, TaskItem, ListItem } from '@tiptap/extension-list';


const ITEM_CONTENT = '(paragraph | heading | codeBlock | blockquote) block*';
const SeyesListItem = ListItem.extend({ content: ITEM_CONTENT });
const SeyesTaskItem = TaskItem.extend({ content: ITEM_CONTENT });
import { InlineMath, BlockMath } from '@tiptap/extension-mathematics';
import { Placeholder } from '@tiptap/extensions';
import Subscript from '@tiptap/extension-subscript';
import Superscript from '@tiptap/extension-superscript';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import { ListStyle, AutoLists, TabKey, Indent, BlockSpacing, Frame, CellBackground, Boxed, PageBreak, Drawing, SeyesImage } from './extensions.js';
import { fontById } from './fonts.js';
import { FindExtension } from './find.js';
import { CodeHighlight } from './code-highlight.js';
import { Protect } from './protect.js';
import './code-highlight.css';
import { toast } from './modal.js';
import { sanitizeItems, fixPositions, verifyRendered, markRuntime, GUARD_RUNTIME, guardStats } from './pagination-guard.js';
import { MediaExtras, OUT_OF_FLOW } from './media-extras.js';
import { Shape } from './shapes.js';
import { Cloze, TableOfContents, WikiLink, HeadingNumbering, TableExtras, Revision, TypewriterFocus, ClipboardWatch, ExtraTyping, CustomCaret } from './extensions-140.js';

export const PAGE = { W: 210, H: 297, TOP: 16, LINE: 8, LINES: 33, marginX: 30, marginRight: 10 };
export const mm = (x) => (x * 96) / 25.4;
let LPX = mm(PAGE.LINE);
let CPX = mm(PAGE.LINE * PAGE.LINES);
// négatif : la dernière ligne finit exactement au bas de la page, on tolère 1 px d’arrondi
const PAGE_SAFETY = -1;

export function setGeometry(g) {
  Object.assign(PAGE, g);
  LPX = mm(PAGE.LINE);
  CPX = mm(PAGE.LINE * PAGE.LINES);
  const r = document.documentElement.style;
  r.setProperty('--W', `${PAGE.W}mm`);
  r.setProperty('--P', `${PAGE.H}mm`);
  r.setProperty('--T', `${PAGE.TOP}mm`);
  r.setProperty('--L', `${PAGE.LINE}mm`);
  r.setProperty('--C', `${PAGE.LINE * PAGE.LINES}mm`);
  r.setProperty('--margin-x', `${PAGE.marginX}mm`);
  r.setProperty('--margin-r', `${PAGE.marginRight}mm`);
  r.setProperty('--margin-b', `${PAGE.H - PAGE.TOP - PAGE.LINE * PAGE.LINES}mm`);
}

const layoutKey = new PluginKey('seyesLayout');
const LIST_TYPES = new Set(['bulletList', 'orderedList', 'taskList']);
const CENTERED = new Set(['blockMath', 'image', 'drawing']);

function fitInline(view, z) {
  const max = LPX * 0.97;
  view.dom.querySelectorAll('span[data-type="inline-math"]').forEach((el) => {
    if (el.style.fontSize) el.style.fontSize = '';
    const hgt = el.getBoundingClientRect().height / z;
    if (hgt > max) el.style.fontSize = `${Math.max(55, Math.floor((max / hgt) * 100))}%`;
  });
}


function markMinus(root) {
  root.querySelectorAll('.katex .mfrac .mord, .katex .mfrac .mbin').forEach((el) => {
    el.classList.toggle('kx-minus', el.children.length === 0 && el.textContent === '\u2212');
  });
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







function layoutPlugin(onPages) {
  let raf = 0;
  let lastPages = 0;
  let secondTimer = 0;

  
  function paragraphLines(view, el, lineH, z) {
    const lines = [];
    const range = document.createRange();
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
      acceptNode(text) {
        return text.parentElement && text.parentElement.closest('[contenteditable="false"], [data-type="inline-math"], .tiptap-mathematics-render')
          ? NodeFilter.FILTER_REJECT
          : NodeFilter.FILTER_ACCEPT;
      },
    });
    let text;
    while ((text = walker.nextNode())) {
      for (let offset = 0; offset < text.length; offset++) {
        range.setStart(text, offset);
        range.setEnd(text, offset + 1);
        const rect = range.getBoundingClientRect();
        if (rect.height <= 0) continue;
        const top = rect.top;
        let line = lines.find((item) => Math.abs(item.top - top) <= Math.max(1, lineH * z * 0.25));
        if (!line) {
          let pos;
          try {
            pos = view.posAtDOM(text, offset);
          } catch (_) {
            continue;
          }
          line = { top, pos };
          lines.push(line);
        } else line.top = Math.min(line.top, top);
      }
    }
    lines.sort((a, b) => a.top - b.top);
    return lines.length ? lines : null;
  }

  const forced = new Map(); // positions que la vérification du rendu a renvoyées sur la page suivante
  let forcedDoc = null;
  let busy = false;
  let pendingReset = false;
  let guardBlockedDoc = null;
  let lastViolations = Infinity;
  const forcedInside = (from, node) => {
    if (!forced.size) return [];
    const lo = from + 1;
    const hi = from + node.nodeSize - 1;
    const res = [];
    for (const p of forced.keys()) if (p > lo && p < hi) res.push(p);
    return res.sort((a, b) => a - b);
  };
  const stepProbe = (view) => {
    const probe = document.createElement('div');
    probe.style.cssText = 'position:absolute;visibility:hidden;left:0;top:0;width:1px;pointer-events:none;height:calc(var(--P) + var(--G))';
    view.dom.parentElement.append(probe);
    const z = window.__seyesZoom || 1;
    const step = probe.getBoundingClientRect().height / z;
    probe.remove();
    return Number.isFinite(step) && step > CPX ? step : CPX + mm(PAGE.H - PAGE.TOP - PAGE.LINE * PAGE.LINES) + mm(14);
  };

  function measure(view, depth = 0) {
    raf = 0;
    if (!view.dom.isConnected) return;
    if (busy) {
      markRuntime(GUARD_RUNTIME.reentry, true);
      return;
    }
    busy = true;
    try {
      measureInner(view, depth);
    } catch (e) {
      markRuntime(GUARD_RUNTIME.trycatch, true);
      console.error('[mise en page]', e);
    } finally {
      busy = false;
    }
  }

  function measureInner(view, depth) {
    if (pendingReset || view.state.doc !== forcedDoc) {
      if (forced.size) markRuntime(GUARD_RUNTIME.idempotent, true);
      forced.clear();
      forcedDoc = view.state.doc;
      if (pendingReset) guardBlockedDoc = null;
      pendingReset = false;
    }
    let items = [];
    let y = 0;
    let pages = 1;
    const z = window.__seyesZoom || 1; 
	view.dom.parentElement.dataset.measuring = '1';
    try {
      const H = (el) => {
        if (el.dataset && OUT_OF_FLOW.has(el.dataset.wrap)) return 0; // flottant ou posé sur la page : ne prend pas de place dans le flux
        const h0 = el.getBoundingClientRect().height / z;
        if (el.hasAttribute && (el.hasAttribute('data-xsb') || el.hasAttribute('data-xsa'))) {
          const cs = getComputedStyle(el);
          return h0 + ((parseFloat(cs.marginTop) || 0) + (parseFloat(cs.marginBottom) || 0)) / z;
        }
        return h0;
      };
      markMinus(view.dom);
      fitInline(view, z);

      let prevHeading = null;
      const breakBefore = (pos, hNext) => {
        if (prevHeading && prevHeading.y > 0.5 && prevHeading.n === items.length && prevHeading.h + hNext <= CPX) {
          items.push({ kind: 'break', pos: prevHeading.pos, px: CPX - prevHeading.y });
          y = prevHeading.h;
        } else {
          items.push({ kind: 'break', pos, px: CPX - y });
          y = 0;
        }
        pages++;
      };
      const place = (pos, h, isHeading = false) => {
        if (y > 0.5 && y + h > CPX - PAGE_SAFETY) breakBefore(pos, h);
        prevHeading = isHeading ? { pos, y, h, n: items.length } : null;
        y += h;
        while (y > CPX - PAGE_SAFETY) {
          y -= CPX;
          pages++;
        }
      };

      const placeParagraph = (node, offset, el, h) => {
        const fIn = forcedInside(offset, node);
        if (!fIn.length && y + h <= CPX - PAGE_SAFETY) return false;
        const cs = getComputedStyle(el);
        const cssLineH = parseFloat(cs.lineHeight) || LPX;
        const padTop = parseFloat(cs.paddingTop) || 0;
        const padBottom = parseFloat(cs.paddingBottom) || 0;
        const lines = paragraphLines(view, el, cssLineH, z);
        const lineGaps = lines && lines.slice(1).map((line, index) => (line.top - lines[index].top) / z).filter((gap) => gap > 0);
        const lineH = lineGaps ? lineGaps.reduce((max, gap) => Math.max(max, gap), cssLineH) : cssLineH;
        const estimatedLines = Math.max(1, Math.round((h - padTop - padBottom) / lineH));
        const n = lines ? lines.length : estimatedLines;
        const forcedIdx = lines
          ? [...new Set(fIn.map((fp) => lines.findIndex((ln, idx) => idx >= 1 && ln.pos >= fp)).filter((i) => i >= 1))].sort((a, b) => a - b)
          : [];
        if (y > 0.5 && h <= CPX - PAGE_SAFETY) {
          breakBefore(offset, h);
          y += h;
          return true;
        }
        if (n < 2) {
          if (y <= 0.5) return false;
          breakBefore(offset, h);
          y += h;
          return true;
        }
        if (!lines && Math.abs(n * lineH + padTop + padBottom - h) > lineH * 2.5) {
          if (y <= 0.5) return false;
          breakBefore(offset, h);
          y += h;
          return true;
        }
        let done = 0;
        let pad = padTop;
        let startPos = offset;
        let guard = 0;
        while (done < n && guard++ <= n + 1) {
          const left = n - done;
          const need = pad + left * lineH;
          const nf = forcedIdx.find((i) => i > done);
          if (nf === undefined && y + need <= CPX - PAGE_SAFETY) {
            prevHeading = null;
            y += need + (left === n ? padBottom : 0);
            return true;
          }
          let k = Math.floor((CPX - PAGE_SAFETY - y - pad) / lineH);
          if ((k < 2 || left <= 3) && y > 0.5) {
            breakBefore(startPos, pad + Math.min(left, 2) * lineH);
            pad = done === 0 ? padTop : 0;
            continue;
          }
          if (k < 1) k = 1;
          if (left - k < 2) k = Math.max(1, left - 2);
          if (nf !== undefined && nf - done <= k) k = nf - done;
          const nextLine = done + k;
          const endPos = offset + node.nodeSize - 1;
          const measuredPos = lines && lines[nextLine] ? lines[nextLine].pos : endPos;
          const pos = Math.max(startPos + 1, Math.min(endPos, measuredPos));
          if (pos <= startPos || pos >= endPos) {
            const remainder = Math.max(pad + left * lineH + (done === 0 ? padBottom : 0), h - done * lineH);
            breakBefore(startPos, remainder);
            y += remainder;
            return true;
          }
          items.push({ kind: 'break', pos, px: CPX - (y + pad + k * lineH) });
          pages++;
          y = 0;
          prevHeading = null;
          done += k;
          pad = 0;
          startPos = pos;
        }
        if (done < n) {
          const remainder = Math.max(pad + (n - done) * lineH, h - done * lineH);
          breakBefore(startPos, remainder);
          y += remainder;
        }
        return true;
      };

      view.state.doc.forEach((node, offset) => {
        const el = view.nodeDOM(offset);
        if (!el || el.nodeType !== 1) return;
        if (node.type.name === 'pageBreak') {
          if (y > 0.5) {
            items.push({ kind: 'break', pos: offset + node.nodeSize, px: CPX - y });
            pages++;
            y = 0;
          }
          return;
        }
        const h = H(el);
        if (forced.has(offset) && y > 0.5) breakBefore(offset, h);
        const rest = h % LPX;
        const snap = rest > 0.6 && LPX - rest > 0.6 ? LPX - rest : 0;
        const full = h + snap;

        if (['paragraph', 'heading'].includes(node.type.name) && placeParagraph(node, offset, el, h)) {
          if (snap) y += snap;
        } else if (LIST_TYPES.has(node.type.name) && (y + full > CPX - PAGE_SAFETY || forcedInside(offset, node).length)) {
          node.forEach((child, childOffset) => {
            const pos = offset + 1 + childOffset;
            const cel = view.nodeDOM(pos);
            if (!cel || cel.nodeType !== 1) return;
            if (forced.has(pos) && y > 0.5) breakBefore(pos, H(cel));
            place(pos, H(cel));
          });
          if (snap) y += snap;
        } else {
          place(offset, full, node.type.name === 'heading');
        }
        if (snap) {
          if (CENTERED.has(node.type.name)) {
            items.push({ kind: 'snap', pos: offset, px: snap / 2, before: true });
            items.push({ kind: 'snap', pos: offset + node.nodeSize, px: snap / 2 });
          } else items.push({ kind: 'snap', pos: offset + node.nodeSize, px: snap });
        }
      });
    } finally {
      delete view.dom.parentElement.dataset.measuring;
    }

    const step = stepProbe(view);
    const ctx = { CPX, LPX, TOPpx: mm(PAGE.TOP), STEP: step, extra: step - CPX, docSize: view.state.doc.content.size, pages };
    items = sanitizeItems(fixPositions(items, view.state.doc), ctx);
    const apply = (list) => {
      const sg = sigOf(list);
      if (sg !== layoutKey.getState(view.state).sig) view.dispatch(view.state.tr.setMeta(layoutKey, list).setMeta('addToHistory', false));
    };
    apply(items);

    // ── vérification du rendu réel : rien ne doit rester entre deux pages ──
    const guardActive = view.state.doc !== guardBlockedDoc;
    let res = { forced: [], pagesNeeded: 1, violations: 0 };
    if (guardActive) {
      guardStats.runs++;
      res = verifyRendered(view, ctx);
    }
    if (res.pagesNeeded > pages) pages = res.pagesNeeded;
    if (res.forced.length) {
      const fresh = res.forced.filter((f) => !forced.has(f.pos));
      const noProgress = depth > 0 && res.violations >= lastViolations;
      const tooMany = forced.size + fresh.length > 24 + pages * 3;
      if (!fresh.length || noProgress || tooMany || depth >= 5) {
        // la correction ne converge pas : retour à la mise en page de base, jamais d'emballement
        // (c'est ce qui pouvait envoyer chaque ligne d'un texte justifié sur une page différente)
        markRuntime(GUARD_RUNTIME.maxPass, true);
        forced.clear();
        guardBlockedDoc = view.state.doc;
        lastViolations = Infinity;
        busy = false;
        measure(view, 0);
        busy = true;
        return;
      }
      for (const f of fresh) forced.set(f.pos, f.kind);
      lastViolations = res.violations;
      busy = false;
      measure(view, depth + 1);
      busy = true;
      return;
    }
    lastViolations = Infinity;
    if (pages !== lastPages) {
      lastPages = pages;
      onPages(pages);
    }
    if (depth === 0 && res.forced.length === 0 && !secondTimer) {
      // seconde vérification différée, une fois les polices / images stabilisées
      secondTimer = setTimeout(() => {
        secondTimer = 0;
        markRuntime(GUARD_RUNTIME.second);
        if (view.dom.isConnected && !busy) schedule(view);
      }, 600);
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
        if (tr.getMeta('seyesRelayout')) pendingReset = true;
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
        if (e.target && e.target.tagName === 'IMG') {
          markRuntime(GUARD_RUNTIME.images);
          schedule(view);
        }
      };
      let destroyed = false;
      const onResize = () => {
        markRuntime(GUARD_RUNTIME.resize);
        schedule(view);
      };
      const onFonts = () => {
        markRuntime(GUARD_RUNTIME.fonts);
        schedule(view);
      };
      const onPrint = () => {
        // juste avant impression / export : recalcul immédiat et complet
        markRuntime(GUARD_RUNTIME.print);
        pendingReset = true;
        busy = false;
        measure(view);
      };
      window.addEventListener('beforeprint', onPrint);
      window.__seyesGuardNow = () => {
        pendingReset = true;
        busy = false;
        measure(view);
      };
      view.dom.addEventListener('load', onLoad, true);
      const ro = new ResizeObserver(() => schedule(view));
      ro.observe(view.dom);
      if (view.dom.parentElement) ro.observe(view.dom.parentElement);
      const paper = view.dom.closest('#paper');
      if (paper && paper !== view.dom.parentElement) ro.observe(paper);
      const fonts = document.fonts;
      if (fonts && fonts.addEventListener) fonts.addEventListener('loadingdone', onFonts);
      window.addEventListener('resize', onResize);
      schedule(view);
      if (fonts) fonts.ready.then(() => !destroyed && onFonts());
      return {
        update: () => schedule(view),
        destroy: () => {
          destroyed = true;
          markRuntime(GUARD_RUNTIME.destroy);
          clearTimeout(secondTimer);
          window.removeEventListener('beforeprint', onPrint);
          view.dom.removeEventListener('load', onLoad, true);
          window.removeEventListener('resize', onResize);
          if (fonts && fonts.removeEventListener) fonts.removeEventListener('loadingdone', onFonts);
          ro.disconnect();
          if (raf) cancelAnimationFrame(raf);
          raf = 0;
        },
      };
    },
  });
}

export function relayout(editor) {
  markRuntime(GUARD_RUNTIME.settings);
  window.dispatchEvent(new Event('seyes:relayout'));
  editor.view.dispatch(editor.state.tr.setMeta('addToHistory', false).setMeta('seyesRelayout', Date.now()));
}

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
      img.onerror = () => reject(new Error('image illisible ou format non pris en charge'));
      img.src = src;
    };
    reader.onerror = () => reject(new Error('lecture du fichier impossible'));
    reader.readAsDataURL(file);
  });
}





export async function insertImageFiles(editor, files, pos) {
  const imgs = [...files].filter((f) => f && (f.type || '').startsWith('image/'));
  if (!imgs.length) return 0;
  let ok = 0;
  const bad = [];
  for (const f of imgs) {
    try {
      const src = await fileToDataUrl(f);
      const chain = editor.chain().focus();
      if (pos != null) chain.insertContentAt(pos, { type: 'image', attrs: { src } });
      else chain.setImage({ src });
      chain.run();
      ok++;
    } catch (e) {
      console.error(e);
      bad.push(`${f.name || 'image'} (${(e && e.message) || 'erreur'})`);
    }
  }
  if (ok) toast(ok > 1 ? `${ok} images insérées ✓` : 'Image insérée ✓', 'success');
  if (bad.length) toast(`Image${bad.length > 1 ? 's' : ''} impossible${bad.length > 1 ? 's' : ''} à insérer : ${bad.slice(0, 3).join(', ')}${bad.length > 3 ? '…' : ''}`, 'error');
  return ok;
}

const ImageDrop = Extension.create({
  name: 'imageDrop',
  addProseMirrorPlugins() {
    const editor = this.editor;
    const insertFiles = (files, pos) => {
      const imgs = [...files].filter((f) => (f.type || '').startsWith('image/'));
      if (!imgs.length) return false;
      insertImageFiles(editor, imgs, pos);
      return true;
    };
    return [
      new Plugin({
        props: {
          handlePaste: (_view, event) => {
            const cd = event.clipboardData;
            const files = cd?.files;
            if (files?.length && blocked('paste-image')) return true;
            if (!files?.length && cd?.getData('text/html') && isBlocked('paste-rich')) {
              _view.pasteText(cd.getData('text/plain'));
              return true;
            }
            
            const hasText = !!(cd && (cd.getData('text/html') || cd.getData('text/plain')));
            if (files && files.length && !hasText) {
              event.preventDefault();
              return insertFiles(files);
            }
            return false;
          },
          handleDrop: (view, event) => {
            const files = event.dataTransfer?.files;
            if (files && files.length) {
              event.preventDefault();
              if (blocked('drop-image')) return true;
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


const TypingDefaults = Extension.create({
  name: 'typingDefaults',
  addOptions: () => ({ getWriting: () => ({}) }),
  addProseMirrorPlugins() {
    const getWriting = this.options.getWriting;
    return [
      new Plugin({
        appendTransaction(trs, _old, state) {
          if (!trs.some((t) => t.selectionSet || t.docChanged)) return null;
          const w = getWriting() || {};
          const fam = w.font ? fontById(w.font).family : '';
          const size = +w.size > 0 ? `${(+w.size * 4) / 3}px` : '';
          if (!fam && !size) return null;
          const { selection, schema } = state;
          const $f = selection.$from;
          if (!selection.empty || $f.parent.type.name !== 'paragraph' || $f.parent.content.size !== 0) return null;
          const ts = schema.marks.textStyle;
          if (!ts) return null;
          const stored = state.storedMarks || [];
          const cur = stored.find((m) => m.type === ts);
          const attrs = { ...(cur ? cur.attrs : {}) };
          if (fam) attrs.fontFamily = fam;
          if (size) attrs.fontSize = size;
          if (cur && cur.attrs.fontFamily === attrs.fontFamily && cur.attrs.fontSize === attrs.fontSize) return null;
          return state.tr.setStoredMarks([...stored.filter((m) => m.type !== ts), ts.create(attrs)]);
        },
      }),
    ];
  },
});

export function createEditor({ element, onUpdate, onSelection, onPages, onMathClick, onDrawEdit, autocorrect, writing, onWikiOpen, onWikiQuery, headingMode, autoIndent, revisionConfig, focusConfig, onClip, typingConfig }) {
  return new Editor({
    element,
    extensions: [
      CodeHighlight,
      Protect,
      Code.extend({ excludes: '' }),
      // le bloc de code accepte la couleur et le surlignement
      CodeBlock.extend({ marks: 'textStyle highlight lock' }),
      StarterKit.configure({
        code: false,
        codeBlock: false,
        heading: { levels: [1, 2, 3] },
        listItem: false,
        link: { openOnClick: false, autolink: true, defaultProtocol: 'https' },
      }),
      TextStyle,
      Color,
      FontFamily,
      FontSize,
      Boxed,
      Frame,
      CellBackground,
      TypingDefaults.configure({ getWriting: () => (writing ? writing() : {}) }),
      PageBreak,
      Drawing.configure({ onEdit: (pos) => onDrawEdit && onDrawEdit(pos) }),
      ListStyle,
      AutoLists,
      AutoCorrect.configure({ getConfig: () => (autocorrect ? autocorrect() : { enabled: true, lang: 'fr' }) }),
      SpellFlash,
      TabKey,
      Indent,
      BlockSpacing,
      FindExtension,
      Cloze,
      CustomCaret,
      MediaExtras,
      Shape,
      TableOfContents,
      WikiLink.configure({ onOpen: (target, ev) => onWikiOpen && onWikiOpen(target, ev), getQuery: (q) => onWikiQuery && onWikiQuery(q) }),
      HeadingNumbering.configure({ getMode: () => (headingMode ? headingMode() : 'none') }),
      Revision.configure({ getConfig: () => (revisionConfig ? revisionConfig() : {}) }),
      TypewriterFocus.configure({ getConfig: () => (focusConfig ? focusConfig() : {}) }),
      ClipboardWatch.configure({ onCopy: (item) => onClip && onClip(item) }),
      ExtraTyping.configure({ getConfig: () => (typingConfig ? typingConfig() : {}) }),
      Highlight.configure({ multicolor: true }),
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
      TableKit.configure({ table: { resizable: true, lastColumnResizable: true, cellMinWidth: 36 } }),
      TableExtras,
      SeyesImage.configure({ allowBase64: true }),
      TaskList,
      SeyesListItem,
      SeyesTaskItem.configure({ nested: true }),
      Subscript,
      Superscript,
      InlineMath.configure({
        katexOptions: { throwOnError: false, strict: false, maxSize: 20, maxExpand: 1000 },
        onClick: (node, pos) => onMathClick({ latex: node.attrs.latex, pos, block: false }),
      }),
      BlockMath.configure({
        katexOptions: { throwOnError: false, strict: false, displayMode: true, maxSize: 20, maxExpand: 1000 },
        onClick: (node, pos) => onMathClick({ latex: node.attrs.latex, pos, block: true }),
      }),
      Placeholder.configure({
        placeholder: ({ node, pos }) => {
          if (node.type.name === 'heading' && pos === 0) return t('Titre du chapitre');
          return pos <= 1 ? t('Commence à écrire ton cours…') : '';
        },
      }),
      ImageDrop,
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
