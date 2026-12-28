// Formes (comme Word) : 160 formes en 7 catégories, redimensionnables avec les 8 poignées, pivotables, avec texte.
// Géométrie dans un cadre 100 × 100 étiré sur la taille réelle de l'objet (trait à épaisseur constante).
import { fullSize } from './crop-math.js';
import { Node, mergeAttributes } from '@tiptap/core';
import { createMediaView, ALL_HANDLES } from './media-resize.js';
import { h, openModal } from './modal.js';
import { colorField } from './colorpicker.js';

const PI = Math.PI;
const f2 = (n) => +n.toFixed(2);
const poly = (pts) => `M${pts.map((p) => `${f2(p[0])} ${f2(p[1])}`).join(' L')} Z`;
const fit = (pts) => {
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  return pts.map((p) => [((p[0] - x0) / (x1 - x0 || 1)) * 100, ((p[1] - y0) / (y1 - y0 || 1)) * 100]);
};
const reg = (n, rot = -90) => poly(fit(Array.from({ length: n }, (_, i) => [50 + 50 * Math.cos((rot + (360 * i) / n) * (PI / 180)), 50 + 50 * Math.sin((rot + (360 * i) / n) * (PI / 180))])));
const star = (n, k) => poly(fit(Array.from({ length: n * 2 }, (_, i) => { const r = i % 2 ? 50 * k : 50; const a = (-90 + (180 * i) / n) * (PI / 180); return [50 + r * Math.cos(a), 50 + r * Math.sin(a)]; })));
const burst = (radii) => poly(fit(radii.map((r, i) => { const a = (-90 + (360 * i) / radii.length) * (PI / 180); return [50 + 50 * r * Math.cos(a), 50 + 50 * r * Math.sin(a)]; })));
const ell = (cx, cy, rx, ry) => `M${cx - rx} ${cy} A${rx} ${ry} 0 1 0 ${cx + rx} ${cy} A${rx} ${ry} 0 1 0 ${cx - rx} ${cy} Z`;
const rr = (x, y, w, hh, r) => `M${x + r} ${y} H${x + w - r} A${r} ${r} 0 0 1 ${x + w} ${y + r} V${y + hh - r} A${r} ${r} 0 0 1 ${x + w - r} ${y + hh} H${x + r} A${r} ${r} 0 0 1 ${x} ${y + hh - r} V${y + r} A${r} ${r} 0 0 1 ${x + r} ${y} Z`;

export const SHAPE_CATS = [
  ['basic', 'Formes de base'],
  ['lines', 'Traits'],
  ['arrows', 'Flèches'],
  ['callouts', 'Bulles et légendes'],
  ['symbols', 'Symboles'],
  ['flow', 'Organigrammes'],
  ['stars', 'Étoiles et bannières'],
];

const DEFS = [];
/** parts : chaîne (rôle « m ») ou liste de [tracé, rôle]. Rôles : m remplissage+trait, e idem evenodd, l trait seul, d plus sombre, h plus clair, f remplissage seul, k encre. */
const S = (id, cat, name, parts, o = {}) => DEFS.push({ id, cat, name, parts: typeof parts === 'string' ? [[parts, 'm']] : parts, ...o });

// ───────── Formes de base (34) ─────────
S('textbox', 'basic', 'Zone de texte', 'M0 0H100V100H0Z', { text: true, size: [200, 90], fill: '#ffffff', stroke: '#1b2333', sw: 1 });
S('rect', 'basic', 'Rectangle', 'M0 0H100V100H0Z');
S('rrect', 'basic', 'Rectangle : coins arrondis', rr(0, 0, 100, 100, 18));
S('snip1', 'basic', 'Rectangle : un coin coupé', 'M0 0H78L100 22V100H0Z');
S('snip2', 'basic', 'Rectangle : deux coins coupés (haut)', 'M22 0H78L100 22V100H0V22Z');
S('snipd', 'basic', 'Rectangle : coins coupés en diagonale', 'M0 0H78L100 22V100H22L0 78Z');
S('round1', 'basic', 'Rectangle : un coin arrondi', 'M0 0H78A22 22 0 0 1 100 22V100H0Z');
S('round2', 'basic', 'Rectangle : deux coins arrondis (haut)', 'M22 0H78A22 22 0 0 1 100 22V100H0V22A22 22 0 0 1 22 0Z');
S('roundd', 'basic', 'Rectangle : coins arrondis en diagonale', 'M0 0H78A22 22 0 0 1 100 22V100H22A22 22 0 0 1 0 78Z');
S('oval', 'basic', 'Ovale', ell(50, 50, 50, 50));
S('triangle', 'basic', 'Triangle isocèle', 'M50 0L100 100H0Z');
S('rtriangle', 'basic', 'Triangle rectangle', 'M0 0L100 100H0Z');
S('parallelogram', 'basic', 'Parallélogramme', 'M25 0H100L75 100H0Z');
S('trapezoid', 'basic', 'Trapèze', 'M20 0H80L100 100H0Z');
S('diamond', 'basic', 'Losange', 'M50 0L100 50L50 100L0 50Z');
S('pentagon', 'basic', 'Pentagone régulier', reg(5));
S('hexagon', 'basic', 'Hexagone', 'M25 0H75L100 50L75 100H25L0 50Z');
S('heptagon', 'basic', 'Heptagone', reg(7));
S('octagon', 'basic', 'Octogone', 'M30 0H70L100 30V70L70 100H30L0 70V30Z');
S('decagon', 'basic', 'Décagone', reg(10));
S('dodecagon', 'basic', 'Dodécagone', reg(12));
S('pie', 'basic', 'Secteur de disque', 'M50 50L50 0A50 50 0 1 1 0 50Z');
S('chord', 'basic', 'Corde', 'M50 0A50 50 0 1 0 85.36 85.36Z');
S('teardrop', 'basic', 'Larme', 'M50 100A50 50 0 0 1 0 50A50 50 0 0 1 50 0L100 0L100 50A50 50 0 0 1 50 100Z');
S('frame', 'basic', 'Cadre', [['M0 0H100V100H0Z M14 14V86H86V14Z', 'e']], { tr: [14, 14, 14, 14] });
S('halfframe', 'basic', 'Demi-cadre', 'M0 0H100L72 28H28V72L0 100Z');
S('lshape', 'basic', 'Forme en L', 'M0 0H35V65H100V100H0Z');
S('diagstripe', 'basic', 'Diagonale rayée', 'M0 60L60 0H100L0 100Z');
S('cross', 'basic', 'Croix', 'M33 0H67V33H100V67H67V100H33V67H0V33H33Z');
S('plaque', 'basic', 'Plaque', 'M0 20A20 20 0 0 0 20 0H80A20 20 0 0 0 100 20V80A20 20 0 0 0 80 100H20A20 20 0 0 0 0 80Z');
S('can', 'basic', 'Cylindre', [['M0 12A50 12 0 0 1 100 12V88A50 12 0 0 1 0 88Z', 'm'], ['M0 12A50 12 0 0 0 100 12A50 12 0 0 0 0 12Z', 'h']]);
S('cube', 'basic', 'Cube', [['M0 25H75V100H0Z', 'm'], ['M0 25L25 0H100L75 25Z', 'h'], ['M75 25L100 0V75L75 100Z', 'd']]);
S('bevel', 'basic', 'Biseau', [['M0 0H100V100H0Z', 'm'], ['M15 15H85V85H15Z', 'm'], ['M0 0H100L85 15H15Z', 'h'], ['M0 0L15 15V85L0 100Z', 'h'], ['M0 100L15 85H85L100 100Z', 'd'], ['M100 0V100L85 85V15Z', 'd']]);
S('donut', 'basic', 'Beignet', [[`${ell(50, 50, 50, 50)} ${ell(50, 50, 25, 25)}`, 'e']], { tr: [20, 20, 20, 20] });

