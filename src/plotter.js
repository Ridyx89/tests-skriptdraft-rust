// Traceur de fonctions : analyseur d'expressions sûr (aucun eval) + rendu SVG vectoriel.
const FUNCS = {
  sin: Math.sin, cos: Math.cos, tan: Math.tan, asin: Math.asin, acos: Math.acos, atan: Math.atan,
  sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh, exp: Math.exp, ln: Math.log, log: Math.log10, log10: Math.log10,
  sqrt: Math.sqrt, abs: Math.abs, floor: Math.floor, ceil: Math.ceil, round: Math.round, sign: Math.sign, cbrt: Math.cbrt,
};
const CONSTS = { pi: Math.PI, e: Math.E };

export function compileExpr(src) {
  const s = String(src || '').toLowerCase().replace(/π/g, 'pi').replace(/×/g, '*').replace(/−/g, '-').replace(/,/g, '.').replace(/\s+/g, '');
  if (!s) throw new Error('vide');
  const toks = [];
  const re = /(\d+\.?\d*|\.\d+)|([a-z]+\d*)|([+\-*/^()|])/gy;
  let m;
  let last = 0;
  while ((m = re.exec(s))) {
    if (m.index !== last) throw new Error('caractère inattendu');
    last = re.lastIndex;
    if (m[1] !== undefined) toks.push({ t: 'n', v: parseFloat(m[1]) });
    else if (m[2] !== undefined) toks.push({ t: 'id', v: m[2] });
    else toks.push({ t: 'op', v: m[3] });
  }
  if (last !== s.length) throw new Error('caractère inattendu');
  let i = 0;
  const peek = () => toks[i];
  const eat = (v) => (peek() && peek().t === 'op' && peek().v === v ? (i++, true) : false);
  // grammaire : expr → term (+|- term)* ; term → unary ((*|/|implicite) unary)* ; unary → -unary | pow ; pow → atom (^ unary)?
  const expr = () => {
    let l = term();
    for (;;) {
      if (eat('+')) { const a = l, b = term(); l = (x) => a(x) + b(x); }
      else if (eat('-')) { const a = l, b = term(); l = (x) => a(x) - b(x); }
      else return l;
    }
  };
  const startsAtom = () => { const p = peek(); return p && (p.t === 'n' || p.t === 'id' || (p.t === 'op' && p.v === '(')); };
  const term = () => {
    let l = unary();
    for (;;) {
      if (eat('*')) { const a = l, b = unary(); l = (x) => a(x) * b(x); }
      else if (eat('/')) { const a = l, b = unary(); l = (x) => a(x) / b(x); }
      else if (startsAtom()) { const a = l, b = unary(); l = (x) => a(x) * b(x); } // 2x, 3sin(x), (x+1)(x-1)
      else return l;
    }
  };
  const unary = () => {
    if (eat('-')) { const a = unary(); return (x) => -a(x); }
    if (eat('+')) return unary();
    return pow();
  };
  const pow = () => {
    const base = atom();
    if (eat('^')) { const e = unary(); return (x) => Math.pow(base(x), e(x)); }
    return base;
  };
  const atom = () => {
    const p = toks[i++];
    if (!p) throw new Error('expression incomplète');
    if (p.t === 'n') return () => p.v;
    if (p.t === 'op' && p.v === '(') { const e = expr(); if (!eat(')')) throw new Error('parenthèse manquante'); return e; }
    if (p.t === 'op' && p.v === '|') { const e = expr(); if (!eat('|')) throw new Error('barre manquante'); return (x) => Math.abs(e(x)); }
    if (p.t === 'id') {
      if (p.v === 'x') return (x) => x;
      if (p.v in CONSTS) return () => CONSTS[p.v];
      // ex. « x2 » n'est pas géré ; « sinx » → sin(x)
      let name = p.v;
      let rest = '';
      if (!(name in FUNCS)) {
        const f = Object.keys(FUNCS).sort((a, b) => b.length - a.length).find((k) => name.startsWith(k));
        if (f) { rest = name.slice(f.length); name = f; } else throw new Error(`« ${p.v} » inconnu`);
      }
      let arg;
      if (rest === 'x') arg = (x) => x;
      else if (rest) throw new Error(`« ${p.v} » inconnu`);
      else if (peek() && peek().t === 'op' && peek().v === '(') { i++; arg = expr(); if (!eat(')')) throw new Error('parenthèse manquante'); }
      else arg = pow();
      const f = FUNCS[name];
      return (x) => f(arg(x));
    }
    throw new Error('expression invalide');
  };
  const fn = expr();
  if (i < toks.length) throw new Error('expression invalide');
  return fn;
}

