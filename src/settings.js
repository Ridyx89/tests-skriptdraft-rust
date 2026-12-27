import { overlaySettings, onLocks } from './feature-lock.js';
export const ACCENTS = [
  ['Violet', '#7c3aed', '#ec4899'],
  ['Bleu', '#2f5bea', '#06b6d4'],
  ['Turquoise', '#0d9488', '#38bdf8'],
  ['Vert', '#16a34a', '#a3e635'],
  ['Orange', '#ea580c', '#f59e0b'],
  ['Rose', '#db2777', '#f97316'],
  ['Rouge', '#dc2626', '#f43f5e'],
  ['Ardoise', '#475569', '#7c3aed'],
];

export const DEFAULTS = {
  mode: 'light',
  accent: '#7c3aed',
  accent2: '#ec4899',
  glass: 'normal',
  density: 'normal',
  uiFont: 'system',
  contrast: 'normal',
  animations: true,
  animLevel: 'normal',
  language: 'fr',
  perfMode: 'auto',
  zen: false,
  showPreview: false,
  radius: 'normal',
  shadow: 'normal',
  background: 'aurora',
  backgroundImageUrl: '',
  uiSize: 'normal',
  sidebarWidth: 272,
  ribbonLabels: true,
  gradientButtons: true,
  iconStroke: 2,
  sheetEffect: 'paper',
  caretColor: 'accent',
  font: 'inter',
  pageSize: 'A4',
  orientation: 'portrait',
  grid: 'seyes',
  lineMm: 8,
  lineSpacing: 1,
  paraSpacing: 0,
  textScale: 100,
  fontSize: 0,
  paper: 'white',
  redMargin: true,
  guides: true,
  marginRight: 12,
  sheet: 'light',
  numPos: 'bottom',
  numAlign: 'right',
  numFormat: 'n/N',
  header: { l: '', c: '', r: '' },
  footer: { l: '', c: '', r: '' },
  autocorrect: { enabled: true, ellipsis: true, doubleSpace: true, capitalize: true, apostrophe: true, quotes: true, frenchSpacing: true, typos: true, symbols: false, autoFraction: false, ordinals: true, arrows: false, superscript: false, chemSub: false },
  spellLang: 'auto',
  autosaveMs: 700,
  spellcheck: true,
  window: { startMaximized: true, rememberBounds: false, width: 1400, height: 900 },
  shortcuts: {},
  ai: { model: 'llama-3.3-70b-versatile', temperature: 0.4, systemPrompt: '', canEdit: true, canAct: true },
  lastSeenVersion: '',

  // ── 1.4.0 : apparence
  preset: '',
  myThemes: [],
  tabDensity: 'compact',
  tabDot: true,
  tabClose: 'hover',
  tabOpenPos: 'end',
  blurPx: null,
  panelOpacity: null,
  bgImageBrightness: 100,
  bgImageBlur: 0,
  statusBar: { page: true, words: true, chars: false, readTime: false, timer: false, clock: false },
  // ── 1.4.0 : éditeur
  tabWidth: 4,
  firstLineMm: 0,
  caretCustom: '#e5484d',
  caretWidth: 'normal',
  caretBlink: 'smooth',
  focusMode: { typewriter: false, dim: false },
  lexical: { enabled: true, phrases: true, repetitions: true, vague: true },
  // ── 1.4.0 : page
  sheetColors: { margin: '', main: '', minor: '', vertical: '' },
  marginTopMm: null,
  marginBottomMm: null,
  marginLeftMm: null,
  marginRightMm: null,
  headingNumbering: 'none',
  // ── 1.4.0 : révision, sauvegardes, synchronisation
  revision: { hide: 'marked', style: 'bar', auto: 0 },
  backups: { keep: 3, every: 5 },
  syncAdapt: true,
  captureHideApp: true,
  // ── 1.4.1
  customFonts: [],
};

let current = JSON.parse(JSON.stringify(DEFAULTS));
const listeners = new Set();

function merge(base, patch) {
  const out = Array.isArray(base) ? [...base] : { ...base };
  for (const [k, v] of Object.entries(patch || {})) {
    if (v && typeof v === 'object' && !Array.isArray(v) && base[k] && typeof base[k] === 'object') out[k] = merge(base[k], v);
    else out[k] = v;
  }
  return out;
}