// ───────── Traits (19) ─────────
const L = (id, name, d, o = {}) => S(id, 'lines', name, [[d, 'l']], { open: true, size: [160, 36], sw: 2.5, stroke: '#1b2333', ...o });
L('l-line', 'Ligne', 'M0 50H100', { size: [160, 20] });
L('l-diag', 'Ligne diagonale', 'M0 100L100 0', { size: [110, 80] });
L('l-arrow', 'Flèche (trait)', 'M0 50H100', { size: [160, 20], ends: 'end', a0: [0, 50], a1: [100, 50] });
L('l-darrow', 'Double flèche (trait)', 'M0 50H100', { size: [160, 20], ends: 'both', a0: [0, 50], a1: [100, 50] });
L('l-elbow', 'Connecteur en angle', 'M0 0H50V100H100', { size: [140, 80] });
L('l-elbow-a', 'Connecteur en angle avec flèche', 'M0 0H50V100H100', { size: [140, 80], ends: 'end', a0: [0, 0], a1: [100, 100] });
L('l-elbow-d', 'Connecteur en angle à deux flèches', 'M0 0H50V100H100', { size: [140, 80], ends: 'both', a0: [0, 0], a1: [100, 100] });
L('l-curve', 'Connecteur courbe', 'M0 0C50 0 50 100 100 100', { size: [140, 80] });
L('l-curve-a', 'Connecteur courbe avec flèche', 'M0 0C50 0 50 100 100 100', { size: [140, 80], ends: 'end', a0: [0, 0], a1: [100, 100] });
L('l-curve-d', 'Connecteur courbe à deux flèches', 'M0 0C50 0 50 100 100 100', { size: [140, 80], ends: 'both', a0: [0, 0], a1: [100, 100] });
L('l-arc', 'Courbe', 'M0 100C20 0 80 0 100 100', { size: [140, 80] });
L('l-free', 'Forme libre', 'M0 70C10 10 20 10 30 60S50 100 60 40S90 0 100 40', { size: [160, 70] });
L('l-dots', 'Ligne en pointillés', 'M0 50H100', { size: [160, 20], dash: 'dotted' });
L('l-dash', 'Ligne en tirets', 'M0 50H100', { size: [160, 20], dash: 'dashed' });
L('l-wave', 'Ligne ondulée', 'M0 50C12.5 0 12.5 0 25 50S37.5 100 50 50S62.5 0 75 50S87.5 100 100 50', { size: [160, 36] });
L('l-zigzag', 'Ligne en zigzag', 'M0 100L20 0L40 100L60 0L80 100L100 0', { size: [160, 50] });
L('l-brace-l', 'Accolade ouvrante', 'M100 0C60 0 60 15 60 25V40C60 48 50 50 40 50C50 50 60 52 60 60V75C60 85 60 100 100 100', { size: [40, 120] });
L('l-brace-r', 'Accolade fermante', 'M0 0C40 0 40 15 40 25V40C40 48 50 50 60 50C50 50 40 52 40 60V75C40 85 40 100 0 100', { size: [40, 120] });
L('l-bracket', 'Crochet', 'M100 0H30V100H100', { size: [40, 120] });

// ───────── Flèches (27) ─────────
const A = (id, name, d, o = {}) => S(id, 'arrows', name, d, { size: [150, 90], ...o });
A('a-right', 'Flèche droite (pleine, épaisse)', 'M0 30H60V0L100 50L60 100V70H0Z');
A('a-left', 'Flèche gauche', 'M100 30H40V0L0 50L40 100V70H100Z');
A('a-up', 'Flèche haut', 'M30 100V40H0L50 0L100 40H70V100Z', { size: [90, 150] });
A('a-down', 'Flèche bas', 'M30 0V60H0L50 100L100 60H70V0Z', { size: [90, 150] });
A('a-lr', 'Flèche gauche-droite', 'M0 50L25 0V30H75V0L100 50L75 100V70H25V100Z');
A('a-ud', 'Flèche haut-bas', 'M50 0L100 25H70V75H100L50 100L0 75H30V25H0Z', { size: [90, 150] });
A('a-quad', 'Flèche à quatre directions', 'M50 0L70 20H55V45H80V30L100 50L80 70V55H55V80H70L50 100L30 80H45V55H20V70L0 50L20 30V45H45V20H30Z', { size: [120, 120] });
A('a-lru', 'Flèche à trois directions', 'M0 70L20 50V62H45V28H30L50 0L70 28H55V62H80V50L100 70L80 90V78H20V90Z', { size: [130, 110] });
A('a-bent', 'Flèche courbée (coudée)', 'M0 100V45Q0 20 25 20H65V0L100 30L65 60V40H30V100Z', { size: [120, 110] });
A('a-uturn', 'Flèche en demi-tour', 'M0 100V40Q0 0 40 0H55Q95 0 95 40V50H100L72 85L44 50H60V42Q60 20 45 20H40Q25 20 25 42V100Z', { size: [110, 120] });
A('a-leftup', 'Flèche gauche-haut', 'M0 70L35 45V60H60V35H45L70 0L95 35H80V80H35V95Z', { size: [120, 120] });
A('a-bentup', 'Flèche courbée vers le haut', 'M0 60H65V30H50L75 0L100 30H85V90H0Z', { size: [120, 110] });
A('a-curve-r', 'Flèche courbe à droite', 'M0 20C50 0 80 20 80 50H100L65 100L30 50H55C55 35 40 30 0 40Z', { size: [110, 130] });
A('a-curve-l', 'Flèche courbe à gauche', 'M0 20C50 0 80 20 80 50H100L65 100L30 50H55C55 35 40 30 0 40Z', { size: [110, 130], tf: 'flipX' });
A('a-curve-u', 'Flèche courbe vers le haut', 'M0 20C50 0 80 20 80 50H100L65 100L30 50H55C55 35 40 30 0 40Z', { size: [130, 110], tf: 'rotm90' });
A('a-curve-d', 'Flèche courbe vers le bas', 'M0 20C50 0 80 20 80 50H100L65 100L30 50H55C55 35 40 30 0 40Z', { size: [130, 110], tf: 'rot90' });
A('a-striped', 'Flèche rayée', 'M0 35H15V65H0Z M22 35H37V65H22Z M45 25H65V0L100 50L65 100V75H45Z');
A('a-notched', 'Flèche cannelée', 'M0 30H60V0L100 50L60 100V70H0L15 50Z');
A('a-penta', 'Flèche pentagone', 'M0 0H70L100 50L70 100H0Z');
A('a-chevron', 'Chevron', 'M0 0H65L100 50L65 100H0L35 50Z');
A('a-call-r', 'Flèche avec légende droite', 'M0 10H55V30H75V0L100 50L75 100V70H55V90H0Z');
A('a-call-l', 'Flèche avec légende gauche', 'M0 10H55V30H75V0L100 50L75 100V70H55V90H0Z', { tf: 'flipX' });
A('a-call-u', 'Flèche avec légende haut', 'M0 10H55V30H75V0L100 50L75 100V70H55V90H0Z', { size: [110, 140], tf: 'rotm90' });
A('a-call-d', 'Flèche avec légende bas', 'M0 10H55V30H75V0L100 50L75 100V70H55V90H0Z', { size: [110, 140], tf: 'rot90' });
A('a-call-lr', 'Flèche avec légende gauche-droite', 'M0 50L25 0V30H35V10H65V30H75V0L100 50L75 100V70H65V90H35V70H25V100Z', { size: [170, 90] });
A('a-thin', 'Flèche fine', 'M0 46H80V30L100 50L80 70V54H0Z', { size: [160, 60] });
A('a-circ', 'Flèche circulaire', 'M10 60A40 40 0 0 1 90 60H100L80 90L60 60H70A20 20 0 0 0 30 60Z', { size: [120, 120] });

