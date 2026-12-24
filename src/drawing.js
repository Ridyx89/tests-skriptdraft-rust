import { penSvg, simplify } from './stroke.js';
import { createGuides } from './guides.js';
import { h, openModal, promptModal } from './modal.js';
import { icon } from './toolbar.js';
import { sanitizeSvg } from './drawing-core.js';
import { TEXT_COLORS } from './fonts.js';
import { colorField } from './colorpicker.js';
import { plotMarkup, compileExpr, DEFAULT_PLOT, PLOT_COLORS } from './plotter.js';

export const SHAPE_TOOLS = [
  ['select', 'MousePointer2', 'Sélectionner / déplacer'],
  ['pen', 'Pencil', 'Crayon'],
  ['line', 'Minus', 'Trait'],
  ['arrow', 'MoveUpRight', 'Flèche'],
  ['rect', 'Square', 'Rectangle'],
  ['round', 'RectangleHorizontal', 'Rectangle arrondi'],
  ['ellipse', 'Circle', 'Ellipse / cercle'],
  ['tri', 'Triangle', 'Triangle'],
  ['rtri', 'TriangleRight', 'Triangle rectangle'],
  ['diamond', 'Diamond', 'Losange'],
  ['pent', 'Pentagon', 'Pentagone'],
  ['hex', 'Hexagon', 'Hexagone'],
  ['star', 'Star', 'Étoile'],
  ['axes', 'Axis3d', 'Repère (axes)'],
  ['func', 'SquareFunction', 'Courbes et fonctions f(x)'],
  ['text', 'Type', 'Texte'],
  ['eraser', 'Eraser', 'Gomme'],
];
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const num = (n) => +n.toFixed(1);

function poly(pts) {
  return pts.map((p) => `${num(p[0])},${num(p[1])}`).join(' ');
}
function arrowHead(x1, y1, x2, y2, sw) {
  const a = Math.atan2(y2 - y1, x2 - x1);
  const L = 5 + sw * 3;
  const sp = 0.45;
  return [[x2, y2], [x2 - L * Math.cos(a - sp), y2 - L * Math.sin(a - sp)], [x2 - L * Math.cos(a + sp), y2 - L * Math.sin(a + sp)]];
}

