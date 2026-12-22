import { Extension } from '@tiptap/core';
import { Plugin, PluginKey, TextSelection } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import { h } from './modal.js';

const key = new PluginKey('seyesFind');

function compute(doc, q, cs, whole) {
  const matches = [];
  if (!q) return matches;
  const needle = cs ? q : q.toLowerCase();
  const isW = (c) => !!c && /[\p{L}\p{N}_]/u.test(c);
  doc.descendants((node, pos) => {
    if (!node.isTextblock) return true;
    const text = node.textBetween(0, node.content.size, '\n', '\ufffc');
    
    const hay = cs ? text : Array.from(text, (c) => { const l = c.toLowerCase(); return l.length === c.length ? l : c; }).join('');
    let i = 0;
    while ((i = hay.indexOf(needle, i)) >= 0) {
      if (!whole || (!isW(hay[i - 1]) && !isW(hay[i + needle.length]))) matches.push({ from: pos + 1 + i, to: pos + 1 + i + needle.length });
      i += Math.max(1, needle.length);
    }
    return false;
  });
  return matches;
}
function build(doc, st) {
  const decos = st.matches.map((m, i) => Decoration.inline(m.from, m.to, { class: i === st.cur ? 'find-hit find-cur' : 'find-hit' }));
  return DecorationSet.create(doc, decos);
}

export const FindExtension = Extension.create({
  name: 'seyesFind',
  addProseMirrorPlugins() {
    return [
      new Plugin({
        key,
        state: {
          init: () => ({ q: '', cs: false, whole: false, matches: [], cur: 0, set: DecorationSet.empty }),
          apply(tr, prev, _o, newState) {
            const meta = tr.getMeta(key);
            if (!meta && !tr.docChanged) return prev;
            const st = { ...prev, ...(meta || {}) };
            if (meta?.q !== undefined || meta?.cs !== undefined || meta?.whole !== undefined || tr.docChanged) st.matches = compute(newState.doc, st.q, st.cs, st.whole);
            st.cur = st.matches.length ? Math.min(Math.max(0, st.cur), st.matches.length - 1) : 0;
            st.set = build(newState.doc, st);
            return st;
          },
        },
        props: { decorations: (s) => key.getState(s).set },
      }),
    ];
  },
});

export const findState = (ed) => key.getState(ed.state);
function setMeta(ed, meta) {
  ed.view.dispatch(ed.state.tr.setMeta(key, meta).setMeta('addToHistory', false));
}
function goTo(ed, i) {
  const st = findState(ed);
  if (!st.matches.length) return;
  const idx = (i + st.matches.length) % st.matches.length;
  setMeta(ed, { cur: idx });
  const m = findState(ed).matches[idx];
  ed.view.dispatch(ed.state.tr.setSelection(TextSelection.create(ed.state.doc, m.from, m.to)).scrollIntoView());
}

export function createFindBar(getEditor) {
  let closeTimer = 0;
  const q = h('input', { class: 'input sm', placeholder: 'Rechercher…', spellcheck: 'false' });
  const r = h('input', { class: 'input sm', placeholder: 'Remplacer par…', spellcheck: 'false' });
  const count = h('span', { class: 'find-count' }, '');
  const cs = h('input', { type: 'checkbox' });
  const whole = h('input', { type: 'checkbox' });
  const btn = (label, fn, title) => h('button', { class: 'top-btn sm', type: 'button', title, onclick: fn }, label);
  const bar = h(
    'div',
    { class: 'findbar' },
    h('div', { class: 'find-row' }, q, count, btn('↑', () => goTo(getEditor(), findState(getEditor()).cur - 1), 'Précédent'), btn('↓', () => goTo(getEditor(), findState(getEditor()).cur + 1), 'Suivant'), h('label', { class: 'chk' }, cs, 'Maj/min'), h('label', { class: 'chk' }, whole, 'Mot entier'), btn('✕', () => api.close(), 'Fermer (Échap)')),
    h(
      'div',
      { class: 'find-row' },
      r,
      btn('Remplacer', () => {
        const ed = getEditor();
        const st = findState(ed);
        const m = st.matches[st.cur];
        if (!m) return;
        ed.view.dispatch(ed.state.tr.insertText(r.value, m.from, m.to));
        goTo(ed, findState(ed).cur);
        update();
      }),
      btn('Tout remplacer', () => {
        const ed = getEditor();
        const st = findState(ed);
        if (!st.matches.length) return;
        const tr = ed.state.tr;
        [...st.matches].reverse().forEach((m) => tr.insertText(r.value, m.from, m.to));
        ed.view.dispatch(tr);
        update();
      })
    )
  );
  const update = () => {
    const ed = getEditor();
    if (!ed) return;
    const st = findState(ed);
    count.textContent = q.value ? (st.matches.length ? `${st.cur + 1} / ${st.matches.length}` : 'Aucun résultat') : '';
  };
  const run = () => {
    setMeta(getEditor(), { q: q.value, cs: cs.checked, whole: whole.checked, cur: 0 });
    update();
    if (q.value) goTo(getEditor(), 0);
  };
  q.addEventListener('input', run);
  cs.addEventListener('change', run);
  whole.addEventListener('change', run);
  q.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      goTo(getEditor(), findState(getEditor()).cur + (e.shiftKey ? -1 : 1));
      update();
    }
    if (e.key === 'Escape') api.close();
  });
  r.addEventListener('keydown', (e) => e.key === 'Escape' && api.close());
  const api = {
    el: bar,
    open(withReplace = false, text = '') {
      clearTimeout(closeTimer);
      bar.classList.remove('closing');
      bar.classList.add('show');
      bar.classList.toggle('with-replace', withReplace);
      if (text) q.value = text;
      q.focus();
      q.select();
      run();
    },
    close() {
      if (!bar.classList.contains('show')) return;
      bar.classList.remove('show');
      if (document.documentElement.dataset.anim === 'off') {
        bar.classList.remove('closing');
      } else {
        bar.classList.add('closing');
        clearTimeout(closeTimer);
        closeTimer = setTimeout(() => bar.classList.remove('closing'), 320);
      }
      const ed = getEditor();
      if (ed) {
        setMeta(ed, { q: '', matches: [] });
        ed.commands.focus();
      }
    },
  };
  return api;
}