// ───────── Bulles et légendes (17) ─────────
const C = (id, name, parts, o = {}) => S(id, 'callouts', name, parts, { size: [170, 110], tr: [8, 8, 8, 28], ...o });
C('c-rect', 'Bulle rectangulaire', 'M0 0H100V76H52L34 100L40 76H0Z');
C('c-rrect', 'Bulle rectangulaire arrondie', 'M15 0H85A15 15 0 0 1 100 15V61A15 15 0 0 1 85 76H52L34 100L40 76H15A15 15 0 0 1 0 61V15A15 15 0 0 1 15 0Z');
C('c-oval', 'Bulle ovale', 'M28 70L22 100L52 77A50 39 0 1 0 28 70Z', { tr: [14, 12, 14, 30] });
C('c-cloud', 'Bulle de pensée', [['M26 66C8 66 2 46 20 40C14 22 36 12 50 22C60 6 90 14 86 34C104 40 98 66 78 66Z', 'm'], [ell(30, 80, 6, 5), 'm'], [ell(16, 94, 3.5, 3), 'm']], { tr: [14, 14, 14, 38] });
C('c-line', 'Légende : trait', [['M20 0H100V45H20Z', 'm'], ['M20 22L0 100', 'l']], { tr: [24, 6, 4, 55] });
C('c-line-a', 'Légende : trait avec barre d’accentuation', [['M20 0H100V45H20Z', 'm'], ['M20 0V45', 'l'], ['M20 22L0 100', 'l']], { tr: [26, 6, 4, 55] });
C('c-line-n', 'Légende : trait sans bordure', [['M20 0H100V45H20Z', 'f'], ['M20 22L0 100', 'l']], { tr: [24, 6, 4, 55] });
C('c-bent', 'Légende : trait plié', [['M20 0H100V45H20Z', 'm'], ['M20 22L8 60L0 100', 'l']], { tr: [24, 6, 4, 55] });
C('c-bent-a', 'Légende : trait plié avec barre', [['M20 0H100V45H20Z', 'm'], ['M20 0V45', 'l'], ['M20 22L8 60L0 100', 'l']], { tr: [26, 6, 4, 55] });
C('c-bent-n', 'Légende : trait plié sans bordure', [['M20 0H100V45H20Z', 'f'], ['M20 22L8 60L0 100', 'l']], { tr: [24, 6, 4, 55] });
C('c-dbent', 'Légende : trait à deux plis', [['M20 0H100V45H20Z', 'm'], ['M20 22H12V66L0 100', 'l']], { tr: [24, 6, 4, 55] });
C('c-dbent-a', 'Légende : deux plis avec barre', [['M20 0H100V45H20Z', 'm'], ['M20 0V45', 'l'], ['M20 22H12V66L0 100', 'l']], { tr: [26, 6, 4, 55] });
C('c-dbent-n', 'Légende : deux plis sans bordure', [['M20 0H100V45H20Z', 'f'], ['M20 22H12V66L0 100', 'l']], { tr: [24, 6, 4, 55] });
C('c-up', 'Bulle rectangulaire (pointe en haut)', 'M0 24H36L46 0L56 24H100V100H0Z', { tr: [8, 30, 8, 8] });
C('c-right', 'Bulle arrondie (pointe à droite)', 'M15 0H63A15 15 0 0 1 78 15V30L100 48L78 60V85A15 15 0 0 1 63 100H15A15 15 0 0 1 0 85V15A15 15 0 0 1 15 0Z', { tr: [8, 8, 30, 8] });
C('c-oval-l', 'Bulle ovale (pointe à gauche)', 'M23 36L0 52L24 62A39 50 0 1 0 23 36Z', { tr: [30, 12, 12, 12] });
C('c-pent', 'Bulle rectangulaire (pointe centrale)', 'M0 0H100V76H62L50 100L38 76H0Z');

// ───────── Symboles (15) ─────────
const Y = (id, name, parts, o = {}) => S(id, 'symbols', name, parts, { size: [110, 110], ...o });
Y('y-smile', 'Visage souriant', [[ell(50, 50, 50, 50), 'm'], [ell(33, 38, 6, 8), 'k'], [ell(67, 38, 6, 8), 'k'], ['M24 62Q50 90 76 62', 'l']]);
Y('y-heart', 'Cœur', 'M50 92C0 55 5 15 28 12C40 10 50 20 50 28C50 20 60 10 72 12C95 15 100 55 50 92Z', { tr: [20, 16, 20, 30] });
Y('y-bolt', 'Éclair', 'M40 0L8 55H38L25 100L92 38H58L80 0Z', { size: [90, 120] });
Y('y-sun', 'Soleil', [[ell(50, 50, 24, 24), 'm'], ...Array.from({ length: 8 }, (_, i) => { const a = (i * 45 * PI) / 180; return [`M${f2(50 + 33 * Math.cos(a))} ${f2(50 + 33 * Math.sin(a))}L${f2(50 + 48 * Math.cos(a))} ${f2(50 + 48 * Math.sin(a))}`, 'l']; })]);
Y('y-moon', 'Lune', 'M70 0A50 50 0 1 0 70 100A38 50 0 0 1 70 0Z', { size: [80, 120] });
Y('y-cloud', 'Nuage', 'M26 80C8 80 2 58 20 50C14 32 38 20 52 30C62 12 92 22 88 44C108 50 100 80 80 80Z', { size: [150, 100], tr: [14, 24, 14, 24] });
Y('y-no', 'Interdit', [[`${ell(50, 50, 50, 50)} ${ell(50, 50, 38, 38)}`, 'e'], ['M15.5 24.4L24.4 15.5L84.5 75.6L75.6 84.5Z', 'm']]);
Y('y-blockarc', 'Arc épais', 'M0 50A50 50 0 0 1 100 50H70A20 20 0 0 0 30 50Z', { size: [140, 80] });
Y('y-fold', 'Coin plié', [['M0 0H100V70L70 100H0Z', 'm'], ['M100 70L70 70L70 100Z', 'd']]);
Y('y-plus', 'Plus', 'M38 0H62V38H100V62H62V100H38V62H0V38H38Z');
Y('y-minus', 'Moins', 'M0 36H100V64H0Z', { size: [120, 60] });
Y('y-times', 'Multiplier', 'M20 0L50 30L80 0L100 20L70 50L100 80L80 100L50 70L20 100L0 80L30 50L0 20Z');
Y('y-div', 'Diviser', [['M0 40H100V60H0Z', 'm'], [ell(50, 15, 11, 11), 'm'], [ell(50, 85, 11, 11), 'm']]);
Y('y-eq', 'Égal', [['M0 20H100V42H0Z', 'm'], ['M0 58H100V80H0Z', 'm']]);
Y('y-neq', 'Différent', [['M0 20H100V42H0Z', 'm'], ['M0 58H100V80H0Z', 'm'], ['M62 0L82 8L38 100L18 92Z', 'm']]);