export function shapeMarkup(s) {
  const dash = s.dash === 'dashed' ? `${s.sw * 3},${s.sw * 2.2}` : s.dash === 'dotted' ? `${s.sw * 0.1},${s.sw * 2.2}` : '';
  const st = `stroke="${s.stroke}" stroke-width="${s.sw}" stroke-linecap="round" stroke-linejoin="round"${dash ? ` stroke-dasharray="${dash}"` : ''}`;
  const fill = s.fill && s.fill !== 'none' ? s.fill : 'none';
  const x = Math.min(s.x1, s.x2), y = Math.min(s.y1, s.y2), w = Math.abs(s.x2 - s.x1), hh = Math.abs(s.y2 - s.y1);
  const cx = x + w / 2, cy = y + hh / 2;
  const id = `data-id="${s.id}"`;
  switch (s.type) {
    case 'pen':
      return penSvg(s, id, st);
    case 'line':
      return `<line ${id} x1="${num(s.x1)}" y1="${num(s.y1)}" x2="${num(s.x2)}" y2="${num(s.y2)}" ${st}/>`;
    case 'arrow': {
      const head = arrowHead(s.x1, s.y1, s.x2, s.y2, s.sw);
      // la tige s'arrête au milieu de la base de la pointe : plus aucun bout de trait au-delà de la flèche
      const ang = Math.atan2(s.y2 - s.y1, s.x2 - s.x1);
      const back = Math.min(Math.hypot(s.x2 - s.x1, s.y2 - s.y1), (5 + s.sw * 3) * Math.cos(0.45) - 0.4);
      const ex = s.x2 - back * Math.cos(ang);
      const ey = s.y2 - back * Math.sin(ang);
      return `<g ${id}><line x1="${num(s.x1)}" y1="${num(s.y1)}" x2="${num(ex)}" y2="${num(ey)}" ${st}/><polygon points="${poly(head)}" fill="${s.stroke}" stroke="${s.stroke}" stroke-width="1" stroke-linejoin="round"/></g>`;
    }
    case 'rect':
      return `<rect ${id} x="${num(x)}" y="${num(y)}" width="${num(w)}" height="${num(hh)}" fill="${fill}" ${st}/>`;
    case 'round':
      return `<rect ${id} x="${num(x)}" y="${num(y)}" width="${num(w)}" height="${num(hh)}" rx="${num(Math.min(w, hh) * 0.2)}" fill="${fill}" ${st}/>`;
    case 'ellipse':
      return `<ellipse ${id} cx="${num(cx)}" cy="${num(cy)}" rx="${num(w / 2)}" ry="${num(hh / 2)}" fill="${fill}" ${st}/>`;
    case 'tri':
      return `<polygon ${id} points="${poly([[cx, y], [x + w, y + hh], [x, y + hh]])}" fill="${fill}" ${st}/>`;
    case 'rtri':
      return `<polygon ${id} points="${poly([[x, y], [x + w, y + hh], [x, y + hh]])}" fill="${fill}" ${st}/>`;
    case 'diamond':
      return `<polygon ${id} points="${poly([[cx, y], [x + w, cy], [cx, y + hh], [x, cy]])}" fill="${fill}" ${st}/>`;
    case 'pent':
    case 'hex':
    case 'star': {
      const n = s.type === 'pent' ? 5 : s.type === 'hex' ? 6 : 10;
      const pts = [];
      for (let i = 0; i < n; i++) {
        const r = s.type === 'star' ? (i % 2 ? 0.42 : 1) : 1;
        const a = -Math.PI / 2 + (i * 2 * Math.PI) / n;
        pts.push([cx + (w / 2) * r * Math.cos(a), cy + (hh / 2) * r * Math.sin(a)]);
      }
      return `<polygon ${id} points="${poly(pts)}" fill="${fill}" ${st}/>`;
    }
    case 'axes': {
      const ax = arrowHead(x, cy, x + w, cy, s.sw);
      const ay = arrowHead(cx, y + hh, cx, y, s.sw);
      return `<g ${id}><line x1="${num(x)}" y1="${num(cy)}" x2="${num(x + w)}" y2="${num(cy)}" ${st}/><line x1="${num(cx)}" y1="${num(y + hh)}" x2="${num(cx)}" y2="${num(y)}" ${st}/><polygon points="${poly(ax)}" fill="${s.stroke}"/><polygon points="${poly(ay)}" fill="${s.stroke}"/></g>`;
    }
    case 'func':
      return plotMarkup(s);
    case 'text':
      return `<text ${id} x="${num(s.x1)}" y="${num(s.y1)}" font-family="Inter, Segoe UI, sans-serif" font-size="${s.size || 18}" fill="${s.stroke}" font-weight="600">${esc(s.text || '')}</text>`;
  }
  return '';
}

/** Boîte englobante réelle du dessin (traits compris), mesurée sur un SVG hors écran. */
function contentBox(shapes) {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('width', '4000');
  svg.setAttribute('height', '4000');
  svg.style.cssText = 'position:fixed;left:-9999px;top:0;visibility:hidden;pointer-events:none';
  svg.innerHTML = `<g>${shapes.map(shapeMarkup).join('')}</g>`;
  document.body.append(svg);
  let b = null;
  try {
    const bb = svg.firstChild.getBBox();
    if (Number.isFinite(bb.x) && bb.width > 0 && bb.height > 0) b = { x: bb.x, y: bb.y, w: bb.width, h: bb.height };
  } catch (_) {}
  svg.remove();
  return b;
}

const SHIFT_KEYS = [['x1', 'x2', 'x'], ['y1', 'y2', 'y']];
function shiftShapes(shapes, dx, dy) {
  return shapes.map((s) => {
    const c = { ...s };
    for (const k of SHIFT_KEYS[0]) if (typeof c[k] === 'number') c[k] -= dx;
    for (const k of SHIFT_KEYS[1]) if (typeof c[k] === 'number') c[k] -= dy;
    if (Array.isArray(c.pts)) c.pts = c.pts.map((p) => [p[0] - dx, p[1] - dy]);
    return c;
  });
}

/**
 * Construit le SVG final. Le dessin est recadré sur ce qui est réellement tracé (marge de 4 px) :
 * il ne prend plus de place que ce qu'il contient. Renvoie aussi les dimensions utiles.
 */
