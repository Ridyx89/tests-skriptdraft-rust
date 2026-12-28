// Options communes aux images, dessins et formes : habillage (comme Word), plan (profondeur),
// cadre / style avec intensité et couleur, lien. Les attributs sont portés par les nœuds (donc enregistrés dans le .cahier).
import { parseCrop } from './crop-math.js';
import { Extension } from '@tiptap/core';
import { NodeSelection } from '@tiptap/pm/state';
import { h, openModal, promptModal, toast } from './modal.js';
import { colorField } from './colorpicker.js';

export const MEDIA_TYPES = ['image', 'drawing', 'shape'];
export const FLOAT_WRAPS = new Set(['square', 'tight', 'through']);
export const ABS_WRAPS = new Set(['behind', 'front']);
export const OUT_OF_FLOW = new Set([...FLOAT_WRAPS, ...ABS_WRAPS]);

export const WRAPS = [
  ['inline', 'Aligné sur le texte', 'AlignJustify'],
  ['square', 'Encadré par le texte', 'Square'],
  ['tight', 'Adapté au texte', 'Shapes'],
  ['through', 'Au travers du texte', 'Layers'],
  ['topbottom', 'Texte en haut et en bas', 'SeparatorHorizontal'],
  ['behind', 'Derrière le texte', 'SendToBack'],
  ['front', 'Devant le texte', 'BringToFront'],
];

/** Effets de cadre : intensité propre à chaque effet (étiquette, bornes, valeur par défaut). */
export const FRAME_FX = [
  { id: 'none', label: 'Aucun cadre', color: false },
  { id: 'thin', label: 'Cadre fin', k: { label: 'Épaisseur', min: 1, max: 6, def: 1, unit: 'px' }, c: '#1b2333' },
  { id: 'thick', label: 'Cadre épais noir', k: { label: 'Épaisseur', min: 2, max: 16, def: 5, unit: 'px' }, c: '#000000' },
  { id: 'dotted', label: 'Pointillés', k: { label: 'Épaisseur', min: 1, max: 8, def: 3, unit: 'px' }, c: '#1b2333' },
  { id: 'dashed', label: 'Tirets', k: { label: 'Épaisseur', min: 1, max: 8, def: 3, unit: 'px' }, c: '#1b2333' },
  { id: 'double', label: 'Double trait', k: { label: 'Épaisseur', min: 3, max: 14, def: 6, unit: 'px' }, c: '#1b2333' },
  { id: 'rounded', label: 'Contours arrondis', k: { label: 'Arrondi', min: 4, max: 60, def: 16, unit: 'px' }, c: '#1b2333' },
  { id: 'oval', label: 'Ovale', k: { label: 'Épaisseur du trait', min: 0, max: 8, def: 2, unit: 'px' }, c: '#1b2333' },
  { id: 'shadow', label: 'Ombre portée', k: { label: 'Distance de l’ombre', min: 2, max: 30, def: 10, unit: 'px' }, c: '#000000' },
  { id: 'glow', label: 'Lueur', k: { label: 'Rayon de la lueur', min: 4, max: 40, def: 14, unit: 'px' }, c: '#7c3aed' },
  { id: 'photo', label: 'Cadre photo', k: { label: 'Épaisseur du cadre', min: 4, max: 30, def: 10, unit: 'px' }, c: '#ffffff' },
  { id: 'polaroid', label: 'Polaroïd', k: { label: 'Épaisseur du cadre', min: 4, max: 22, def: 9, unit: 'px' }, c: '#ffffff' },
  { id: 'bevel', label: 'Biseauté', k: { label: 'Relief', min: 2, max: 18, def: 8, unit: 'px' }, c: '#8a94a8' },
  { id: 'neon', label: 'Néon', k: { label: 'Intensité du néon', min: 4, max: 36, def: 14, unit: 'px' }, c: '#22d3ee' },
];
const fxById = (id) => FRAME_FX.find((f) => f.id === id) || FRAME_FX[0];

