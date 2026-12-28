import { analyzeText, KIND_LABEL } from './lexical.js';
import { docLanguage } from './app/spell-lang.js';
import { addToPersonal, checkWords, rememberWord, suggestWord } from './spell-engine.js';
import { Extension } from '@tiptap/core';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { getSettings } from './settings.js';
import { TYPOS } from './autocorrect.js';
import { h, toast } from './modal.js';
import { icon } from './toolbar.js';

const flashKey = new PluginKey('seyesSpellReplacement');
let flashTimer = 0;

export const SpellFlash = Extension.create({
  name: 'spellReplacementFlash',
  addProseMirrorPlugins() {
    return [
      new Plugin({
        state: {
          init: () => DecorationSet.empty,
          apply(tr, decorations) {
            const ranges = tr.getMeta(flashKey);
            if (ranges === null) return DecorationSet.empty;
            if (Array.isArray(ranges)) {
              const decos = [];
              for (const range of ranges) {
                if (range.to <= range.from) continue;
                let offset = 0;
                let index = 0;
                for (const char of Array.from(tr.doc.textBetween(range.from, range.to, '', ''))) {
                  const color = (index * 47 + 285) % 360;
                  decos.push(Decoration.inline(range.from + offset, range.from + offset + char.length, {
                    class: 'spell-replacement-flash',
                    style: `--spell-color:hsl(${color} 88% 68%);--spell-delay:${index * 24}ms`,
                  }));
                  offset += char.length;
                  index++;
                }
              }
              return DecorationSet.create(tr.doc, decos);
            }
            return decorations.map(tr.mapping, tr.doc);
          },
        },
        props: {
          decorations(state) {
            return this.getState(state);
          },
        },
      }),
    ];
  },
});

export function flashSpellReplacements(editor, ranges) {
  clearTimeout(flashTimer);
  editor.view.dispatch(editor.state.tr.setMeta(flashKey, ranges));
  const longest = ranges.reduce((max, range) => Math.max(max, Array.from(editor.state.doc.textBetween(range.from, range.to, '', '')).length), 0);
  flashTimer = setTimeout(() => {
    if (!editor.isDestroyed) editor.view.dispatch(editor.state.tr.setMeta(flashKey, null));
  }, Math.max(900, longest * 24 + 700));
}

