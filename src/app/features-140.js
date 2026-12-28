// Skript Draft 1.4.0 — fonctions transversales : révision, statistiques, temps de rédaction, liens [[ ]],
// rétroliens, presse-papiers, règle, capture d'écran, caches de révision par IA.
import { isBlocked } from '../feature-lock.js';
import { fmtDuration, readSeconds } from '../timefmt.js';
import { api, editor, state } from './core.js';
import { h, toast } from '../modal.js';
import { getSettings, updateSettings } from '../settings.js';
import { flat, fromRel, toRel } from './library.js';
import { icon } from '../toolbar.js';
import { markDirty, openPath, saveNow } from './document.js';
import { pagesInfo, paper, scroller, spellBtn, statusbar, wordsInfo } from './layout.js';
import { revisionInfo } from '../extensions-140.js';
import { SEP } from './paths.js';
import { pageCount, setPage, setZoom, updateStatus, zoom } from './pages.js';
import { saveAsTemplate } from './templates.js';

const norm = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

// ───────────── Réglages lus par l'éditeur ─────────────
export const editorHooks = {
  headingMode: () => (state.page && state.page.headingNumbering) || 'none',
  autoIndent: () => getSettings().firstLineMm || 0,
  revisionConfig: () => getSettings().revision || {},
  focusConfig: () => getSettings().focusMode || {},
  typingConfig: () => getSettings().autocorrect || {},
  onClip: (item) => pushClip(item),
  onWikiOpen: (attrs, ev) => openWiki(attrs, ev),
  onWikiQuery: (q) => wikiQuery(q),
};

// ───────────── Liens internes [[ ]] ─────────────
const resolveWiki = (attrs) => {
  const p = attrs.path ? fromRel(attrs.path) : '';
  if (p && flat.has(p)) return p;
  const byName = [...flat].filter(([, { node }]) => node.type === 'file' && node.name === attrs.label);
  return byName.length === 1 ? byName[0][0] : null;
};

function openWiki(attrs, ev) {
  const p = resolveWiki(attrs);
  if (!p) return toast('Ce chapitre est introuvable (renommé ou supprimé ?)', 'error');
  openPath(p, { preview: !(ev && (ev.ctrlKey || ev.metaKey || ev.button === 1)) });
}

let wikiPop = null;
let wikiItems = [];
let wikiIndex = 0;
let wikiChoose = null;
function wikiDraw() {
  if (!wikiPop) return;
  wikiPop.replaceChildren();
  if (!wikiItems.length) wikiPop.append(h('div', { class: 'wiki-empty' }, 'Aucun chapitre ne correspond.'));
  wikiItems.forEach((it, i) => {
    const el = h('div', { class: `wiki-item ${i === wikiIndex ? 'on' : ''}` }, h('span', {}, it.label), h('small', {}, it.subject));
    el.addEventListener('mousedown', (e) => {
      e.preventDefault();
      wikiChoose && wikiChoose(it);
    });
    wikiPop.append(el);
  });
  wikiPop.querySelector('.on')?.scrollIntoView({ block: 'nearest' });
}
function wikiQuery(q) {
  if (q.type === 'close') {
    wikiPop && wikiPop.remove();
    wikiPop = null;
    return false;
  }
  if (q.type === 'key') {
    if (!wikiPop) return false;
    if (q.key === 'Escape') return (wikiQuery({ type: 'close' }), true);
    if (q.key === 'ArrowDown') wikiIndex = (wikiIndex + 1) % Math.max(1, wikiItems.length);
    else if (q.key === 'ArrowUp') wikiIndex = (wikiIndex - 1 + Math.max(1, wikiItems.length)) % Math.max(1, wikiItems.length);
    else if (wikiItems[wikiIndex]) wikiChoose(wikiItems[wikiIndex]);
    wikiDraw();
    return true;
  }
  const nq = norm(q.query);
  wikiItems = [...flat]
    .filter(([p, { node }]) => node.type === 'file' && p !== state.path && (!nq || norm(node.name).includes(nq)))
    .map(([p, { node }]) => ({ path: toRel(p), label: node.name, subject: toRel(p).split(SEP).slice(0, -1).join(' › ') || 'Classeur' }))
    .sort((a, b) => a.label.localeCompare(b.label))
    .slice(0, 30);
  wikiIndex = Math.min(wikiIndex, Math.max(0, wikiItems.length - 1));
  wikiChoose = (it) => {
    q.choose(it);
    wikiQuery({ type: 'close' });
  };
  if (!wikiPop) {
    wikiPop = h('div', { class: 'wiki-pop' });
    document.body.append(wikiPop);
  }
  wikiPop.style.left = `${Math.min(q.rect.left, window.innerWidth - 300)}px`;
  wikiPop.style.top = `${Math.min(q.rect.bottom + 6, window.innerHeight - 270)}px`;
  wikiDraw();
  return false;
}