export const PLOT_COLORS = ['#1a4fd6', '#e5484d', '#30a46c', '#f76b15'];
export const DEFAULT_PLOT = { exprs: ['x^2 - 3*x + 2', '', '', ''], xmin: -5, xmax: 5, ymin: -5, ymax: 8, step: 1, grid: true };

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const num = (n) => +n.toFixed(1);
const fmt = (v) => (Math.abs(v) < 1e-9 ? '0' : String(+v.toFixed(4)).replace('.', ','));

/** Échantillonne f sur [xmin,xmax] et renvoie des segments (pas de liaison à travers une asymptote). */
export function sampleCurve(f, cfg, W, H) {
  const { xmin, xmax, ymin, ymax } = cfg;
  const N = Math.max(200, Math.round(W * 2));
  const ySpan = ymax - ymin;
  const segs = [];
  let cur = [];
  let prev = null;
  const flush = () => { if (cur.length > 1) segs.push(cur); cur = []; };
  for (let k = 0; k <= N; k++) {
    const x = xmin + ((xmax - xmin) * k) / N;
    let y;
    try { y = f(x); } catch (_) { y = NaN; }
    if (!Number.isFinite(y)) { flush(); prev = null; continue; }
    if (prev) {
      const dy = Math.abs(y - prev.y);
      const crossesSign = (y > ymax * 2 && prev.y < ymin * 2) || (y < ymin * 2 && prev.y > ymax * 2);
      // saut brutal : asymptote ou discontinuité (1/x, tan x)
      if (dy > ySpan * 3 || crossesSign || (Math.sign(y) !== Math.sign(prev.y) && dy > ySpan * 1.5)) { flush(); }
    }
    cur.push([x, y]);
    prev = { x, y };
  }
  flush();
  return segs;
}

/** Coupe une courbe aux bords haut et bas du repère. Un simple masque ne suffit pas : les points cachés
 *  comptaient encore dans la taille du dessin et laissaient un grand vide au-dessus de la courbe. */
export function clipToRange(seg, ymin, ymax) {
  const out = [];
  let cur = [];
  const flush = () => { if (cur.length > 1) out.push(cur); cur = []; };
  for (let i = 1; i < seg.length; i++) {
    const [x1, y1] = seg[i - 1];
    const [x2, y2] = seg[i];
    let t0 = 0;
    let t1 = 1;
    if (y1 === y2) {
      if (y1 < ymin || y1 > ymax) { flush(); continue; }
    } else {
      const a = (ymin - y1) / (y2 - y1);
      const b = (ymax - y1) / (y2 - y1);
      t0 = Math.max(0, Math.min(a, b));
      t1 = Math.min(1, Math.max(a, b));
      if (t0 > t1) { flush(); continue; }
    }
    const at = (t) => [x1 + (x2 - x1) * t, y1 + (y2 - y1) * t];
    if (t0 > 0 || !cur.length) { flush(); cur.push(at(t0)); }
    cur.push(at(t1));
    if (t1 < 1) flush();
  }
  flush();
  return out;
}

