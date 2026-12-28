// Rognage d'une image : cadre à 8 poignées ; tout ce qui sort du cadre est retiré de l'image (1.5.1).
import { composeCrop, parseCrop } from './crop-math.js';
import { NodeSelection } from '@tiptap/pm/state';
import { h, openModal, toast } from './modal.js';
import { blocked } from './feature-lock.js';

const HANDLES = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];
const MIN = 0.02; // taille minimale du cadre, en proportion de l'image

/** Nouveau cadre (proportions 0..1) après avoir tiré la poignée `handle` de (dx, dy). */
export function moveFrame(f, handle, dx, dy) {
  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
  if (handle === 'move') return { ...f, x: clamp(f.x + dx, 0, 1 - f.w), y: clamp(f.y + dy, 0, 1 - f.h) };
  let { x, y } = f;
  let r = x + f.w;
  let b = y + f.h;
  if (handle.includes('w')) x = clamp(x + dx, 0, r - MIN);
  if (handle.includes('e')) r = clamp(r + dx, x + MIN, 1);
  if (handle.includes('n')) y = clamp(y + dy, 0, b - MIN);
  if (handle.includes('s')) b = clamp(b + dy, y + MIN, 1);
  return { x, y, w: r - x, h: b - y };
}

/** Cadre à 8 poignées posé sur un aperçu. Renvoie l'élément et le cadre choisi. */
function cropStage(preview) {
  let frame = { x: 0, y: 0, w: 1, h: 1 };
  const box = h('div', { class: 'crop-frame' }, ...HANDLES.map((d) => h('i', { class: `crop-h crop-${d}`, 'data-h': d })));
  const stage = h('div', { class: 'crop-stage' }, preview, box);
  const paint = () => Object.assign(box.style, { left: `${frame.x * 100}%`, top: `${frame.y * 100}%`, width: `${frame.w * 100}%`, height: `${frame.h * 100}%` });
  paint();
  box.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    const handle = e.target.dataset.h || 'move';
    const start = { x: e.clientX, y: e.clientY, frame };
    const size = stage.getBoundingClientRect();
    const move = (ev) => {
      frame = moveFrame(start.frame, handle, (ev.clientX - start.x) / size.width, (ev.clientY - start.y) / size.height);
      paint();
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  });
  return { stage, frame: () => frame };
}

const dialog = (title, note, stage, apply) => openModal({
  title,
  body: h('div', { class: 'crop-body' }, h('p', { class: 'modal-text' }, note), stage),
  wide: true,
  actions: [
    { label: 'Annuler', run: (close) => close() },
    { label: 'Rogner', primary: true, run: apply },
  ],
});

/** Dessins et formes : la partie hors du cadre n'est plus affichée ni exportée. */
function cropVector(editor, pos, node) {
  if (blocked('crop-vector')) return;
  const dom = editor.view.nodeDOM(pos);
  const source = dom?.querySelector?.('.media-body');
  const w = source?.offsetWidth;
  const hgt = source?.offsetHeight;
  if (!w || !hgt) return toast('Objet introuvable.', 'error');
  const scale = Math.min(1, (window.innerWidth * 0.6) / w, (window.innerHeight * 0.55) / hgt);
  const copy = source.cloneNode(true);
  Object.assign(copy.style, { width: `${w}px`, height: `${hgt}px`, transform: `scale(${scale})`, transformOrigin: '0 0' });
  const preview = h('div', { class: 'crop-preview' }, copy);
  Object.assign(preview.style, { width: `${w * scale}px`, height: `${hgt * scale}px` });
  const area = cropStage(preview);
  const drawing = node.type.name === 'drawing';
  dialog(drawing ? 'Rogner le dessin' : 'Rogner la forme', 'Tire les poignées : tout ce qui sort du cadre est retiré de la page.', area.stage, (close) => {
    const current = editor.state.doc.nodeAt(pos);
    if (!current || current.type !== node.type) return close();
    const frame = area.frame();
    const size = { [drawing ? 'dw' : 'w']: Math.max(1, Math.round(w * frame.w)), [drawing ? 'dh' : 'h']: Math.max(1, Math.round(hgt * frame.h)) };
    const tr = editor.state.tr.setNodeMarkup(pos, undefined, { ...current.attrs, ...size, crop: composeCrop(current.attrs.crop, frame) });
    editor.view.dispatch(tr.setSelection(NodeSelection.create(tr.doc, pos)));
    close();
  });
}

/** Rend à un dessin ou une forme sa partie masquée, à la même échelle. */
export function uncrop(editor, pos) {
  const node = editor.state.doc.nodeAt(pos);
  const c = parseCrop(node?.attrs.crop);
  if (!c) return;
  const body = editor.view.nodeDOM(pos)?.querySelector?.('.media-body');
  const drawing = node.type.name === 'drawing';
  const size = body ? { [drawing ? 'dw' : 'w']: Math.round(body.offsetWidth / c.w), [drawing ? 'dh' : 'h']: Math.round(body.offsetHeight / c.h) } : {};
  editor.view.dispatch(editor.state.tr.setNodeMarkup(pos, undefined, { ...node.attrs, ...size, crop: null }));
}

export function cropObject(editor, pos) {
  const node = editor.state.doc.nodeAt(pos);
  if (node?.type.name === 'drawing' || node?.type.name === 'shape') return cropVector(editor, pos, node);
  if (blocked('crop')) return;
  if (!node || node.type.name !== 'image') return toast('Sélectionne une image, un dessin ou une forme.', 'warning');
  const onPage = editor.view.nodeDOM(pos);
  const shownW = +node.attrs.width || onPage?.querySelector?.('img')?.offsetWidth || onPage?.offsetWidth || 0;
  const img = h('img', { src: node.attrs.src, alt: '', draggable: 'false' });
  const area = cropStage(img);

  const apply = (close) => {
    const nw = img.naturalWidth;
    const nh = img.naturalHeight;
    if (!nw || !nh) return toast('Image illisible.', 'error');
    const frame = area.frame();
    const sx = Math.round(frame.x * nw);
    const sy = Math.round(frame.y * nh);
    const sw = Math.max(1, Math.round(frame.w * nw));
    const sh = Math.max(1, Math.round(frame.h * nh));
    const canvas = h('canvas', { width: sw, height: sh });
    canvas.getContext('2d').drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
    let src;
    try {
      src = canvas.toDataURL(/^data:image\/jpe?g/i.test(node.attrs.src) ? 'image/jpeg' : 'image/png', 0.92);
    } catch (_) {
      return toast('Cette image vient d’un site et ne peut pas être rognée : enregistre-la puis insère le fichier.', 'error');
    }
    const current = editor.state.doc.nodeAt(pos);
    if (!current || current.attrs.src !== node.attrs.src) return close();
    // l'échelle à l'écran reste la même : l'image ne grossit pas après le rognage
    const width = shownW ? Math.max(1, Math.round(shownW * (sw / nw))) : null;
    const height = width ? Math.max(1, Math.round(width * (sh / sw))) : null;
    const tr = editor.state.tr.setNodeMarkup(pos, undefined, { ...current.attrs, src, width, height });
    editor.view.dispatch(tr.setSelection(NodeSelection.create(tr.doc, pos)));
    close();
  };

  dialog('Rogner l’image', 'Tire les poignées : tout ce qui sort du cadre est retiré.', area.stage, apply);
}
