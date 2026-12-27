// Polices personnalisées : polices installées sous Windows (Verdana, Segoe UI…) ou fichier de police (.ttf, .otf, .woff, .woff2).
import { blocked } from './feature-lock.js';
import { h, openModal, promptModal, toast } from './modal.js';
import { customFontId, FONTS, registerCustomFonts } from './fonts.js';
import { getSettings, updateSettings } from './settings.js';

const api = () => window.seyes;
const emit = () => window.dispatchEvent(new Event('seyes:fonts'));

/** Une police est installée si elle change la largeur du texte par rapport aux polices génériques. */
export function isFontInstalled(name) {
  try {
    const ctx = document.createElement('canvas').getContext('2d');
    const txt = 'mmmmmmmmmmlliWW@#0123 éèàç';
    const width = (fam) => {
      ctx.font = `72px ${fam}`;
      return ctx.measureText(txt).width;
    };
    const n = String(name).replace(/['"\\]/g, '');
    return ['monospace', 'serif', 'sans-serif'].some((base) => width(`'${n}',${base}`) !== width(base));
  } catch (_) {
    return false;
  }
}

const loaded = new Set();
async function loadFontFile(entry) {
  if (!entry.file || loaded.has(entry.file)) return;
  const buf = await api().readFontFile(entry.file);
  const face = new FontFace(entry.label, buf);
  await face.load();
  document.fonts.add(face);
  loaded.add(entry.file);
}

export async function loadCustomFonts() {
  const list = (getSettings().customFonts || []).filter((f) => f && f.label);
  for (const f of list) await loadFontFile(f).catch(() => {});
  registerCustomFonts(list);
  emit();
}

async function saveList(list) {
  await updateSettings({ customFonts: list });
  registerCustomFonts(list);
  emit();
}

export async function addCustomFont(entry) {
  const label = String(entry.label || '').replace(/['"\\]/g, '').trim();
  if (!label) return false;
  const list = (getSettings().customFonts || []).filter((f) => f.label.toLowerCase() !== label.toLowerCase());
  if (entry.file) await loadFontFile({ ...entry, label });
  list.push({ label, file: entry.file || '' });
  await saveList(list);
  toast(`Police « ${label} » ajoutée ✓`);
  return true;
}

export async function removeCustomFont(label) {
  const cur = getSettings().customFonts || [];
  const gone = cur.find((f) => f.label === label);
  await saveList(cur.filter((f) => f.label !== label));
  if (gone && gone.file) api().removeFontFile(gone.file).catch(() => {});
  toast(`Police « ${label} » retirée ✓`);
}

const prettify = (s) => String(s).replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim().replace(/(^|\s)(\p{L})/gu, (m, a, b) => a + b.toUpperCase());
const STYLE_ONLY = /\s+(Bold Italic|Bold Oblique|Bold|Italic|Oblique|Regular|Demi|Demibold)$/i;

let systemCache = null;
async function systemFonts() {
  if (systemCache) return systemCache;
  let raw = [];
  try {
    raw = (await api().listSystemFonts()) || [];
  } catch (_) {}
  if (!raw.length && typeof window.queryLocalFonts === 'function') {
    try {
      raw = (await window.queryLocalFonts()).map((f) => f.family);
    } catch (_) {}
  }
  const names = new Set();
  for (let n of raw) {
    let prev;
    do {
      prev = n;
      n = n.replace(STYLE_ONLY, '').trim();
    } while (n !== prev);
    if (n && /^[\p{L}\p{N}]/u.test(n) && isFontInstalled(n)) names.add(n);
  }
  systemCache = [...names].sort((a, b) => a.localeCompare(b, 'fr', { sensitivity: 'base' }));
  return systemCache;
}

export function openAddFontDialog() {
  if (blocked('add-font')) return;
  const search = h('input', { class: 'input', type: 'search', placeholder: 'Rechercher ou saisir le nom d’une police (Verdana, Segoe UI…)', spellcheck: 'false' });
  const list = h('div', { class: 'font-add-list' }, h('div', { class: 'cs-empty' }, 'Chargement des polices…'));
  const mine = h('div', { class: 'font-add-mine' });
  let all = [];
  const has = (n) => FONTS.some((f) => f.id === customFontId(n));

  const row = (name, note) => {
    const done = has(name);
    const btn = h('button', { class: 'btn', type: 'button', disabled: done ? 'disabled' : null }, done ? 'Ajoutée ✓' : 'Ajouter');
    btn.addEventListener('click', async () => {
      if (await addCustomFont({ label: name })) draw();
    });
    return h('div', { class: 'font-add-row' }, h('span', { class: 'font-add-sample', style: `font-family:'${name.replace(/'/g, '')}',sans-serif` }, 'Aa'), h('span', { class: 'font-add-name' }, name, note ? h('small', {}, ` ${note}`) : null), btn);
  };
  const drawMine = () => {
    const cur = getSettings().customFonts || [];
    mine.replaceChildren();
    if (!cur.length) return;
    mine.append(h('div', { class: 'set-sub' }, 'Mes polices'));
    for (const f of cur) {
      const rm = h('button', { class: 'btn btn-danger', type: 'button' }, 'Retirer');
      rm.addEventListener('click', async () => {
        await removeCustomFont(f.label);
        draw();
      });
      mine.append(h('div', { class: 'font-add-row' }, h('span', { class: 'font-add-sample', style: `font-family:'${f.label.replace(/'/g, '')}',sans-serif` }, 'Aa'), h('span', { class: 'font-add-name' }, f.label, f.file ? h('small', {}, ' fichier') : null), rm));
    }
  };
  const draw = () => {
    const q = search.value.trim().toLocaleLowerCase();
    const items = all.filter((n) => !q || n.toLocaleLowerCase().includes(q)).slice(0, 200);
    list.replaceChildren();
    if (q && !all.some((n) => n.toLocaleLowerCase() === q) && isFontInstalled(search.value.trim())) list.append(row(search.value.trim(), '(nom saisi)'));
    for (const n of items) list.append(row(n));
    if (!list.children.length) list.append(h('div', { class: 'cs-empty' }, 'Aucune police trouvée. Choisis un fichier de police ci-dessous.'));
    drawMine();
  };
  search.addEventListener('input', draw);
  systemFonts().then((n) => {
    all = n;
    draw();
  });

  const pick = h('button', { class: 'btn', type: 'button' }, 'Choisir un fichier de police…');
  pick.addEventListener('click', async () => {
    try {
      const r = await api().pickFontFile();
      if (!r) return;
      const name = await promptModal('Nom de la police', prettify(r.name), 'Nom affiché dans les listes', { fileName: false });
      if (!name) {
        api().removeFontFile(r.file).catch(() => {});
        return;
      }
      await addCustomFont({ label: name, file: r.file });
      draw();
    } catch (e) {
      toast(`Impossible d’ajouter la police : ${e && e.message ? e.message : e}`, 'error');
    }
  });

  openModal({
    title: 'Ajouter une police',
    wide: true,
    body: h('div', { class: 'font-add' }, h('p', { class: 'modal-text' }, 'Choisis une police installée sous Windows, ou ajoute un fichier de police (.ttf, .otf, .woff, .woff2). Elle apparaîtra dans la catégorie « Mes polices ».'), search, list, h('div', { class: 'font-add-file' }, pick), mine),
    actions: [{ label: 'Fermer', primary: true, run: (close) => close(null) }],
  });
  setTimeout(() => search.focus(), 30);
}