export function plotMarkup(s) {
  const cfg = { ...DEFAULT_PLOT, ...(s.cfg || {}) };
  const x0 = Math.min(s.x1, s.x2), y0 = Math.min(s.y1, s.y2);
  const w = Math.max(80, Math.abs(s.x2 - s.x1)), h = Math.max(60, Math.abs(s.y2 - s.y1));
  const padL = 30, padR = 14, padT = 12, padB = 22;
  const pw = w - padL - padR, ph = h - padT - padB;
  let { xmin, xmax, ymin, ymax } = cfg;
  if (!(xmax > xmin)) xmax = xmin + 1;
  if (!(ymax > ymin)) ymax = ymin + 1;
  const c = { ...cfg, xmin, xmax, ymin, ymax };
  const sx = (x) => x0 + padL + ((x - xmin) / (xmax - xmin)) * pw;
  const sy = (y) => y0 + padT + ph - ((y - ymin) / (ymax - ymin)) * ph;
  const step = Math.max((xmax - xmin) / 40, +cfg.step || 1);
  const ink = s.stroke || '#1b2333';
  const id = `data-id="${s.id}"`;
  let g = `<rect x="${num(x0)}" y="${num(y0)}" width="${num(w)}" height="${num(h)}" fill="#fff" fill-opacity="0.001"/>`;
  const stepY = Math.max((ymax - ymin) / 40, +cfg.step || 1);
  const ticks = (a, b, st) => { const out = []; for (let v = Math.ceil(a / st - 1e-9) * st, n = 0; v <= b + 1e-9 && n < 200; v += st, n++) out.push(+v.toFixed(6)); return out; };
  const tx = ticks(xmin, xmax, step), ty = ticks(ymin, ymax, stepY);
  if (cfg.grid) {
    for (const v of tx) g += `<line x1="${num(sx(v))}" y1="${num(sy(ymin))}" x2="${num(sx(v))}" y2="${num(sy(ymax))}" stroke="#c9d1e6" stroke-width="0.6"/>`;
    for (const v of ty) g += `<line x1="${num(sx(xmin))}" y1="${num(sy(v))}" x2="${num(sx(xmax))}" y2="${num(sy(v))}" stroke="#c9d1e6" stroke-width="0.6"/>`;
  }
  const ax = Math.min(Math.max(0, ymin), ymax), ay = Math.min(Math.max(0, xmin), xmax);
  g += `<line x1="${num(sx(xmin))}" y1="${num(sy(ax))}" x2="${num(sx(xmax) + 6)}" y2="${num(sy(ax))}" stroke="${ink}" stroke-width="1.4"/>`;
  g += `<line x1="${num(sx(ay))}" y1="${num(sy(ymin))}" x2="${num(sx(ay))}" y2="${num(sy(ymax) - 6)}" stroke="${ink}" stroke-width="1.4"/>`;
  g += `<polygon points="${num(sx(xmax) + 8)},${num(sy(ax))} ${num(sx(xmax) + 1)},${num(sy(ax) - 3)} ${num(sx(xmax) + 1)},${num(sy(ax) + 3)}" fill="${ink}"/>`;
  g += `<polygon points="${num(sx(ay))},${num(sy(ymax) - 8)} ${num(sx(ay) - 3)},${num(sy(ymax) - 1)} ${num(sx(ay) + 3)},${num(sy(ymax) - 1)}" fill="${ink}"/>`;
  for (const v of tx) {
    g += `<line x1="${num(sx(v))}" y1="${num(sy(ax) - 3)}" x2="${num(sx(v))}" y2="${num(sy(ax) + 3)}" stroke="${ink}" stroke-width="1"/>`;
    if (Math.abs(v) > 1e-9 || ay !== 0) g += `<text x="${num(sx(v))}" y="${num(Math.min(sy(ax) + 15, y0 + h - 4))}" font-size="10" text-anchor="middle" fill="${ink}" font-family="Inter, Segoe UI, sans-serif">${esc(fmt(v))}</text>`;
  }
  for (const v of ty) {
    g += `<line x1="${num(sx(ay) - 3)}" y1="${num(sy(v))}" x2="${num(sx(ay) + 3)}" y2="${num(sy(v))}" stroke="${ink}" stroke-width="1"/>`;
    if (Math.abs(v) > 1e-9) g += `<text x="${num(Math.max(sx(ay) - 6, x0 + padL - 4))}" y="${num(sy(v) + 3.5)}" font-size="10" text-anchor="end" fill="${ink}" font-family="Inter, Segoe UI, sans-serif">${esc(fmt(v))}</text>`;
  }
  g += `<text x="${num(sx(ay) - 5)}" y="${num(sy(ax) + 13)}" font-size="10" text-anchor="end" fill="${ink}" font-family="Inter, sans-serif">O</text>`;
  const clipId = `pc${s.id}`;
  g += `<clipPath id="${clipId}"><rect x="${num(sx(xmin))}" y="${num(sy(ymax))}" width="${num(pw)}" height="${num(ph)}"/></clipPath><g clip-path="url(#${clipId})">`;
  (cfg.exprs || []).slice(0, 4).forEach((ex, idx) => {
    if (!String(ex || '').trim()) return;
    let f;
    try { f = compileExpr(ex); } catch (_) { return; }
    const col = (cfg.colors && cfg.colors[idx]) || PLOT_COLORS[idx % 4];
    for (const seg of sampleCurve(f, c, pw, ph).flatMap((part) => clipToRange(part, ymin, ymax))) {
      const d = seg.map((p, k) => `${k ? 'L' : 'M'}${num(sx(p[0]))} ${num(sy(p[1]))}`).join(' ');
      g += `<path d="${d}" fill="none" stroke="${col}" stroke-width="${Math.max(1.6, (s.sw || 3) * 0.7)}" stroke-linejoin="round" stroke-linecap="round"/>`;
    }
  });
  g += '</g>';
  return `<g ${id}>${g}</g>`;
}