export function buildSvg(shapes, W, H, { crop = true } = {}) {
  let list = shapes;
  let w = W;
  let h = H;
  if (crop && shapes.length) {
    const b = contentBox(shapes);
    if (b) {
      const pad = 4;
      const x0 = Math.max(0, Math.floor(b.x - pad));
      const y0 = Math.max(0, Math.floor(b.y - pad));
      const x1 = Math.min(Math.max(W, b.x + b.w + pad), Math.ceil(b.x + b.w + pad));
      const y1 = Math.min(Math.max(H, b.y + b.h + pad), Math.ceil(b.y + b.h + pad));
      w = Math.max(24, x1 - x0);
      h = Math.max(24, y1 - y0);
      list = shiftShapes(shapes, x0, y0);
    }
  }
  const model = esc(JSON.stringify(list));
  return { svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" data-shapes="${model}">${list.map(shapeMarkup).join('')}</svg>`, w, h };
}

function readModel(svgText) {
  try {
    const clean = sanitizeSvg(svgText);
    const m = new DOMParser().parseFromString(clean, 'image/svg+xml').documentElement.getAttribute('data-shapes');
    const arr = m ? JSON.parse(m) : [];
    return Array.isArray(arr) ? arr : [];
  } catch (_) {
    return [];
  }
}

function move(s, dx, dy) {
  for (const k of ['x1', 'x2']) if (k in s) s[k] += dx;
  for (const k of ['y1', 'y2']) if (k in s) s[k] += dy;
  if (s.pts) s.pts = s.pts.map((p) => [p[0] + dx, p[1] + dy]);
}

/** Fenêtre de configuration du traceur : jusqu'à 4 expressions, domaine, intervalle, graduation, quadrillage. */
function configurePlot(initial) {
  return new Promise((resolve) => {
    const c = { ...DEFAULT_PLOT, ...(initial || {}) };
    const exprs = [...(c.exprs || []), '', '', '', ''].slice(0, 4);
    const rows = exprs.map((v, i) => {
      const inp = h('input', { class: 'input', type: 'text', value: v, placeholder: ['x^2 - 3*x + 2', 'sin(x)', 'exp(-x)', '1/x'][i], spellcheck: 'false' });
      const msg = h('span', { class: 'plot-msg' });
      const check = () => {
        if (!inp.value.trim()) { msg.textContent = ''; return; }
        try { compileExpr(inp.value); msg.textContent = '✓'; msg.className = 'plot-msg ok'; } catch (e) { msg.textContent = e.message; msg.className = 'plot-msg bad'; }
      };
      inp.addEventListener('input', check);
      check();
      const dot = h('span', { class: 'plot-dot' });
      dot.style.background = PLOT_COLORS[i];
      return { inp, el: h('div', { class: 'plot-row' }, dot, h('span', { class: 'plot-fx' }, `f${i + 1}(x) =`), inp, msg) };
    });
    const numIn = (v) => h('input', { class: 'input plot-num', type: 'number', value: String(v), step: 'any' });
    const xmin = numIn(c.xmin), xmax = numIn(c.xmax), ymin = numIn(c.ymin), ymax = numIn(c.ymax), step = numIn(c.step);
    const grid = h('input', { type: 'checkbox' });
    grid.checked = !!c.grid;
    const body = h('div', { class: 'plot-form' },
      h('p', { class: 'modal-text' }, 'Opérateurs : + − * / ^   Fonctions : sin cos tan exp ln log sqrt abs…   Constantes : pi, e'),
      ...rows.map((r) => r.el),
      h('div', { class: 'plot-grid' },
        h('label', {}, 'x min', xmin), h('label', {}, 'x max', xmax), h('label', {}, 'y min', ymin), h('label', {}, 'y max', ymax), h('label', {}, 'Pas de graduation', step)),
      h('label', { class: 'chk' }, grid, h('span', {}, 'Quadrillage secondaire')));
    openModal({
      title: 'Courbes et fonctions f(x)',
      body,
      onClose: (v) => resolve(v || null),
      actions: [
        { label: 'Annuler', run: (close) => close(null) },
        {
          label: 'Tracer', primary: true,
          run: (close) => {
            const list = rows.map((r) => r.inp.value.trim());
            if (!list.some(Boolean)) return;
            for (const e of list.filter(Boolean)) { try { compileExpr(e); } catch (_) { return; } }
            const n = (el, d) => (Number.isFinite(parseFloat(el.value)) ? parseFloat(el.value) : d);
            let a = n(xmin, -5), b = n(xmax, 5), lo = n(ymin, -5), hi = n(ymax, 5);
            if (b <= a) b = a + 1;
            if (hi <= lo) hi = lo + 1;
            close({ exprs: list, xmin: a, xmax: b, ymin: lo, ymax: hi, step: Math.max(1e-6, Math.abs(n(step, 1))), grid: grid.checked });
          },
        },
      ],
    });
  });
}

export function openDrawing({ svg = '', w = 640, h: startH = 320, tool = 'pen', linePx = 30, editing = false } = {}) {
  return new Promise((resolve) => {
    let shapes = readModel(svg);
    let W = w;
    let H = startH;
    let curTool = tool;
    let selected = null;
    let cur = null;
    let drag = null;
    let uid = 1 + shapes.reduce((m, s) => Math.max(m, +s.id || 0), 0);
    const opts = { stroke: '#1a4fd6', sw: 3, fill: 'none', dash: 'solid', snap: false };
    const undo = [];
    const redo = [];
    const push = () => {
      undo.push(JSON.stringify(shapes));
      if (undo.length > 80) undo.shift();
      redo.length = 0;
    };

    const NS = 'http://www.w3.org/2000/svg';
    const stage = document.createElementNS(NS, 'svg');
    stage.setAttribute('class', 'draw-stage');
    const foreign = svg && !shapes.length && sanitizeSvg(svg);
    const wrap = h('div', { class: 'draw-wrap' }, stage);
    const guides = createGuides(() => render());
    const render = () => {
      stage.setAttribute('viewBox', `0 0 ${W} ${H}`);
      stage.style.width = `${W}px`;
      stage.style.height = `${H}px`;
      const all = cur ? [...shapes, cur] : shapes;
      stage.innerHTML = (foreign ? `<g opacity=".9">${foreign.replace(/^<svg[^>]*>|<\/svg>$/g, '')}</g>` : '') + all.map(shapeMarkup).join('');
      if (selected) {
        const el = stage.querySelector(`[data-id="${selected}"]`);
        if (el) {
          const b = el.getBBox();
          const r = document.createElementNS(NS, 'rect');
          r.setAttribute('x', b.x - 4); r.setAttribute('y', b.y - 4); r.setAttribute('width', b.width + 8); r.setAttribute('height', b.height + 8);
          r.setAttribute('class', 'draw-sel');
          stage.append(r);
          const sh = shapes.find((q) => q.id === selected);
          if (sh && sh.type === 'func') {
            const hd = document.createElementNS(NS, 'rect');
            hd.setAttribute('x', b.x + b.width - 2); hd.setAttribute('y', b.y + b.height - 2); hd.setAttribute('width', 12); hd.setAttribute('height', 12); hd.setAttribute('rx', 3);
            hd.setAttribute('class', 'draw-handle');
            stage.append(hd);
          }
        }
      }
      guides.draw(stage);
    };

    const pt = (e) => {
      const r = stage.getBoundingClientRect();
      let x = ((e.clientX - r.left) / r.width) * W;
      let y = ((e.clientY - r.top) / r.height) * H;
      if (opts.snap) {
        const st = linePx / 2;
        x = Math.round(x / st) * st;
        y = Math.round(y / st) * st;
      }
      return [Math.max(0, Math.min(W, x)), Math.max(0, Math.min(H, y))];
    };
    const base = () => ({ id: uid++, stroke: opts.stroke, sw: opts.sw, fill: opts.fill, dash: opts.dash });

    stage.addEventListener('pointerdown', async (e) => {
      stage.setPointerCapture(e.pointerId);
      const [x, y] = pt(e);
      if (guides.down(e, x, y)) return;
      const target = e.target.closest ? e.target.closest('[data-id]') : null;
      const hitId = target ? +target.getAttribute('data-id') : null;
      if (curTool === 'select' && e.target.classList && e.target.classList.contains('draw-handle')) {
        push();
        drag = { resize: true, x, y };
        return;
      }
      if (curTool === 'select') {
        selected = hitId;
        if (hitId) {
          push();
          drag = { x, y };
        }
        syncOpts();
        render();
      } else if (curTool === 'eraser') {
        if (hitId) {
          push();
          shapes = shapes.filter((s) => s.id !== hitId);
          render();
        }
        drag = { erase: true };
      } else if (curTool === 'text') {
        const t = await promptModal('Texte du dessin', '', 'Ex : A, B, x, 5 cm…');
        if (t) {
          push();
          shapes.push({ ...base(), type: 'text', x1: x, y1: y, x2: x, y2: y, text: t, size: 10 + opts.sw * 2 });
          render();
        }
      } else if (curTool === 'pen') {
        const [sx, sy] = guides.snap(x, y);
        cur = { ...base(), type: 'pen', fill: 'none', pts: [[sx, sy]], x1: sx, y1: sy, x2: sx, y2: sy };
        if (guides.compass) {
          guides.start(x, y);
          cur.compass = true;
        } else if (e.pointerType === 'pen') cur.pr = [e.pressure || 0.5];
        render();
      } else {
        cur = { ...base(), type: curTool, x1: x, y1: y, x2: x, y2: y };
        if (['line', 'arrow'].includes(curTool)) cur.fill = 'none';
        render();
      }
    });
    stage.addEventListener('pointermove', (e) => {
      const [x, y] = pt(e);
      if (guides.move(x, y)) return;
      if (drag && drag.erase) {
        const el = document.elementFromPoint(e.clientX, e.clientY);
        const t = el && el.closest ? el.closest('[data-id]') : null;
        if (t && stage.contains(t)) {
          const id = +t.getAttribute('data-id');
          shapes = shapes.filter((s) => s.id !== id);
          render();
        }
      } else if (drag && drag.resize && selected) {
        const s = shapes.find((q) => q.id === selected);
        if (s) {
          const lx = Math.min(s.x1, s.x2), ty = Math.min(s.y1, s.y2);
          s.x1 = lx; s.y1 = ty;
          s.x2 = Math.max(lx + 100, x);
          s.y2 = Math.max(ty + 70, y);
          render();
        }
      } else if (drag && selected) {
        const s = shapes.find((q) => q.id === selected);
        if (s) {
          move(s, x - drag.x, y - drag.y);
          drag = { x, y };
          render();
        }
      } else if (cur) {
        if (cur.compass) {
          cur.pts = guides.circle(x, y) || cur.pts;
        } else if (cur.type === 'pen') {
          const [px, py] = guides.snap(x, y);
          const last = cur.pts[cur.pts.length - 1];
          if (Math.hypot(px - last[0], py - last[1]) > 1.5) {
            cur.pts.push([px, py]);
            cur.pr?.push(e.pressure || 0.5);
          }
        } else {
          let nx = x, ny = y;
          if (e.shiftKey) {
            if (['line', 'arrow'].includes(cur.type)) {
              const a = Math.round(Math.atan2(y - cur.y1, x - cur.x1) / (Math.PI / 4)) * (Math.PI / 4);
              const d = Math.hypot(x - cur.x1, y - cur.y1);
              nx = cur.x1 + d * Math.cos(a);
              ny = cur.y1 + d * Math.sin(a);
            } else {
              const d = Math.max(Math.abs(x - cur.x1), Math.abs(y - cur.y1));
              nx = cur.x1 + Math.sign(x - cur.x1 || 1) * d;
              ny = cur.y1 + Math.sign(y - cur.y1 || 1) * d;
            }
          }
          cur.x2 = nx;
          cur.y2 = ny;
        }
        render();
      }
    });
    stage.addEventListener('dblclick', async (e) => {
      if (curTool !== 'select') return;
      const t = e.target.closest ? e.target.closest('[data-id]') : null;
      const s = t && shapes.find((q) => q.id === +t.getAttribute('data-id'));
      if (!s || s.type !== 'func') return;
      const cfg = await configurePlot(s.cfg);
      if (cfg) { push(); s.cfg = cfg; render(); }
    });
    const end = async () => {
      drag = null;
      guides.up();
      if (cur && cur.type === 'func') {
        const f = cur;
        cur = null;
        if (Math.hypot(f.x2 - f.x1, f.y2 - f.y1) < 30) { f.x1 = 20; f.y1 = 20; f.x2 = Math.min(W - 20, 460); f.y2 = Math.min(H - 20, 300); }
        render();
        const cfg = await configurePlot(null);
        if (cfg) { f.cfg = cfg; push(); shapes.push(f); selected = f.id; }
        render();
        return;
      }
      if (cur) {
        const tiny = cur.type === 'pen' ? cur.pts.length < 2 : Math.hypot(cur.x2 - cur.x1, cur.y2 - cur.y1) < 3;
        if (!tiny) {
          if (cur.type === 'pen' && !cur.compass) {
            const kept = simplify(cur.pts);
            if (cur.pr) cur.pr = kept.map((i) => cur.pr[i]);
            cur.pts = kept.map((i) => cur.pts[i]);
          }
          push();
          shapes.push(cur);
        }
        cur = null;
        render();
      }
    };
    stage.addEventListener('pointerup', end);
    stage.addEventListener('pointercancel', end);

    const toolBtns = {};
    const toolsRow = h('div', { class: 'draw-tools' });
    for (const [id, ic, title] of SHAPE_TOOLS) {
      const b = h('button', { class: 'tb-btn', type: 'button', title }, icon(ic));
      if (!b.querySelector('svg')) b.textContent = title.slice(0, 3);
      b.addEventListener('click', () => {
        curTool = id;
        if (id !== 'select') selected = null;
        syncTools();
        render();
      });
      toolBtns[id] = b;
      toolsRow.append(b);
    }
    for (const [kind, label] of [['ruler', 'Règle'], ['square', 'Équerre'], ['compass', 'Compas']]) {
      const b = h('button', { class: 'tb-btn', type: 'button', style: 'width:auto; padding:0 8px;', title: label }, label);
      b.addEventListener('click', () => {
        guides.toggle(kind);
        b.classList.toggle('active');
        // l'équerre, la règle et le compas servent au crayon
        curTool = 'pen';
        selected = null;
        syncTools();
        render();
      });
      toolsRow.append(b);
    }
    const syncTools = () => {
      for (const [id, b] of Object.entries(toolBtns)) b.classList.toggle('active', id === curTool);
      stage.style.cursor = curTool === 'select' ? 'default' : curTool === 'text' ? 'text' : 'crosshair';
    };

    const applyToSel = (patch) => {
      Object.assign(opts, patch);
      if (selected) {
        const s = shapes.find((q) => q.id === selected);
        if (s) {
          push();
          Object.assign(s, patch);
          if (s.type === 'text' && patch.sw) s.size = 10 + patch.sw * 2;
          render();
        }
      }
    };
    const sw = h('div', { class: 'seg-group' });
    const swBtns = [1, 2, 3, 5, 8].map((n) => {
      const b = h('button', { class: 'seg', type: 'button', title: `Épaisseur ${n}` }, h('span', { class: 'sw-line', style: `height:${Math.min(n, 6)}px` }));
      b.addEventListener('click', () => {
        applyToSel({ sw: n });
        syncOpts();
      });
      sw.append(b);
      return [n, b];
    });
    const colors = h('div', { class: 'draw-colors' });
    const mkSwatch = (c, kind) => {
      const s = h('button', { class: 'swatch mini', type: 'button', title: c === 'none' ? 'Aucun' : c });
      s.style.background = c === 'none' ? 'repeating-linear-gradient(45deg,#fff 0 4px,#e33 4px 5px)' : c;
      s.addEventListener('click', () => {
        applyToSel(kind === 'stroke' ? { stroke: c } : { fill: c });
        syncOpts();
      });
      return s;
    };
    const strokeRow = h('div', { class: 'draw-row' }, h('span', { class: 'draw-lab' }, 'Trait'), ...TEXT_COLORS.slice(0, 12).map(([, c]) => mkSwatch(c, 'stroke')));
    const fillRow = h('div', { class: 'draw-row' }, h('span', { class: 'draw-lab' }, 'Fond'), mkSwatch('none', 'fill'), ...['#fff27a', '#b8f5c8', '#ffc2e2', '#bfe6ff', '#ffd7a8', '#e2d4ff', '#ffffff', '#1b2333'].map((c) => mkSwatch(c, 'fill')));
    const pick = (kind) => {
      
      const start = kind === 'stroke' && /^#[0-9a-f]{6}$/i.test(opts.stroke) ? opts.stroke : '#ffffff';
      const f = colorField(start, (c) => {
        applyToSel(kind === 'stroke' ? { stroke: c } : { fill: c });
        syncOpts();
      }, { title: 'Couleur personnalisée' });
      f.classList.add('compact');
      return f;
    };
    strokeRow.append(pick('stroke'));
    fillRow.append(pick('fill'));
    colors.append(strokeRow, fillRow);

    const dashSel = h('select', { class: 'tb-select' }, h('option', { value: 'solid' }, 'Trait plein'), h('option', { value: 'dashed' }, 'Tirets'), h('option', { value: 'dotted' }, 'Pointillés'));
    dashSel.addEventListener('change', () => applyToSel({ dash: dashSel.value }));
    const snapChk = h('input', { type: 'checkbox' });
    snapChk.addEventListener('change', () => (opts.snap = snapChk.checked));
    const wSel = h('select', { class: 'tb-select' }, ...[[640, 'Pleine largeur'], [480, 'Moyen'], [320, 'Petit']].map(([v, l]) => h('option', { value: v }, l)));
    wSel.value = String([640, 480, 320].includes(W) ? W : 640);
    if (![640, 480, 320].includes(W)) W = 640;
    wSel.addEventListener('change', () => {
      W = +wSel.value;
      render();
    });
    const hIn = h('input', { class: 'input sm narrow', type: 'number', min: '2', max: '40', value: String(Math.max(2, Math.round(H / linePx))) });
    hIn.addEventListener('input', () => {
      H = Math.round(Math.max(2, Math.min(40, +hIn.value || 2)) * linePx);
      render();
    });
    H = Math.round(Math.max(2, Math.round(H / linePx)) * linePx);

    const undoBtn = h('button', { class: 'tb-btn', type: 'button', title: 'Annuler' }, icon('Undo2'));
    const redoBtn = h('button', { class: 'tb-btn', type: 'button', title: 'Rétablir' }, icon('Redo2'));
    undoBtn.onclick = () => {
      if (!undo.length) return;
      redo.push(JSON.stringify(shapes));
      shapes = JSON.parse(undo.pop());
      selected = null;
      render();
    };
    redoBtn.onclick = () => {
      if (!redo.length) return;
      undo.push(JSON.stringify(shapes));
      shapes = JSON.parse(redo.pop());
      render();
    };
    const clearBtn = h('button', { class: 'tb-btn danger', type: 'button', title: 'Tout effacer' }, icon('Trash2'), 'Tout effacer');
    clearBtn.onclick = () => {
      push();
      shapes = [];
      selected = null;
      render();
    };

    function syncOpts() {
      const s = selected && shapes.find((q) => q.id === selected);
      const v = s || opts;
      for (const [n, b] of swBtns) b.classList.toggle('on', n === v.sw);
      dashSel.value = v.dash || 'solid';
    }

    const hint = h('div', { class: 'math-help' }, 'Maj pendant le tracé : angles de 45° / formes régulières. Supprimer : touche Suppr sur la forme sélectionnée.' + (foreign ? ' Ce dessin vient d\'ailleurs : il reste affiché mais ne peut pas être modifié.' : ''));
    const body = h(
      'div',
      { class: 'draw-dialog' },
      toolsRow,
      h('div', { class: 'draw-row wrap' }, sw, dashSel, h('label', { class: 'chk' }, snapChk, 'Grille magnétique'), h('span', { class: 'draw-lab' }, 'Largeur'), wSel, h('span', { class: 'draw-lab' }, 'Hauteur (carreaux)'), hIn, h('div', { class: 'spacer' }), undoBtn, redoBtn, clearBtn),
      colors,
      wrap,
      hint
    );
    const onKey = (e) => {
      if ((e.key === 'Delete' || e.key === 'Backspace') && selected && document.activeElement === document.body) {
        push();
        shapes = shapes.filter((s) => s.id !== selected);
        selected = null;
        render();
      }
      if (e.ctrlKey && e.key.toLowerCase() === 'z') (e.preventDefault(), undoBtn.click());
      if (e.ctrlKey && e.key.toLowerCase() === 'y') (e.preventDefault(), redoBtn.click());
    };
    document.addEventListener('keydown', onKey);

    const actions = [];
    if (editing) actions.push({ label: 'Supprimer le dessin', danger: true, left: true, run: (close) => close({ delete: true }) });
    actions.push({ label: 'Annuler', run: (close) => close(null) }, {
      label: editing ? 'Mettre à jour' : 'Insérer',
      primary: true,
      run: (close) => {
        if (!(shapes.length || foreign)) return close(null);
        if (foreign && !shapes.length) return close({ svg, w: W, h: H });
        const built = buildSvg(shapes, W, H);
        close({ svg: built.svg, w: built.w, h: built.h });
      },
    });
    openModal({ title: editing ? 'Modifier le dessin' : 'Nouveau dessin', body, wide: true, actions, onClose: (v) => (document.removeEventListener('keydown', onKey), resolve(v)) });
    syncTools();
    syncOpts();
    render();
  });
}
