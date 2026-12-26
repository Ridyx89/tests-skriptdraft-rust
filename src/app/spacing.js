import { editor, state } from './core.js';
import { h, openModal } from '../modal.js';
import { menu } from '../toolbar.js';
import { pageGeometry } from '../format.js';
import { setPage } from './pages.js';

export let spacingScope = 'sel';

export 
const PT_PX = 96 / 72;

export const LINE_PRESETS = [1, 1.15, 1.5, 2, 2.5, 3];

export const lineLabel = (n) => (Number.isInteger(n) ? n.toFixed(1) : String(n)).replace('.', ',');

export 
function currentSpacing(scope = spacingScope) {
  const p = state.page;
  const rule = p.lineRule || 'multiple';
  const out = { rule, value: rule === 'multiple' ? +p.lineSpacing || 1 : +p.lineValue || 18, before: +p.spaceBefore || 0, after: +p.spaceAfter || 0 };
  if (scope === 'doc') return out;
  const $f = editor.state.selection.$from;
  const a = $f.depth >= 1 ? $f.node(1).attrs : {};
  if (a.lineRule) {
    out.rule = a.lineRule;
    out.value = +a.lineValue || 18;
  } else if (a.lineSpacing != null) {
    out.rule = 'multiple';
    out.value = +a.lineSpacing;
  }
  if (a.spaceBefore != null) out.before = +a.spaceBefore;
  if (a.spaceAfter != null) out.after = +a.spaceAfter;
  return out;
}

export 
function applySpacing(scope, s) {
  const blockPatch = {};
  const pagePatch = {};
  if (s.rule !== undefined) {
    if (s.rule === 'multiple') {
      Object.assign(blockPatch, { lineRule: null, lineSpacing: s.value, lineValue: null });
      Object.assign(pagePatch, { lineRule: 'multiple', lineSpacing: s.value });
    } else {
      Object.assign(blockPatch, { lineRule: s.rule, lineValue: s.value, lineSpacing: null });
      Object.assign(pagePatch, { lineRule: s.rule, lineValue: s.value });
    }
  }
  if (s.before !== undefined) (blockPatch.spaceBefore = s.before), (pagePatch.spaceBefore = s.before);
  if (s.after !== undefined) (blockPatch.spaceAfter = s.after), (pagePatch.spaceAfter = s.after);
  if (scope === 'doc') {
    
    const clear = {};
    for (const k of Object.keys(blockPatch)) clear[k] = null;
    editor.chain().setBlockSpacing(clear, { all: true }).run();
    setPage(pagePatch);
  } else {
    editor.chain().focus().setBlockSpacing(blockPatch).run();
  }
}

export function spacingMenu(anchor) {
  const cur = currentSpacing();
  const reopen = (sc) => () => {
    spacingScope = sc;
    setTimeout(() => spacingMenu(anchor), 0);
  };
  menu(anchor, [
    { title: 'Appliquer à' },
    { label: 'Sélection / paragraphe', on: spacingScope === 'sel', run: reopen('sel') },
    { label: 'Tout le document', on: spacingScope === 'doc', run: reopen('doc') },
    '-',
    ...LINE_PRESETS.map((n) => ({
      label: lineLabel(n),
      preview: h('span', { class: 'menu-preview spacing-mini', style: `--spacing:${n}` }, h('i'), h('i'), h('i')),
      on: cur.rule === 'multiple' && Math.abs(cur.value - n) < 0.001,
      run: () => applySpacing(spacingScope, { rule: 'multiple', value: n }),
    })),
    { label: 'Options d\'interligne…', run: () => openSpacingDialog() },
    '-',
    { label: cur.before > 0 ? 'Supprimer l\'espace avant le paragraphe' : 'Ajouter de l\'espace avant le paragraphe', run: () => applySpacing(spacingScope, { before: cur.before > 0 ? 0 : 12 }) },
    { label: cur.after > 0 ? 'Supprimer l\'espace après le paragraphe' : 'Ajouter de l\'espace après le paragraphe', run: () => applySpacing(spacingScope, { after: cur.after > 0 ? 0 : 12 }) },
    spacingScope === 'sel' ? '-' : null,
    spacingScope === 'sel' ? { label: 'Rétablir le réglage du document', run: () => editor.chain().focus().setBlockSpacing({ lineSpacing: null, lineRule: null, lineValue: null, spaceBefore: null, spaceAfter: null }).run() } : null,
  ].filter(Boolean));
}