// ───────── Organigrammes (28) ─────────
const F = (id, name, parts, o = {}) => S(id, 'flow', name, parts, { size: [140, 80], ...o });
F('f-process', 'Processus', 'M0 0H100V100H0Z');
F('f-alt', 'Processus alternatif', rr(0, 0, 100, 100, 22));
F('f-decision', 'Décision', 'M50 0L100 50L50 100L0 50Z', { tr: [22, 22, 22, 22] });
F('f-data', 'Données', 'M20 0H100L80 100H0Z', { tr: [16, 10, 16, 10] });
F('f-predef', 'Processus prédéfini', [['M0 0H100V100H0Z', 'm'], ['M12 0V100M88 0V100', 'l']], { tr: [14, 10, 14, 10] });
F('f-internal', 'Stockage interne', [['M0 0H100V100H0Z', 'm'], ['M12 0V100M0 16H100', 'l']], { tr: [14, 20, 6, 8] });
F('f-doc', 'Document', 'M0 0H100V82C85 72 70 72 50 82C30 92 15 92 0 82Z', { tr: [6, 6, 6, 22] });
F('f-multi', 'Multi-documents', [['M0 18H82V88C70 82 60 82 41 88C22 94 12 94 0 88Z', 'm'], ['M10 18V8H92V78H82', 'l'], ['M20 8V0H100V68H92', 'l']], { tr: [4, 22, 22, 18] });
F('f-term', 'Terminateur', 'M25 0H75A25 50 0 0 1 75 100H25A25 50 0 0 1 25 0Z', { tr: [14, 8, 14, 8] });
F('f-prep', 'Préparation', 'M20 0H80L100 50L80 100H20L0 50Z', { tr: [18, 8, 18, 8] });
F('f-manual-in', 'Saisie manuelle', 'M0 20L100 0V100H0Z', { tr: [4, 24, 4, 4] });
F('f-manual-op', 'Opération manuelle', 'M0 0H100L80 100H20Z', { tr: [18, 6, 18, 6] });
F('f-connector', 'Connecteur', ell(50, 50, 50, 50), { size: [80, 80], tr: [14, 14, 14, 14] });
F('f-offpage', 'Connecteur de page', 'M0 0H100V60L50 100L0 60Z', { size: [90, 90], tr: [6, 6, 6, 32] });
F('f-card', 'Carte', 'M25 0H100V100H0V25Z', { tr: [8, 8, 4, 4] });
F('f-tape', 'Ruban perforé', 'M0 12C25 -8 75 32 100 12V88C75 108 25 68 0 88Z', { tr: [4, 22, 4, 22] });
F('f-sum', 'Jonction de sommation', [[ell(50, 50, 50, 50), 'm'], ['M15 15L85 85M85 15L15 85', 'l']], { size: [80, 80], text: false });
F('f-or', 'Ou', [[ell(50, 50, 50, 50), 'm'], ['M50 0V100M0 50H100', 'l']], { size: [80, 80], text: false });
F('f-collate', 'Assemblage', 'M0 0H100L0 100H100Z', { size: [80, 100], text: false });
F('f-sort', 'Tri', [['M50 0L100 50L50 100L0 50Z', 'm'], ['M0 50H100', 'l']], { size: [100, 100], text: false });
F('f-extract', 'Extraction', 'M50 0L100 100H0Z', { size: [90, 90], tr: [28, 44, 28, 6] });
F('f-merge', 'Fusion', 'M0 0H100L50 100Z', { size: [90, 90], tr: [28, 6, 28, 44] });
F('f-stored', 'Données stockées', 'M12 0H100C88 20 88 80 100 100H12C0 80 0 20 12 0Z', { tr: [14, 8, 14, 8] });
F('f-delay', 'Délai', 'M0 0H55A45 50 0 0 1 55 100H0Z', { tr: [6, 8, 22, 8] });
F('f-seq', 'Mémoire à accès séquentiel', [['M0 46A46 46 0 1 0 92 46A46 46 0 1 0 0 46Z', 'm'], ['M46 92H100', 'l']], { size: [90, 90], tr: [14, 14, 22, 22] });
F('f-disk', 'Disque magnétique', [['M0 14A50 14 0 0 1 100 14V86A50 14 0 0 1 0 86Z', 'm'], ['M0 14A50 14 0 0 0 100 14', 'l']], { size: [90, 100], tr: [6, 28, 6, 14] });
F('f-direct', 'Stockage à accès direct', [['M12 0H88A12 50 0 0 1 88 100H12A12 50 0 0 1 12 0Z', 'm'], ['M88 0A12 50 0 0 0 88 100', 'l']], { tr: [10, 8, 22, 8] });
F('f-display', 'Affichage', 'M0 50L20 0H80A20 50 0 0 1 80 100H20Z', { tr: [20, 8, 20, 8] });

// ───────── Étoiles et bannières (20) ─────────
const T = (id, name, parts, o = {}) => S(id, 'stars', name, parts, { size: [120, 120], tr: [24, 24, 24, 24], ...o });
T('s-burst1', 'Explosion 1', burst([1, 0.62, 0.92, 0.55, 1, 0.6, 0.9, 0.5, 1, 0.64, 0.88, 0.56, 1, 0.58, 0.94, 0.52]));
T('s-burst2', 'Explosion 2', burst([1, 0.7, 0.85, 0.6, 0.95, 0.66, 1, 0.58, 0.9, 0.68, 0.96, 0.62, 0.88, 0.7]));
T('s-4', 'Étoile à 4 branches', star(4, 0.38));
T('s-5', 'Étoile à 5 branches', star(5, 0.382));
T('s-6', 'Étoile à 6 branches', star(6, 0.5));
T('s-7', 'Étoile à 7 branches', star(7, 0.43));
T('s-8', 'Étoile à 8 branches', star(8, 0.5));
T('s-10', 'Étoile à 10 branches', star(10, 0.55));
T('s-12', 'Étoile à 12 branches', star(12, 0.6));
T('s-16', 'Étoile à 16 branches', star(16, 0.7));
T('s-24', 'Étoile à 24 branches', star(24, 0.8));
T('s-32', 'Étoile à 32 branches', star(32, 0.86));
const ribbonUp = [['M25 0H75V72H25Z', 'm'], ['M0 28H25V100H0L12 64Z', 'd'], ['M100 28H75V100H100L88 64Z', 'd'], ['M25 72L25 100L40 72Z', 'd'], ['M75 72L75 100L60 72Z', 'd']];
T('s-ribbon-u', 'Ruban incliné vers le haut', ribbonUp, { size: [170, 100], tr: [26, 8, 26, 34] });
T('s-ribbon-d', 'Ruban incliné vers le bas', ribbonUp, { size: [170, 100], tr: [26, 34, 26, 8], tf: 'flipY' });
const ribbonCurve = [['M25 14C40 0 60 0 75 14V84C60 72 40 72 25 84Z', 'm'], ['M0 34H25V100H0L12 66Z', 'd'], ['M100 34H75V100H100L88 66Z', 'd']];
T('s-ribbon-cu', 'Ruban courbé vers le haut', ribbonCurve, { size: [170, 100], tr: [26, 14, 26, 30] });
T('s-ribbon-cd', 'Ruban courbé vers le bas', ribbonCurve, { size: [170, 100], tr: [26, 30, 26, 14], tf: 'flipY' });
T('s-wave', 'Vague', 'M0 12C25 -8 25 32 50 12S75 -8 100 12V88C75 108 75 68 50 88S25 108 0 88Z', { size: [170, 90], tr: [6, 22, 6, 22] });
T('s-dwave', 'Double vague', 'M0 14C17 -6 33 34 50 14S83 -6 100 14V86C83 106 67 66 50 86S17 106 0 86Z', { size: [170, 90], tr: [6, 22, 6, 22] });
T('s-scroll-h', 'Parchemin horizontal', [['M10 10H90V90H10Z', 'm'], [rr(0, 0, 20, 100, 10), 'd'], [rr(80, 0, 20, 100, 10), 'd']], { size: [170, 100], tr: [24, 14, 24, 14] });
T('s-scroll-v', 'Parchemin vertical', [['M10 10H90V90H10Z', 'm'], [rr(0, 0, 20, 100, 10), 'd'], [rr(80, 0, 20, 100, 10), 'd']], { size: [100, 170], tr: [14, 24, 14, 24], tf: 'rot90' });