export const getSettings = () => overlaySettings(current);
export const localeOf = () => ({ en: 'en-GB', es: 'es-ES' }[current.language] || 'fr-FR');
export const onSettings = (fn) => (listeners.add(fn), () => listeners.delete(fn));
// un blocage qui change agit comme un changement de réglage
onLocks(() => {
  applyTheme();
  listeners.forEach((f) => f(getSettings()));
  window.dispatchEvent(new Event('seyes:settings'));
});

export async function loadSettings() {
  let saved = {};
  try {
    saved = (await window.seyes.getSettings()) || {};
  } catch (_) {}
  current = merge(DEFAULTS, saved);
  applyTheme();
  return current;
}

export async function updateSettings(patch) {
  // retour au thème clair : un papier « Nuit » hérité d'un thème sombre ne doit pas rendre les nouveaux cours sombres
  if (patch && patch.mode === 'light' && current.mode !== 'light' && current.paper === 'night' && !('paper' in patch)) patch = { ...patch, paper: 'white' };
  current = merge(current, patch);
  applyTheme();
  try {
    await window.seyes.setSettings(current);
  } catch (e) {
    console.error('settings', e);
  }
  listeners.forEach((f) => f(getSettings()));
  return current;
}

const darkQuery = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
export function effectiveMode() {
  if (current.mode === 'auto') return darkQuery && darkQuery.matches ? 'dark' : 'light';
  return current.mode;
}

// Mode focus : animation de glissement + fondu à l'entrée (les barres s'effacent, puis le document prend la place) et à la sortie.
let zenTimer = 0;
function applyZen(r, on) {
  const want = on ? 'on' : 'off';
  if (r.dataset.zenTarget === undefined) {
    r.dataset.zenTarget = want;
    r.dataset.zen = want;
    return;
  }
  if (r.dataset.zenTarget === want) return;
  r.dataset.zenTarget = want;
  clearTimeout(zenTimer);
  r.classList.remove('zen-out', 'zen-in', 'zen-doc');
  if (r.dataset.anim === 'off') {
    r.dataset.zen = want;
    return;
  }
  if (want === 'on') {
    r.classList.add('zen-out');
    zenTimer = setTimeout(() => {
      r.dataset.zen = 'on';
      r.classList.remove('zen-out');
      r.classList.add('zen-doc');
      zenTimer = setTimeout(() => r.classList.remove('zen-doc'), 460);
    }, 300);
  } else {
    r.dataset.zen = 'off';
    r.classList.add('zen-in');
    zenTimer = setTimeout(() => r.classList.remove('zen-in'), 500);
  }
}