export function openSpacingDialog() {
  let scope = spacingScope;
  const gridPx = (pageGeometry(state.page).LINE * 96) / 25.4;
  const RULES = [['m1', 'Simple (1 ligne)'], ['m1.15', '1,15'], ['m1.5', '1,5 ligne'], ['m2', 'Double (2 lignes)'], ['atleast', 'Au moins'], ['exact', 'Exactement'], ['multiple', 'Multiple']];
  const isPt = (r) => r === 'atleast' || r === 'exact';
  const isPreset = (r) => r[0] === 'm' && r !== 'multiple';

  const sBtn = { sel: h('button', { class: 'seg', type: 'button' }, 'Sélection / paragraphe'), doc: h('button', { class: 'seg', type: 'button' }, 'Tout le document') };
  const before = h('input', { class: 'input sm', type: 'number', min: '0', max: '200', step: '1' });
  const after = h('input', { class: 'input sm', type: 'number', min: '0', max: '200', step: '1' });
  const ruleSel = h('select', { class: 'tb-select wide' }, ...RULES.map(([v, l]) => h('option', { value: v }, l)));
  const valIn = h('input', { class: 'input sm', type: 'number', min: '0.5', max: '300', step: '0.05' });
  const unit = h('span', { class: 'sp-unit' }, '×');
  const preview = h('div', { class: 'sp-preview' });
  let prevRule = 'm1';

  const read = () => {
    const r = ruleSel.value;
    const b = Math.max(0, Math.min(200, +before.value || 0));
    const a = Math.max(0, Math.min(200, +after.value || 0));
    if (isPreset(r)) return { rule: 'multiple', value: +r.slice(1), before: b, after: a };
    const v = +valIn.value;
    if (r === 'multiple') return { rule: 'multiple', value: Math.max(0.5, Math.min(5, v || 1)), before: b, after: a };
    return { rule: r, value: Math.max(1, Math.min(300, v || 18)), before: b, after: a };
  };
  const drawPreview = () => {
    const v = read();
    const k = 0.62;
    const lh = v.rule === 'multiple' ? v.value * gridPx : v.rule === 'exact' ? v.value * PT_PX : Math.max(v.value * PT_PX, gridPx);
    const ghostLh = gridPx * k;
    const ghost = (t) => h('div', { class: 'sp-p ghost', style: `line-height:${ghostLh.toFixed(1)}px;max-height:${(ghostLh * 2).toFixed(1)}px` }, t.repeat(6));
    preview.replaceChildren(
      ghost('Paragraphe précédent '),
      h('div', { class: 'sp-p cur', style: `line-height:${(lh * k).toFixed(1)}px;padding-top:${(v.before * PT_PX * k).toFixed(1)}px;padding-bottom:${(v.after * PT_PX * k).toFixed(1)}px` }, 'Texte exemple '.repeat(16)),
      ghost('Paragraphe suivant ')
    );
  };
  const syncVal = () => {
    const r = ruleSel.value;
    if (isPreset(r)) {
      valIn.disabled = true;
      valIn.value = r.slice(1);
    } else {
      valIn.disabled = false;
      if (isPt(r) !== isPt(prevRule)) valIn.value = isPt(r) ? 18 : 1;
    }
    unit.textContent = isPt(r) ? 'pt' : '×';
    valIn.step = isPt(r) ? '1' : '0.05';
    prevRule = r;
  };
  const load = (c) => {
    before.value = c.before;
    after.value = c.after;
    const preset = c.rule === 'multiple' && [1, 1.15, 1.5, 2].find((n) => Math.abs(n - c.value) < 0.001);
    ruleSel.value = c.rule === 'multiple' ? (preset ? `m${preset}` : 'multiple') : c.rule;
    valIn.value = c.value;
    prevRule = ruleSel.value;
    syncVal();
    drawPreview();
  };
  const setScope = (sc) => {
    scope = sc;
    sBtn.sel.classList.toggle('on', sc === 'sel');
    sBtn.doc.classList.toggle('on', sc === 'doc');
    load(currentSpacing(sc));
  };
  sBtn.sel.onclick = () => setScope('sel');
  sBtn.doc.onclick = () => setScope('doc');
  ruleSel.addEventListener('change', () => (syncVal(), drawPreview()));
  [before, after, valIn].forEach((i) => i.addEventListener('input', drawPreview));

  const lab = (text, ctl, suffix) => h('label', { class: 'field' }, h('span', { class: 'field-lab' }, text), ctl);
  const body = h(
    'div',
    { class: 'sp-dialog' },
    h('div', { class: 'sp-sec' }, 'Appliquer à'),
    h('div', { class: 'seg-group' }, sBtn.sel, sBtn.doc),
    h('div', { class: 'sp-sec' }, 'Espacement'),
    h('div', { class: 'sp-grid' }, lab('Avant (pt)', before), lab('Après (pt)', after), lab('Interligne', ruleSel), lab('De', h('div', { class: 'sp-val' }, valIn, unit))),
    h('div', { class: 'sp-sec' }, 'Aperçu'),
    preview
  );
  setScope(scope);
  openModal({
    title: 'Options d\'interligne',
    body,
    actions: [
      {
        label: 'Réinitialiser',
        left: true,
        run: (close) => {
          if (scope === 'doc') applySpacing('doc', { rule: 'multiple', value: 1, before: 0, after: 0 });
          else editor.chain().focus().setBlockSpacing({ lineSpacing: null, lineRule: null, lineValue: null, spaceBefore: null, spaceAfter: null }).run();
          close(true);
        },
      },
      { label: 'Annuler', run: (close) => close(null) },
      {
        label: 'OK',
        primary: true,
        run: (close) => {
          spacingScope = scope;
          applySpacing(scope, read());
          close(true);
        },
      },
    ],
  });
}