// ───────── Poignées jaunes d'ajustement (arrondis, pointes, épaisseurs…) ─────────
// Chaque forme ajustable a des valeurs par défaut (d), des bornes (r), un constructeur de tracé (p),
// la position des poignées dans le repère de la forme (h) et l'inverse : valeur déduite de la position du pointeur (i).
const clampN = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const ADJ = {};
const adj = (id, spec) => (ADJ[id] = spec);
const inset = (id, d, lo, hi, p, { right = false } = {}) => adj(id, { d: [d], r: [[lo, hi]], p: ([v]) => p(v), h: ([v]) => [[right ? 100 - v : v, 0]], i: (k, x) => (right ? 100 - x : x) });
// arrondis
inset('rrect', 18, 0, 50, (r) => rr(0, 0, 100, 100, r));
inset('f-alt', 22, 0, 50, (r) => rr(0, 0, 100, 100, r));
inset('round1', 22, 0, 50, (r) => `M0 0H${100 - r}A${r} ${r} 0 0 1 100 ${r}V100H0Z`, { right: true });
inset('round2', 22, 0, 50, (r) => `M${r} 0H${100 - r}A${r} ${r} 0 0 1 100 ${r}V100H0V${r}A${r} ${r} 0 0 1 ${r} 0Z`);
inset('roundd', 22, 0, 50, (r) => `M0 0H${100 - r}A${r} ${r} 0 0 1 100 ${r}V100H${r}A${r} ${r} 0 0 1 0 ${100 - r}Z`, { right: true });
inset('plaque', 20, 0, 50, (r) => `M0 ${r}A${r} ${r} 0 0 0 ${r} 0H${100 - r}A${r} ${r} 0 0 0 100 ${r}V${100 - r}A${r} ${r} 0 0 0 ${100 - r} 100H${r}A${r} ${r} 0 0 0 0 ${100 - r}Z`);
// coins coupés
inset('snip1', 22, 0, 50, (c) => `M0 0H${100 - c}L100 ${c}V100H0Z`, { right: true });
inset('snip2', 22, 0, 50, (c) => `M${c} 0H${100 - c}L100 ${c}V100H0V${c}Z`);
inset('snipd', 22, 0, 50, (c) => `M0 0H${100 - c}L100 ${c}V100H${c}L0 ${100 - c}Z`, { right: true });
// polygones
inset('triangle', 50, 0, 100, (a) => `M${a} 0L100 100H0Z`);
inset('parallelogram', 25, 0, 75, (v) => `M${v} 0H100L${100 - v} 100H0Z`);
inset('trapezoid', 20, 0, 45, (v) => `M${v} 0H${100 - v}L100 100H0Z`);
inset('hexagon', 25, 5, 45, (v) => `M${v} 0H${100 - v}L100 50L${100 - v} 100H${v}L0 50Z`);
inset('octagon', 30, 5, 45, (v) => `M${v} 0H${100 - v}L100 ${v}V${100 - v}L${100 - v} 100H${v}L0 ${100 - v}V${v}Z`);
inset('cross', 33, 5, 45, (a) => `M${a} 0H${100 - a}V${a}H100V${100 - a}H${100 - a}V100H${a}V${100 - a}H0V${a}H${a}Z`);
inset('y-plus', 38, 5, 45, (a) => `M${a} 0H${100 - a}V${a}H100V${100 - a}H${100 - a}V100H${a}V${100 - a}H0V${a}H${a}Z`);
inset('lshape', 35, 10, 70, (t) => `M0 0H${t}V${100 - t}H100V100H0Z`);
inset('a-penta', 30, 5, 80, (d) => `M0 0H${100 - d}L100 50L${100 - d} 100H0Z`, { right: true });
inset('a-chevron', 35, 5, 80, (d) => `M0 0H${100 - d}L100 50L${100 - d} 100H0L${d} 50Z`, { right: true });
adj('frame', { d: [14], r: [[3, 45]], p: ([t]) => [[`M0 0H100V100H0Z M${t} ${t}V${100 - t}H${100 - t}V${t}Z`, 'e']], h: ([t]) => [[t, 50]], i: (k, x) => x });
adj('donut', { d: [25], r: [[5, 45]], p: ([r]) => [[`${ell(50, 50, 50, 50)} ${ell(50, 50, r, r)}`, 'e']], h: ([r]) => [[50 + r, 50]], i: (k, x) => x - 50 });
adj('y-blockarc', { d: [30], r: [[5, 45]], p: ([t]) => `M0 50A50 50 0 0 1 100 50H${100 - t}A${50 - t} ${50 - t} 0 0 0 ${t} 50Z`, h: ([t]) => [[100 - t, 50]], i: (k, x) => 100 - x });
adj('y-moon', { d: [38], r: [[8, 50]], p: ([rx]) => `M70 0A50 50 0 1 0 70 100A${rx} 50 0 0 1 70 0Z`, h: ([rx]) => [[70 - rx, 50]], i: (k, x) => 70 - x });
adj('y-fold', { d: [30], r: [[8, 60]], p: ([c]) => [[`M0 0H100V${100 - c}L${100 - c} 100H0Z`, 'm'], [`M100 ${100 - c}L${100 - c} ${100 - c}L${100 - c} 100Z`, 'd']], h: ([c]) => [[100 - c, 100]], i: (k, x) => 100 - x });
adj('y-smile', { d: [28], r: [[-40, 60]], p: ([m]) => [[ell(50, 50, 50, 50), 'm'], [ell(33, 38, 6, 8), 'k'], [ell(67, 38, 6, 8), 'k'], [`M24 62Q50 ${62 + m} 76 62`, 'l']], h: ([m]) => [[50, 62 + m / 2]], i: (k, x, y) => 2 * (y - 62) });
adj('s-wave', { d: [20], r: [[0, 30]], p: ([a]) => `M0 12C25 ${12 - a} 25 ${12 + a} 50 12S75 ${12 - a} 100 12V88C75 ${88 + a} 75 ${88 - a} 50 88S25 ${88 + a} 0 88Z`, h: ([a]) => [[25, 12 - a]], i: (k, x, y) => 12 - y });
// flèches : longueur de la pointe (h) et épaisseur de la tige (t)
const arrowR = { d: [40, 40], r: [[5, 95], [5, 100]], p: ([hh, t]) => `M0 ${50 - t / 2}H${100 - hh}V0L100 50L${100 - hh} 100V${50 + t / 2}H0Z`, h: ([hh, t]) => [[100 - hh, 0], [(100 - hh) / 2, 50 - t / 2]], i: (k, x, y) => (k === 0 ? 100 - x : 2 * (50 - y)) };
adj('a-right', arrowR);
adj('a-left', { ...arrowR, tf: 'flipX' });
adj('a-up', { ...arrowR, tf: 'rotm90' });
adj('a-down', { ...arrowR, tf: 'rot90' });
adj('a-notched', { d: [40, 40], r: [[5, 95], [5, 100]], p: ([hh, t]) => `M0 ${50 - t / 2}H${100 - hh}V0L100 50L${100 - hh} 100V${50 + t / 2}H0L15 50Z`, h: ([hh, t]) => [[100 - hh, 0], [(100 - hh) / 2, 50 - t / 2]], i: (k, x, y) => (k === 0 ? 100 - x : 2 * (50 - y)) });
const arrowLR = { d: [25, 40], r: [[5, 45], [5, 100]], p: ([hh, t]) => `M0 50L${hh} 0V${50 - t / 2}H${100 - hh}V0L100 50L${100 - hh} 100V${50 + t / 2}H${hh}V100Z`, h: ([hh, t]) => [[hh, 0], [50, 50 - t / 2]], i: (k, x, y) => (k === 0 ? x : 2 * (50 - y)) };
adj('a-lr', arrowLR);
adj('a-ud', { ...arrowLR, tf: 'rot90' });
adj('a-thin', { d: [20, 8], r: [[5, 60], [2, 30]], p: ([hh, t]) => `M0 ${50 - t / 2}H${100 - hh}V30L100 50L${100 - hh} 70V${50 + t / 2}H0Z`, h: ([hh, t]) => [[100 - hh, 30], [30, 50 - t / 2]], i: (k, x, y) => (k === 0 ? 100 - x : 2 * (50 - y)) });
// étoiles : rapport du rayon intérieur
for (const n of [4, 5, 6, 7, 8, 10, 12, 16, 24, 32]) {
  const k0 = { 4: 0.38, 5: 0.382, 6: 0.5, 7: 0.43, 8: 0.5, 10: 0.55, 12: 0.6, 16: 0.7, 24: 0.8, 32: 0.86 }[n];
  const raw = (k) => Array.from({ length: n * 2 }, (_, i) => { const r = i % 2 ? 50 * k : 50; const a = (-90 + (180 * i) / n) * (PI / 180); return [50 + r * Math.cos(a), 50 + r * Math.sin(a)]; });
  const box = (pts) => { const xs = pts.map((q) => q[0]); const ys = pts.map((q) => q[1]); return [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]; };
  const map = (pt, b) => [((pt[0] - b[0]) / (b[1] - b[0] || 1)) * 100, ((pt[1] - b[2]) / (b[3] - b[2] || 1)) * 100];
  adj(`s-${n}`, {
    d: [k0], r: [[0.1, 0.92]],
    p: ([k]) => poly(fit(raw(k))),
    h: ([k]) => { const pts = raw(k); return [map(pts[1], box(pts))]; },
    i: (kk, x, y, a) => {
      const pts = raw(a[0]);
      const b = box(pts);
      const c = map([50, 50], b);
      const o = map([50 + 50 * Math.cos((-90 + 180 / n) * (PI / 180)), 50 + 50 * Math.sin((-90 + 180 / n) * (PI / 180))], b);
      const vx = o[0] - c[0];
      const vy = o[1] - c[1];
      return ((x - c[0]) * vx + (y - c[1]) * vy) / (vx * vx + vy * vy || 1);
    },
  });
}
// bulles : pointe libre
const tail = (id, d, p, lo = [-15, -15], hi = [115, 115]) => adj(id, { d, r: [[lo[0], hi[0]], [lo[1], hi[1]]], p: ([x, y]) => p(x, y), h: ([x, y]) => [[x, y]], i: (k, x, y) => (k === 0 ? x : y) });
tail('c-rect', [34, 100], (x, y) => `M0 0H100V76H52L${x} ${y}L40 76H0Z`);
tail('c-rrect', [34, 100], (x, y) => `M15 0H85A15 15 0 0 1 100 15V61A15 15 0 0 1 85 76H52L${x} ${y}L40 76H15A15 15 0 0 1 0 61V15A15 15 0 0 1 15 0Z`);
tail('c-oval', [22, 100], (x, y) => `M28 70L${x} ${y}L52 77A50 39 0 1 0 28 70Z`);
tail('c-pent', [50, 100], (x, y) => `M0 0H100V76H62L${x} ${y}L38 76H0Z`);
tail('c-up', [46, 0], (x, y) => `M0 24H36L${x} ${y}L56 24H100V100H0Z`);
tail('c-right', [100, 48], (x, y) => `M15 0H63A15 15 0 0 1 78 15V30L${x} ${y}L78 60V85A15 15 0 0 1 63 100H15A15 15 0 0 1 0 85V15A15 15 0 0 1 15 0Z`);
tail('c-oval-l', [0, 52], (x, y) => `M23 36L${x} ${y}L24 62A39 50 0 1 0 23 36Z`);
const calloutLine = (id, kind, box) => {
  const accent = /-a$/.test(id);
  tail(id, [0, 100], (x, y) => {
    const line = kind === 'line' ? `M20 22L${x} ${y}` : kind === 'bent' ? `M20 22L${f2(x + (20 - x) * 0.4)} ${f2(22 + (y - 22) * 0.5)}L${x} ${y}` : `M20 22H${f2(x + (20 - x) * 0.6)}V${f2(22 + (y - 22) * 0.56)}L${x} ${y}`;
    return [['M20 0H100V45H20Z', box], ...(accent ? [['M20 0V45', 'l']] : []), [line, 'l']];
  });
};
for (const kind of ['line', 'bent', 'dbent']) {
  const base = kind === 'line' ? 'c-line' : kind === 'bent' ? 'c-bent' : 'c-dbent';
  calloutLine(base, kind, 'm');
  calloutLine(`${base}-a`, kind, 'm');
  calloutLine(`${base}-n`, kind, 'f');
}

