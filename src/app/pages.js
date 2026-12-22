import { fmtDuration, readSeconds } from '../timefmt.js';
import { PAGE, relayout, setGeometry } from '../editor.js';
import { SEP } from './paths.js';
import { ann, editor, state, toolbar } from './core.js';
import { fontById } from '../fonts.js';
import { getSettings, localeOf } from '../settings.js';
import { h, openModal } from '../modal.js';
import { markDirty } from './document.js';
import { isDarkSheet, pageGeometry } from '../format.js';
import { pagesEl, pagesInfo, pageStyle, paper, scroller, wordsInfo, zoomRange, zoomVal } from './layout.js';

export let pageCount = 0;

export const subjectName = () => {
  if (!state.path || state.external) return '';
  const rel = state.path.slice(state.root.length).replace(/^[\\/]/, '').split(SEP);
  return rel.length > 1 ? rel[0] : '';
};

export const hfFill = (tpl, i, n) =>
  String(tpl || '')
    .replace(/\{page\}/gi, String(i + 1))
    .replace(/\{pages\}/gi, String(n))
    .replace(/\{title\}/gi, state.name || '')
    .replace(/\{subject\}/gi, subjectName())
    .replace(/\{date\}/gi, new Date().toLocaleDateString(localeOf()));

export function numLabel(i, n, fmt) {
  const lg = getSettings().language;
  if (fmt === 'n') return `${i}`;
  if (fmt === 'Page n') return `${lg === 'es' ? 'Página' : 'Page'} ${i}`;
  if (fmt === 'Page n sur N') return lg === 'en' ? `Page ${i} of ${n}` : lg === 'es' ? `Página ${i} de ${n}` : `Page ${i} sur ${n}`;
  return `${i} / ${n}`;
}

export function renderPages(n) {
  pageCount = n;
  paper.style.setProperty('--pages', n);
  pagesEl.replaceChildren();
  const p = state.page;
  const zone = { left: 'l', center: 'c', right: 'r' }[p.numAlign] || 'r';
  for (let i = 0; i < n; i++) {
    const head = { l: hfFill(p.header.l, i, n), c: hfFill(p.header.c, i, n), r: hfFill(p.header.r, i, n) };
    const foot = { l: hfFill(p.footer.l, i, n), c: hfFill(p.footer.c, i, n), r: hfFill(p.footer.r, i, n) };
    if (p.numPos === 'top') head[zone] = [head[zone], numLabel(i + 1, n, p.numFormat)].filter(Boolean).join('   ');
    else if (p.numPos !== 'none') foot[zone] = [foot[zone], numLabel(i + 1, n, p.numFormat)].filter(Boolean).join('   ');
    const row = (cls, o) => h('div', { class: `pg-row ${cls}` }, h('span', { class: 'l' }, o.l), h('span', { class: 'c' }, o.c), h('span', { class: 'r' }, o.r));
    const pg = h('div', { class: 'page' }, row('pg-head', head), row('pg-foot', foot));
    pg.style.top = `calc(${i} * (var(--P) + var(--G)))`;
    pagesEl.append(pg);
  }
  ann && ann.relayout();
  updateStatus();
}

export function calibrate() {
  const probe = h('div', { class: 'ProseMirror calib', style: 'position:absolute;visibility:hidden;left:0;top:0;width:150mm;padding:0;min-height:0' });
  const mk = (tag) => {
    const el = document.createElement(tag);
    const mark = document.createElement('span');
    mark.style.cssText = 'display:inline-block;width:1px;height:0;vertical-align:baseline';
    el.append('Hxg', mark);
    probe.append(el);
    return [el, mark];
  };
  const items = { p: mk('p'), h1: mk('h1'), h2: mk('h2'), h3: mk('h3') };
  paper.append(probe);
  const base = (k) => {
    const [el, mark] = items[k];
    const cs = getComputedStyle(el);
    return mark.getBoundingClientRect().top - el.getBoundingClientRect().top - parseFloat(cs.paddingTop);
  };
  const z = window.__seyesZoom || 1;
  const b = base('p') / z;
  const L = (PAGE.LINE * 96) / 25.4;
  paper.style.setProperty('--b', `${b.toFixed(2)}px`);
  const s1 = L + b - base('h1') / z;
  paper.style.setProperty('--h1-pt', `${(((s1 % L) + L) % L).toFixed(2)}px`);
  paper.style.setProperty('--h2-shift', `${(b - base('h2') / z).toFixed(2)}px`);
  paper.style.setProperty('--h3-shift', `${(b - base('h3') / z).toFixed(2)}px`);
  probe.remove();
}