/** CSS du cadre (appliqué sur le corps du média). */
export function frameCss(fx, k, color) {
  const f = fxById(fx);
  if (f.id === 'none') return '';
  const kk = Number.isFinite(+k) && k !== null ? +k : f.k.def;
  const c = /^#[0-9a-f]{3,8}$/i.test(color || '') ? color : f.c;
  switch (f.id) {
    case 'thin': case 'thick': return `border:${kk}px solid ${c}`;
    case 'dotted': return `border:${kk}px dotted ${c}`;
    case 'dashed': return `border:${kk}px dashed ${c}`;
    case 'double': return `border:${kk}px double ${c}`;
    case 'rounded': return `border:2px solid ${c};border-radius:${kk}px;overflow:hidden`;
    case 'oval': return `border:${kk}px solid ${c};border-radius:50%;overflow:hidden`;
    case 'shadow': return `box-shadow:${kk / 2}px ${kk / 2}px ${kk * 1.2}px ${c}99`;
    case 'glow': return `box-shadow:0 0 ${kk}px ${Math.round(kk / 3)}px ${c}`;
    case 'photo': return `border:${kk}px solid ${c};box-shadow:0 3px 12px rgba(0,0,0,.35);background:${c}`;
    case 'polaroid': return `border:${kk}px solid ${c};border-bottom-width:${kk * 3}px;box-shadow:0 3px 12px rgba(0,0,0,.35);background:${c}`;
    case 'bevel': return `border:${kk}px outset ${c}`;
    case 'neon': return `border:2px solid ${c};box-shadow:0 0 ${kk}px ${c},0 0 ${kk * 2}px ${c}88,inset 0 0 ${Math.round(kk / 2)}px ${c}`;
    default: return '';
  }
}

const numAttr = (name, lo, hi) => ({
  default: null,
  parseHTML: (el) => {
    const v = parseFloat(el.getAttribute(name));
    return Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : null;
  },
  renderHTML: (a) => {
    const key = Object.keys(a).find((k) => `data-${k.toLowerCase()}` === name);
    return key && Number.isFinite(+a[key]) && a[key] !== null ? { [name]: a[key] } : {};
  },
});

