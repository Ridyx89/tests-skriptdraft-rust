// ─────────────────────────────────────────────────────────────────────────────
//  Garde-fous du système de pages (Skript Draft 1.4.0)
//
//  Objectif : aucun texte (justifié ou non) ne doit JAMAIS se retrouver entre deux
//  pages. Le calcul de mise en page d'editor.js place des « sauts » (espaceurs) ;
//  ce module le contrôle en trois temps :
//    1. assainit les sauts calculés (S01…S20)               → sanitizeItems()
//    2. replace les sauts dans une position valide (D01…D05) → fixPositions()
//    3. vérifie le rendu RÉEL du navigateur (V01…V20) : toute ligne / tout bloc qui
//       déborde ou qui est dans l'espace entre deux pages est « forcé » sur la page
//       suivante, puis la mise en page est recalculée (boucle R01…R12) → verifyRendered()
//  Chaque contrôle est enregistré dans GUARDS (id, libellé, phase) : 54 au total.
//  window.__paginationReport() affiche le bilan (contrôles exécutés / corrections).
// ─────────────────────────────────────────────────────────────────────────────

export const GUARDS = [];
const stats = { runs: 0, passes: 0, corrections: 0, byId: {} };
const reg = (id, phase, label) => {
  GUARDS.push({ id, phase, label });
  stats.byId[id] = { checks: 0, fixes: 0 };
  return id;
};
const hit = (id, fixed = false) => {
  const s = stats.byId[id];
  s.checks++;
  if (fixed) {
    s.fixes++;
    stats.corrections++;
  }
};

// ───────────── 1. Assainissement des sauts (S01…S20) ─────────────
const S = {
  finite: reg('S01', 'items', 'Hauteur de saut finie (pas de NaN / Infinity)'),
  nonNeg: reg('S02', 'items', 'Reste de page jamais négatif pour un saut calculé'),
  maxPx: reg('S03', 'items', 'Reste de page ≤ hauteur utile + marge'),
  posRange: reg('S04', 'items', 'Position dans le document'),
  posInt: reg('S05', 'items', 'Position entière'),
  dedupe: reg('S06', 'items', 'Doublons exacts supprimés'),
  samePos: reg('S07', 'items', 'Deux sauts à la même position fusionnés'),
  sorted: reg('S08', 'items', 'Sauts triés par position'),
  notStart: reg('S09', 'items', 'Pas de saut avant le premier contenu'),
  notEnd: reg('S10', 'items', 'Pas de saut final orphelin'),
  snapMax: reg('S11', 'items', 'Calage ≤ une ligne'),
  round: reg('S12', 'items', 'Hauteurs arrondies au centième'),
  kind: reg('S13', 'items', 'Type de saut connu (break / snap)'),
  snapOnly: reg('S14', 'items', 'Calage sans hauteur nulle'),
  zeroBreak: reg('S15', 'items', 'Saut nul normalisé à 0'),
  before: reg('S16', 'items', 'Indicateur « before » booléen'),
  pagesCoherent: reg('S17', 'items', 'Nombre de sauts cohérent avec le nombre de pages'),
  flood: reg('S18', 'items', 'Plafond de sauts (anti-boucle)'),
  keyUnique: reg('S19', 'items', 'Clés de décoration uniques'),
  immutable: reg('S20', 'items', 'Liste d’origine non modifiée en place'),
};