export async function refreshLook(userAction = false) {
  const p = state.page;
  const g = pageGeometry(p);
  setGeometry({ W: g.W, H: g.H, TOP: g.TOP, LINE: g.LINE, LINES: g.LINES, marginX: g.marginX, marginRight: g.marginRight });
  pageStyle.textContent = `@page { size: ${g.W}mm ${g.H}mm; margin: 0; }`;
  paper.dataset.grid = p.grid;
  // papier « Nuit » = feuille sombre : on évite de cumuler les deux (texte inversé deux fois, donc noir sur fond sombre)
  paper.dataset.paper = isDarkSheet(p) && p.paper === 'night' ? 'white' : p.paper;
  paper.dataset.margin = p.redMargin !== false ? 'on' : 'off';
  paper.dataset.guides = p.guides !== false ? 'on' : 'off';
  paper.dataset.sheet = isDarkSheet(p) ? 'dark' : 'light';
  const f = fontById(state.font);
  paper.dataset.font = f.id;
  paper.style.setProperty('--doc-font', f.family);
  paper.style.setProperty('--fsr', ((f.r * p.textScale) / 100).toFixed(4));
  if (+p.fontSize > 0) paper.style.setProperty('--fs', `${((+p.fontSize * 4) / 3).toFixed(2)}px`);
  else paper.style.removeProperty('--fs');
  paper.style.setProperty('--lh', p.lineSpacing);
  paper.style.setProperty('--pgap', 0); 
  paper.style.setProperty('--sb', `${+p.spaceBefore || 0}pt`);
  paper.style.setProperty('--sa', `${+p.spaceAfter || 0}pt`);
  const lrule = p.lineRule || 'multiple';
  if (lrule === 'multiple') {
    paper.style.removeProperty('--lhv');
    paper.style.removeProperty('--lht');
  } else {
    const pt = `${+p.lineValue || 18}pt`;
    const lhv = lrule === 'exact' ? pt : `max(${pt}, var(--L))`;
    paper.style.setProperty('--lhv', lhv);
    paper.style.setProperty('--lht', `calc((${lhv} - var(--L)) / 2)`);
  }
  toolbar.setPageValues(p);
  toolbar.setFontValue(state.font);
  try {
    const fam = f.family.split(',')[0];
    await document.fonts.load(`16px ${fam}`);
    await document.fonts.load(`bold 16px ${fam}`);
  } catch (_) {}
  calibrate();
  if (editor) editor.storage.headingNumberingMode = p.headingNumbering || 'none';
  relayout(editor);
  renderPages(pageCount || 1);
  if (userAction) {
    markDirty();
    editor.commands.focus();
  }
}

export const setFont = (f, user) => ((state.font = f), refreshLook(user));

export function setPage(patch) {
  patch = { ...patch };
  
  if (patch.paraSpacing !== undefined && patch.spaceAfter === undefined) {
    patch.spaceBefore = 0;
    patch.spaceAfter = patch.paraSpacing ? Math.round(pageGeometry({ ...state.page, ...patch }).LINE * (72 / 25.4) * 10) / 10 : 0;
  }
  if (patch.lineSpacing !== undefined && patch.lineRule === undefined) patch.lineRule = 'multiple';
  state.page = { ...state.page, ...patch };
  return refreshLook(true);
}

export let zoom = 100;

export function setZoom(v) {
  zoom = Math.max(50, Math.min(200, Math.round(v * 10) / 10));
  window.__seyesZoom = zoom / 100;
  paper.style.zoom = zoom / 100;
  zoomRange.value = zoom;
  const label = zoom.toLocaleString(localeOf(), { maximumFractionDigits: 1 });
  zoomVal.textContent = `${label} %`;
  toolbar && toolbar.setZoomLabel(zoom, label);
  localStorage.setItem('seyes:zoom', zoom);
  relayout(editor);
}

