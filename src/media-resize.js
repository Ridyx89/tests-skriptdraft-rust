
import { parseCrop } from './crop-math.js';
import './media-resize.css';
import { NodeSelection } from '@tiptap/pm/state';
import { ABS_WRAPS, FLOAT_WRAPS, applyMediaExtras } from './media-extras.js';

const RAD = Math.PI / 180;
const MIN = 24; 

export const ALL_HANDLES = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];
export const CORNER_HANDLES = ['nw', 'ne', 'se', 'sw'];
const BASE_ANGLE = { n: 0, ne: 45, e: 90, se: 135, s: 180, sw: 225, w: 270, nw: 315 };
const ROTATE_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/></svg>';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const zoomOf = () => window.__seyesZoom || 1;


function cursorFor(dir, rot) {
  const a = (((BASE_ANGLE[dir] + rot) % 180) + 180) % 180;
  if (a < 22.5 || a >= 157.5) return 'ns-resize';
  if (a < 67.5) return 'nesw-resize';
  if (a < 112.5) return 'ew-resize';
  return 'nwse-resize';
}











export function createMediaView({ editor, node: initial, getPos, kind, mount, read, write, handles = ALL_HANDLES, keepRatio = false, title = '', onDoubleClick }) {
  let node = initial;
  let live = null; 

  const dom = document.createElement('div');
  dom.className = `media media-${kind}${kind === 'drawing' ? ' drawing' : ''}`;
  dom.contentEditable = 'false';
  if (title) dom.title = title;
  const frame = document.createElement('div');
  frame.className = 'media-frame';
  const body = document.createElement('div');
  body.className = 'media-body';
  frame.append(body);
  dom.append(frame);
  // dessins et formes : une fenêtre de découpe entre le cadre et le contenu
  let content = body;
  if (kind === 'drawing' || kind === 'shape') {
    const clip = document.createElement('div');
    clip.className = 'crop-clip';
    content = document.createElement('div');
    content.className = 'crop-inner';
    clip.append(content);
    body.append(clip);
  }
  const applyCrop = () => {
    if (content === body) return;
    const c = parseCrop(node.attrs.crop);
    dom.classList.toggle('media-cropped', !!c);
    content.parentElement.style.overflow = c ? 'hidden' : 'visible';
    Object.assign(content.style, c
      ? { width: `${100 / c.w}%`, height: `${100 / c.h}%`, left: `${(-c.x / c.w) * 100}%`, top: `${(-c.y / c.h) * 100}%` }
      : { width: '100%', height: '100%', left: '0', top: '0' });
  };

  
  const maxWidth = () => {
    const root = editor.view.dom;
    const cs = getComputedStyle(root);
    const w = root.getBoundingClientRect().width / zoomOf() - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0);
    return w > 40 ? w : 100000;
  };
  // un objet ne sort jamais de la feuille : largeur utile, hauteur d'une page, et rotation comprise
  const maxHeight = () => {
    const c = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--C'));
    return Number.isFinite(c) && c > 10 ? (c * 96) / 25.4 : 100000;
  };
  const shrinkToSheet = (b) => {
    const t = (b.rot || 0) * RAD;
    const bw = Math.abs(b.w * Math.cos(t)) + Math.abs(b.h * Math.sin(t));
    const bh = Math.abs(b.w * Math.sin(t)) + Math.abs(b.h * Math.cos(t));
    const k = Math.min(1, maxWidth() / Math.max(1, bw), maxHeight() / Math.max(1, bh));
    return k < 1 ? { w: b.w * k, h: b.h * k, rot: b.rot } : { w: b.w, h: b.h, rot: b.rot };
  };
  const fit = (b) => shrinkToSheet(b);
  const current = () => fit(read(node, content));

  const handleEls = new Map();
  const paint = (b, freezeBlock = false) => {
    const w = Math.max(1, b.w);
    const h = Math.max(1, b.h);
    frame.style.width = `${w}px`;
    frame.style.height = `${h}px`;
    frame.style.transform = b.rot ? `rotate(${b.rot}deg)` : '';
    const wrapMode = node.attrs.wrap || 'inline';
    // objets flottants ou posés sur la page : le conteneur prend exactement la taille de l'objet
    dom.style.width = FLOAT_WRAPS.has(wrapMode) || ABS_WRAPS.has(wrapMode) ? `${w}px` : '';
    if (!freezeBlock) {
      
      const t = b.rot * RAD;
      dom.style.height = b.rot ? `${Math.abs(w * Math.sin(t)) + Math.abs(h * Math.cos(t))}px` : '';
    }
    for (const [d, el] of handleEls) el.style.cursor = cursorFor(d, b.rot);
  };

  
  const commit = (b) => {
    const pos = getPos();
    if (typeof pos !== 'number') return;
    const attrs = write(node, { w: Math.round(b.w), h: Math.round(b.h), rot: Math.round(b.rot * 10) / 10 });
    const tr = editor.state.tr.setNodeMarkup(pos, undefined, attrs);
    editor.view.dispatch(tr.setSelection(NodeSelection.create(tr.doc, pos)));
  };

  
  const drag = (e, onMove) => {
    if (e.button !== 0 || !editor.isEditable) return;
    e.stopPropagation();
    const el = e.currentTarget;
    try {
      el.setPointerCapture(e.pointerId);
    } catch (_) {}
    dom.classList.add('media-active');
    const move = (ev) => onMove(ev);
    const end = (ev) => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', end);
      el.removeEventListener('pointercancel', end);
      try {
        el.releasePointerCapture(ev.pointerId);
      } catch (_) {}
      dom.classList.remove('media-active');
      const out = live;
      live = null;
      if (out && ev.type === 'pointerup') commit(out);
      else paint(current());
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
  };

  
  const startResize = (e, dir) => {
    const z = zoomOf();
    const s = current();
    const t = s.rot * RAD;
    const cos = Math.cos(t);
    const sin = Math.sin(t);
    const gx = 1 + cos * cos; 
    const maxW = maxWidth();
    const corner = dir.length === 2;
    const east = dir.includes('e');
    const west = dir.includes('w');
    const north = dir.includes('n');
    const south = dir.includes('s');
    drag(e, (ev) => {
      const dx0 = (ev.clientX - e.clientX) / z;
      const dy0 = (ev.clientY - e.clientY) / z;
      const dx = (dx0 * cos + dy0 * sin) * gx; 
      const dy = -dx0 * sin + dy0 * cos;
      let w = s.w + (east ? dx : 0) - (west ? dx : 0);
      let h = s.h + (south ? dy : 0) - (north ? dy : 0);
      if (keepRatio || (corner && !ev.shiftKey)) {
        let k = corner ? (Math.abs(w / s.w - 1) >= Math.abs(h / s.h - 1) ? w / s.w : h / s.h) : east || west ? w / s.w : h / s.h;
        const kMin = Math.max(MIN / s.w, MIN / s.h);
        k = clamp(k, kMin, Math.max(kMin, maxW / s.w));
        w = s.w * k;
        h = s.h * k;
      } else {
        w = clamp(w, MIN, maxW);
        h = Math.max(MIN, h);
      }
      live = shrinkToSheet({ w, h, rot: s.rot });
      paint(live);
    });
  };

  
  const startRotate = (e) => {
    const r = frame.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const s = current();
    drag(e, (ev) => {
      let a = Math.atan2(ev.clientY - cy, ev.clientX - cx) / RAD + 90;
      a = ((((a + 180) % 360) + 360) % 360) - 180;
      if (ev.shiftKey) a = Math.round(a / 15) * 15;
      else for (const m of [-180, -90, 0, 90, 180]) if (Math.abs(a - m) < 3) a = m; 
      live = { w: s.w, h: s.h, rot: Math.round(a * 10) / 10 };
      paint(live, true); 
    });
  };

  
  const stopMouse = (ev) => {
    ev.preventDefault(); 
    ev.stopPropagation();
  };
  for (const d of handles) {
    const el = document.createElement('div');
    el.className = 'media-handle';
    el.dataset.h = d;
    el.addEventListener('pointerdown', (e) => startResize(e, d));
    el.addEventListener('mousedown', stopMouse);
    frame.append(el);
    handleEls.set(d, el);
  }
  const stem = document.createElement('div');
  stem.className = 'media-stem';
  const rotEl = document.createElement('div');
  rotEl.className = 'media-rot';
  rotEl.title = 'Pivoter (Maj : par pas de 15°)';
  rotEl.innerHTML = ROTATE_ICON;
  rotEl.addEventListener('pointerdown', startRotate);
  rotEl.addEventListener('mousedown', stopMouse);
  frame.append(stem, rotEl);

  if (onDoubleClick) {
    dom.addEventListener('dblclick', (ev) => {
      if (ev.target.closest('.media-handle, .media-rot')) return;
      const pos = getPos();
      if (typeof pos === 'number') onDoubleClick(pos);
    });
  }

  // « Devant / derrière le texte » : l'objet se déplace librement sur la page
  body.addEventListener('pointerdown', (e) => {
    if (!ABS_WRAPS.has(node.attrs.wrap) || e.button !== 0 || !editor.isEditable) return;
    if (e.target.closest('.media-handle, .media-rot')) return;
    e.preventDefault();
    e.stopPropagation();
    const pos0 = getPos();
    if (typeof pos0 !== 'number') return;
    editor.view.dispatch(editor.state.tr.setSelection(NodeSelection.create(editor.state.doc, pos0)));
    const z = zoomOf();
    const sx = e.clientX;
    const sy = e.clientY;
    const px = +node.attrs.posx || 0;
    const py = +node.attrs.posy || 0;
    let nx = px;
    let ny = py;
    const el = body;
    try { el.setPointerCapture(e.pointerId); } catch (_) {}
    dom.classList.add('media-active');
    const move = (ev) => {
      const pm = editor.view.dom;
      const fw = frame.offsetWidth || 0;
      const fh = frame.offsetHeight || 0;
      nx = Math.round(clamp(px + (ev.clientX - sx) / z, 0, Math.max(0, pm.clientWidth - fw)));
      ny = Math.round(clamp(py + (ev.clientY - sy) / z, 0, Math.max(0, pm.clientHeight - fh)));
      dom.style.left = `${nx}px`;
      dom.style.top = `${ny}px`;
    };
    const end = (ev) => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', end);
      el.removeEventListener('pointercancel', end);
      try { el.releasePointerCapture(ev.pointerId); } catch (_) {}
      dom.classList.remove('media-active');
      const p = getPos();
      if (typeof p !== 'number' || (nx === px && ny === py)) return;
      const tr = editor.state.tr.setNodeMarkup(p, undefined, { ...node.attrs, posx: nx, posy: ny });
      editor.view.dispatch(tr.setSelection(NodeSelection.create(tr.doc, p)));
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
  });
  // Ctrl + clic : ouvre le lien associé à l'objet
  dom.addEventListener('click', (ev) => {
    const href = node.attrs.href;
    if (href && (ev.ctrlKey || ev.metaKey) && !ev.target.closest('.media-handle, .media-rot')) {
      ev.preventDefault();
      if (window.seyes && window.seyes.openExternal) window.seyes.openExternal(href);
      else window.open(href, '_blank');
    }
  });

  (applyCrop(), mount(content, node));
  applyMediaExtras(dom, body, node);
  paint(current());

  return {
    dom,
    refresh: () => !live && paint(current()), 
    update(n) {
      if (n.type !== node.type) return false;
      node = n;
      mount(body, n);
      applyMediaExtras(dom, body, n);
      if (!live) paint(current());
      return true;
    },
    stopEvent: (ev) => !!(ev.target && ev.target.closest && ev.target.closest('.media-handle, .media-rot')),
    ignoreMutation: () => true,
  };
}