const TFINV = { flipX: 'flipX', flipY: 'flipY', rot90: 'rotm90', rotm90: 'rot90' };
const tfPoint = (tf, x, y) => (tf === 'flipX' ? [100 - x, y] : tf === 'flipY' ? [x, 100 - y] : tf === 'rot90' ? [100 - y, x] : tf === 'rotm90' ? [y, 100 - x] : [x, y]);
const adjValues = (def, attrs) => {
  const spec = ADJ[def.id];
  if (!spec) return null;
  const raw = String(attrs.adj || '').split(',').map(parseFloat);
  return spec.d.map((dv, k) => (Number.isFinite(raw[k]) ? clampN(raw[k], spec.r[k][0], spec.r[k][1]) : dv));
};
/** Tracé effectif d'une forme (avec ses ajustements). */
const partsOf = (def, attrs) => {
  const spec = ADJ[def.id];
  if (!spec) return { parts: def.parts, tf: def.tf };
  const v = adjValues(def, attrs);
  const out = spec.p(v);
  const parts = typeof out === 'string' ? [[out, 'm']] : out;
  return { parts, tf: spec.tf !== undefined ? spec.tf : def.tf };
};

export const SHAPES = DEFS;
export const shapeById = (id) => DEFS.find((d) => d.id === id) || DEFS[1];
export const shapesOf = (cat) => DEFS.filter((d) => d.cat === cat);