/** Fenêtre « Zoom » : saisie d'un zoom entre 50 et 200 % (décimales avec « , » ou « . »). */
export function openZoomDialog() {
  const input = h('input', { class: 'input zoom-input', type: 'text', inputmode: 'decimal', value: String(zoom).replace('.', ','), spellcheck: 'false', 'aria-label': 'Zoom en pourcentage' });
  const err = h('div', { class: 'field-hint zoom-err' }, '');
  const parse = () => parseFloat(input.value.trim().replace(/[\s%]/g, '').replace(',', '.'));
  const apply = (close) => {
    const v = parse();
    if (!Number.isFinite(v) || v < 50 || v > 200) {
      err.textContent = 'Valeur invalide : saisis un nombre entre 50 et 200.';
      input.focus();
      input.select();
      return;
    }
    setZoom(v);
    close(true);
  };
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      apply(m.close);
    }
  });
  input.addEventListener('input', () => (err.textContent = ''));
  const m = openModal({
    title: 'Zoom',
    size: 'sm',
    body: h('div', { class: 'zoom-dialog' }, h('p', { class: 'modal-text' }, 'Choisis un zoom entre 50 et 200 %. Les décimales sont acceptées avec une virgule « , » ou un point « . » (exemple : 87,5).'), h('div', { class: 'zoom-row' }, input, h('span', {}, '%')), err),
    actions: [
      { label: 'Réinitialiser (100 %)', left: true, run: (close) => { setZoom(100); close(true); } },
      { label: 'Annuler', run: (close) => close(null) },
      { label: 'Valider', primary: true, run: apply },
    ],
  });
  setTimeout(() => { input.focus(); input.select(); }, 30);
}

let statDoc = null;
let statText = '';
let statWords = 0;
/** Nombre de caractères sélectionnés (espaces inclus) ; 0 si rien n'est sélectionné. */
function selectedChars() {
  if (!editor) return 0;
  const sel = editor.state.selection;
  if (sel.empty || sel.node) return 0;
  let n = 0;
  for (const r of sel.ranges || [sel]) n += [...editor.state.doc.textBetween(r.$from.pos, r.$to.pos, '', '')].length;
  return n;
}

export function updateStatus() {
  if (editor && editor.state.doc !== statDoc) {
    statDoc = editor.state.doc;
    statText = editor.state.doc.textBetween(0, editor.state.doc.content.size, ' ', ' ');
    statWords = (statText.match(/[\p{L}\p{N}’'-]+/gu) || []).length;
  }
  const text = editor ? statText : '';
  const words = editor ? statWords : 0;
  const selN = selectedChars();
  const lg = getSettings().language;
  const en = lg === 'en';
  const es = lg === 'es';
  const loc = localeOf();
  const sb = { page: true, words: true, chars: false, readTime: false, timer: false, clock: false, ...(getSettings().statusBar || {}) };
  const parts = [];
  if (sb.words) parts.push(en ? `${words.toLocaleString(loc)} word${words > 1 ? 's' : ''}` : es ? `${words.toLocaleString(loc)} palabra${words > 1 ? 's' : ''}` : `${words.toLocaleString(loc)} mot${words > 1 ? 's' : ''}`);
  if (selN) parts.push(en ? `${selN.toLocaleString(loc)} character${selN > 1 ? 's' : ''} selected` : es ? `${selN.toLocaleString(loc)} carácter${selN > 1 ? 'es' : ''} seleccionado${selN > 1 ? 's' : ''}` : `${selN.toLocaleString(loc)} caractère${selN > 1 ? 's' : ''} sélectionné${selN > 1 ? 's' : ''}`);
  if (sb.chars) parts.push(en ? `${text.length.toLocaleString(loc)} chars` : es ? `${text.length.toLocaleString(loc)} car.` : `${text.length.toLocaleString(loc)} car.`);
  if (sb.readTime) parts.push(`${fmtDuration(readSeconds(words))} ${en ? 'read' : es ? 'de lectura' : 'de lecture'}`);
  wordsInfo.textContent = parts.join(' • ') || (en ? 'Statistics' : 'Statistiques');
  wordsInfo.hidden = false;
  pagesInfo.hidden = !sb.page;
  pagesInfo.textContent = es ? `${pageCount} página${pageCount > 1 ? 's' : ''}` : `${pageCount} page${pageCount > 1 ? 's' : ''}`;
  window.dispatchEvent(new Event('seyes:status'));
}

export function initPages() {
  let wheelZoomRemainder = 0;
  zoomRange.addEventListener('input', () => setZoom(+zoomRange.value));

  zoomVal.addEventListener('click', () => openZoomDialog());

  scroller.addEventListener(
    'wheel',
    (e) => {
      if (e.ctrlKey) {
        e.preventDefault();
        const delta = -e.deltaY * 0.08 + wheelZoomRemainder;
        const step = Math.trunc(delta * 10) / 10;
        wheelZoomRemainder = delta - step;
        if (step) setZoom(zoom + step);
      }
    },
    { passive: false }
  );
}