// ───────────── Rétroliens ─────────────
const linkIndex = new Map(); // chemin du chapitre → Set de chemins relatifs cités
const linksOf = (json) => {
  const out = new Set();
  const walk = (n) => {
    if (!n) return;
    if (n.type === 'wikiLink' && n.attrs) out.add(n.attrs.path || `~${n.attrs.label}`);
    (n.content || []).forEach(walk);
  };
  walk(json);
  return out;
};
let backlinksEl;
let indexing = false;
async function buildIndex() {
  if (indexing) return;
  indexing = true;
  try {
    const files = [...flat].filter(([, { node }]) => node.type === 'file');
    for (const [p] of files) {
      if (p === state.path && editor) {
        linkIndex.set(p, linksOf(editor.getJSON()));
        continue;
      }
      try {
        const d = await api.readFile(p);
        linkIndex.set(p, linksOf(d && d.doc));
      } catch (_) {}
    }
    for (const p of [...linkIndex.keys()]) if (!flat.has(p)) linkIndex.delete(p);
  } finally {
    indexing = false;
    renderBacklinks();
  }
}
function renderBacklinks() {
  if (!backlinksEl) return;
  if (!state.path || state.external) {
    backlinksEl.hidden = true;
    return;
  }
  const me = toRel(state.path);
  const myName = state.name;
  const from = [];
  for (const [p, set] of linkIndex) {
    if (p === state.path) continue;
    if (set.has(me) || set.has(`~${myName}`)) from.push(p);
  }
  backlinksEl.hidden = false;
  backlinksEl.querySelector('summary span').textContent = from.length ? `${from.length} chapitre${from.length > 1 ? 's' : ''} citent ce cours` : 'Aucun chapitre ne cite ce cours';
  const ul = backlinksEl.querySelector('ul');
  ul.replaceChildren(...from.map((p) => {
    const a = h('a', { href: '#' }, flat.get(p)?.node.name || p, h('small', {}, toRel(p).split(SEP).slice(0, -1).join(' › ')));
    a.onclick = (e) => (e.preventDefault(), openPath(p, { preview: !e.ctrlKey }));
    return h('li', {}, a);
  }));
}

// ───────────── Presse-papiers (15 derniers éléments) ─────────────
const clips = [];
let clipPanel;
function pushClip(item) {
  const key = JSON.stringify(item.json);
  const i = clips.findIndex((c) => JSON.stringify(c.json) === key);
  if (i >= 0) clips.splice(i, 1);
  clips.unshift(item);
  clips.length = Math.min(clips.length, 15);
  if (clipPanel && clipPanel.classList.contains('show')) drawClips();
}
const KIND = { text: 'Texte', math: 'Formule', table: 'Tableau', drawing: 'Dessin', image: 'Image' };
function drawClips() {
  const list = clipPanel.querySelector('.clip-list');
  list.replaceChildren();
  if (!clips.length) list.append(h('div', { class: 'clip-empty' }, 'Rien copié pour l’instant. Copie (Ctrl+C) un texte, une formule, un tableau ou un dessin dans l’éditeur.'));
  for (const c of clips) {
    const b = h('button', { class: 'clip-item', type: 'button', title: c.text }, h('span', { class: 'clip-kind' }, KIND[c.kind] || 'Texte'), h('span', { class: 'clip-txt' }, c.text || `(${KIND[c.kind] || 'élément'})`));
    b.onclick = () => {
      if (!editor.isEditable) return;
      editor.chain().focus().insertContent(c.json).run();
      toggleClips(false);
    };
    list.append(b);
  }
}
function toggleClips(force) {
  const on = force === undefined ? !clipPanel.classList.contains('show') : force;
  clipPanel.classList.toggle('show', on);
  if (on) drawClips();
}