const TF = {
  flipX: 'translate(100 0) scale(-1 1)',
  flipY: 'translate(0 100) scale(1 -1)',
  rot90: 'rotate(90 50 50)',
  rotm90: 'rotate(-90 50 50)',
};
let uidCounter = 0;
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const okColor = (c, d) => (/^#[0-9a-f]{3,8}$/i.test(c || '') ? c : d);

/** Marque SVG du tracé (viewBox 100 × 100, étiré à la taille de l'objet). */
export function shapeSvg(attrs = {}, thumb = false) {
  const def = shapeById(attrs.kind);
  // couleurs par défaut = variables de la feuille : lisibles aussi sur une feuille sombre
  const fill = okColor(attrs.fill, null) || (def.fill && !/^#fff/i.test(def.fill) ? def.fill : null) || (def.id === 'textbox' ? 'var(--shape-bg, #ffffff)' : 'var(--shape-fill, #cfe0ff)');
  const own = okColor(attrs.stroke, null);
  // traits : bleu foncé / bleu clair selon le thème de l'appli, sauf couleur choisie
  const stroke = def.cat === 'lines' && (!own || own.toLowerCase() === '#1b2333') ? 'var(--shape-trait, #1e3a8a)' : own || 'var(--shape-line, #2b4a99)';
  const sw = thumb ? 1.6 : Math.max(0, Math.min(20, +attrs.sw || def.sw || 2));
  const dashKind = attrs.dash || def.dash;
  const dash = dashKind === 'dashed' ? `${sw * 3.5},${sw * 2.4}` : dashKind === 'dotted' ? `${sw * 0.2},${sw * 2.4}` : '';
  const id = `mk${(uidCounter = (uidCounter + 1) % 1e6)}`;
  const { parts, tf } = partsOf(def, attrs);
  // Pointes de flèche : dessinées dans l'espace réel de l'objet (largeur × hauteur), car le SVG est étiré (preserveAspectRatio none)
  // et une pointe tracée dans le repère 100 × 100 serait écrasée en simple trait sur une ligne fine.
  let heads = '';
  const marker = '';
  if (def.ends && def.a0 && def.a1) {
    const bw = thumb ? 36 : Math.max(8, +attrs.w || (def.size && def.size[0]) || 150);
    const bh = thumb ? 36 : Math.max(8, +attrs.h || (def.size && def.size[1]) || 60);
    const len = thumb ? 9 : Math.max(9, sw * 4.2);
    const half = len * 0.5;
    const kx = 100 / bw;
    const ky = 100 / bh;
    const head = (p, dir) => {
      const bx = p[0] - dir * len * kx;
      return `<path d="M${p[0]} ${p[1]}L${bx} ${p[1] - half * ky}L${bx} ${p[1] + half * ky}Z" style="fill:${stroke};stroke:${stroke}" stroke-width="${thumb ? 0.5 : Math.max(1, sw * 0.5)}" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>`;
    };
    heads = head(def.a1, 1) + (def.ends === 'both' ? head(def.a0, -1) : '');
  }
  const common = `stroke-width="${sw}" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"${dash ? ` stroke-dasharray="${dash}"` : ''}`;
  const paths = parts.map(([d, r]) => {
    const dd = esc(d);
    if (r === 'l') {
      return `<path d="${dd}" fill="none" style="stroke:${stroke}" ${common}/>`;
    }
    if (r === 'f') return `<path d="${dd}" style="fill:${fill}" stroke="none"/>`;
    if (r === 'k') return `<path d="${dd}" style="fill:${stroke}" stroke="none"/>`;
    const fl = r === 'd' ? `color-mix(in srgb, ${fill} 72%, black)` : r === 'h' ? `color-mix(in srgb, ${fill} 62%, white)` : fill;
    return `<path d="${dd}" style="fill:${fl};stroke:${stroke}" ${common}${r === 'e' ? ' fill-rule="evenodd"' : ''}/>`;
  }).join('');
  const inner = (tf ? `<g transform="${TF[tf]}">${paths}</g>` : paths) + heads;
  return `<svg viewBox="0 0 100 100" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg" style="overflow:visible">${marker}${inner}</svg>`;
}

const textBox = (def) => {
  const r = def.tr || [12, 12, 12, 12];
  return r;
};

export const Shape = Node.create({
  name: 'shape',
  group: 'block',
  atom: true,
  draggable: true,
  addOptions: () => ({ onEdit: () => {} }),
  addAttributes() {
    const s = (name, d = null) => ({ default: d, parseHTML: (el) => el.getAttribute(name) || d, renderHTML: (a) => ({}) });
    const num = (data) => (el) => {
      const v = parseFloat(el.getAttribute(data));
      return Number.isFinite(v) ? v : null;
    };
    const attr = (key, data, parse) => ({ default: null, parseHTML: parse || ((el) => el.getAttribute(data) || null), renderHTML: (a) => (a[key] !== null && a[key] !== undefined && a[key] !== '' ? { [data]: a[key] } : {}) });
    void s;
    return {
      kind: { default: 'rect', parseHTML: (el) => el.getAttribute('data-kind') || 'rect', renderHTML: (a) => ({ 'data-kind': a.kind }) },
      w: attr('w', 'data-w', num('data-w')),
      h: attr('h', 'data-h', num('data-h')),
      rot: attr('rot', 'data-rot', num('data-rot')),
      fill: attr('fill', 'data-fill'),
      stroke: attr('stroke', 'data-stroke'),
      sw: attr('sw', 'data-sw', num('data-sw')),
      dash: attr('dash', 'data-dash'),
      text: { default: '', parseHTML: (el) => el.getAttribute('data-text') || '', renderHTML: (a) => (a.text ? { 'data-text': a.text } : {}) },
      tsize: attr('tsize', 'data-tsize', num('data-tsize')),
      tcolor: attr('tcolor', 'data-tcolor'),
      talign: attr('talign', 'data-talign'),
      adj: attr('adj', 'data-adj'),
    };
  },
  parseHTML: () => [{ tag: 'div[data-type="shape"]' }],
  renderHTML: ({ HTMLAttributes }) => ['div', mergeAttributes(HTMLAttributes, { 'data-type': 'shape' })],
  addCommands() {
    return {
      insertShape: (kind) => ({ commands }) => {
        const def = shapeById(kind);
        const [w, hh] = def.size || [150, 110];
        return commands.insertContent([{ type: 'shape', attrs: { kind: def.id, w, h: hh } }, { type: 'paragraph' }]);
      },
    };
  },
  addNodeView() {
    return ({ node, getPos, editor }) => {
      let lastSig = '';
      const view = createMediaView({
        editor,
        node,
        getPos,
        kind: 'shape',
        handles: ALL_HANDLES,
        keepRatio: false,
        title: 'Double-clic pour modifier le texte et l’apparence',
        onDoubleClick: (pos) => openShapeDialog(editor, pos),
        mount(body, n) {
          // une forme rognée est dessinée en entier, puis découpée
          const a = fullSize(n.attrs);
          const def0 = shapeById(a.kind);
          const sig = JSON.stringify([a.crop, a.kind, a.fill, a.stroke, a.sw, a.dash, a.text, a.tsize, a.tcolor, a.talign, a.adj, def0.ends ? a.w : 0, def0.ends ? a.h : 0]);
          if (sig === lastSig) return;
          lastSig = sig;
          const def = def0;
          body.innerHTML = shapeSvg(a);
          const svg = body.firstElementChild;
          svg.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;overflow:visible';
          body.style.position = 'relative';
          if (a.text || def.text) {
            const [l, t, r, b] = textBox(def);
            const box = document.createElement('div');
            box.className = 'shape-text';
            box.style.cssText = `position:absolute;left:${l}%;top:${t}%;right:${r}%;bottom:${b}%;display:flex;align-items:center;justify-content:${a.talign === 'left' ? 'flex-start' : a.talign === 'right' ? 'flex-end' : 'center'};text-align:${a.talign || 'center'};font-size:${(+a.tsize || 11) * (4 / 3)}px;line-height:1.25;color:${okColor(a.tcolor, null) || 'var(--ink, #1b2333)'};overflow:hidden;white-space:pre-wrap;word-break:break-word;pointer-events:none`;
            box.textContent = a.text || (def.text && !a.text ? '' : '');
            body.append(box);
          }
        },
        read(n) {
          const def = shapeById(n.attrs.kind);
          const [dw, dh] = def.size || [150, 110];
          return { w: +n.attrs.w || dw, h: +n.attrs.h || dh, rot: +n.attrs.rot || 0 };
        },
        write: (n, b) => ({ ...n.attrs, w: b.w, h: b.h, rot: b.rot || null }),
      });
      // ── poignées jaunes d'ajustement ──
      const frame = view.dom.querySelector('.media-frame');
      const layer = document.createElement('div');
      layer.className = 'adj-layer';
      frame.append(layer);
      let cur = node;
      const specOf = () => ADJ[shapeById(cur.attrs.kind).id];
      const tfOf = () => {
        const spec = specOf();
        return spec && spec.tf !== undefined ? spec.tf : shapeById(cur.attrs.kind).tf;
      };
      const startAdj = (e, k) => {
        e.preventDefault();
        e.stopPropagation();
        const el = e.currentTarget;
        const def = shapeById(cur.attrs.kind);
        const spec = specOf();
        const vals = adjValues(def, cur.attrs);
        try { el.setPointerCapture(e.pointerId); } catch (_) {}
        const move = (ev) => {
          const r = frame.getBoundingClientRect();
          const z = window.__seyesZoom || 1;
          const rot = (+cur.attrs.rot || 0) * (PI / 180);
          const dx = ev.clientX - (r.left + r.width / 2);
          const dy = ev.clientY - (r.top + r.height / 2);
          const ux = dx * Math.cos(-rot) - dy * Math.sin(-rot);
          const uy = dx * Math.sin(-rot) + dy * Math.cos(-rot);
          const W = (frame.offsetWidth || 1) * z;
          const H = (frame.offsetHeight || 1) * z;
          let px = (ux / W + 0.5) * 100;
          let py = (uy / H + 0.5) * 100;
          const inv = TFINV[tfOf()];
          [px, py] = tfPoint(inv, px, py);
          const v = clampN(spec.i(k, px, py, vals), spec.r[k][0], spec.r[k][1]);
          const next = vals.slice();
          next[k] = +v.toFixed(2);
          const pos = getPos();
          if (typeof pos !== 'number') return;
          vals[k] = next[k];
          editor.view.dispatch(editor.state.tr.setNodeMarkup(pos, undefined, { ...cur.attrs, adj: next.join(',') }));
        };
        const end = (ev) => {
          el.removeEventListener('pointermove', move);
          el.removeEventListener('pointerup', end);
          el.removeEventListener('pointercancel', end);
          try { el.releasePointerCapture(ev.pointerId); } catch (_) {}
        };
        el.addEventListener('pointermove', move);
        el.addEventListener('pointerup', end);
        el.addEventListener('pointercancel', end);
      };
      const buildHandles = () => {
        const def = shapeById(cur.attrs.kind);
        const spec = ADJ[def.id];
        if (!spec) {
          layer.replaceChildren();
          layer.dataset.kind = '';
          return;
        }
        const pts = spec.h(adjValues(def, cur.attrs));
        // les poignées existantes sont conservées et seulement déplacées : si on les recréait à chaque mouvement,
        // celle qu'on tient perdrait la capture du pointeur et la forme cesserait de suivre après quelques millisecondes
        if (layer.dataset.kind !== def.id || layer.children.length !== pts.length) {
          layer.replaceChildren();
          layer.dataset.kind = def.id;
          pts.forEach((_, k) => {
            const el = document.createElement('div');
            el.className = 'adj-handle';
            el.title = 'Ajuster la forme';
            el.addEventListener('pointerdown', (e) => startAdj(e, k));
            layer.append(el);
          });
        }
        pts.forEach((pt, k) => {
          const [hx, hy] = tfPoint(tfOf(), pt[0], pt[1]);
          const el = layer.children[k];
          el.style.left = `${hx}%`;
          el.style.top = `${hy}%`;
        });
      };
      const baseUpdate = view.update;
      view.update = (n) => {
        const ok = baseUpdate(n);
        if (ok) {
          cur = n;
          buildHandles();
        }
        return ok;
      };
      buildHandles();
      return view;

    };
  },
});

/** Fenêtre de modification : texte, police, couleurs, trait. */
export function openShapeDialog(editor, pos) {
  const node = editor.state.doc.nodeAt(pos);
  if (!node || node.type.name !== 'shape') return;
  const a = node.attrs;
  const def = shapeById(a.kind);
  const st = { text: a.text || '', tsize: +a.tsize || 11, tcolor: okColor(a.tcolor, '#1b2333'), talign: a.talign || 'center', fill: okColor(a.fill, def.fill || '#cfe0ff'), stroke: okColor(a.stroke, def.stroke || '#2b4a99'), sw: +a.sw || def.sw || 2, dash: a.dash || def.dash || 'solid' };
  const open = !!def.open;
  const ta = h('textarea', { class: 'input', rows: '4', placeholder: 'Texte dans la forme…', spellcheck: 'true' });
  ta.value = st.text;
  const size = h('input', { class: 'input sm narrow', type: 'number', min: '6', max: '96', value: String(st.tsize) });
  const align = h('select', { class: 'tb-select' }, ...[['left', 'À gauche'], ['center', 'Centré'], ['right', 'À droite']].map(([v, l]) => h('option', { value: v }, l)));
  align.value = st.talign;
  const sw = h('input', { class: 'input sm narrow', type: 'number', min: '0', max: '20', step: '0.5', value: String(st.sw) });
  const dash = h('select', { class: 'tb-select' }, ...[['solid', 'Trait plein'], ['dashed', 'Tirets'], ['dotted', 'Pointillés']].map(([v, l]) => h('option', { value: v }, l)));
  dash.value = st.dash;
  const row = (label, ...c) => h('div', { class: 'shape-row' }, h('label', {}, label), ...c);
  openModal({
    title: `${def.name} — modifier`,
    body: h('div', { class: 'shape-dialog' },
      open || def.text === false ? null : row('Texte', ta),
      open || def.text === false ? null : row('Taille du texte (pt)', size),
      open || def.text === false ? null : row('Alignement', align),
      open || def.text === false ? null : row('Couleur du texte', colorField(st.tcolor, (c) => (st.tcolor = c))),
      open ? null : row('Remplissage', colorField(st.fill, (c) => (st.fill = c))),
      row('Couleur du trait', colorField(st.stroke, (c) => (st.stroke = c))),
      row('Épaisseur du trait', sw),
      row('Style du trait', dash)),
    actions: [
      { label: 'Annuler', run: (close) => close(null) },
      { label: 'Appliquer', primary: true, run: (close) => {
        const next = { ...a, text: ta.value, tsize: Math.max(6, Math.min(96, +size.value || 11)), tcolor: st.tcolor, talign: align.value, fill: st.fill, stroke: st.stroke, sw: Math.max(0, Math.min(20, +sw.value || 0)), dash: dash.value === 'solid' ? null : dash.value };
        const tr = editor.state.tr.setNodeMarkup(pos, undefined, next);
        editor.view.dispatch(tr);
        close('ok');
      } },
    ],
  });
}

/** Galerie de formes (menu déroulant par catégories) ; onPick reçoit l'identifiant. */
export function openShapeGallery(anchor, onPick) {
  document.querySelectorAll('.shape-gallery').forEach((el) => el.remove());
  const pop = h('div', { class: 'popover show shape-gallery' });
  const search = h('input', { class: 'input sm', type: 'search', placeholder: 'Rechercher une forme…', spellcheck: 'false' });
  const body = h('div', { class: 'sg-body' });
  const draw = () => {
    const q = search.value.trim().toLocaleLowerCase();
    body.replaceChildren();
    for (const [cat, label] of SHAPE_CATS) {
      const items = shapesOf(cat).filter((d) => !q || d.name.toLocaleLowerCase().includes(q));
      if (!items.length) continue;
      body.append(h('div', { class: 'sg-cat' }, `${label} `, h('small', {}, String(items.length))));
      const grid = h('div', { class: 'sg-grid' });
      for (const d of items) {
        const b = h('button', { class: 'sg-item', type: 'button', title: d.name, 'aria-label': d.name });
        b.innerHTML = shapeSvg({ kind: d.id, fill: d.fill, stroke: d.stroke }, true);
        if (d.id === 'textbox') b.firstElementChild.insertAdjacentHTML('beforeend', '<text x="50" y="76" font-size="70" style="fill:#3b82f6" font-weight="700" text-anchor="middle" font-family="Georgia, serif" style="fill:var(--text, #1b2333)">T</text>');
        b.addEventListener('mousedown', (e) => e.preventDefault());
        b.onclick = () => {
          pop.remove();
          onPick(d.id);
        };
        grid.append(b);
      }
      body.append(grid);
    }
    if (!body.firstChild) body.append(h('div', { class: 'sg-empty' }, 'Aucune forme trouvée.'));
  };
  search.addEventListener('input', draw);
  draw();
  pop.append(search, body);
  document.body.append(pop);
  const r = anchor.getBoundingClientRect();
  const w = pop.offsetWidth;
  pop.style.left = `${Math.max(8, Math.min(r.left, window.innerWidth - w - 8))}px`;
  let top = r.bottom + 6;
  if (top + pop.offsetHeight > window.innerHeight - 8) top = Math.max(8, window.innerHeight - pop.offsetHeight - 8);
  pop.style.top = `${top}px`;
  const off = (e) => {
    if (pop.contains(e.target) || anchor.contains(e.target)) return;
    pop.remove();
    document.removeEventListener('mousedown', off, true);
  };
  setTimeout(() => document.addEventListener('mousedown', off, true), 0);
  search.focus();
}
