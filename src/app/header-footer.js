import { blocked, isBlocked } from '../feature-lock.js';
import { PAGE } from '../editor.js';
import { ann, state, editor } from './core.js';
import { h, openModal } from '../modal.js';
import { needDoc } from './import-export.js';
import { paper } from './layout.js';
import { setPage } from './pages.js';

export function headerFooterDialog() {
  if (blocked('header-footer')) return;
  if (!needDoc()) return;
  const p = state.page;
  const inp = (v) => h('input', { class: 'input', type: 'text', value: v || '', spellcheck: 'false' });
  const H = { l: inp(p.header.l), c: inp(p.header.c), r: inp(p.header.r) };
  const F = { l: inp(p.footer.l), c: inp(p.footer.c), r: inp(p.footer.r) };
  const sel = (opts, val) => {
    const el = h('select', { class: 'input' }, ...opts.map(([v, l]) => h('option', { value: v }, l)));
    el.value = val;
    return el;
  };
  const pos = sel([['bottom', 'En bas de page'], ['top', 'En haut de page'], ['none', 'Pas de numéro']], p.numPos);
  const align = sel([['left', 'À gauche'], ['center', 'Au centre'], ['right', 'À droite']], p.numAlign);
  const fmt = sel([['n', '1'], ['n/N', '1 / 3'], ['Page n', 'Page 1'], ['Page n sur N', 'Page 1 sur 3']], p.numFormat);
  const trio = (O) => h('div', { class: 'trio' }, h('label', { class: 'field' }, h('span', { class: 'field-lab' }, 'Gauche'), O.l), h('label', { class: 'field' }, h('span', { class: 'field-lab' }, 'Centre'), O.c), h('label', { class: 'field' }, h('span', { class: 'field-lab' }, 'Droite'), O.r));
  const body = h(
    'div',
    { class: 'set-body' },
    h('div', { class: 'set-sub' }, 'En-tête (en haut de chaque page)'),
    trio(H),
    h('div', { class: 'set-sub' }, 'Pied de page (en bas de chaque page)'),
    trio(F),
    h('p', { class: 'set-note' }, 'Variables : {page} {pages} {title} {subject} {date}'),
    h('div', { class: 'set-sub' }, 'Numéro de page'),
    h('div', { class: 'trio' }, h('label', { class: 'field' }, h('span', { class: 'field-lab' }, 'Position'), pos), h('label', { class: 'field' }, h('span', { class: 'field-lab' }, 'Alignement'), align), h('label', { class: 'field' }, h('span', { class: 'field-lab' }, 'Format'), fmt))
  );
  openModal({
    title: 'En-tête, pied de page et numéro',
    body,
    wide: true,
    actions: [
      { label: 'Annuler', run: (c) => c() },
      {
        label: 'Appliquer',
        primary: true,
        run: (close) => {
          close();
          const g = (O) => ({ l: O.l.value, c: O.c.value, r: O.r.value });
          setPage({ header: g(H), footer: g(F), numPos: pos.value, numAlign: align.value, numFormat: fmt.value });
        },
      },
    ],
  });
}

export function initHeaderFooter() {
  paper.addEventListener('dblclick', (e) => {
    if (isBlocked('hf-dblclick') || !state.path || e.target.closest('.note')) return;
    const pt = ann.pointToPage(e.clientX, e.clientY);
    const textBottom = PAGE.TOP + PAGE.LINE * PAGE.LINES;
    if (pt.x >= 0 && pt.x <= PAGE.W && (pt.y < PAGE.TOP - 1 || pt.y > textBottom + 1)) {
      e.preventDefault();
      headerFooterDialog();
    }
  });
  // double-clic dans une zone vide de la page : on y place le curseur
  paper.addEventListener('dblclick', (e) => {
    if (!state.path || !editor || !editor.isEditable || e.target.closest('.note, .media')) return;
    const pt = ann.pointToPage(e.clientX, e.clientY);
    if (ann.inSideMargin(pt) || pt.y < PAGE.TOP - 1 || pt.y > PAGE.TOP + PAGE.LINE * PAGE.LINES + 1) return;
    const view = editor.view;
    const end = () => view.state.doc.content.size - 1;
    if (e.clientY <= view.coordsAtPos(end()).bottom) return;
    e.preventDefault();
    for (let n = 0; n < 60 && view.coordsAtPos(end()).bottom < e.clientY; n++) {
      editor.commands.insertContentAt(view.state.doc.content.size, { type: 'paragraph' });
    }
    editor.commands.focus('end');
    const top = view.coordsAtPos(end()).top;
    for (let n = 0; n < 40 && view.coordsAtPos(end()).left < e.clientX; n++) {
      view.dispatch(view.state.tr.insertText('\t', end()));
      const c = view.coordsAtPos(end());
      if (c.top > top + 4 || c.left > e.clientX + 8) {
        view.dispatch(view.state.tr.delete(end() - 1, end()));
        break;
      }
    }
    editor.commands.focus('end');
  });
}
