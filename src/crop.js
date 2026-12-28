// Rognage d'une image : cadre à 8 poignées ; tout ce qui sort du cadre est retiré de l'image (1.5.1).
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

export function cropImage(editor, pos) {
  if (blocked('crop')) return;
  const node = editor.state.doc.nodeAt(pos);
  if (!node || node.type.name !== 'image') return toast('Sélectionne une image à rogner.', 'warning');
  const onPage = editor.view.nodeDOM(pos);
  const shownW = +node.attrs.width || onPage?.querySelector?.('img')?.offsetWidth || onPage?.offsetWidth || 0;
  let frame = { x: 0, y: 0, w: 1, h: 1 };
  const img = h('img', { src: node.attrs.src, alt: '', draggable: 'false' });
  const box = h('div', { class: 'crop-frame' }, ...HANDLES.map((d) => h('i', { class: `crop-h crop-${d}`, 'data-h': d })));
  const stage = h('div', { class: 'crop-stage' }, img, box);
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

  const apply = (close) => {
    const nw = img.naturalWidth;
    const nh = img.naturalHeight;
    if (!nw || !nh) return toast('Image illisible.', 'error');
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

  openModal({
    title: 'Rogner l’image',
    body: h('div', { class: 'crop-body' }, h('p', { class: 'modal-text' }, 'Tire les poignées : tout ce qui sort du cadre est retiré.'), stage),
    wide: true,
    actions: [
      { label: 'Annuler', run: (close) => close() },
      { label: 'Rogner', primary: true, run: apply },
    ],
  });
}
