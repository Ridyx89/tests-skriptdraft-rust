// Crayon : simplification Ramer-Douglas-Peucker, courbes de Bézier et pression du stylet.
const n = (v) => Math.round(v * 100) / 100;

/** Indices des points à garder. */
export function simplify(pts, tolerance = 0.8) {
  const keep = new Set([0, pts.length - 1]);
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    const [ax, ay] = pts[a];
    const dx = pts[b][0] - ax;
    const dy = pts[b][1] - ay;
    const len = dx * dx + dy * dy;
    let far = -1;
    let max = tolerance;
    for (let i = a + 1; i < b; i++) {
      const t = len ? Math.max(0, Math.min(1, ((pts[i][0] - ax) * dx + (pts[i][1] - ay) * dy) / len)) : 0;
      const d = Math.hypot(pts[i][0] - ax - t * dx, pts[i][1] - ay - t * dy);
      if (d > max) [max, far] = [d, i];
    }
    if (far > 0) {
      keep.add(far);
      stack.push([a, far], [far, b]);
    }
  }
  return [...keep].sort((x, y) => x - y);
}

/** Courbes quadratiques passant par les milieux des segments. */
function segments(pts) {
  const out = [];
  let from = pts[0];
  for (let i = 1; i < pts.length; i++) {
    const last = i === pts.length - 1;
    const to = last ? pts[i] : [(pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2];
    out.push({ from, curve: `Q${n(pts[i][0])} ${n(pts[i][1])} ${n(to[0])} ${n(to[1])}`, i });
    from = to;
  }
  return out;
}

export function penSvg(s, id, st) {
  const start = (p) => `M${n(p[0])} ${n(p[1])}`;
  const parts = segments(s.pts);
  if (!s.pr) return `<path ${id} d="${start(s.pts[0])} ${parts.map((p) => p.curve).join(' ')}" fill="none" ${st}/>`;
  // avec un stylet : une largeur par segment (0,4 à 1,6 fois l'épaisseur choisie)
  const paths = parts.map((p) => `<path d="${start(p.from)} ${p.curve}" fill="none" stroke="${s.stroke}" stroke-width="${n(s.sw * (0.4 + 1.2 * (s.pr[p.i] ?? 0.5)))}" stroke-linecap="round"/>`);
  return `<g ${id}>${paths.join('')}</g>`;
}