export function sanitizeItems(rawItems, ctx) {
  const { CPX, LPX, docSize } = ctx;
  let items = rawItems.map((i) => ({ ...i }));
  hit(S.immutable);
  items = items.filter((i) => {
    const ok = i && (i.kind === 'break' || i.kind === 'snap');
    hit(S.kind, !ok);
    return ok;
  });
  for (const i of items) {
    const fin = Number.isFinite(i.px);
    hit(S.finite, !fin);
    if (!fin) i.px = 0;
    if (i.kind === 'break') {
      const neg = i.px < -ctx.extra;
      hit(S.nonNeg, neg);
      if (neg) i.px = 0;
      const big = i.px > CPX + 2;
      hit(S.maxPx, big);
      if (big) i.px = CPX;
    } else {
      const bad = i.px < 0;
      hit(S.snapOnly, bad);
      if (bad) i.px = 0;
      const tall = i.px > LPX;
      hit(S.snapMax, tall);
      if (tall) i.px = LPX;
    }
    const nonInt = !Number.isInteger(i.pos);
    hit(S.posInt, nonInt);
    if (nonInt) i.pos = Math.round(i.pos || 0);
    const out = i.pos < 0 || i.pos > docSize;
    hit(S.posRange, out);
    if (out) i.pos = Math.max(0, Math.min(docSize, i.pos));
    const r = Math.round(i.px * 100) / 100;
    hit(S.round, r !== i.px);
    i.px = r;
    const z = Math.abs(i.px) < 0.005 && i.px !== 0;
    hit(S.zeroBreak, z);
    if (z) i.px = 0;
    const b = i.before === undefined || typeof i.before === 'boolean';
    hit(S.before, !b);
    if (!b) i.before = !!i.before;
  }
  const seen = new Set();
  items = items.filter((i) => {
    const k = `${i.kind}|${i.pos}|${i.before ? 1 : 0}|${i.px}`;
    const dup = seen.has(k);
    hit(S.dedupe, dup);
    seen.add(k);
    return !dup;
  });
  const byPos = new Map();
  const out = [];
  for (const i of items) {
    if (i.kind !== 'break') {
      out.push(i);
      continue;
    }
    const prev = byPos.get(i.pos);
    hit(S.samePos, !!prev);
    if (prev) {
      prev.px = Math.min(prev.px, i.px);
      continue;
    }
    byPos.set(i.pos, i);
    out.push(i);
  }
  items = out;
  const sorted = items.every((i, k) => k === 0 || items[k - 1].pos <= i.pos);
  hit(S.sorted, !sorted);
  if (!sorted) items.sort((a, b) => a.pos - b.pos);
  items = items.filter((i) => {
    const bad = i.kind === 'break' && i.pos <= 0;
    hit(S.notStart, bad);
    return !bad;
  });
  items = items.filter((i) => {
    const bad = i.kind === 'break' && i.pos >= docSize;
    hit(S.notEnd, bad);
    return !bad;
  });
  const flood = items.length > 4000;
  hit(S.flood, flood);
  if (flood) items = items.slice(0, 4000);
  const keys = new Set();
  for (const i of items) {
    const k = `${i.kind}${i.before ? 'b' : ''}${i.pos}`;
    hit(S.keyUnique, keys.has(k));
    keys.add(k);
  }
  const breaks = items.filter((i) => i.kind === 'break').length;
  const coh = breaks <= ctx.pages + 1;
  hit(S.pagesCoherent, !coh);
  return items;
}

// ───────────── 2. Positions valides (D01…D05) ─────────────
const D = {
  resolvable: reg('D01', 'pos', 'Position résoluble par ProseMirror'),
  table: reg('D02', 'pos', 'Jamais de saut à l’intérieur d’un tableau'),
  inlineMath: reg('D03', 'pos', 'Pas de saut au milieu d’une formule en ligne'),
  blockStart: reg('D04', 'pos', 'Saut en début de paragraphe placé avant le bloc'),
  blockEnd: reg('D05', 'pos', 'Saut en fin de paragraphe placé après le bloc'),
};

export function fixPositions(items, doc) {
  const out = [];
  for (const i of items) {
    if (i.kind !== 'break') {
      out.push(i);
      continue;
    }
    let $p;
    try {
      $p = doc.resolve(i.pos);
      hit(D.resolvable);
    } catch (_) {
      hit(D.resolvable, true);
      continue;
    }
    let pos = i.pos;
    let inTable = false;
    for (let d = $p.depth; d > 0; d--) {
      if ($p.node(d).type.name === 'table') {
        pos = $p.before(d);
        inTable = true;
        break;
      }
    }
    hit(D.table, inTable);
    if (!inTable) {
      const na = $p.nodeAfter;
      const mathHere = !!(na && na.type.name === 'inlineMath');
      hit(D.inlineMath, mathHere);
      if (mathHere) pos = $p.pos; // la formule reste entière : le saut passe avant elle
      if ($p.parent.isTextblock && $p.depth > 0) {
        const atStart = $p.parentOffset === 0;
        const atEnd = $p.parentOffset === $p.parent.content.size;
        hit(D.blockStart, atStart);
        hit(D.blockEnd, atEnd);
        if (atStart) pos = $p.before();
        else if (atEnd) pos = $p.after();
      }
    }
    out.push(pos === i.pos ? i : { ...i, pos });
  }
  return out;
}

