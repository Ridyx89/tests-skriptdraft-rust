// Recherche globale dans tout le classeur (Ctrl+Maj+F) : contenu des chapitres, résultats par matière et chapitre.
import { api, editor, state } from './core.js';
import { findBar, sidebar } from './layout.js';
import { flat, toRel } from './library.js';
import { h } from '../modal.js';
import { icon } from '../toolbar.js';
import { openPath } from './document.js';
import { SEP } from './paths.js';

const cache = new Map(); // path -> { stamp, blocks: string[] }
const norm = (t) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

function blocksOf(json) {
  const out = [];
  const textOf = (n) => (n.type === 'text' ? n.text || '' : n.type === 'inlineMath' || n.type === 'blockMath' ? (n.attrs && n.attrs.latex) || '' : (n.content || []).map(textOf).join(''));
  const walk = (n) => {
    if (!n) return;
    const kids = n.content || [];
    if (['paragraph', 'heading', 'codeBlock', 'blockMath'].includes(n.type)) {
      const t = textOf(n).replace(/\s+/g, ' ').trim();
      if (t) out.push(t);
    } else kids.forEach(walk);
  };
  walk(json);
  return out;
}

async function load(path, stamp) {
  if (state.path === path && editor) return blocksOf(editor.getJSON());
  const c = cache.get(path);
  if (c && c.stamp === stamp) return c.blocks;
  const data = await api.readFile(path);
  const blocks = blocksOf(data && data.doc);
  cache.set(path, { stamp, blocks });
  return blocks;
}

/** Nombre d'occurrences précédentes dans le bloc : sert à retrouver la bonne occurrence dans l'éditeur. */
function selectOccurrence(term, n) {
  const nq = norm(term);
  let count = 0;
  let target = null;
  editor.state.doc.descendants((node, pos) => {
    if (target) return false;
    if (!node.isTextblock) return true;
    const text = node.textBetween(0, node.content.size, ' ', '\ufffc');
    const nt = norm(text);
    if (nt.length !== text.length) return false;
    let i = nt.indexOf(nq);
    while (i >= 0) {
      if (count === n) {
        target = { from: pos + 1 + i, to: pos + 1 + i + nq.length };
        return false;
      }
      count++;
      i = nt.indexOf(nq, i + nq.length);
    }
    return false;
  });
  if (target) editor.chain().setTextSelection(target).scrollIntoView().run();
}

export function initGlobalSearch() {
  const input = h('input', { class: 'gs-input', type: 'search', placeholder: 'Chercher dans tous les chapitres…', spellcheck: 'false' });
  const results = h('div', { class: 'gs-results' });
  const note = h('div', { class: 'gs-note' }, 'Tape au moins 2 lettres.');
  const panel = h('div', { class: 'gsearch', role: 'search' },
    h('div', { class: 'gs-head' }, icon('Search'), h('span', {}, 'Recherche dans le classeur'), h('div', { class: 'spacer' }), h('button', { class: 'icon-btn', type: 'button', title: 'Fermer (Échap)', onclick: () => close() }, icon('X'))),
    input, note, results);
  sidebar.append(panel);

  const open = () => {
    document.getElementById('app')?.classList.remove('no-sidebar');
    sidebar.classList.add('searching');
    input.focus();
    input.select();
  };
  const close = () => sidebar.classList.remove('searching');
  let run = 0;
  const search = async () => {
    const q = input.value.trim();
    const my = ++run;
    results.replaceChildren();
    if (q.length < 2) {
      note.textContent = 'Tape au moins 2 lettres.';
      return;
    }
    note.textContent = 'Recherche…';
    const nq = norm(q);
    const files = [...flat].filter(([, { node }]) => node.type === 'file');
    const groups = new Map();
    let total = 0;
    let idx = 0;
    const worker = async () => {
      while (idx < files.length && my === run) {
        const [path, { node }] = files[idx++];
        let blocks;
        try {
          blocks = await load(path, node.mtime || node.updatedAt || 0);
        } catch (_) {
          continue;
        }
        const hits = [];
        let occ = 0;
        for (const b of blocks) {
          const nb = norm(b);
          if (nb.length !== b.length) continue;
          let i = nb.indexOf(nq);
          while (i >= 0) {
            if (hits.length < 6) hits.push({ b, i, n: occ });
            occ++;
            i = nb.indexOf(nq, i + nq.length);
          }
        }
        if (hits.length) {
          const subject = toRel(path).split(SEP).slice(0, -1).join(' › ') || 'Racine';
          if (!groups.has(subject)) groups.set(subject, []);
          groups.get(subject).push({ path, name: node.name, hits, count: occ });
          total += occ;
        }
      }
    };
    await Promise.all(Array.from({ length: 6 }, worker));
    if (my !== run) return;
    note.textContent = total ? `${total} résultat${total > 1 ? 's' : ''} dans ${[...groups.values()].reduce((a, g) => a + g.length, 0)} chapitre(s)` : 'Aucun résultat.';
    for (const [subject, chapters] of [...groups].sort((a, b) => a[0].localeCompare(b[0]))) {
      results.append(h('div', { class: 'gs-subject' }, subject));
      for (const ch of chapters.sort((a, b) => a.name.localeCompare(b.name))) {
        results.append(h('div', { class: 'gs-chapter' }, `${ch.name} (${ch.count})`));
        for (const hit of ch.hits) {
          const start = Math.max(0, hit.i - 36);
          const end = Math.min(hit.b.length, hit.i + q.length + 56);
          const el = h('button', { class: 'gs-hit', type: 'button' }, start > 0 ? '… ' : '', hit.b.slice(start, hit.i), h('b', {}, hit.b.slice(hit.i, hit.i + q.length)), hit.b.slice(hit.i + q.length, end), end < hit.b.length ? ' …' : '');
          el.onclick = async () => {
            await openPath(ch.path);
            findBar.open(false, q);
            setTimeout(() => selectOccurrence(q, hit.n), 160);
          };
          results.append(el);
        }
      }
    }
  };
  let timer = 0;
  input.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(search, 220);
  });
  input.addEventListener('keydown', (e) => e.key === 'Escape' && (e.stopPropagation(), close()));
  window.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'f') {
      e.preventDefault();
      e.stopPropagation();
      sidebar.classList.contains('searching') ? close() : open();
    }
  }, true);
  window.addEventListener('seyes:gsearch', () => open());
  window.addEventListener('seyes:library', () => cache.clear());
  const btn = h('button', { class: 'icon-btn', title: 'Rechercher dans tout le classeur (Ctrl+Maj+F)', 'aria-label': 'Rechercher dans le classeur', onclick: () => open() }, icon('SearchCode'));
  const tools = sidebar.querySelector('.side-tools');
  if (tools) tools.prepend(btn);
  return { open, close };
}