export function applyTheme() {
  const r = document.documentElement;
  const s = current;
  r.dataset.mode = effectiveMode();
  r.dataset.glass = s.glass;
  r.dataset.density = s.density;
  r.dataset.uifont = s.uiFont;
  r.dataset.contrast = s.contrast;
  const level = s.animations === false ? 'off' : s.animLevel || 'normal';
  r.dataset.anim = level === 'off' ? 'off' : 'on';
  r.dataset.animLevel = level;
  r.dataset.radius = s.radius;
  r.dataset.shadow = s.shadow;
  r.dataset.bg = s.background;
  r.dataset.uisize = s.uiSize;
  r.dataset.ribbonLabels = s.ribbonLabels === false ? 'off' : 'on';
  r.dataset.gradbtn = s.gradientButtons === false ? 'off' : 'on';
  r.dataset.caret = s.caretColor;
  r.dataset.caretWidth = s.caretWidth || 'normal';
  r.dataset.caretBlink = s.caretBlink || 'smooth';
  r.dataset.focusDim = s.focusMode && s.focusMode.dim ? 'on' : 'off';
  r.dataset.tabDensity = s.tabDensity === 'wide' ? 'wide' : 'compact';
  r.dataset.tabDot = s.tabDot === false ? 'off' : 'on';
  r.dataset.tabClose = s.tabClose || 'hover';
  r.dataset.revStyle = (s.revision && s.revision.style) || 'bar';
  r.style.setProperty('--caret-c', s.caretColor === 'custom' ? (/^#[0-9a-f]{3,8}$/i.test(s.caretCustom || '') ? s.caretCustom : '#e5484d') : s.caretColor === 'red' ? '#e5484d' : s.caretColor === 'ink' ? 'var(--ink, #1b2333)' : 'var(--accent)');
  r.style.setProperty('--auto-indent', `${[0, 5, 8, 12].includes(+s.firstLineMm) ? +s.firstLineMm : 0}mm`);
  applyZen(r, s.zen);
  r.style.setProperty('--caret-custom', /^#[0-9a-f]{3,8}$/i.test(s.caretCustom || '') ? s.caretCustom : '#e5484d');
  r.style.setProperty('--tab-w', String(Math.max(1, Math.min(8, +s.tabWidth || 4))));
  const blur = Number.isFinite(+s.blurPx) && s.blurPx !== null ? Math.max(0, Math.min(32, +s.blurPx)) : null;
  const alpha = Number.isFinite(+s.panelOpacity) && s.panelOpacity !== null ? Math.max(50, Math.min(100, +s.panelOpacity)) : null;
  if (blur !== null) r.style.setProperty('--glass-blur', `${blur}px`);
  else r.style.removeProperty('--glass-blur');
  if (alpha !== null) r.style.setProperty('--glass-a', `${alpha}%`);
  else r.style.removeProperty('--glass-a');
  const sc = s.sheetColors || {};
  const hex = /^#[0-9a-f]{3,8}$/i;
  for (const [k, v] of [['margin', '--margin-c'], ['main', '--gm'], ['minor', '--gn'], ['vertical', '--gv']]) {
    if (hex.test(sc[k] || '')) r.style.setProperty(`--user-${k}`, sc[k]);
    else r.style.removeProperty(`--user-${k}`);
    r.dataset[`user${k[0].toUpperCase()}${k.slice(1)}`] = hex.test(sc[k] || '') ? 'on' : 'off';
    void v;
  }
  r.dataset.sheetFx = s.sheetEffect;
  r.lang = ['en', 'es'].includes(s.language) ? s.language : 'fr';
  r.style.setProperty('--sidebar-w', `${Math.max(200, Math.min(420, +s.sidebarWidth || 272))}px`);
  r.style.setProperty('--icon-stroke', String(s.iconStroke || 2));
  r.style.setProperty('--accent', s.accent);
  r.style.setProperty('--accent-2', s.accent2);
  const imageUrl = s.background === 'image' && typeof s.backgroundImageUrl === 'string' && /^file:/i.test(s.backgroundImageUrl) ? s.backgroundImageUrl : '';
  if (imageUrl) {
    const shade = Math.max(0, Math.min(100, 100 - (+s.bgImageBrightness || 100) / 2 + 0));
    document.body.style.backgroundImage = `linear-gradient(color-mix(in srgb, var(--bg) ${Math.round(shade)}%, transparent), color-mix(in srgb, var(--bg) ${Math.round(shade)}%, transparent)), url(${JSON.stringify(imageUrl)})`;
    document.documentElement.style.setProperty('--bg-img-blur', `${Math.max(0, Math.min(20, +s.bgImageBlur || 0))}px`);
    document.body.style.backgroundSize = 'cover';
    document.body.style.backgroundPosition = 'center';
    document.body.style.backgroundAttachment = 'fixed';
    document.body.style.backgroundRepeat = 'no-repeat';
  } else {
    document.documentElement.style.removeProperty('--bg-img-blur');
    document.body.style.removeProperty('background-image');
    document.body.style.removeProperty('background-size');
    document.body.style.removeProperty('background-position');
    document.body.style.removeProperty('background-attachment');
    document.body.style.removeProperty('background-repeat');
  }
  
  try {
    localStorage.setItem('seyes:splash', JSON.stringify({ mode: effectiveMode(), accent: s.accent, accent2: s.accent2, lang: s.language }));
  } catch (_) {}
}
if (darkQuery && darkQuery.addEventListener) darkQuery.addEventListener('change', () => current.mode === 'auto' && applyTheme());