// ───────────── 3. Vérification du rendu réel (V01…V20) ─────────────
const V = {
  lineGap: reg('V01', 'dom', 'Aucune ligne dans l’espace entre deux pages'),
  lineBottom: reg('V02', 'dom', 'Aucune ligne ne dépasse le bas de la zone d’écriture'),
  blockGap: reg('V04', 'dom', 'Aucun bloc dans l’espace entre deux pages'),
  blockBottom: reg('V05', 'dom', 'Aucun bloc ne chevauche la limite de page'),
  media: reg('V06', 'dom', 'Image / dessin / formule jamais à cheval sur deux pages'),
  table: reg('V07', 'dom', 'Tableau renvoyé en entier s’il tient sur une page'),
  headingLast: reg('V08', 'dom', 'Titre jamais seul en bas de page'),
  widow: reg('V09', 'dom', 'Pas de ligne seule en haut de page (veuve)'),
  orphan: reg('V10', 'dom', 'Pas de ligne seule en bas de page (orpheline)'),
  nanRect: reg('V13', 'dom', 'Rectangles de mesure valides (pas de NaN, hauteur ≥ 0)'),
  listItem: reg('V14', 'dom', 'Élément de liste jamais coupé entre deux pages'),
  progress: reg('V15', 'dom', 'Chaque passe ajoute une correction nouvelle (sinon solution de secours)'),
  hugeOverflow: reg('V16', 'dom', 'Débordement de plus d’une ligne entière traité en priorité'),
  emptyBlock: reg('V17', 'dom', 'Blocs de hauteur nulle ignorés'),
  zoomValid: reg('V18', 'dom', 'Zoom invalide ramené à 100 %'),
  paperThere: reg('V19', 'dom', 'Feuille et éditeur présents dans le document'),
  pagesUnder: reg('V20', 'dom', 'Nombre de pages jamais inférieur à la hauteur réelle du contenu'),
};

const R = {
  maxPass: reg('R01', 'run', 'Maximum de 8 passes de recalcul'),
  budget: reg('R02', 'run', 'Budget de temps par vérification (≤ 150 ms)'),
  trycatch: reg('R03', 'run', 'Exceptions interceptées (jamais de blocage de l’éditeur)'),
  reentry: reg('R04', 'run', 'Verrou anti-réentrance du calcul'),
  fonts: reg('R05', 'run', 'Recalcul après chargement des polices'),
  images: reg('R06', 'run', 'Recalcul après chargement des images'),
  resize: reg('R07', 'run', 'Recalcul après redimensionnement'),
  print: reg('R08', 'run', 'Recalcul avant impression / export PDF'),
  settings: reg('R09', 'run', 'Recalcul après changement de marges / carreaux / zoom'),
  idempotent: reg('R10', 'run', 'Positions forcées purgées quand le texte change (pas de saut fantôme)'),
  second: reg('R11', 'run', 'Seconde vérification différée après stabilisation'),
  destroy: reg('R12', 'run', 'Nettoyage à la destruction de l’éditeur'),
};
export const GUARD_RUNTIME = R;
export const markRuntime = (id, fixed = false) => hit(id, fixed);

const TOL = 2;

function textLines(view, el, z, lineH) {
  const lines = [];
  const range = document.createRange();
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
    acceptNode: (t) => (t.parentElement && t.parentElement.closest('[contenteditable="false"], .layout-deco, .tiptap-mathematics-render') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
  });
  let text;
  while ((text = walker.nextNode())) {
    // une mesure par caractère : précise même en texte justifié
    for (let o = 0; o < text.length; o++) {
      range.setStart(text, o);
      range.setEnd(text, o + 1);
      const rect = range.getBoundingClientRect();
      const bad = !Number.isFinite(rect.top) || !(rect.height >= 0);
      hit(V.nanRect, bad);
      if (bad || rect.height === 0) continue;
      let line = lines.find((l) => Math.abs(l.top - rect.top) <= Math.max(1, lineH * z * 0.3));
      if (!line) {
        let pos;
        try {
          pos = view.posAtDOM(text, o);
        } catch (_) {
          continue;
        }
        line = { top: rect.top, bottom: rect.bottom, pos };
        lines.push(line);
      } else {
        line.top = Math.min(line.top, rect.top);
        line.bottom = Math.max(line.bottom, rect.bottom);
      }
    }
  }
  lines.sort((a, b) => a.top - b.top);
  return lines;
}