const WORD = /[\p{L}\p{N}]+(?:['’\-][\p{L}\p{N}]+)*/gu;
const issueId = (issue) => `${issue.from}:${issue.to}:${issue.word.toLocaleLowerCase()}`;
const preserveInitialCase = (word, suggestion) => {
  if (!suggestion || !word[0] || word[0] === word[0].toLocaleLowerCase()) return suggestion;
  return suggestion[0].toLocaleUpperCase() + suggestion.slice(1);
};

export function createSpellPanel({ editor, onOpen = () => {} }) {
  const ignored = new Set();
  const issuesById = new Map();
  let closeTimer = 0;
  let issues = [];
  let nextIndex = 0;
  let dictDown = false;
  const list = h('div', { class: 'spell-list' });
  const count = h('span', { class: 'spell-count' });
  const languageNote = h('p', { class: 'spell-note' }, 'Les fautes d’orthographe (dictionnaires) et les fautes usuelles sont repérées automatiquement dans ce volet. Clic droit sur un mot souligné : suggestions du correcteur.');

  const languages = () => {
    const s = getSettings();
    if (s.spellLang === 'both') return ['fr', 'en'];
    if (['fr', 'en', 'es'].includes(s.spellLang)) return [s.spellLang];
    if (s.spellLang === 'auto') return [docLanguage()];
    return [['fr', 'en', 'es'].includes(s.language) ? s.language : 'fr'];
  };
  const scan = () => {
    const doc = editor.state.doc;
    const found = new Map();
    const dictionaries = languages().map((lang) => TYPOS[lang]);
    doc.descendants((node, pos) => {
      if (!node.isText) return;
      const text = node.text || '';
      WORD.lastIndex = 0;
      for (const match of text.matchAll(WORD)) {
        const word = match[0];
        const lower = word.toLocaleLowerCase();
        const replacement = dictionaries.map((d) => (Object.prototype.hasOwnProperty.call(d, lower) ? d[lower] : null)).find(Boolean);
        if (!replacement || ignored.has(word.toLocaleLowerCase())) continue;
        const issue = { from: pos + match.index, to: pos + match.index + word.length, word, suggestions: [preserveInitialCase(word, replacement)], source: 'common' };
        found.set(issueId(issue), issue);
      }
    });
    const lexCfg = getSettings().lexical || {};
    if (lexCfg.enabled !== false && languages().includes('fr')) {
      doc.descendants((node, pos) => {
        if (!node.isTextblock || node.type.name === 'codeBlock') return true;
        const text = node.textBetween(0, node.content.size, ' ', '\ufffc');
        for (const lx of analyzeText(text, lexCfg)) {
          if (ignored.has(`lex:${lx.found.toLocaleLowerCase()}`)) continue;
          const issue = { from: pos + 1 + lx.from, to: pos + 1 + lx.to, word: lx.found, suggestions: lx.suggestions, source: 'lexical', kind: lx.kind, msg: lx.msg };
          found.set(issueId(issue), issue);
        }
        return false;
      });
    }
    for (const [id, issue] of issuesById) {
      if (ignored.has(issue.word.toLocaleLowerCase())) continue;
      if (doc.textBetween(issue.from, issue.to, '', '') === issue.word) found.set(id, issue);
    }
    issues = [...found.values()].sort((a, b) => a.from - b.from);
    nextIndex = Math.min(nextIndex, Math.max(0, issues.length - 1));
    render();
    spellingPass(found);
  };
  // ── vraies fautes d'orthographe (dictionnaires Hunspell, dans un worker) : elles arrivent dans le volet dès qu'elles sont trouvées ──
  let scanToken = 0;
  const spellingPass = async (base) => {
    const token = ++scanToken;
    const langs = languages();
    const doc = editor.state.doc;
    const occurrences = [];
    const words = new Set();
    doc.descendants((node, pos) => {
      if (!node.isTextblock) return true;
      if (node.type.name === 'codeBlock') return false;
      const text = node.textBetween(0, node.content.size, ' ', '\ufffc');
      for (const m of text.matchAll(/[\p{L}][\p{L}'’-]*/gu)) {
        let word = m[0].replace(/^['’-]+|['’-]+$/g, '');
        if (word.length < 2 || /\d/.test(word) || ignored.has(word.toLocaleLowerCase())) continue;
        if (word === word.toUpperCase() && word.length > 1) continue; // sigles
        const before = text.slice(0, m.index).trimEnd();
        if (/^\p{Lu}/u.test(word) && before && !/[.!?:…«“"\n]$/.test(before)) continue; // nom propre en milieu de phrase
        word = word.replace(/’/g, "'");
        occurrences.push({ from: pos + 1 + m.index, to: pos + 1 + m.index + m[0].length, word: m[0] });
        words.add(word);
      }
      return false;
    });
    if (!words.size) return;
    let res;
    try {
      res = await checkWords([...words], langs);
    } catch (_) {
      return;
    }
    if (token !== scanToken) return;
    // dictionnaires indisponibles : on le dit dans le volet au lieu d'afficher « Aucune faute détectée »
    if (dictDown !== !res.available) {
      dictDown = !res.available;
      render();
    }
    if (!res.available || !res.bad.length) return;
    const bad = new Set(res.bad);
    const spelling = new Map();
    for (const o of occurrences) {
      if (!bad.has(o.word.replace(/’/g, "'")) && !bad.has(o.word)) continue;
      const issue = { from: o.from, to: o.to, word: o.word, suggestions: [], source: 'spelling', pending: true };
      spelling.set(issueId(issue), issue);
    }
    const merged = new Map(base);
    for (const [k, v] of spelling) if (![...merged.values()].some((x) => x.from < v.to && x.to > v.from)) merged.set(k, v);
    issues = [...merged.values()].sort((a, b) => a.from - b.from);
    render();
    // suggestions : une fois par mot, au fur et à mesure
    const uniq = [...new Set([...spelling.values()].map((i) => i.word))].slice(0, 150);
    let n = 0;
    for (const w of uniq) {
      if (token !== scanToken) return;
      let sg = [];
      try {
        sg = await suggestWord(w.replace(/’/g, "'"), res.langs || langs);
      } catch (_) {}
      for (const i of spelling.values()) if (i.word === w) ((i.suggestions = sg), (i.pending = false));
      if (++n % 6 === 0 && panel.classList.contains('show')) render();
    }
    for (const i of spelling.values()) i.pending = false;
    if (token === scanToken && panel.classList.contains('show')) render();
  };
  editor.on('update', () => {
    issuesById.clear();
    if (panel.classList.contains('show')) scan();
  });
  const inspect = (issue) => {
    editor.chain().focus().setTextSelection({ from: issue.from, to: issue.to }).scrollIntoView().run();
    nextIndex = (issues.indexOf(issue) + 1) % Math.max(issues.length, 1);
  };
  const applyAll = () => {
    const tr = editor.state.tr;
    const changedRanges = [];
    for (const issue of [...issues].filter((i) => i.source !== 'lexical').sort((a, b) => b.from - a.from)) {
      const replacement = issue.suggestions && issue.suggestions[0];
      if (!replacement || tr.doc.textBetween(issue.from, issue.to, '', '') !== issue.word) continue;
      changedRanges.push({ from: issue.from, length: replacement.length });
      tr.insertText(replacement, issue.from, issue.to);
    }
    if (!tr.docChanged) return toast('Aucune correction automatique disponible');
    const ranges = changedRanges.map(({ from, length }) => {
      const mappedFrom = tr.mapping.map(from, -1);
      return { from: mappedFrom, to: mappedFrom + length };
    });
    editor.view.dispatch(tr);
    flashSpellReplacements(editor, ranges);
    issuesById.clear();
    scan();
  };
  const ignoreAll = () => {
    issues.forEach((issue) => ignored.add(issue.word.toLocaleLowerCase()));
    issuesById.clear();
    scan();
  };
  const addAll = async () => {
    const words = [...new Set(issues.map((issue) => issue.word))];
    try {
      await Promise.all(words.map((word) => (window.__TAURI__ ? rememberWord : window.seyes.addToDictionary)(word)));
      words.forEach((word) => addToPersonal(word));
      words.forEach((word) => ignored.add(word.toLocaleLowerCase()));
      issuesById.clear();
      scan();
      toast(words.length ? `${words.length} mot(s) ajouté(s) au dictionnaire ✓` : 'Aucune faute à ajouter');
    } catch (e) {
      toast(String(e.message || e).replace(/^Error invoking remote method '[^']+': (Error: )?/, ''), 'error');
    }
  };
  const next = () => {
    if (!issues.length) return;
    const issue = issues[nextIndex % issues.length];
    inspect(issue);
  };
  function render() {
    const lexN = issues.filter((i) => i.source === 'lexical').length;
    count.textContent = `${issues.length - lexN} faute${issues.length - lexN > 1 ? 's' : ''}${lexN ? ` • ${lexN} lexique` : ''}`;
    const scroller = [list, list.parentElement].find((el) => el && el.scrollTop > 0);
    const top = scroller ? scroller.scrollTop : 0;
    list.replaceChildren();
    if (!issues.length) {
      list.append(h('div', { class: 'spell-empty' }, dictDown ? 'Dictionnaire indisponible : les fautes d’orthographe ne peuvent pas être listées pour le moment. Clique sur « Analyser » pour réessayer.' : 'Aucune faute détectée.'));
      return;
    }
    issues.forEach((issue, index) => {
      const suggestion = issue.suggestions && issue.suggestions[0];
      const lex = issue.source === 'lexical';
      const applyReplacement = (rep) => {
        const tr = editor.state.tr;
        if (tr.doc.textBetween(issue.from, issue.to, '', '\ufffc') !== issue.word || !rep) return scan();
        tr.insertText(rep, issue.from, issue.to);
        editor.view.dispatch(tr);
        flashSpellReplacements(editor, [{ from: issue.from, to: issue.from + rep.length }]);
        issuesById.delete(issueId(issue));
        scan();
      };
      // « Aller à » : amène le curseur sur la faute dans le document
      const goTo = h('button', { class: 'top-btn sm spell-goto', type: 'button', title: 'Aller à cet endroit du document', onclick: () => ((nextIndex = index), inspect(issue)) }, icon('Crosshair'), 'Aller à');
      // « Détails » : déroule la liste complète des actions (assez de place pour tous les boutons)
      const detailList = h('div', { class: 'spell-detail-list' });
      for (const sg of (issue.suggestions || []).slice(0, 8)) detailList.append(h('button', { class: 'spell-detail-btn', type: 'button', onclick: () => applyReplacement(sg) }, icon('Check'), h('span', {}, lex ? sg : `Corriger → ${sg}`)));
      if (!(issue.suggestions || []).length) detailList.append(h('div', { class: 'spell-detail-none' }, issue.pending ? 'Recherche de suggestions…' : 'Aucune suggestion'));
      if (issue.source === 'spelling') detailList.append(h('button', { class: 'spell-detail-btn', type: 'button', onclick: async () => { try { await (window.__TAURI__ ? rememberWord : window.seyes.addToDictionary)(issue.word); } catch (_) {} addToPersonal(issue.word); ignored.add(issue.word.toLocaleLowerCase()); scan(); } }, icon('BookPlus'), h('span', {}, 'Ajouter au dictionnaire')));
      detailList.append(h('button', { class: 'spell-detail-btn', type: 'button', onclick: () => ((nextIndex = index), inspect(issue)) }, icon('Eye'), h('span', {}, 'Examiner dans le texte')));
      detailList.append(h('button', { class: 'spell-detail-btn', type: 'button', onclick: () => (ignored.add(lex ? `lex:${issue.word.toLocaleLowerCase()}` : issue.word.toLocaleLowerCase()), scan()) }, icon('EyeOff'), h('span', {}, 'Ignorer')));
      const more = h('button', { class: 'top-btn sm spell-more', type: 'button', 'aria-expanded': 'false', title: 'Afficher toutes les actions' }, 'Détails', icon('ChevronDown'));
      const item = h('div', { class: 'spell-item' },
        h('div', { class: 'spell-word' }, h('strong', {}, issue.word), lex ? h('span', { class: 'lex-tag' }, KIND_LABEL[issue.kind] || 'Lexique') : null, issue.source === 'spelling' ? h('span', { class: 'lex-tag spell-tag' }, 'Orthographe') : null),
        lex ? h('div', { class: 'field-hint' }, issue.msg) : null,
        h('div', { class: 'spell-actions' }, goTo, more),
        h('div', { class: 'spell-detail' }, detailList));
      more.onclick = () => {
        const open = item.classList.toggle('open');
        more.setAttribute('aria-expanded', String(open));
      };
      list.append(item);
    });
    if (scroller) scroller.scrollTop = top;
  }
  const panel = h(
    'aside',
    { class: 'spell-panel' },
    h('div', { class: 'spell-head' }, icon('SpellCheck'), h('strong', {}, 'Correction orthographique'), h('div', { class: 'spacer' }), count, h('button', { class: 'icon-btn', type: 'button', title: 'Fermer', onclick: () => api.close() }, icon('X'))),
    languageNote,
    h('div', { class: 'spell-toolbar' },
      h('button', { class: 'top-btn sm', type: 'button', onclick: scan }, 'Analyser'),
      h('button', { class: 'top-btn sm', type: 'button', onclick: next }, 'Vérifier une par une'),
      h('button', { class: 'top-btn sm', type: 'button', onclick: ignoreAll }, 'Ignorer tout'),
      h('button', { class: 'top-btn sm', type: 'button', onclick: addAll }, 'Ajouter tout au dictionnaire'),
      h('button', { class: 'top-btn sm primary', type: 'button', onclick: applyAll }, 'Auto-correction')
    ),
    list
  );
  const onNativeMisspelling = (e) => {
    const { word, suggestions, from, to } = e.detail || {};
    if (!word || !Number.isInteger(from) || !Number.isInteger(to)) return;
    const issue = { from, to, word, suggestions: (suggestions || []).map((suggestion) => preserveInitialCase(word, suggestion)), source: 'native' };
    issuesById.set(issueId(issue), issue);
    if (panel.classList.contains('show')) scan();
  };
  document.addEventListener('spellcheck:misspelling', onNativeMisspelling);

  const api = {
    el: panel,
    open() {
      clearTimeout(closeTimer);
      onOpen();
      const app = document.getElementById('app');
      app.classList.remove('spell-closing');
      app.classList.add('spell-open');
      panel.classList.remove('closing');
      panel.classList.add('show');
      scan();
    },
    close(immediate = false) {
      const app = document.getElementById('app');
      if (!panel.classList.contains('show') && !panel.classList.contains('closing')) return;
      clearTimeout(closeTimer);
      if (!panel.classList.contains('show')) {
        panel.classList.remove('closing');
        app.classList.remove('spell-open', 'spell-closing');
        return;
      }
      panel.classList.remove('show');
      panel.classList.add('closing');
      app.classList.add('spell-closing');
      const finish = () => {
        panel.classList.remove('closing');
        app.classList.remove('spell-open', 'spell-closing');
      };
      if (immediate || document.documentElement.dataset.anim === 'off') finish();
      else closeTimer = setTimeout(finish, 220);
    },
    toggle() {
      panel.classList.contains('show') ? api.close() : api.open();
    },
  };
  return api;
}