export const MediaExtras = Extension.create({
  name: 'mediaExtras',
  addGlobalAttributes() {
    // cadre gardé d'un dessin ou d'une forme : « x,y,largeur,hauteur » en proportions de l'objet entier
    const crop = {
      types: ['drawing', 'shape'],
      attributes: { crop: { default: null, parseHTML: (el) => (parseCrop(el.getAttribute('data-crop')) ? el.getAttribute('data-crop') : null), renderHTML: (a) => (a.crop ? { 'data-crop': a.crop } : {}) } },
    };
    const str = (name, attr, valid) => ({
      default: null,
      parseHTML: (el) => {
        const v = el.getAttribute(name);
        return v && (!valid || valid(v)) ? v : null;
      },
      renderHTML: (a) => (a[attr] ? { [name]: a[attr] } : {}),
    });
    return [
      crop,
      {
        types: MEDIA_TYPES,
        attributes: {
          wrap: str('data-wrap', 'wrap', (v) => WRAPS.some((w) => w[0] === v)),
          wside: str('data-wside', 'wside', (v) => v === 'left' || v === 'right'),
          posx: { ...numAttr('data-posx', -5000, 5000), renderHTML: (a) => (Number.isFinite(+a.posx) && a.posx !== null ? { 'data-posx': a.posx } : {}) },
          posy: { ...numAttr('data-posy', -50000, 50000), renderHTML: (a) => (Number.isFinite(+a.posy) && a.posy !== null ? { 'data-posy': a.posy } : {}) },
          zi: { ...numAttr('data-zi', -500, 500), renderHTML: (a) => (Number.isFinite(+a.zi) && a.zi !== null ? { 'data-zi': a.zi } : {}) },
          fx: str('data-fx', 'fx', (v) => FRAME_FX.some((f) => f.id === v)),
          fxk: { ...numAttr('data-fxk', 0, 200), renderHTML: (a) => (Number.isFinite(+a.fxk) && a.fxk !== null ? { 'data-fxk': a.fxk } : {}) },
          fxc: str('data-fxc', 'fxc', (v) => /^#[0-9a-f]{3,8}$/i.test(v)),
          href: str('data-href', 'href', (v) => /^(https?:|mailto:|file:)/i.test(v)),
        },
      },
    ];
  },
});

/** Applique les attributs communs au DOM du média (appelé à chaque mise à jour). */
export function applyMediaExtras(dom, body, node) {
  const a = node.attrs || {};
  const wrap = WRAPS.some((w) => w[0] === a.wrap) ? a.wrap : 'inline';
  dom.dataset.wrap = wrap;
  dom.dataset.side = a.wside === 'right' ? 'right' : 'left';
  if (a.href) dom.dataset.link = a.href;
  else delete dom.dataset.link;
  const zi = Number.isFinite(+a.zi) && a.zi !== null ? +a.zi : 0;
  dom.style.zIndex = wrap === 'behind' ? String(-50 + zi) : wrap === 'front' ? String(20 + zi) : zi ? String(zi) : '';
  if (ABS_WRAPS.has(wrap)) {
    const pm = dom.closest('.ProseMirror');
    const fw = (dom.firstElementChild && dom.firstElementChild.offsetWidth) || 0;
    const fh = (dom.firstElementChild && dom.firstElementChild.offsetHeight) || 0;
    const mx = pm ? Math.max(0, pm.clientWidth - fw) : 100000;
    const my = pm ? Math.max(0, pm.clientHeight - fh) : 100000;
    dom.style.left = `${Math.max(0, Math.min(mx, Number.isFinite(+a.posx) ? +a.posx : 0))}px`;
    dom.style.top = `${Math.max(0, Math.min(my, Number.isFinite(+a.posy) ? +a.posy : 0))}px`;
  } else {
    dom.style.left = '';
    dom.style.top = '';
  }
  const css = frameCss(a.fx, a.fxk, a.fxc);
  if (body.dataset.fxcss !== css) {
    body.dataset.fxcss = css;
    body.style.cssText = css;
  }
  // « Adapté au texte » / « Au travers du texte » : le texte épouse la forme de l'objet
  if (wrap === 'tight' || wrap === 'through') {
    dom.style.shapeOutside = 'margin-box';
    const img = body.querySelector('img');
    const svg = body.querySelector('svg');
    if (img && img.src && /^data:|^blob:|^file:/i.test(img.src)) dom.style.shapeOutside = `url("${img.src}")`;
    else if (svg && !svg.querySelector('foreignObject')) dom.style.shapeOutside = `url("data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(svg))}")`;
    dom.style.shapeImageThreshold = wrap === 'through' ? '0.2' : '0.45';
    dom.style.shapeMargin = wrap === 'through' ? '0px' : '8px';
  } else {
    dom.style.shapeOutside = '';
  }
}

const mediaNodes = (doc) => {
  const out = [];
  doc.descendants((n, pos) => {
    if (MEDIA_TYPES.includes(n.type.name)) out.push({ n, pos });
    return !n.isAtom;
  });
  return out;
};

export function patchMedia(editor, pos, patch) {
  const node = editor.state.doc.nodeAt(pos);
  if (!node || !MEDIA_TYPES.includes(node.type.name)) return false;
  const tr = editor.state.tr.setNodeMarkup(pos, undefined, { ...node.attrs, ...patch });
  editor.view.dispatch(tr.setSelection(NodeSelection.create(tr.doc, pos)));
  return true;
}

function reorder(editor, pos, how) {
  const all = mediaNodes(editor.state.doc);
  const zs = all.map((m) => (Number.isFinite(+m.n.attrs.zi) ? +m.n.attrs.zi : 0));
  const cur = Number.isFinite(+editor.state.doc.nodeAt(pos).attrs.zi) ? +editor.state.doc.nodeAt(pos).attrs.zi : 0;
  const hi = Math.max(0, ...zs);
  const lo = Math.min(0, ...zs);
  const zi = how === 'front' ? hi + 1 : how === 'back' ? lo - 1 : how === 'forward' ? cur + 1 : cur - 1;
  patchMedia(editor, pos, { zi: Math.max(-500, Math.min(500, zi)) });
}

/** Passe en « derrière / devant le texte » en gardant l'objet exactement là où il est affiché. */
function setWrap(editor, pos, mode) {
  const patch = { wrap: mode === 'inline' ? null : mode };
  if (ABS_WRAPS.has(mode)) {
    const dom = editor.view.nodeDOM(pos);
    const z = window.__seyesZoom || 1;
    if (dom && dom.getBoundingClientRect) {
      const r = dom.getBoundingClientRect();
      const pm = editor.view.dom.getBoundingClientRect();
      patch.posx = Math.round((r.left - pm.left) / z);
      patch.posy = Math.round((r.top - pm.top) / z);
    }
  }
  patchMedia(editor, pos, patch);
}

export function openFrameDialog(editor, pos) {
  const node = editor.state.doc.nodeAt(pos);
  if (!node) return;
  const a = node.attrs;
  let fx = a.fx || 'none';
  let k = Number.isFinite(+a.fxk) && a.fxk !== null ? +a.fxk : null;
  let color = a.fxc || null;
  const list = h('div', { class: 'fx-list' });
  const preview = h('div', { class: 'fx-preview' }, h('div', { class: 'fx-sample' }, 'Aperçu'));
  const kRow = h('div', { class: 'fx-row' });
  const cRow = h('div', { class: 'fx-row' });
  const redraw = () => {
    const f = fxById(fx);
    const sample = preview.firstChild;
    sample.style.cssText = frameCss(fx, k, color);
    list.querySelectorAll('.fx-item').forEach((el) => el.classList.toggle('on', el.dataset.id === fx));
    kRow.replaceChildren();
    cRow.replaceChildren();
    if (f.k) {
      const val = k ?? f.k.def;
      const input = h('input', { type: 'range', min: String(f.k.min), max: String(f.k.max), step: '1', value: String(val) });
      const out = h('span', { class: 'range-val' }, `${val} ${f.k.unit}`);
      input.oninput = () => {
        k = +input.value;
        out.textContent = `${k} ${f.k.unit}`;
        sample.style.cssText = frameCss(fx, k, color);
      };
      kRow.append(h('label', {}, f.k.label), input, out);
      const cf = colorField(color || f.c, (c) => {
        color = c;
        sample.style.cssText = frameCss(fx, k, color);
      });
      cRow.append(h('label', {}, 'Couleur'), cf);
    }
  };
  for (const f of FRAME_FX) {
    const item = h('button', { class: 'fx-item', type: 'button', 'data-id': f.id }, h('span', { class: 'fx-thumb', style: frameCss(f.id, null, null) }), f.label);
    item.onclick = () => {
      fx = f.id;
      k = null;
      color = null;
      redraw();
    };
    list.append(item);
  }
  redraw();
  openModal({
    title: 'Style et cadre',
    body: h('div', { class: 'fx-dialog' }, list, h('div', { class: 'fx-side' }, preview, kRow, cRow)),
    actions: [
      { label: 'Annuler', run: (close) => close(null) },
      { label: 'Appliquer', primary: true, run: (close) => {
        patchMedia(editor, pos, { fx: fx === 'none' ? null : fx, fxk: fx === 'none' ? null : k, fxc: fx === 'none' ? null : color });
        close('ok');
      } },
    ],
  });
}

export async function editLink(editor, pos) {
  const node = editor.state.doc.nodeAt(pos);
  if (!node) return;
  const cur = node.attrs.href || '';
  const v = await promptModal('Lien de l’objet', cur, 'https://… (laisser vide pour retirer le lien)');
  if (v === null || v === undefined) return;
  const url = String(v).trim();
  if (!url) return void patchMedia(editor, pos, { href: null });
  const full = /^(https?:|mailto:|file:)/i.test(url) ? url : `https://${url}`;
  if (!/^(https?:|mailto:|file:)/i.test(full)) return toast('Adresse invalide', 'error');
  patchMedia(editor, pos, { href: full });
  toast('Lien ajouté (Ctrl + clic sur l’objet pour l’ouvrir)');
}

/** Sous-menus clic droit : habillage, plan, style / cadre, lien. */
export function mediaExtraItems(editor, pos) {
  const node = editor.state.doc.nodeAt(pos);
  if (!node) return [];
  const a = node.attrs;
  const wrap = WRAPS.some((w) => w[0] === a.wrap) ? a.wrap : 'inline';
  const floating = FLOAT_WRAPS.has(wrap);
  return [
    {
      icon: 'WrapText', label: 'Habillage du texte',
      items: [
        ...WRAPS.map(([id, label, ic]) => ({ icon: ic, label, on: wrap === id, run: () => setWrap(editor, pos, id) })),
        floating ? '-' : null,
        floating ? { icon: 'AlignLeft', label: 'Objet à gauche', on: a.wside !== 'right', run: () => patchMedia(editor, pos, { wside: 'left' }) } : null,
        floating ? { icon: 'AlignRight', label: 'Objet à droite', on: a.wside === 'right', run: () => patchMedia(editor, pos, { wside: 'right' }) } : null,
      ].filter(Boolean),
    },
    {
      icon: 'Layers', label: 'Ordre (profondeur du plan)',
      items: [
        { icon: 'BringToFront', label: 'Premier plan', run: () => reorder(editor, pos, 'front') },
        { icon: 'ArrowUpToLine', label: 'Avancer d’un plan', run: () => reorder(editor, pos, 'forward') },
        { icon: 'ArrowDownToLine', label: 'Reculer d’un plan', run: () => reorder(editor, pos, 'backward') },
        { icon: 'SendToBack', label: 'Second plan', run: () => reorder(editor, pos, 'back') },
      ],
    },
    {
      icon: 'Frame', label: 'Style et cadre',
      items: [
        ...FRAME_FX.slice(0, 8).map((f) => ({ label: f.label, on: (a.fx || 'none') === f.id, run: () => patchMedia(editor, pos, { fx: f.id === 'none' ? null : f.id, fxk: null, fxc: null }) })),
        '-',
        { icon: 'SlidersHorizontal', label: 'Plus d’effets, intensité et couleur…', run: () => openFrameDialog(editor, pos) },
      ],
    },
    { icon: 'Link', label: a.href ? 'Modifier le lien…' : 'Ajouter un lien…', run: () => editLink(editor, pos) },
    a.href ? { icon: 'Unlink', label: 'Supprimer le lien', run: () => patchMedia(editor, pos, { href: null }) } : null,
    '-',
  ].filter(Boolean);
}