// ───────────── Statistiques et temps de rédaction ─────────────
let writeSec = 0;
let lastActivity = 0;
let wasActive = false;
const fmtDur = fmtDuration;
function docStats() {
  const doc = editor.state.doc;
  const text = doc.textBetween(0, doc.content.size, ' ', ' ');
  const words = (text.match(/[\p{L}\p{N}’'-]+/gu) || []).length;
  let paragraphs = 0;
  let maths = 0;
  let media = 0;
  doc.descendants((n) => {
    if (n.type.name === 'paragraph' && n.textContent.trim()) paragraphs++;
    else if (n.type.name === 'inlineMath' || n.type.name === 'blockMath') maths++;
    else if (n.type.name === 'image' || n.type.name === 'drawing') media++;
    return true;
  });
  return { words, chars: text.length, noSpaces: text.replace(/\s/g, '').length, paragraphs, maths, media, read: Math.max(words ? 1 : 0, Math.ceil(words / 200)) };
}
let closeStats = null;
function showStats() {
  if (closeStats) return closeStats();
  if (!state.path) return;
  const st = docStats();
  const loc = 'fr-FR';
  const cell = (v, l) => h('div', { class: 'stat' }, h('b', {}, v), h('span', {}, l));
  const timer = h('b', {}, fmtDur(writeSec));
  const card = h('div', { class: 'stats-card' },
    cell(st.words.toLocaleString(loc), 'mots'), cell(st.paragraphs.toLocaleString(loc), 'paragraphes'),
    cell(st.chars.toLocaleString(loc), 'caractères (espaces compris)'), cell(st.noSpaces.toLocaleString(loc), 'caractères (hors espaces)'),
    cell(st.maths.toLocaleString(loc), 'formules mathématiques'), cell(st.media.toLocaleString(loc), 'images / dessins'),
    cell(fmtDuration(readSeconds(st.words)), 'lecture estimée (200 mots/min)'), cell(pageCount, pageCount > 1 ? 'pages' : 'page'),
    h('div', { class: 'stat wide' }, h('span', {}, 'Temps de rédaction sur ce chapitre (pause auto après 60 s d’inactivité)'), timer));
  const pop = h('div', { class: 'popover show', style: 'position:fixed;z-index:9000;padding:10px' }, h('div', { class: 'pop-title' }, `Statistiques — ${state.name}`), card);
  document.body.append(pop);
  const r = wordsInfo.getBoundingClientRect();
  pop.style.left = `${Math.max(8, Math.min(r.left, window.innerWidth - pop.offsetWidth - 8))}px`;
  pop.style.top = `${Math.max(8, r.top - pop.offsetHeight - 8)}px`;
  const tick = setInterval(() => (timer.textContent = fmtDur(writeSec)), 1000);
  // le bouton qui a ouvert le panneau ne compte pas comme un clic « ailleurs » : son clic le referme
  const off = (e) => {
    if (pop.contains(e.target) || e.target.closest?.('.st-click')) return;
    closeStats();
  };
  closeStats = () => {
    closeStats = null;
    clearInterval(tick);
    pop.remove();
    document.removeEventListener('mousedown', off, true);
  };
  setTimeout(() => document.addEventListener('mousedown', off, true), 0);
}

// ───────────── Révision : cache-réponse ─────────────
let revSwitch;
let revBar;
function setRevision(on) {
  if (!editor) return;
  editor.commands.setRevisionMode(on);
  document.documentElement.dataset.revision = on ? 'on' : 'off';
  revSwitch.classList.toggle('on', on);
  document.querySelectorAll('.tb-btn[title^="Activer ou désactiver le mode révision"]').forEach((b) => b.classList.toggle('active', on));
  const info = revisionInfo(editor);
  if (on && !info.total) toast('Aucune zone à masquer : sélectionne du texte puis « Masquer pour réviser » (ou règle les éléments cachés dans Paramètres › Révision)');
}

async function aiClozes() {
  if (!state.path) return toast('Ouvre un chapitre d’abord');
  const text = editor.state.doc.textBetween(0, editor.state.doc.content.size, '\n', ' ').slice(0, 9000);
  if (text.trim().length < 40) return toast('Le chapitre est trop court pour repérer des notions clés');
  toast('L’IA repère les notions clés…');
  try {
    const s = getSettings();
    const r = await api.aiChat({
      model: s.ai.model, temperature: 0.2,
      messages: [
        { role: 'system', content: 'Tu aides un élève à réviser. Réponds uniquement par un tableau JSON de chaînes, sans texte autour.' },
        { role: 'user', content: `Dans ce cours, repère entre 6 et 15 notions clés à mémoriser (mot-clé, date, formule, définition courte). Chaque élément doit être COPIÉ EXACTEMENT, caractère pour caractère, depuis le texte (2 à 60 caractères).\n\nCours :\n${text}` },
      ],
    });
    const m = String(r.text || '').match(/\[[\s\S]*\]/);
    const terms = JSON.parse(m ? m[0] : '[]').filter((t) => typeof t === 'string' && t.length >= 2 && t.length <= 80);
    if (!terms.length) return toast('Aucune notion clé trouvée', 'error');
    const markType = editor.schema.marks.cloze;
    const tr = editor.state.tr;
    let done = 0;
    for (const term of [...new Set(terms)]) {
      let found = false;
      editor.state.doc.descendants((node, pos) => {
        if (found || !node.isText) return;
        const i = node.text.indexOf(term);
        if (i < 0 || node.marks.some((x) => x.type === markType)) return;
        tr.addMark(pos + i, pos + i + term.length, markType.create());
        found = true;
        done++;
      });
    }
    if (!done) return toast('Les notions proposées n’ont pas été retrouvées dans le texte', 'error');
    editor.view.dispatch(tr);
    markDirty();
    toast(`${done} cache${done > 1 ? 's' : ''} de révision créé${done > 1 ? 's' : ''} ✓ (Ctrl+Z pour annuler)`);
  } catch (e) {
    toast(String(e.message || e).replace(/^Error invoking remote method '[^']+': (Error: )?/, ''), 'error');
  }
}

// ───────────── Capture d'écran ─────────────
async function capture() {
  if (!state.path || state.readOnly) return toast('Ouvre un chapitre modifiable d’abord');
  try {
    await saveNow();
    const url = await api.captureRegion({ hideApp: getSettings().captureHideApp !== false });
    editor.commands.focus();
    if (!url) return;
    editor.chain().focus().setImage({ src: url }).run();
    toast('Capture insérée ✓');
  } catch (e) {
    toast(`Capture impossible : ${String(e.message || e).replace(/^Error invoking remote method '[^']+': (Error: )?/, '')}`, 'error');
  }
}

// ───────────── Initialisation ─────────────
export function initFeatures140() {
  // barre d'état personnalisable
  const timerInfo = h('span', { class: 'st-item', title: 'Temps de rédaction du chapitre' });
  const clockInfo = h('span', { class: 'st-item', title: 'Heure actuelle' });
  revSwitch = h('button', { class: 'status-switch', type: 'button', title: 'Mode révision : masque les zones à retenir', onclick: () => setRevision(!revSwitch.classList.contains('on')) }, h('i'), 'Révision');
  revBar = h('span', { class: 'rev-bar' },
    h('button', { class: 'top-btn sm', type: 'button', onclick: () => editor.commands.revealAllMarked() }, icon('Eye'), 'Tout révéler'),
    h('button', { class: 'top-btn sm', type: 'button', onclick: () => editor.commands.remaskAllMarked() }, icon('EyeOff'), 'Tout remasquer'));
  statusbar.insertBefore(h('span', { class: 'st-sep' }), spellBtn);
  statusbar.insertBefore(timerInfo, spellBtn);
  statusbar.insertBefore(clockInfo, spellBtn);
  statusbar.insertBefore(revSwitch, spellBtn);
  statusbar.insertBefore(revBar, spellBtn);
  wordsInfo.classList.add('st-item', 'st-click');
  wordsInfo.title = 'Cliquer : statistiques du chapitre';
  wordsInfo.addEventListener('click', showStats);
  pagesInfo.classList.add('st-item');

  const refreshStatus = () => {
    const sb = { timer: false, clock: false, ...(getSettings().statusBar || {}) };
    timerInfo.hidden = !sb.timer || !state.path;
    clockInfo.hidden = !sb.clock;
    timerInfo.textContent = `✎ ${fmtDur(writeSec)}`;
    clockInfo.textContent = new Date().toLocaleTimeString(getSettings().language === 'en' ? 'en-GB' : getSettings().language === 'es' ? 'es-ES' : 'fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  };
  window.addEventListener('seyes:status', refreshStatus);
  setInterval(() => {
    const active = lastActivity && Date.now() - lastActivity < 60000;
    if (active && state.path && !state.readOnly) {
      if (!isBlocked('write-timer')) writeSec++;
      if (state.data) state.data.writeSec = writeSec;
    }
    if (wasActive && !active && state.data) markDirty(); // enregistre la durée à la mise en pause
    wasActive = !!active;
    refreshStatus();
  }, 1000);
  window.addEventListener('seyes:edited', () => (lastActivity = Date.now()));
  window.addEventListener('seyes:opened', () => {
    writeSec = (state.data && +state.data.writeSec) || 0;
    lastActivity = 0;
    wasActive = false;
    setRevision(false);
    renderBacklinks();
    if (editor) editor.storage.headingNumberingMode = state.page.headingNumbering || 'none';
  });
  window.addEventListener('seyes:closed', () => ((writeSec = 0), renderBacklinks()));

  // rétroliens
  backlinksEl = h('details', { class: 'backlinks', hidden: true }, h('summary', {}, icon('Link2'), ' ', h('span', {}, '')), h('ul', {}));
  scroller.append(backlinksEl);
  window.addEventListener('seyes:library', () => buildIndex());
  window.addEventListener('seyes:savestate', (e) => {
    if (e.detail && e.detail.kind === '' && state.path && editor) {
      linkIndex.set(state.path, linksOf(editor.getJSON()));
      renderBacklinks();
    }
  });

  // presse-papiers
  clipPanel = h('div', { class: 'clip-panel', role: 'dialog', 'aria-label': 'Historique du presse-papiers' },
    h('div', { class: 'clip-head' }, h('span', {}, 'Presse-papiers (15 derniers)'), h('button', { class: 'icon-btn', type: 'button', onclick: () => toggleClips(false) }, icon('X'))),
    h('div', { class: 'clip-list' }));
  document.body.append(clipPanel);
  window.addEventListener('seyes:clipboard', () => toggleClips());
  window.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'v' && state.path) {
      e.preventDefault();
      e.stopPropagation();
      toggleClips();
    } else if (e.key === 'Escape' && clipPanel.classList.contains('show')) toggleClips(false);
  }, true);

  // largeur des onglets du ruban : le titre du document s'adapte pour ne jamais passer dessous
  const host = document.querySelector('.rb-tab-host');
  if (host && typeof ResizeObserver !== 'undefined') new ResizeObserver(() => document.querySelector('header.topbar')?.style.setProperty('--tabs-w', `${host.offsetWidth}px`)).observe(host);
  window.addEventListener('seyes:save-template', () => saveAsTemplate());
  window.addEventListener('seyes:set-page', (e) => state.path && setPage(e.detail));
  // statut : réglages modifiés dans les paramètres
  window.addEventListener('seyes:settings', () => updateStatus());
  void setZoom;
  void zoom;

  // révision, IA, capture
  window.addEventListener('seyes:revision-toggle', () => setRevision(!revSwitch.classList.contains('on')));
  window.addEventListener('seyes:ai-clozes', aiClozes);
  window.addEventListener('seyes:capture', capture);
  const syncHideBtn = () => document.querySelectorAll('[data-capture-hide]').forEach((b) => b.classList.toggle('active', getSettings().captureHideApp !== false));
  window.addEventListener('seyes:capture-toggle-hide', async () => {
    await updateSettings({ captureHideApp: getSettings().captureHideApp === false });
    syncHideBtn();
  });
  syncHideBtn();
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && document.documentElement.dataset.revision === 'on' && !document.querySelector('.modal-overlay')) setRevision(false);
  });

  // dossier synchronisé
  api.syncInfo().then((i) => {
    state.sync = i;
    if (i && i.synced && getSettings().syncAdapt !== false) toast(`Dossier synchronisé détecté (${i.provider || 'réseau'}) : enregistrement adapté`);
  }).catch(() => {});

  refreshStatus();
  document.documentElement.dataset.revision = 'off';
}
