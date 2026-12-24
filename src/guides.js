// Règle, équerre et compas virtuels : des aides à l'écran, jamais enregistrées dans le dessin.
const NS = 'http://www.w3.org/2000/svg';
const RULER = 360;
const LEG_U = 220;
const LEG_V = 160;

export function createGuides(redraw) {
  const state = { ruler: null, square: null, compass: false };
  let drag = null;
  let centre = null;

  const local = (g, x, y) => {
    const c = Math.cos(g.a), s = Math.sin(g.a);
    return [(x - g.x) * c + (y - g.y) * s, -(x - g.x) * s + (y - g.y) * c];
  };
  const world = (g, u, v) => [g.x + u * Math.cos(g.a) - v * Math.sin(g.a), g.y + u * Math.sin(g.a) + v * Math.cos(g.a)];

  /** Colle un point du crayon au bord d'un instrument proche (moins de 14 px). */
  function snap(x, y) {
    for (const [kind, g] of [['ruler', state.ruler], ['square', state.square]]) {
      if (!g) continue;
      const [u, v] = local(g, x, y);
      if (Math.abs(v) < 14 && u >= 0 && u <= (kind === 'ruler' ? RULER : LEG_U)) return world(g, u, 0);
      if (kind === 'square' && Math.abs(u) < 14 && v >= 0 && v <= LEG_V) return world(g, 0, v);
    }
    return [x, y];
  }

  function add(stage, tag, attrs) {
    const el = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    stage.append(el);
  }

  return {
    toggle(kind) {
      if (kind === 'compass') state.compass = !state.compass;
      else state[kind] = state[kind] ? null : { x: 60, y: kind === 'ruler' ? 150 : 60, a: 0 };
      redraw();
    },
    draw(stage) {
      for (const [kind, g] of [['ruler', state.ruler], ['square', state.square]]) {
        if (!g) continue;
        const shape = kind === 'ruler' ? [[0, 0], [RULER, 0], [RULER, 34], [0, 34]] : [[0, 0], [LEG_U, 0], [0, LEG_V]];
        add(stage, 'polygon', { points: shape.map(([u, v]) => world(g, u, v).join(',')).join(' '), fill: 'rgba(124,58,237,.14)', stroke: '#7c3aed', 'data-guide': kind, style: 'cursor:move' });
        const [hx, hy] = world(g, kind === 'ruler' ? RULER - 17 : LEG_U - 40, kind === 'ruler' ? 17 : 12);
        add(stage, 'circle', { cx: hx, cy: hy, r: 9, fill: '#7c3aed', 'data-guide': kind, 'data-turn': '1', style: 'cursor:grab' });
      }
    },
    /** Renvoie true si le geste concerne un instrument. */
    down(e, x, y) {
      const kind = e.target.getAttribute?.('data-guide');
      if (!kind) return false;
      const g = state[kind];
      drag = { g, turn: e.target.hasAttribute('data-turn'), dx: x - g.x, dy: y - g.y, from: Math.atan2(y - g.y, x - g.x) - g.a };
      return true;
    },
    move(x, y) {
      if (!drag) return false;
      const { g } = drag;
      if (drag.turn) g.a = Math.atan2(y - g.y, x - g.x) - drag.from;
      else [g.x, g.y] = [x - drag.dx, y - drag.dy];
      redraw();
      return true;
    },
    up() { drag = null; centre = null; },
    snap,
    get compass() { return state.compass; },
    /** Compas : on pointe le centre, puis on écarte jusqu'au rayon voulu. */
    start(x, y) { centre = [x, y]; },
    circle(x, y) {
      if (!centre) return null;
      const r = Math.hypot(x - centre[0], y - centre[1]);
      return Array.from({ length: 73 }, (_, i) => [centre[0] + r * Math.cos((i * Math.PI) / 36), centre[1] + r * Math.sin((i * Math.PI) / 36)]);
    },
  };
}