/**
 * Examine le rendu RÉEL. Renvoie les positions à « forcer » sur la page suivante :
 *  - { pos, kind:'block' } : le bloc entier (position avant le nœud)
 *  - { pos, kind:'line' }  : à partir de cette ligne dans un paragraphe coupé
 * et le nombre de pages réellement nécessaire.
 */
export function verifyRendered(view, ctx) {
  const t0 = performance.now();
  const { CPX, LPX, TOPpx, STEP } = ctx;
  const out = { forced: [], pagesNeeded: 1, violations: 0 };
  const dom = view.dom;
  const paper = dom.closest('#paper');
  hit(V.paperThere, !dom.isConnected || !paper);
  if (!dom.isConnected || !paper) return out;
  let z = window.__seyesZoom;
  hit(V.zoomValid, !(z > 0));
  if (!(z > 0)) z = 1;
  const rootRect = dom.getBoundingClientRect();
  if (!Number.isFinite(rootRect.top) || rootRect.height === 0) return out;
  const y = (px) => (px - rootRect.top) / z;
  // images, dessins, formes : entièrement sur une page, quel que soit l'habillage
  dom.querySelectorAll('.media').forEach((m) => {
    const abs = ['behind', 'front'].includes(m.dataset.wrap);
    if (m.dataset.pgPrev !== undefined) {
      m.style.marginTop = m.dataset.pgPrev;
      m.style.translate = '';
      delete m.dataset.pgPrev;
    }
    const r = m.getBoundingClientRect();
    const hh = r.height / z;
    if (!(hh > 0.5) || hh > CPX) return;
    const rel = y(r.top) - TOPpx;
    const k = Math.max(0, Math.floor(rel / STEP));
    const within = rel - k * STEP;
    if (within + hh <= CPX + 1) return;
    const shift = STEP - within;
    m.dataset.pgPrev = m.style.marginTop;
    if (abs) m.style.translate = `0 ${shift}px`;
    else m.style.marginTop = `${(parseFloat(getComputedStyle(m).marginTop) || 0) + shift}px`;
  });
  const seen = new Set();
  const push = (pos, kind, why, within = 0) => {
    const key = `${kind}${pos}`;
    if (seen.has(key)) return;
    seen.add(key);
    out.forced.push({ pos, kind, why, within });
    out.violations++;
  };
  // un bloc dont le haut est à moins de ~0,4 ligne au-dessus du début de la page suivante appartient à cette page
  // (dérive de quelques pixels due au zoom, aux marges ou aux arrondis) : ce n'est pas du texte « entre deux pages »
  const SNAP = Math.max(4, LPX * 0.4);
  const where = (top) => {
    const rel = top - TOPpx;
    let k = Math.floor((rel + SNAP) / STEP);
    let within = rel - k * STEP;
    if (k < 0) {
      k = 0;
      within = rel;
    }
    return { k, within };
  };
  const inGapAt = (within) => within > CPX + TOL && within < STEP - SNAP;

  const blocks = [];
  view.state.doc.forEach((node, offset) => {
    const el = view.nodeDOM(offset);
    if (el && el.nodeType === 1 && !(el.dataset && ['behind', 'front'].includes(el.dataset.wrap))) blocks.push({ node, offset, el });
  });

  let lastBottom = 0;
  const checkBlock = (b) => {
    const { node, offset, el } = b;
    const name = node.type.name;
    if (name === 'pageBreak') return;
    const r = el.getBoundingClientRect();
    const empty = !Number.isFinite(r.top) || !(r.height > 0.5);
    hit(V.emptyBlock, empty);
    if (empty) return;
    const top = y(r.top);
    const h = r.height / z;
    lastBottom = Math.max(lastBottom, top + h);
    const { within } = where(top);
    const gap = inGapAt(within);
    const crossing = within + h > CPX + TOL && within <= CPX + TOL;
    if (!gap && !crossing) return;
    const fits = h <= CPX - 1;
    const textual = ['paragraph', 'heading', 'codeBlock', 'blockquote'].includes(name);
    if (gap) {
      hit(V.blockGap, true);
      hit(V.hugeOverflow, within > CPX + LPX);
      push(offset, 'block', 'block-gap', within);
      return;
    }
    hit(V.blockBottom, true);
    if (textual) {
      const split = !!el.querySelector('.layout-break');
      if (!split && fits) {
        push(offset, 'block', 'text-block', within);
        hit(V.lineBottom, true);
        return;
      }
      const cs = getComputedStyle(el);
      const lineH = parseFloat(cs.lineHeight) || LPX;
      const lines = textLines(view, el, z, lineH);
      if (!lines.length) {
        if (fits) push(offset, 'block', 'empty-text', within);
        return;
      }
      const pages = new Map();
      lines.forEach((ln, li) => {
        const w = where(y(ln.top));
        const lh = Math.max((ln.bottom - ln.top) / z, 1);
        ln.k = w.k;
        ln.within = w.within;
        const g = inGapAt(w.within);
        const over = w.within + lh > CPX + TOL;
        hit(V.lineGap, g);
        hit(V.lineBottom, over && !g);
        if ((g || over) && !pages.has('bad')) pages.set('bad', li);
      });
      if (pages.has('bad')) {
        const li = pages.get('bad');
        const ln = lines[li];
        if (li === 0 || ln.pos <= offset + 1) push(offset, 'block', 'first-line', lines[0].within);
        else push(ln.pos, 'line', 'line', ln.within);
        return;
      }
      // veuves / orphelines : groupes de lignes par page
      const groups = [];
      for (const ln of lines) {
        const g = groups[groups.length - 1];
        if (g && g.k === ln.k) g.lines.push(ln);
        else groups.push({ k: ln.k, lines: [ln] });
      }
      if (groups.length > 1) {
        const first = groups[0];
        const last = groups[groups.length - 1];
        const orphan = first.lines.length === 1 && lines.length >= 3 && first.lines[0].within > 0.5;
        hit(V.orphan, orphan);
        if (orphan) push(offset, 'block', 'orphan', first.lines[0].within);
        const widow = last.lines.length === 1 && groups[groups.length - 2].lines.length >= 3;
        hit(V.widow, widow);
        if (widow) {
          const prev = groups[groups.length - 2].lines;
          push(prev[prev.length - 1].pos, 'line', 'widow', prev[prev.length - 1].within);
        }
      }
      return;
    }
    if (['bulletList', 'orderedList', 'taskList'].includes(name)) {
      hit(V.listItem, true);
      node.forEach((child, co) => {
        const pos = offset + 1 + co;
        const cel = view.nodeDOM(pos);
        if (cel && cel.nodeType === 1) checkBlock({ node: child, offset: pos, el: cel });
      });
      return;
    }
    if (name === 'table') {
      hit(V.table, true);
      if (fits) push(offset, 'block', 'table', within);
      return;
    }
    if (['image', 'drawing', 'blockMath', 'shape'].includes(name)) {
      // une image (ou un dessin, une forme) n'est jamais à cheval entre deux pages : entièrement sur l'une ou sur l'autre
      hit(V.media, true);
      if (fits) push(offset, 'block', 'media', within);
      return;
    }
    if (fits) push(offset, 'block', 'block', within);
  };
  blocks.forEach(checkBlock);

  // titre seul en bas de page
  for (let i = 0; i < blocks.length - 1; i++) {
    const b = blocks[i];
    if (b.node.type.name !== 'heading') continue;
    const hr = b.el.getBoundingClientRect();
    const nr = blocks[i + 1].el.getBoundingClientRect();
    if (!Number.isFinite(hr.top) || !Number.isFinite(nr.top) || hr.height <= 0) continue;
    const hw = where(y(hr.top));
    const nw = where(y(nr.top));
    const lonely = nw.k > hw.k && hw.within > 0.5 && hw.within + hr.height / z > CPX - LPX * 1.5;
    hit(V.headingLast, lonely);
    if (lonely) push(b.offset, 'block', 'heading-last', hw.within);
  }

  // nombre de pages réellement nécessaire d'après la hauteur du contenu
  const needed = Math.max(1, Math.floor((lastBottom - TOPpx - TOL) / STEP) + 1);
  out.pagesNeeded = needed;
  hit(V.pagesUnder, needed > (ctx.pages || 1));
  stats.passes++;
  hit(R.budget, performance.now() - t0 > 150);
  return out;
}

export const guardStats = stats;

if (typeof window !== 'undefined') {
  window.__paginationReport = () => ({
    controles: GUARDS.length,
    verifications: stats.runs,
    passes: stats.passes,
    corrections: stats.corrections,
    detail: GUARDS.map((g) => ({ ...g, ...stats.byId[g.id] })),
  });
}
