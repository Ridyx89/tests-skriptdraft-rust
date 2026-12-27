import { blocked, isBlocked } from './feature-lock.js';
import { h } from './modal.js';
import { icon } from './toolbar.js';
import { showContextMenu } from './ctxmenu.js';
import { PAGE } from './editor.js';

const COLORS = [
  ['Jaune', '#fff3a8'], ['Rose', '#ffd6e0'], ['Bleu', '#cfeeff'], ['Vert', '#d5f5d0'], ['Violet', '#e6dcff'], ['Orange', '#ffe0b8'], ['Blanc', '#ffffff'], ['Sans fond', ''],
];
const GAP_MM = 14;
const MM = 96 / 25.4;
const uid = () => Math.random().toString(36).slice(2, 9);

export function createAnnotations({ paper, getPages, getZoom, onChange, canEdit }) {
  const layer = h('div', { id: 'notes' });
  let notes = [];
  let placing = false;
  let timer = 0;
  let observers = [];

  const changed = () => {
    clearTimeout(timer);
    timer = setTimeout(() => onChange(notes), 250);
  };
  const stride = () => PAGE.H + GAP_MM;
  const pageOf = (n) => Math.max(0, Math.min(getPages() - 1, n.page || 0));

  function place(el, n) {
    el.style.left = `${n.x}mm`;
    el.style.top = `calc(${pageOf(n)} * (var(--P) + var(--G)) + ${n.y}mm)`;
    el.style.width = `${n.w}mm`;
    el.style.minHeight = `${n.h}mm`;
  }

  function build(n) {
    const bar = h('div', { class: 'note-bar', title: 'Glisser pour déplacer' }, icon('GripHorizontal'));
    const del = h('button', { class: 'note-x', type: 'button', title: 'Supprimer l\'annotation' }, icon('X'));
    const body = h('div', { class: 'note-body', contenteditable: 'plaintext-only', spellcheck: 'true', 'data-placeholder': 'Annotation…' });
    body.textContent = n.text || '';
    const el = h('div', { class: `note ${n.color ? '' : 'plain'}`, 'data-id': n.id }, bar, del, body);
    if (n.color) el.style.setProperty('--note-bg', n.color);
    place(el, n);

    body.addEventListener('input', () => {
      n.text = body.textContent;
      changed();
    });
    body.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Escape') body.blur();
    });
    del.addEventListener('click', () => remove(n.id));

    bar.addEventListener('pointerdown', (e) => {
      if (blocked('annotation-drag')) return;
      if (!canEdit()) return;
      e.preventDefault();
      bar.setPointerCapture(e.pointerId);
      const z = getZoom();
      const sx = e.clientX;
      const sy = e.clientY;
      const ox = n.x;
      const oyAbs = pageOf(n) * stride() + n.y;
      el.classList.add('dragging');
      const move = (ev) => {
        const x = ox + (ev.clientX - sx) / MM / z;
        const yAbs = oyAbs + (ev.clientY - sy) / MM / z;
        const pg = Math.max(0, Math.min(getPages() - 1, Math.floor((yAbs + 4) / stride())));
        n.page = pg;
        n.x = Math.round(Math.max(-2, Math.min(PAGE.W - 6, x)) * 10) / 10;
        n.y = Math.round(Math.max(0, Math.min(PAGE.H - 6, yAbs - pg * stride())) * 10) / 10;
        place(el, n);
      };
      const up = () => {
        bar.removeEventListener('pointermove', move);
        bar.removeEventListener('pointerup', up);
        el.classList.remove('dragging');
        changed();
      };
      bar.addEventListener('pointermove', move);
      bar.addEventListener('pointerup', up);
    });

    if (window.ResizeObserver) {
      let first = true;
      const ro = new ResizeObserver(() => {
        if (first) return void (first = false);
        const r = el.getBoundingClientRect();
        const z = getZoom();
        n.w = Math.round((r.width / MM / z) * 10) / 10;
        n.h = Math.round((r.height / MM / z) * 10) / 10;
        changed();
      });
      ro.observe(el);
      observers.push(ro);
    }

    el.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      e.stopPropagation();
      showContextMenu(e.clientX, e.clientY, [
        { title: 'Annotation' },
        ...COLORS.map(([name, c]) => ({
          label: name,
          swatch: c || 'transparent',
          on: (n.color || '') === c,
          run: () => {
            n.color = c;
            el.classList.toggle('plain', !c);
            if (c) el.style.setProperty('--note-bg', c);
            changed();
          },
        })),
        '-',
        { icon: 'Copy', label: 'Dupliquer', run: () => add(n.page, n.x + 6, n.y + 6, n.text, n.color) },
        { icon: 'Trash2', label: 'Supprimer', danger: true, run: () => remove(n.id) },
      ]);
    });
    return el;
  }

  function render() {
    observers.forEach((ro) => ro.disconnect());
    observers = [];
    layer.replaceChildren(...notes.map(build));
  }

  function relayout() {
    layer.querySelectorAll('.note').forEach((el) => {
      const n = notes.find((x) => x.id === el.dataset.id);
      if (n) place(el, n);
    });
  }
  function remove(id) {
    notes = notes.filter((n) => n.id !== id);
    render();
    changed();
  }
  function add(page, x, y, text = '', color = '#fff3a8') {
    const n = { id: uid(), page, x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, w: 38, h: 12, text, color };
    notes.push(n);
    render();
    changed();
    const body = layer.querySelector(`.note[data-id="${n.id}"] .note-body`);
    if (body) body.focus();
    return n;
  }

  function pointToPage(clientX, clientY) {
    const r = paper.getBoundingClientRect();
    const z = getZoom();
    const x = (clientX - r.left) / MM / z;
    const yAbs = (clientY - r.top) / MM / z;
    const pg = Math.max(0, Math.min(getPages() - 1, Math.floor(yAbs / stride())));
    return { page: pg, x, y: yAbs - pg * stride() };
  }
  const inMargin = ({ x, y }) => x < PAGE.marginX - 1 || y < PAGE.TOP - 1 || y > PAGE.TOP + PAGE.LINE * PAGE.LINES + 1;
  const inSideMargin = ({ x, y }) => (x < PAGE.marginX - 1 || x > PAGE.W - PAGE.marginRight + 1) && y >= PAGE.TOP - 1 && y <= PAGE.TOP + PAGE.LINE * PAGE.LINES + 1;

  function setPlacing(on) {
    placing = !!on;
    paper.classList.toggle('placing-note', placing);
  }
  paper.addEventListener(
    'mousedown',
    (e) => {
      if (!placing || e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      const p = pointToPage(e.clientX, e.clientY);
      setPlacing(false);
      add(p.page, Math.min(p.x, PAGE.W - 40), Math.min(p.y, PAGE.H - 14));
    },
    true
  );
  paper.addEventListener('dblclick', (e) => {
    if (isBlocked('annotation-dblclick')) return;
    if (!canEdit() || e.target.closest('.note')) return;
    const p = pointToPage(e.clientX, e.clientY);
    if (!inSideMargin(p)) return;
    e.preventDefault();
    add(p.page, Math.min(Math.max(1, p.x - 2), PAGE.W - 40), Math.min(Math.max(1, p.y - 3), PAGE.H - 14));
  });
  document.addEventListener('keydown', (e) => e.key === 'Escape' && placing && setPlacing(false));

  return {
    el: layer,
    set(list) {
      notes = (Array.isArray(list) ? list : []).map((n) => ({ id: n.id || uid(), page: +n.page || 0, x: +n.x || 0, y: +n.y || 0, w: +n.w || 38, h: +n.h || 12, text: String(n.text || ''), color: n.color == null ? '#fff3a8' : n.color }));
      render();
    },
    list: () => notes,
    relayout,
    startPlacing: () => setPlacing(true),
    cancelPlacing: () => setPlacing(false),
    isPlacing: () => placing,
    addAt: (clientX, clientY) => {
      const p = pointToPage(clientX, clientY);
      add(p.page, Math.min(p.x, PAGE.W - 40), Math.min(p.y, PAGE.H - 14));
    },
    pointToPage,
    inMargin,
    inSideMargin,
    flush: () => {
      clearTimeout(timer);
      onChange(notes);
    },
  };
}
