import { isBlocked } from './feature-lock.js';
import { api } from './app/core.js';
import { passwordField, ruleList } from './password.js';
import { h, openModal, field as baseField, toast, confirmModal, promptModal } from './modal.js';
import { icon } from './toolbar.js';
import { getSettings, onSettings, updateSettings as realUpdate, ACCENTS, DEFAULTS } from './settings.js';
import { PRESETS, PRESET_KEYS, SHEET_PRESETS } from './themes.js';
import { fontById } from './fonts.js';
import { openAddFontDialog } from './custom-fonts.js';
import { PERF_KEYS, detectHardware, resolveMode } from './perf.js';
import { applyPerfMode } from './app/display.js';
import { NUMBERING_MODES } from './extensions-140.js';
import { eventToCombo } from './shortcuts.js';
import { PAGE_SIZES, defaultPage, isDarkSheet, pageGeometry } from './format.js';
import { FONTS, FONT_CATS, FONT_SIZES } from './fonts.js';
import { CHANGELOG, APP_VERSION } from './changelog.js';
import { colorField } from './colorpicker.js';

// ───────────── Aides de construction : clés de réglage, bouton ↺, animation « marqueur » ─────────────
let probing = false;
let probed = null;
const afterChange = [];
const updateSettings = (patch) => {
  if (probing) {
    probed = patch;
    return Promise.resolve();
  }
  const r = realUpdate(patch);
  Promise.resolve(r).then(() => afterChange.forEach((fn) => fn()));
  return r;
};
const keyPathOf = (patch) => {
  const path = [];
  let cur = patch;
  while (cur && typeof cur === 'object' && !Array.isArray(cur)) {
    const k = Object.keys(cur);
    if (!k.length) return null;
    path.push(k[0]);
    cur = cur[k[0]];
  }
  return path.length ? path : null;
};
const probeKey = (fn, value) => {
  probing = true;
  probed = null;
  try {
    fn(value);
  } catch (_) {}
  probing = false;
  const p = probed;
  probed = null;
  return p ? keyPathOf(p) : null;
};
const getIn = (o, path) => path.reduce((a, k) => (a == null ? undefined : a[k]), o);
const patchOf = (path, v) => path.reduceRight((acc, k) => ({ [k]: acc }), v);
const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const isDefault = (path) => same(getIn(getSettings(), path), getIn(DEFAULTS, path));
const animMs = () => {
  const d = document.documentElement.dataset;
  if (d.anim === 'off') return 0;
  return { subtle: 420, normal: 560, lively: 720 }[getSettings().animLevel] || 560;
};
let rerender = () => {};
const PERF_LABEL = { performance: 'Performance', balanced: 'Équilibré', graphics: 'Graphismes' };
const perfHint = () => {
  const hw = detectHardware();
  const lvl = resolveMode(getSettings().perfMode === 'custom' ? 'auto' : getSettings().perfMode);
  return `Auto choisit selon ton matériel : ${hw.cores} cœurs CPU, ${hw.ram} Go de RAM (estimation du navigateur), GPU ${hw.gpu || 'inconnu'} → niveau « ${PERF_LABEL[hw.level]} ». Hors « Personnalisé », les réglages graphiques (animations, verre dépoli, flou, opacité, fond, ombres) sont réglés par le mode et verrouillés.${getSettings().perfMode === 'auto' ? '' : ` Mode actif : ${PERF_LABEL[lvl] || 'Personnalisé'}.`}`;
};

const DEFAULT_SHEET = { margin: '#e9667a', main: '#8fa3d6', minor: '#cdd6ef', vertical: '#cdd6ef' };

const seg = (options, value, onPick) => {
  const g = h('div', { class: 'seg-group has-thumb' });
  const thumb = h('span', { class: 'seg-thumb', 'aria-hidden': 'true' });
  g.append(thumb);
  const btns = [];
  let cur = null;
  const geom = (b) => ({ x: b.offsetLeft, w: b.offsetWidth });
  const place = (b, animate) => {
    if (!b || !b.offsetWidth) return;
    const to = geom(b);
    const from = cur ? geom(cur) : null;
    const dur = animMs();
    thumb.style.width = `${to.w}px`;
    thumb.style.transform = `translateX(${to.x}px)`;
    thumb.classList.add('ready');
    if (animate && from && dur > 0 && (from.x !== to.x || from.w !== to.w) && thumb.animate) {
      const left = Math.min(from.x, to.x);
      const span = Math.abs(to.x - from.x) + Math.max(from.w, to.w);
      const dir = to.x >= from.x ? 1 : -1;
      thumb.getAnimations().forEach((a) => a.cancel());
      thumb.animate(
        [
          { transform: `translateX(${from.x}px) scale(1, 1)`, width: `${from.w}px`, offset: 0 },
          { transform: `translateX(${left}px) scale(1, 0.84)`, width: `${span}px`, offset: 0.42, easing: 'cubic-bezier(0.22, 1.2, 0.36, 1)' },
          { transform: `translateX(${to.x + dir * 3}px) scale(1.02, 1.06)`, width: `${to.w}px`, offset: 0.78, easing: 'cubic-bezier(0.3, 0, 0.2, 1)' },
          { transform: `translateX(${to.x}px) scale(1, 1)`, width: `${to.w}px`, offset: 1 },
        ],
        { duration: dur, easing: 'cubic-bezier(0.4, 0, 0.2, 1)' }
      );
      const ink = h('span', { class: 'seg-ink' });
      b.append(ink);
      ink.animate([{ transform: 'scale(0.2) rotate(-8deg)', opacity: 0.85 }, { transform: 'scale(1.5) rotate(4deg)', opacity: 0 }], { duration: dur * 1.1, easing: 'cubic-bezier(0.2, 0.7, 0.2, 1)' }).onfinish = () => ink.remove();
    }
    cur = b;
  };
  for (const [v, l] of options) {
    const b = h('button', { class: `seg ${String(v) === String(value) ? 'on' : ''}`, type: 'button' }, l);
    b.onclick = () => {
      if (b.classList.contains('on')) return;
      btns.forEach((x) => x.classList.remove('on'));
      b.classList.add('on');
      place(b, true);
      onPick(v);
    };
    btns.push(b);
    g.append(b);
  }
  const first = () => place(btns.find((x) => x.classList.contains('on')) || btns[0], false);
  requestAnimationFrame(() => requestAnimationFrame(first));
  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(() => cur && place(btns.find((x) => x.classList.contains('on')) || btns[0], false));
    ro.observe(g);
  }
  g._key = probeKey(onPick, value);
  return g;
};
const sel = (options, value, onPick) => {
  const s = h('select', { class: 'tb-select wide' }, ...options.map(([v, l]) => h('option', { value: v }, l)));
  s.value = String(value);
  s.onchange = () => onPick(s.value);
  s._key = probeKey(onPick, s.value);
  return s;
};
const range = (min, max, step, value, onPick, fmt = (v) => v) => {
  const i = h('input', { type: 'range', min: String(min), max: String(max), step: String(step), value: String(value) });
  const out = h('span', { class: 'range-val' }, fmt(value));
  i.oninput = () => ((out.textContent = fmt(+i.value)), onPick(+i.value));
  const box = h('div', { class: 'row-gap range-row' }, i, out);
  box._key = probeKey(onPick, +value);
  return box;
};
const resetBtn = (path, extra) => {
  const b = h('button', { class: 'set-reset', type: 'button', title: 'Remettre la valeur par défaut', 'aria-label': 'Réinitialiser ce réglage' }, '↺');
  b._path = path;
  b.hidden = isDefault(path);
  b.onclick = (e) => {
    e.preventDefault();
    e.stopPropagation();
    Promise.resolve(updateSettings(patchOf(path, JSON.parse(JSON.stringify(getIn(DEFAULTS, path) ?? null))))).then(() => {
      extra && extra();
      rerender();
    });
  };
  return b;
};
const chk = (label, value, onPick) => {
  const i = h('input', { type: 'checkbox' });
  i.checked = !!value;
  const path = probeKey(onPick, !!value);
  const burst = h('span', { class: 'chk-burst', 'aria-hidden': 'true' });
  i.onchange = () => {
    onPick(i.checked);
    if (animMs() > 0 && i.checked) {
      burst.classList.remove('go');
      void burst.offsetWidth;
      burst.classList.add('go');
    }
  };
  const l = h('label', { class: 'chk big' }, i, h('span', { class: 'chk-txt' }, label), burst);
  if (path) {
    l._key = path;
    if (perfLocked(path)) lockEl(l);
    else l.append(resetBtn(path));
  }
  return l;
};
const perfLocked = (key) => !!key && PERF_KEYS.includes(key[0]) && getSettings().perfMode !== 'custom';
const lockEl = (el) => {
  el.classList.add('perf-locked');
  el.title = 'Réglage graphique géré par le mode de performance : choisis « Personnalisé » pour le modifier';
  el.querySelectorAll('input, select, button, textarea').forEach((c) => (c.disabled = true));
};
const field = (label, control, hint) => {
  const el = baseField(label, control, hint);
  const key = control && control._key;
  if (key) {
    el._key = key;
    if (perfLocked(key)) lockEl(el);
    else el.querySelector('.field-lab').append(resetBtn(key));
  }
  return el;
};
const syncResets = () => document.querySelectorAll('.set-reset').forEach((b) => (b.hidden = isDefault(b._path)));
afterChange.push(syncResets);
afterChange.push(() => window.dispatchEvent(new Event('seyes:settings')));

export function openSettings({ defs, shortcuts, appInfo, initialTab = 'general', initialSearch = '', catalogOnly = false, onAiKeyChange, onStorageChange }) {
  const s = () => getSettings();
  const tabs = {};

  tabs.general = () => {
    const w = h('input', { class: 'input sm narrow', type: 'number', min: '900', max: '5000', value: s().window.width });
    const hh = h('input', { class: 'input sm narrow', type: 'number', min: '600', max: '3000', value: s().window.height });
    return h(
      'div',
      { class: 'set-body' },
      h('div', { class: 'set-sub' }, 'Langue et sauvegarde'),
      window.__TAURI__ ? field('Mode simplifié', h('button', { class: 'btn', type: 'button', onclick: () => (location.href = './classic.html') }, 'Activer'), 'Reprend l’interface de Seyes 1.0.0. Un bouton permet de revenir.') : null,
      field('Langue de l\'interface', seg([['fr', 'Français'], ['en', 'English'], ['es', 'Español']], s().language, (v) => updateSettings({ language: v })), 'Le changement recharge l\'interface (ton cours est enregistré avant).'),
      field('Langue du correcteur orthographique', sel([['auto', 'Automatique (langue détectée dans le texte)'], ['', 'Comme l\'interface'], ['fr', 'Français'], ['en', 'English'], ['es', 'Español'], ['both', 'Français + English']], s().spellLang ?? 'auto', (v) => updateSettings({ spellLang: v }))),
      field('Enregistrement automatique après', sel([[300, '0,3 s'], [700, '0,7 s'], [1500, '1,5 s'], [3000, '3 s']], s().autosaveMs, (v) => updateSettings({ autosaveMs: +v }))),
      h('div', { class: 'set-sub' }, 'Fenêtre au démarrage'),
      chk('Démarrer en plein écran (fenêtre agrandie)', s().window.startMaximized, (v) => updateSettings({ window: { startMaximized: v } })),
      chk('Se souvenir de la taille et de la position de la fenêtre', s().window.rememberBounds, (v) => updateSettings({ window: { rememberBounds: v } })),
      field('Taille au démarrage (si non agrandie)', h('div', { class: 'row-gap' }, w, '×', hh, 'px',
        h('button', { class: 'top-btn sm', type: 'button', onclick: () => {
          updateSettings({ window: { width: +w.value || 1400, height: +hh.value || 900 } });
          window.seyes.applyWindow({ width: +w.value || 1400, height: +hh.value || 900, maximize: false });
        } }, 'Appliquer'),
        h('button', { class: 'top-btn sm', type: 'button', onclick: () => window.seyes.applyWindow({ maximize: true }) }, 'Agrandir')
      ))
    );
  };

  tabs.appearance = () => {
    const swatches = h('div', { class: 'accent-row' });
    for (const [name, a, b] of ACCENTS) {
      const sw = h('button', { class: `accent-sw ${s().accent === a ? 'on' : ''}`, type: 'button', title: name });
      sw.style.background = `linear-gradient(135deg, ${a}, ${b})`;
      sw.onclick = () => {
        updateSettings({ accent: a, accent2: b });
        swatches.querySelectorAll('.accent-sw').forEach((x) => x.classList.remove('on'));
        sw.classList.add('on');
        c1.setValue(a);
        c2.setValue(b);
      };
      swatches.append(sw);
    }
    const c1 = colorField(s().accent, (c) => updateSettings({ accent: c }));
    const c2 = colorField(s().accent2, (c) => updateSettings({ accent2: c }));
    const demo = h('div', { class: 'anim-demo compact' }, h('div', { class: 'anim-ball' }), h('span', {}, 'Aperçu'));
    const play = () => {
      demo.classList.remove('go');
      void demo.offsetWidth;
      demo.classList.add('go');
    };
    return h(
      'div',
      { class: 'set-body' },
      h('div', { class: 'set-sub', id: 'sec-perf' }, 'Performances'),
      field('Mode de performance', seg([['auto', 'Auto'], ['performance', 'Performance'], ['graphics', 'Graphismes'], ['custom', 'Personnalisé']], s().perfMode || 'auto', (v) => {
        const r = updateSettings({ perfMode: v });
        if (probing) return;
        Promise.resolve(r).then(async () => {
          await applyPerfMode();
          afterChange.forEach((fn) => fn());
          rerender();
        });
      }), perfHint()),
      h('div', { class: 'set-sub', id: 'sec-theme' }, 'Thème et couleurs'),
      presetGallery(),
      field('Thème', seg([['light', 'Clair'], ['dark', 'Sombre'], ['amoled', 'AMOLED'], ['auto', 'Système']], s().mode, (v) => updateSettings({ mode: v }))),
      field('Fond de l\'application', sel([['aurora', 'Aurore'], ['flat', 'Uni'], ['dots', 'Points'], ['mesh', 'Maillage'], ['waves', 'Vagues'], ['grid', 'Grille'], ['image', 'Image personnelle']], s().background, (v) => updateSettings({ background: v }))),
      field('Image de fond', h('div', { class: 'row-gap' },
        h('button', { class: 'top-btn', type: 'button', onclick: async () => {
          try {
            const url = await window.seyes.pickBackgroundImage();
            if (url) await updateSettings({ background: 'image', backgroundImageUrl: url });
          } catch (e) {
            toast(String(e.message || e).replace(/^Error invoking remote method '[^']+': (Error: )?/, ''), 'error');
          }
        } }, icon('Image'), 'Choisir une image…'),
        s().backgroundImageUrl ? h('button', { class: 'top-btn', type: 'button', onclick: () => updateSettings({ background: 'aurora', backgroundImageUrl: '' }) }, icon('X'), 'Retirer') : null
      ), 'Choisis une image locale ; elle reste à son emplacement d’origine.'),
      field('Couleur d\'accent', swatches),
      field('Couleurs personnalisées', h('div', { class: 'row-gap' }, h('div', { class: 'cc-item' }, h('span', {}, 'Principale'), c1), h('div', { class: 'cc-item' }, h('span', {}, 'Secondaire'), c2))),
      s().background === 'image' ? field('Luminosité de l’image', range(40, 140, 5, s().bgImageBrightness, (v) => updateSettings({ bgImageBrightness: v }), (v) => `${v} %`)) : null,
      s().background === 'image' ? field('Flou de l’image de fond', range(0, 20, 1, s().bgImageBlur, (v) => updateSettings({ bgImageBlur: v }), (v) => `${v} px`)) : null,
      h('div', { class: 'set-sub', id: 'sec-glass' }, 'Verre et reliefs'),
      field('Effet verre dépoli', seg([['off', 'Aucun'], ['soft', 'Léger'], ['normal', 'Normal'], ['max', 'Fort']], s().glass, (v) => updateSettings({ glass: v, blurPx: null, panelOpacity: null }))),
      field('Intensité précise du flou', range(0, 32, 2, s().blurPx ?? { off: 0, soft: 8, normal: 16, max: 28 }[s().glass] ?? 16, (v) => updateSettings({ blurPx: v }), (v) => `${v} px`), 'De 0 à 32 px par pas de 2 px (remplace le niveau ci-dessus).'),
      field('Opacité des panneaux', range(50, 100, 1, s().panelOpacity ?? 80, (v) => updateSettings({ panelOpacity: v }), (v) => `${v} %`)),
      field('Coins des boutons et cartes', seg([['sharp', 'Droits'], ['normal', 'Normaux'], ['round', 'Très arrondis']], s().radius, (v) => updateSettings({ radius: v }))),
      field('Ombres', seg([['none', 'Aucune'], ['soft', 'Légères'], ['normal', 'Normales'], ['strong', 'Fortes']], s().shadow, (v) => updateSettings({ shadow: v }))),
      field('Densité', seg([['compact', 'Compacte'], ['normal', 'Normale'], ['airy', 'Aérée']], s().density, (v) => updateSettings({ density: v }))),
      field('Taille du texte de l\'interface', seg([['small', 'Petit'], ['normal', 'Normal'], ['large', 'Grand']], s().uiSize, (v) => updateSettings({ uiSize: v }))),
      field('Contraste', seg([['normal', 'Normal'], ['high', 'Élevé']], s().contrast, (v) => updateSettings({ contrast: v }))),
      field('Police de l\'interface', seg([['system', 'Système'], ['rounded', 'Arrondie'], ['serif', 'Serif'], ['legible', 'Lisible'], ['mono', 'Code']], s().uiFont, (v) => updateSettings({ uiFont: v }))),
      field('Largeur du classeur', range(200, 420, 4, s().sidebarWidth, (v) => updateSettings({ sidebarWidth: v }), (v) => `${v} px`)),
      field('Épaisseur des icônes', range(1.25, 2.5, 0.25, s().iconStroke, (v) => updateSettings({ iconStroke: v }), (v) => String(v))),
      chk('Afficher le nom des groupes dans le ruban', s().ribbonLabels, (v) => updateSettings({ ribbonLabels: v })),
      chk('Boutons principaux en dégradé', s().gradientButtons, (v) => updateSettings({ gradientButtons: v })),
      h('div', { class: 'set-sub', id: 'sec-tabs' }, 'Onglets de documents'),
      field('Densité des onglets', seg([['compact', 'Compacts (icône + titre court)'], ['wide', 'Larges (titre complet + matière)']], s().tabDensity, (v) => updateSettings({ tabDensity: v }))),
      chk('Pastille de couleur de la matière sur chaque onglet', s().tabDot, (v) => updateSettings({ tabDot: v })),
      field('Bouton de fermeture ×', seg([['always', 'Toujours visible'], ['hover', 'Au survol'], ['quick', 'Double-clic / molette seulement']], s().tabClose, (v) => updateSettings({ tabClose: v }))),
      field('Position d’un nouvel onglet', seg([['end', 'Tout à droite'], ['next', 'À côté de l’onglet actif']], s().tabOpenPos, (v) => updateSettings({ tabOpenPos: v }))),
      h('div', { class: 'set-sub', id: 'sec-status' }, 'Barre d’état'),
      ...[['page', 'Numéro de page'], ['words', 'Nombre de mots'], ['chars', 'Nombre de caractères'], ['readTime', 'Temps de lecture estimé'], ['timer', 'Chronomètre de rédaction du chapitre'], ['clock', 'Heure actuelle (utile en plein écran F11)']].map(([k, l]) => chk(l, s().statusBar[k], (v) => updateSettings({ statusBar: { [k]: v } }))),
      h('div', { class: 'set-sub', id: 'sec-focus2' }, 'Affichage et focus'),
      chk('Mode focus : masquer tout sauf le document en cours d’édition', s().zen, (v) => updateSettings({ zen: v })),
      h('p', { class: 'set-note' }, 'En mode focus, un petit bouton apparaît en bas à droite de l’écran pour revenir à l’interface (la touche Échap fonctionne aussi).'),
      h('div', { class: 'set-sub', id: 'sec-anim' }, 'Animations'),
      field('Animations', seg([['off', 'Aucune'], ['subtle', 'Discrètes'], ['normal', 'Normales'], ['lively', 'Dynamiques']], s().animations === false ? 'off' : s().animLevel, (v) => (updateSettings({ animLevel: v, animations: v !== 'off' }), probing || play()))),
      field('Tester l\'animation', h('div', { class: 'row-gap' }, demo, h('button', { class: 'top-btn sm', type: 'button', onclick: play }, 'Rejouer')))
    );
  };

  tabs.editor = () => {
    const ac = () => s().autocorrect;
    const setAc = (k) => (v) => updateSettings({ autocorrect: { [k]: v } });
    const caretCustom = colorField(s().caretCustom, (c) => updateSettings({ caretCustom: c }));
    caretCustom._key = ['caretCustom'];
    const slideRow = (row, show) => {
      const shown = row.style.display !== 'none' && !row.dataset.leaving;
      if (show === shown) return;
      row.getAnimations().forEach((x) => x.cancel());
      delete row.dataset.leaving;
      row.style.display = '';
      row.style.overflow = 'hidden';
      if (!show) row.dataset.leaving = '1';
      const full = { height: `${row.offsetHeight}px`, opacity: 1, transform: 'translateY(0)' };
      const none = { height: '0px', minHeight: '0px', opacity: 0, transform: 'translateY(-10px)', marginTop: '0px', marginBottom: '0px', paddingTop: '0px', paddingBottom: '0px' };
      const still = document.documentElement.dataset.anim === 'off';
      const anim = row.animate(show ? [none, full] : [full, none], { duration: still ? 0 : 280, easing: 'cubic-bezier(.2,.8,.2,1)' });
      anim.onfinish = () => {
        row.style.overflow = '';
        if (!show) row.style.display = 'none';
        delete row.dataset.leaving;
      };
    };
    const customRow = field('Couleur personnalisée', caretCustom);
    customRow.style.display = s().caretColor === 'custom' ? '' : 'none';
    return h(
      'div',
      { class: 'set-body' },
      h('p', { class: 'set-note' }, 'Ces valeurs servent pour les nouveaux cours. Chaque cours garde ses propres réglages (onglet Mise en page).'),
      h('div', { class: 'set-sub', id: 'sec-doc' }, 'Nouveaux cours'),
      field('Police', sel(FONTS.map((f) => [f.id, `${f.label} — ${f.cat}`]), s().font, (v) => updateSettings({ font: v }))),
      field('Ajouter une police', h('button', { class: 'btn', type: 'button', onclick: () => openAddFontDialog() }, 'Ajouter une police…'), 'Choisis une police installée sous Windows (Verdana, Segoe UI…) ou un fichier de police (.ttf, .otf). Elle apparaît ensuite dans la catégorie « Mes polices ».'),
      field('Taille d\'écriture par défaut', sel([[0, 'Auto (selon les carreaux)'], ...FONT_SIZES.map((n) => [n, `${n} pt`])], s().fontSize || 0, (v) => updateSettings({ fontSize: +v })), 'Taille du texte des nouveaux cours. « Auto » suit la taille des carreaux. Chaque cours peut la changer dans l\'onglet Mise en page.'),
      field('Format de feuille', sel(Object.entries(PAGE_SIZES).map(([k, v]) => [k, v.label]), s().pageSize, (v) => updateSettings({ pageSize: v }))),
      field('Orientation', seg([['portrait', 'Portrait'], ['landscape', 'Paysage']], s().orientation, (v) => updateSettings({ orientation: v }))),
      field('Quadrillage', sel([['seyes', 'Seyès'], ['small', 'Petits carreaux'], ['lines', 'Lignes'], ['dots', 'Points'], ['none', 'Aucun']], s().grid, (v) => updateSettings({ grid: v }))),
      field('Taille des carreaux', sel([4, 5, 6, 7, 8, 9, 10, 12, 14].map((n) => [n, `${n} mm`]), s().lineMm, (v) => updateSettings({ lineMm: +v }))),
      field('Interligne', sel([[1, 'Simple'], [2, 'Double']], s().lineSpacing, (v) => updateSettings({ lineSpacing: +v }))),
      field('Espacement des paragraphes', sel([[0, 'Aucun'], [1, '1 ligne']], s().paraSpacing, (v) => updateSettings({ paraSpacing: +v }))),
      field('Papier', sel([['white', 'Blanc'], ['cream', 'Crème'], ['blue', 'Bleuté'], ['green', 'Vert doux'], ['gray', 'Gris clair'], ['night', 'Nuit']], s().paper, (v) => updateSettings({ paper: v }))),
      field('Taille du texte par rapport aux carreaux', sel([70, 80, 90, 100, 110, 120, 130, 150].map((n) => [n, `${n} %`]), s().textScale, (v) => updateSettings({ textScale: +v }))),
      field('Feuille d\'écriture', seg([['light', 'Claire'], ['dark', 'Sombre']], s().sheet, (v) => updateSettings({ sheet: v })), 'Indépendante du thème de l\'interface : le texte noir devient blanc et inversement.'),
      field('Ombre de la feuille', seg([['paper', 'Feuille posée'], ['flat', 'Plate']], s().sheetEffect, (v) => updateSettings({ sheetEffect: v }))),
      h('div', { class: 'set-sub', id: 'sec-typing' }, 'Tabulation et alinéa'),
      field('Largeur d’une tabulation', seg([[2, '2'], [4, '4'], [6, '6'], [8, '8']], s().tabWidth, (v) => updateSettings({ tabWidth: +v })), 'En espaces / carreaux.'),
      field('Alinéa automatique (retrait de première ligne)', seg([[0, '0 mm'], [5, '5 mm'], [8, '8 mm'], [12, '12 mm']], s().firstLineMm, (v) => updateSettings({ firstLineMm: +v })), 'Appliqué à chaque paragraphe de texte (pas aux titres ni aux listes).'),
      h('div', { class: 'set-sub', id: 'sec-caret' }, 'Curseur de texte'),
      field('Couleur', seg([['accent', 'Accent'], ['ink', 'Encre'], ['red', 'Rouge'], ['custom', 'Personnalisée']], s().caretColor, (v) => { slideRow(customRow, v === 'custom'); updateSettings({ caretColor: v }); })),
      customRow,
      field('Épaisseur', seg([['thin', 'Fin (1 px)'], ['normal', 'Normal (2 px)'], ['thick', 'Épais (3 px)'], ['block', 'Bloc']], s().caretWidth, (v) => updateSettings({ caretWidth: v }))),
      field('Clignotement', seg([['smooth', 'Fondu fluide'], ['classic', 'Classique (sec)'], ['solid', 'Fixe']], s().caretBlink, (v) => updateSettings({ caretBlink: v }))),
      h('div', { class: 'set-sub', id: 'sec-focus' }, 'Mode Focus / machine à écrire'),
      chk('Garder la ligne en cours de frappe au centre de la fenêtre (défilement doux)', s().focusMode.typewriter, (v) => updateSettings({ focusMode: { typewriter: v } })),
      chk('Atténuer légèrement les paragraphes inactifs', s().focusMode.dim, (v) => updateSettings({ focusMode: { dim: v } })),
      h('div', { class: 'set-sub', id: 'sec-lex' }, 'Correcteur lexical'),
      chk('Activer le correcteur lexical (clic droit et panneau de correction)', s().lexical.enabled, (v) => updateSettings({ lexical: { enabled: v } })),
      chk('Pléonasmes et expressions fautives (« monter en haut », « malgré que »…)', s().lexical.phrases, (v) => updateSettings({ lexical: { phrases: v } })),
      chk('Répétitions de mots rapprochés (avec synonymes)', s().lexical.repetitions, (v) => updateSettings({ lexical: { repetitions: v } })),
      chk('Mots vagues (« chose », « truc », « faire »…)', s().lexical.vague, (v) => updateSettings({ lexical: { vague: v } }))
    );
  };

  tabs.page = () => {
    const hd = { ...s().header };
    const ft = { ...s().footer };
    const inp = (obj, key, apply) => {
      const i = h('input', { class: 'input', type: 'text', value: obj[key] || '', spellcheck: 'false' });
      i.onchange = () => {
        obj[key] = i.value;
        apply({ ...obj });
      };
      return i;
    };
    const trio = (obj, apply) => h('div', { class: 'trio' }, ...['l', 'c', 'r'].map((k) => field({ l: 'Gauche', c: 'Centre', r: 'Droite' }[k], inp(obj, k, apply))));
    const sc = () => s().sheetColors;
    const colorRow = (k, label) => {
      const c = colorField(sc()[k] || DEFAULT_SHEET[k], (v) => updateSettings({ sheetColors: { [k]: v } }));
      c._key = ['sheetColors', k];
      return field(label, c);
    };
    const mmIn = (key, label, def) => {
      const i = h('input', { class: 'input sm narrow', type: 'number', min: '0', max: '80', step: '1', value: s()[key] ?? def });
      i.onchange = () => {
        const v = i.value === '' ? null : Math.max(0, Math.min(80, +i.value));
        updateSettings({ [key]: v });
      };
      const box = h('div', { class: 'row-gap' }, i, 'mm');
      box._key = [key];
      return field(label, box);
    };
    return h(
      'div',
      { class: 'set-body' },
      h('p', { class: 'set-note' }, 'Valeurs des nouveaux cours. Pour un cours déjà ouvert : onglet Mise en page ou Insertion.'),
      h('div', { class: 'set-sub', id: 'sec-sheet' }, 'Feuille et numéros'),
      chk('Marge rouge à gauche', s().redMargin, (v) => updateSettings({ redMargin: v })),
      chk('Marges visibles (haut et bas) pour les annotations', s().guides, (v) => updateSettings({ guides: v })),
      field('Numéro de page', sel([['bottom', 'En bas'], ['top', 'En haut'], ['none', 'Aucun']], s().numPos, (v) => updateSettings({ numPos: v }))),
      field('Alignement du numéro', seg([['left', 'Gauche'], ['center', 'Centre'], ['right', 'Droite']], s().numAlign, (v) => updateSettings({ numAlign: v }))),
      field('Format du numéro', sel([['n', '1'], ['n/N', '1 / 3'], ['Page n', 'Page 1'], ['Page n sur N', 'Page 1 sur 3']], s().numFormat, (v) => updateSettings({ numFormat: v }))),
      field('Numérotation des titres par défaut', sel(NUMBERING_MODES, s().headingNumbering, (v) => updateSettings({ headingNumbering: v })), 'Appliquée aux nouveaux chapitres ; chaque chapitre peut la changer dans l’onglet Mise en page.'),
      h('div', { class: 'set-sub', id: 'sec-colors' }, 'Couleurs de la feuille et du quadrillage'),
      h('div', { class: 'preset-row' }, ...SHEET_PRESETS.map((p) => h('button', { class: 'chip', type: 'button', title: p.sub, onclick: () => Promise.resolve(updateSettings({ sheetColors: { ...p.colors } })).then(() => rerender()) }, `${p.name} · ${p.sub}`))),
      colorRow('margin', 'Ligne de marge verticale'),
      colorRow('main', 'Lignes principales'),
      colorRow('minor', 'Interlignes secondaires (Seyès)'),
      colorRow('vertical', 'Lignes verticales'),
      h('div', { class: 'set-sub', id: 'sec-margins' }, 'Marges au millimètre'),
      mmIn('marginTopMm', 'Marge haute (zone d’en-tête)', 16),
      mmIn('marginBottomMm', 'Marge basse (zone de pied de page)', 17),
      mmIn('marginLeftMm', 'Marge gauche (position de la ligne rouge)', 30),
      mmIn('marginRightMm', 'Marge droite', 10),
      h('div', { class: 'row-gap' }, h('button', { class: 'top-btn sm', type: 'button', onclick: () => { updateSettings({ marginTopMm: null, marginBottomMm: null, marginLeftMm: null, marginRightMm: null }); rerender(); } }, icon('RotateCcw'), 'Dimensions standard')),
      h('div', { class: 'set-sub', id: 'sec-hf' }, 'En-tête par défaut'),
      trio(hd, (v) => updateSettings({ header: v })),
      h('div', { class: 'set-sub' }, 'Pied de page par défaut'),
      trio(ft, (v) => updateSettings({ footer: v })),
      h('p', { class: 'set-note' }, 'Variables : {page} {pages} {title} {subject} {date}')
    );
  };

  tabs.correct = () => {
    const ac = () => s().autocorrect;
    const set = (k) => (v) => updateSettings({ autocorrect: { [k]: v } });
    return h(
      'div',
      { class: 'set-body' },
      chk('Correction automatique à la frappe', ac().enabled, set('enabled')),
      chk('Souligner les fautes d\'orthographe (correcteur de Windows)', s().spellcheck, (v) => updateSettings({ spellcheck: v })),
      h('div', { class: 'set-sub' }, 'Règles'),
      chk('« ... » devient « … » (trois points collés)', ac().ellipsis, set('ellipsis')),
      chk('Majuscule au début des phrases', ac().capitalize, set('capitalize')),
      chk('Supprimer les doubles espaces', ac().doubleSpace, set('doubleSpace')),
      chk('Apostrophes typographiques (’)', ac().apostrophe, set('apostrophe')),
      chk('Guillemets typographiques (« » en français, “ ” en anglais)', ac().quotes, set('quotes')),
      chk('Espaces avant ; : ! ? (français)', ac().frenchSpacing, set('frenchSpacing')),
      chk('Corriger les fautes courantes (accents oubliés, « jai » → « j\'ai »…)', ac().typos, set('typos')),
      chk('Symboles : <= ≤   >= ≥   != ≠', ac().symbols, set('symbols')),
      chk('Fractions : « 1/2 » devient une vraie fraction avec barre (au prochain espace)', ac().autoFraction, set('autoFraction')),
      chk('Ordinaux : 1er, 2e, 2eme, 2ème… deviennent 1ᵉʳ, 2ᵉ (mise en exposant)', ac().ordinals !== false, set('ordinals')),
      chk('Flèches : -> devient →, => devient ⇒, <-> devient ↔', ac().arrows, set('arrows')),
      chk('Exposants rapides : x^2 devient x², x^3 devient x³ (au prochain espace)', ac().superscript, set('superscript')),
      chk('Indices chimiques simples : H_2O devient H₂O', ac().chemSub, set('chemSub')),
      h('p', { class: 'set-note' }, 'La langue sélectionnée s’applique au texte du cours. Clic droit sur un mot souligné : suggestions du correcteur. Le bouton « Corriger » de l\'assistant IA vérifie aussi la grammaire.')
    );
  };

  tabs.revision = () => {
    const box = h('div', { class: 'set-body' });
    const sync = h('div', { class: 'path-box' }, h('code', {}, 'Détection du dossier…'));
    api.syncInfo().then((i) => {
      sync.replaceChildren(h('code', {}, i.dir), i.synced ? h('span', { class: 'badge current-ver' }, i.provider || 'Lecteur réseau') : h('span', { class: 'badge' }, 'Dossier local'));
    }).catch(() => {});
    box.append(
      h('div', { class: 'set-sub', id: 'sec-rev' }, 'Mode Révision'),
      (() => {
        const hide = field('Éléments masqués en mode révision', seg([['marked', 'Zones masquées seulement'], ['highlight', '+ textes surlignés'], ['full', '+ encadrés « À retenir »']], s().revision.hide, (v) => updateSettings({ revision: { hide: v } })));
        hide.style.gridColumn = '1 / -1'; // une seule ligne, en haut
        return hide;
      })(),
      field('Remasquer automatiquement après affichage', seg([[0, 'Jamais'], [5, '5 s'], [10, '10 s']], s().revision.auto, (v) => updateSettings({ revision: { auto: +v } }))),
      field('Style du cache', seg([['bar', 'Bandeau opaque coloré'], ['blur', 'Flou gaussien'], ['dots', 'Pointillés discrets']], s().revision.style, (v) => updateSettings({ revision: { style: v } }))),
      h('div', { class: 'set-sub', id: 'sec-bak' }, 'Historique et sauvegardes automatiques'),
      field('Versions conservées par chapitre', seg([[1, '1'], [3, '3'], [5, '5'], [10, '10'], ...(window.__TAURI__ ? [[100000, 'Toutes']] : [])], s().backups.keep, (v) => updateSettings({ backups: { keep: +v } })), 'Copies horodatées rangées dans le sous-dossier caché « .historique » du dossier du chapitre.'),
      field('Point de sauvegarde', seg([[2, 'Toutes les 2 min'], [5, '5 min'], [15, '15 min'], ['open', 'À chaque ouverture']], s().backups.every, (v) => updateSettings({ backups: { every: v === 'open' ? 'open' : +v } }))),
      h('div', { class: 'set-sub', id: 'sec-sync' }, 'Dossier synchronisé (cloud / réseau)'),
      field('Dossier de stockage', sync, 'OneDrive, Google Drive, Dropbox, Nextcloud ou lecteur réseau : détectés automatiquement.'),
      chk('Adapter le délai d’écriture et sécuriser l’enregistrement en dossier synchronisé', s().syncAdapt, (v) => updateSettings({ syncAdapt: v }))
    );
    return box;
  };

  tabs.storage = () => {
    const box = h('div', { class: 'set-body' });
    const ask = (dir, adjusted = '') =>
      new Promise((resolve) =>
        openModal({
          title: 'Déplacer les cours ?',
          body: h(
            'div',
            {},
            h('p', { class: 'modal-text' }, `Nouveau dossier : ${dir}. Veux-tu copier tes cours actuels dans ce dossier ? (Les anciens fichiers ne sont pas supprimés.)`),
            adjusted ? h('p', { class: 'modal-text' }, `« ${adjusted} » est un dossier trop large (il contient des dossiers protégés par Windows) : tes cours seront rangés dans un sous-dossier dédié « Skript Draft ».`) : null
          ),
          onClose: resolve,
          actions: [{ label: 'Annuler', run: (c) => c(null) }, { label: 'Ne pas copier', run: (c) => c('no') }, { label: 'Copier mes cours', primary: true, run: (c) => c('yes') }],
        })
      );
    const apply = async (dir, adjusted = '') => {
      const target = dir || (await window.seyes.storageInfo()).defaultDir;
      const a = await ask(target, adjusted);
      if (!a) return;
      try {
        await api.setStorage(dir, a === 'yes');
        toast('Emplacement modifié ✓');
        if (onStorageChange) await onStorageChange();
        draw();
      } catch (e) {
        toast(String(e.message || e).replace(/^Error invoking remote method '[^']+': (Error: )?/, ''), 'error');
      }
    };
    const draw = async () => {
      const st = await window.seyes.storageInfo();
      box.replaceChildren(
        h('p', { class: 'set-note' }, 'Dossier où sont enregistrés tes cours. Par défaut : Documents\\Skript Draft si le programme est sur le disque C:, sinon le dossier « files » à côté du programme (et, s\'il ne contient aucun cours, Documents\\Skript Draft si tes cours s\'y trouvent déjà).'),
        field('Dossier actuel', h('div', { class: 'path-box' }, h('code', {}, st.dir), st.isDefault ? h('span', { class: 'badge' }, 'Par défaut') : null)),
        h('div', { class: 'row-gap' },
          h('button', { class: 'top-btn primary', type: 'button', onclick: async () => {
            const choice = await api.chooseStorage();
            if (choice) apply(choice.dir, choice.adjusted ? choice.picked : '');
          } }, icon('FolderCog'), 'Changer le dossier…'),
          h('button', { class: 'top-btn', type: 'button', onclick: () => api.openStorage() }, icon('FolderOpen'), 'Ouvrir'),
          st.isDefault ? null : h('button', { class: 'top-btn', type: 'button', onclick: () => apply(null) }, icon('RotateCcw'), 'Emplacement par défaut')
        ),
        h('p', { class: 'set-note' }, `Emplacement par défaut : ${st.defaultDir}`)
      );
    };
    draw();
    return box;
  };

  tabs.shortcuts = () => {
    const box = h('div', { class: 'set-body keys' }, h('p', { class: 'set-note' }, 'Clique sur un raccourci puis appuie sur la nouvelle combinaison (Échap pour annuler). Pour les actions de mise en forme, le raccourci d\'origine (ex. Ctrl+B) reste actif en plus du tien.'));
    const draw = () => {
      box.querySelectorAll('.key-group,.key-row').forEach((n) => n.remove());
      let last = '';
      for (const d of defs) {
        if (d.group !== last) {
          box.append(h('div', { class: 'key-group' }, d.group));
          last = d.group;
        }
        const cur = shortcuts.comboOf(d);
        const custom = s().shortcuts[d.id] != null;
        const b = h('button', { class: `key-btn ${custom ? 'custom' : ''}`, type: 'button', title: 'Cliquer pour changer' }, cur || 'Aucun');
        b.onclick = () => {
          b.textContent = 'Appuie sur les touches…';
          b.classList.add('rec');
          shortcuts.state.recording = true;
          const done = () => {
            shortcuts.state.recording = false;
            document.removeEventListener('keydown', on, true);
            draw();
          };
          const on = (e) => {
            e.preventDefault();
            e.stopPropagation();
            if (e.key === 'Escape') return done();
            const combo = eventToCombo(e);
            if (!combo) return;
            if (!combo.includes('+') && !/^F\d+$/.test(combo)) return toast('Ajoute Ctrl, Alt ou Maj', 'error');
            const clash = defs.find((x) => x.id !== d.id && shortcuts.comboOf(x) === combo);
            const patch = { [d.id]: combo };
            if (clash) {
              patch[clash.id] = '';
              toast(`« ${combo} » retiré de « ${clash.label} »`);
            }
            updateSettings({ shortcuts: patch });
            done();
          };
          document.addEventListener('keydown', on, true);
        };
        const reset = h('button', { class: 'icon-btn', title: 'Remettre par défaut', type: 'button', onclick: () => (updateSettings({ shortcuts: { [d.id]: null } }), draw()) }, icon('RotateCcw'));
        const clear = h('button', { class: 'icon-btn', title: 'Supprimer le raccourci', type: 'button', onclick: () => (updateSettings({ shortcuts: { [d.id]: '' } }), draw()) }, icon('X'));
        box.append(h('div', { class: 'key-row' }, h('span', {}, d.label), b, reset, clear));
      }
    };
    draw();
    return box;
  };

  tabs.ia = () => {
    // Choix du service : version Rust uniquement (la version Electron ne gère que Groq)
    const providers = {
      groq: ['Groq', 'llama-3.3-70b-versatile', 'console.groq.com/keys'],
      gemini: ['Gemini', 'gemini-3.8-flash', 'aistudio.google.com/apikey'],
      openrouter: ['OpenRouter', 'openrouter/auto', 'openrouter.ai/keys'],
    };
    const current = (window.__TAURI__ && providers[s().ai.provider] && s().ai.provider) || 'groq';
    const [providerName, , keyUrl] = providers[current];
    const provider = h('select', { class: 'input' }, ...Object.entries(providers).map(([id, p]) => h('option', { value: id }, p[0])));
    provider.value = current;
    const keyIn = h('input', { class: 'input', type: 'password', placeholder: current === 'groq' ? 'gsk_…' : '', autocomplete: 'off', spellcheck: 'false' });
    const status = h('div', { class: 'set-note' }, 'Vérification…');
    const refresh = async () => {
      const has = await window.seyes.aiHasKey();
      status.textContent = has ? '✓ Une clé est enregistrée (chiffrée sur cet ordinateur).' : 'Aucune clé enregistrée.';
      onAiKeyChange && onAiKeyChange(has);
    };
    refresh();
    provider.onchange = async () => {
      await updateSettings({ ai: { provider: provider.value, model: providers[provider.value][1] } });
      const body = provider.closest('.set-body');
      if (body) body.replaceWith(tabs.ia());
    };
    const model = h('input', { class: 'input', value: s().ai.model, spellcheck: 'false', list: 'ai-models' });
    const dl = h('datalist', { id: 'ai-models' }, ...(current === 'groq' ? ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant', 'openai/gpt-oss-20b', 'openai/gpt-oss-120b'] : [providers[current][1]]).map((m) => h('option', { value: m })));
    model.onchange = () => updateSettings({ ai: { model: model.value.trim() || providers[current][1] } });
    const temp = h('input', { type: 'range', min: '0', max: '1', step: '0.1', value: s().ai.temperature });
    const tv = h('span', {}, String(s().ai.temperature));
    temp.oninput = () => ((tv.textContent = temp.value), updateSettings({ ai: { temperature: +temp.value } }));
    const sys = h('textarea', { class: 'input', rows: '3', placeholder: 'Ex : Je suis en Première, spécialité maths. Réponds de façon courte.' });
    sys.value = s().ai.systemPrompt;
    sys.onchange = () => updateSettings({ ai: { systemPrompt: sys.value } });
    return h(
      'div',
      { class: 'set-body' },
      h('h4', { class: 'set-group' }, 'Service et clé'),
      window.__TAURI__ ? field('Service', provider) : null,
      h('p', { class: 'set-note' }, `L’assistant utilise l’API de ${providerName}. Crée une clé sur `, h('a', { href: '#', onclick: (e) => (e.preventDefault(), window.seyes.openExternal(`https://${keyUrl}`)) }, keyUrl), ` puis colle-la ici. Ton texte est envoyé à ${providerName} quand tu utilises l’assistant.`),
      field(`Clé API ${providerName}`, h('div', { class: 'row-gap grow' }, keyIn, h('button', { class: 'top-btn primary', type: 'button', onclick: async () => {
        if (!keyIn.value.trim()) return;
        await api.aiSetKey(keyIn.value.trim());
        keyIn.value = '';
        toast('Clé enregistrée ✓');
        refresh();
      } }, 'Enregistrer'), h('button', { class: 'top-btn', type: 'button', onclick: async () => (await api.aiSetKey(''), toast('Clé supprimée'), refresh()) }, 'Supprimer'))),
      status,
      h('div', { class: 'row-gap' }, h('button', { class: 'top-btn', type: 'button', onclick: async () => {
        try {
          const r = await window.seyes.aiChat({ model: model.value, temperature: 0, messages: [{ role: 'user', content: 'Réponds uniquement : OK' }] });
          toast(`Connexion réussie ✓ (${r.text.slice(0, 20)})`);
        } catch (e) {
          toast(String(e.message || e).replace(/^Error invoking remote method '[^']+': (Error: )?/, ''), 'error');
        }
      } }, 'Tester la connexion')),
      h('h4', { class: 'set-group' }, 'Réponses de l’assistant'),
      field('Modèle', model, 'La liste complète apparaît dans le panneau IA quand la clé est enregistrée.'),
      dl,
      field('Créativité', h('div', { class: 'row-gap' }, temp, tv)),
      chk('L\'assistant peut modifier le cours ouvert (et l\'annuler d\'un clic)', s().ai.canEdit, (v) => updateSettings({ ai: { canEdit: v } })),
      chk('L\'assistant peut agir sur l\'application (ouvrir ou créer des chapitres, changer la page, le thème…)', s().ai.canAct, (v) => updateSettings({ ai: { canAct: v } })),
      field('Consigne personnelle (ajoutée à chaque demande)', sys)
    );
  };

  // Signalement direct au site (version Rust)
  const bugReport = () => {
    const title = h('input', { class: 'input', style: 'width:100%', maxlength: 140, placeholder: 'Titre' });
    const description = h('textarea', { class: 'input', style: 'width:100%', rows: 5, maxlength: 4000, placeholder: 'Décris le problème' });
    const contact = h('input', { class: 'input', style: 'width:100%', maxlength: 200, placeholder: 'E-mail pour la réponse (facultatif)' });
    const status = h('p', { class: 'set-note' }, 'La version, le système et le rapport de pagination (sans ton texte) sont joints.');
    const send = h('button', { class: 'btn' }, 'Envoyer');
    send.onclick = async () => {
      send.disabled = true;
      let report = '';
      try {
        // les chaînes libres sont retirées : seuls les codes, nombres et états restent
        const raw = window.__paginationReport?.();
        report = raw ? JSON.stringify(raw, (k, v) => (typeof v === 'string' && !/^[\w.:-]{0,24}$/.test(v) ? '…' : v)) : '';
      } catch (_) {}
      try {
        status.textContent = await api.sendBug({ title: title.value, description: description.value, contact: contact.value, report });
      } catch (e) {
        status.textContent = e.message;
        send.disabled = false;
      }
    };
    const summary = h('summary', {}, 'Signaler un problème');
    const details = h('details', {}, summary, h('div', { style: 'display:flex; flex-direction:column; gap:14px; width:100%; padding-top:12px;' }, title, description, contact, status, send));
    const frames = [{ height: '0px', opacity: 0, transform: 'translateY(-10px)' }, {}];
    const timing = { duration: 260, easing: 'ease' };
    summary.onclick = (e) => {
      e.preventDefault();
      const body = details.lastChild;
      body.style.overflow = 'hidden';
      const full = () => ({ height: `${body.scrollHeight}px`, opacity: 1, transform: 'none' });
      if (!details.open) {
        details.open = true;
        body.animate([frames[0], full()], timing);
      } else body.animate([full(), frames[0]], timing).onfinish = () => (details.open = false);
    };
    return details;
  };

  // Compte Skript Apps : connexion par code à 6 chiffres, comme QuickDrop (version Rust)
  tabs.account = () => {
    const box = h('div', { class: 'set-body' });
    const note = h('p', { class: 'set-note' });
    const render = async () => {
      const email = await api.accountEmail();
      if (email) {
        const out = h('button', { class: 'btn' }, 'Se déconnecter');
        out.onclick = async () => {
          await api.accountLogout();
          note.textContent = '';
          render();
        };
        const list = h('div', {});
        const run = async (button, action) => {
          button.disabled = true;
          note.textContent = 'Un instant…';
          try {
            note.textContent = await action();
          } catch (e) {
            note.textContent = e.message;
          }
          button.disabled = false;
        };
        const load = async () => {
          const items = await api.syncList();
          list.replaceChildren(...items.map((t) => {
            const get = h('button', { class: 'btn' }, `Recevoir « ${t.name} »`);
            get.onclick = () => run(get, async () => {
              await api.syncReceive(t.id, t.name);
              await (await import('./app/library.js')).refreshLibrary();
              await load();
              return 'Cours reçu dans le classeur actif.';
            });
            return get;
          }));
        };
        const send = h('button', { class: 'btn' }, 'Envoyer le cours ouvert vers mes appareils');
        send.onclick = () => run(send, async () => {
          const { state } = await import('./app/core.js');
          if (!state.path) return 'Ouvre d’abord un cours.';
          await (await import('./app/document.js')).saveNow();
          await api.syncSend(state.path);
          await load();
          return 'Envoyé. Reçois-le depuis ton autre appareil.';
        });
        const friend = h('select', { class: 'input' });
        const share = h('button', { class: 'btn' }, 'Envoyer le cours ouvert à cet ami');
        const inbox = h('div', {});
        share.onclick = () => run(share, async () => {
          const { state } = await import('./app/core.js');
          if (!state.path) return 'Ouvre d’abord un cours.';
          if (!friend.value) return 'Ajoute d’abord un ami sur le site.';
          await (await import('./app/document.js')).saveNow();
          await api.syncSend(state.path, friend.value);
          return 'Cours envoyé à ton ami.';
        });
        const loadShared = async () => {
          const friends = await api.shareList('friends');
          friend.replaceChildren(...(friends.length ? friends.map((f) => h('option', { value: f.id }, f.username)) : [h('option', { value: '' }, 'Aucun ami pour l’instant')]));
          const received = await api.shareList('transfers');
          inbox.replaceChildren(...received.map((t) => {
            const get = h('button', { class: 'btn' }, `Recevoir « ${t.name} » de ${t.from}`);
            get.onclick = () => run(get, async () => {
              await api.syncReceive(t.id, t.name, true);
              await (await import('./app/library.js')).refreshLibrary();
              await loadShared();
              return 'Cours reçu dans le classeur actif.';
            });
            return get;
          }));
        };
        const card = (title, help, ...content) => h('section', { class: 'acc-card' }, h('h4', {}, title), help ? h('p', { class: 'set-note' }, help) : '', ...content);
        const manage = h('button', { class: 'btn btn-primary', onclick: () => window.seyes.openExternal('https://web.skript-apps.workers.dev/settings') }, 'Gérer le compte');
        out.classList.add('acc-out');
        box.replaceChildren(
          h('section', { class: 'acc-card acc-head' }, h('div', { class: 'acc-avatar' }, email[0].toUpperCase()), h('div', { class: 'acc-id' }, h('strong', {}, email), h('span', { class: 'set-note' }, 'Connecté à Skript Apps')), manage, out),
          card('Mes appareils', 'Envoie le cours ouvert, puis clique sur « Recevoir » depuis un autre ordinateur connecté à ce compte. Il est effacé du serveur une fois reçu.', send, list),
          card('Partager avec un ami', 'Choisis un ami (les demandes d’ami se gèrent sur le site). Limite : 20 Mo par cours et 5 envois en attente.', friend, share),
          card('Reçus de mes amis', 'Les cours envoyés par tes amis apparaissent ici.', inbox),
          card('Aide', '', bugReport()),
          note,
        );
        loadShared().catch((e) => (note.textContent = e.message));
        load().catch((e) => (note.textContent = e.message));
        return;
      }
      const input = (type, placeholder, autocomplete) => h('input', { class: 'input', type, placeholder, autocomplete, style: 'width:100%' });
      const username = input('text', 'Pseudo', 'username');
      const mail = input('email', 'Adresse e-mail', 'email');
      const secret = passwordField('Mot de passe');
      const password = secret.input;
      const go = h('button', { class: 'btn btn-primary' });
      const swap = h('button', { class: 'btn' });
      const rules = ruleList(password);
      let signup = false;
      const show = () => {
        username.style.display = signup ? '' : 'none';
        rules.el.style.display = signup ? '' : 'none';
        go.textContent = signup ? 'Créer mon compte' : 'Se connecter';
        swap.textContent = signup ? 'J’ai déjà un compte' : 'Créer un compte';
      };
      swap.onclick = () => {
        signup = !signup;
        note.textContent = '';
        show();
      };
      go.onclick = async () => {
        if (signup && !rules.valid()) return (note.textContent = 'Le mot de passe doit remplir tous les critères.');
        go.disabled = true;
        note.textContent = 'Un instant…';
        try {
          const message = await api.accountPassword(mail.value, password.value, signup ? username.value : null);
          note.textContent = message;
          if (message) signup = false;
          else return render();
          show();
        } catch (e) {
          note.textContent = e.message;
        }
        go.disabled = false;
      };
      password.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') go.click();
      });
      show();
      box.replaceChildren(h('div', { style: 'display:flex; flex-direction:column; gap:14px; width:100%;' }, username, mail, secret.el, rules.el, go, swap, note));
    };
    render();
    return box;
  };

  tabs.about = () => {
    const curVer = appInfo.version || APP_VERSION;
    const isEn = s().language;
    const inLog = CHANGELOG.some((c) => c.version === curVer);

    return h(
      'div',
      { class: 'set-body' },
      h(
        'div',
        { class: 'about-head' },
        h('div', { class: 'about-v' }, `Skript Draft ${curVer}`),
        h('div', { class: 'set-note' }, `Format de fichier : v2 • Electron ${appInfo.electron || '—'} • ${appInfo.platform || ''}`)
      ),
      h(
        'div',
        { class: 'row-gap' },
        h('button', { class: 'top-btn', type: 'button', onclick: () => window.seyes.openRoot() }, 'Ouvrir le dossier du classeur'),
        h('button', { class: 'top-btn', type: 'button', onclick: () => window.seyes.openSettingsFolder() }, 'Dossier des paramètres')
      ),
      h('h4', {}, 'Nouveautés'),
      ...CHANGELOG.map((c, idx) => changelogCard(c, isEn, c.version === curVer || (!inLog && idx === 0)))
    );
  };

  if (catalogOnly) {
    // catalogue des réglages pour la palette de commandes (rien n'est ouvert)
    const out = [];
    for (const [id, label] of [['general', 'Général'], ['appearance', 'Apparence'], ['editor', 'Éditeur'], ['page', 'Page et marges'], ['correct', 'Correction'], ['revision', 'Révision et sauvegardes'], ['storage', 'Stockage'], ['ia', 'IA']]) {
      let content;
      try {
        content = tabs[id]();
      } catch (_) {
        continue;
      }
      let sub = '';
      for (const el of [...content.children]) {
        if (el.classList.contains('set-sub')) {
          sub = el.textContent;
          continue;
        }
        if (!(el.classList.contains('field') || el.classList.contains('chk'))) continue;
        const lab = el.querySelector('.field-lab, .chk-txt');
        const text = (lab ? lab.textContent : el.textContent).replace(/↺/g, '').trim();
        if (text) out.push({ tab: id, tabLabel: label, sub, label: text });
      }
    }
    return out;
  }
  const TABS = [...(window.__TAURI__ ? [['account', 'Compte', 'CircleUser']] : []), ['general', 'Général', 'SlidersHorizontal'], ['appearance', 'Apparence', 'Palette'], ['editor', 'Éditeur', 'FileText'], ['page', 'Page et marges', 'PanelTop'], ['correct', 'Correction', 'SpellCheck'], ['revision', 'Révision et sauvegardes', 'RotateCcw'], ['storage', 'Stockage', 'HardDrive'], ['shortcuts', 'Raccourcis', 'Keyboard'], ['ia', 'IA', 'Sparkles'], ['about', 'À propos', 'Info']];
  const PREVIEW = new Set(['appearance', 'editor', 'page']);
  const SUB_TABS = ['general', 'appearance', 'editor', 'page', 'correct', 'revision', 'ia'];
  const nav = h('div', { class: 'set-nav' });
  const pane = h('div', { class: 'set-pane' });
  let activeTab = null;
  let switchTimer = 0;
  let switchId = 0;
  let observer = null;
  const subsOf = {};
  const subTitles = (id) => {
    if (subsOf[id]) return subsOf[id];
    let list = [];
    try {
      list = [...tabs[id]().querySelectorAll('.set-sub')].map((el) => el.textContent);
    } catch (_) {}
    subsOf[id] = list;
    return list;
  };

  // ── barre de recherche instantanée ──
  const searchIn = h('input', { class: 'set-search-in', type: 'search', placeholder: 'Rechercher un réglage…', spellcheck: 'false', 'aria-label': 'Rechercher dans les paramètres' });
  const searchBox = h('div', { class: 'set-search', title: 'Ctrl+F' }, icon('Search'), searchIn);
  const norm = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const highlight = (root, q) => {
    const nq = norm(q);
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (n.parentElement && !n.parentElement.closest('option, select, input, textarea, script, style') && n.nodeValue.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT) });
    const nodes = [];
    let n;
    while ((n = walker.nextNode())) nodes.push(n);
    for (const node of nodes) {
      const txt = node.nodeValue;
      const nt = norm(txt);
      let i = nt.indexOf(nq);
      if (i < 0 || nt.length !== txt.length) continue;
      const frag = document.createDocumentFragment();
      let last = 0;
      while (i >= 0) {
        frag.append(txt.slice(last, i), h('mark', { class: 'set-hit' }, txt.slice(i, i + nq.length)));
        last = i + nq.length;
        i = nt.indexOf(nq, last);
      }
      frag.append(txt.slice(last));
      node.replaceWith(frag);
    }
  };
  const renderSearch = (q) => {
    const nq = norm(q);
    const wrap = h('div', { class: 'set-wrap set-results' });
    let total = 0;
    for (const [id, label, ic] of TABS) {
      if (['shortcuts', 'about', 'storage', 'account'].includes(id)) continue;
      let content;
      try {
        content = tabs[id]();
      } catch (_) {
        continue;
      }
      const hits = [];
      let sub = '';
      for (const el of [...content.children]) {
        if (el.classList.contains('set-sub')) {
          sub = el.textContent;
          continue;
        }
        if (!(el.classList.contains('field') || el.classList.contains('chk'))) continue;
        const text = norm(`${el.textContent} ${[...el.querySelectorAll('option')].map((o) => o.textContent).join(' ')} ${sub}`);
        if (text.includes(nq)) hits.push(el);
      }
      if (!hits.length) continue;
      total += hits.length;
      const body = h('div', { class: 'set-body' }, ...hits);
      wrap.append(h('div', { class: 'set-res-head' }, icon(ic), label), body);
      highlight(body, q);
    }
    if (!total) {
      wrap.append(h('div', { class: 'set-empty' }, icon('SearchX'), h('p', {}, `Aucun réglage ne correspond à « ${q} ».`), h('button', { class: 'top-btn', type: 'button', onclick: () => ((searchIn.value = ''), show(lastTab)) }, icon('RotateCcw'), 'Effacer la recherche')));
    }
    activeTab = null;
    pane.replaceChildren(wrap);
    syncNav(null);
  };
  searchIn.addEventListener('input', () => {
    const q = searchIn.value.trim();
    if (!q) return show(lastTab);
    renderSearch(q);
  });
  searchIn.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && searchIn.value) {
      e.stopPropagation();
      searchIn.value = '';
      show(lastTab);
    }
  });
  const onKey = (e) => {
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'f' && document.querySelector('.set-layout')) {
      e.preventDefault();
      e.stopPropagation();
      searchIn.focus();
      searchIn.select();
    }
  };
  document.addEventListener('keydown', onKey, true);

  // ── réinitialisation de l'onglet ──
  const tabReset = (content) => {
    const list = [];
    for (const el of content.querySelectorAll('.field, label.chk')) if (el._key && !el.classList.contains('perf-locked')) list.push(el._key);
    return h('div', { class: 'set-tabreset', style: list.length ? '' : 'display:none' }, h('button', { class: 'top-btn sm', type: 'button', onclick: async () => {
      if (!list.length) return toast('Rien à réinitialiser ici');
      if (!(await confirmModal('Réinitialiser cet onglet', 'Tous les réglages de cet onglet reprendront leur valeur par défaut.', 'Réinitialiser'))) return;
      for (const p of list) await updateSettings(patchOf(p, JSON.parse(JSON.stringify(getIn(DEFAULTS, p) ?? null))));
      rerender();
    } }, icon('RotateCcw'), 'Réinitialiser cet onglet'));
  };

  let lastTab = initialTab;
  const build = (id) => {
    const content = tabs[id]();
    const wrap = h('div', { class: 'set-wrap' });
    if (PREVIEW.has(id) && getSettings().showPreview) wrap.append(livePreview());
    [...content.querySelectorAll('.set-sub')].forEach((el, i) => (el.id = `sec-${id}-${i}`));
    wrap.append(content, tabReset(content));
    return wrap;
  };

  // ── barre latérale : onglets + sous-sections dépliables ──
  const tabGroups = {};
  const subObserve = (id, content) => {
    if (observer) observer.disconnect();
    if (typeof IntersectionObserver === 'undefined') return;
    const subs = [...content.querySelectorAll('.set-sub')];
    const btns = tabGroups[id] ? [...tabGroups[id].querySelectorAll('.set-subbtn')] : [];
    if (!subs.length || !btns.length) return;
    observer = new IntersectionObserver(
      (entries) => {
        for (const en of entries) if (en.isIntersecting) btns.forEach((b, i) => b.classList.toggle('on', subs[i] === en.target));
      },
      { root: pane, rootMargin: '-8% 0px -80% 0px', threshold: 0 }
    );
    subs.forEach((x) => observer.observe(x));
    btns[0].classList.add('on');
  };
  const syncNav = (id) => {
    for (const [tid, g] of Object.entries(tabGroups)) {
      const on = tid === id;
      g.classList.toggle('open', on);
      g.querySelector('.set-tab').classList.toggle('on', on);
      g.querySelector('.set-tab').setAttribute('aria-expanded', String(on));
      if (!on) g.querySelectorAll('.set-subbtn').forEach((b) => b.classList.remove('on'));
    }
  };
  const goSub = (id, i) => {
    const run = () => pane.querySelector(`#sec-${id}-${i}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    if (activeTab !== id || searchIn.value) {
      searchIn.value = '';
      show(id, { instant: true });
      setTimeout(run, 80);
    } else run();
  };
  for (const [id, label, ic] of TABS) {
    const titles = SUB_TABS.includes(id) ? subTitles(id) : [];
    const tabBtn = h('button', { class: 'set-tab', type: 'button', 'data-id': id, 'aria-expanded': 'false', onclick: () => { searchIn.value = ''; show(id); } }, icon(ic), h('span', { class: 'set-tab-label' }, label), titles.length > 1 ? icon('ChevronDown') : null);
    const inner = h('div', { class: 'set-subs-inner' }, ...(titles.length > 1 ? titles.map((t, i) => h('button', { class: 'set-subbtn', type: 'button', onclick: () => goSub(id, i) }, t)) : []));
    const g = h('div', { class: 'set-tabgroup' }, tabBtn, h('div', { class: 'set-subs' }, inner));
    tabGroups[id] = g;
    nav.append(g);
  }

  const show = (id, { instant = false } = {}) => {
    lastTab = id;
    const changeId = ++switchId;
    clearTimeout(switchTimer);
    syncNav(id);
    const enter = () => {
      if (changeId !== switchId) return;
      const content = build(id);
      activeTab = id;
      if (!instant) content.classList.add('settings-tab-enter');
      pane.replaceChildren(content);
      pane.scrollTop = 0;
      subObserve(id, content);
      switchTimer = setTimeout(() => {
        if (changeId === switchId) content.classList.remove('settings-tab-enter');
      }, 700);
    };
    const current = pane.firstElementChild;
    if (!instant && activeTab && activeTab !== id && current && document.documentElement.dataset.anim !== 'off') {
      current.classList.remove('settings-tab-leave');
      void current.offsetWidth;
      current.classList.add('settings-tab-leave');
      switchTimer = setTimeout(enter, 200);
      return;
    }
    activeTab = id;
    enter();
  };
  rerender = () => {
    const top = pane.scrollTop;
    if (searchIn.value.trim()) renderSearch(searchIn.value.trim());
    else show(lastTab, { instant: true });
    requestAnimationFrame(() => (pane.scrollTop = top));
  };
  const animateOption = (event) => {
    const target = event.target;
    if (!(target instanceof Element) || document.documentElement.dataset.anim === 'off') return;
    const control = event.type === 'click' ? target.closest('.accent-sw, .color-field') : target.closest('select, textarea, input[type="range"]');
    if (!control || !pane.contains(control)) return;
    control.classList.remove('setting-option-changing');
    void control.offsetWidth;
    control.classList.add('setting-option-changing');
    setTimeout(() => control.classList.remove('setting-option-changing'), 700);
  };
  pane.addEventListener('click', animateOption);
  pane.addEventListener('change', animateOption);

  // ── profils (.json) ──
  const PROFILE_SKIP = new Set(['window', 'lastSeenVersion', 'backgroundImageUrl', 'ai', 'storageDir']);
  const exportProfile = () => {
    const data = {};
    for (const k of Object.keys(DEFAULTS)) if (!PROFILE_SKIP.has(k) && k in getSettings()) data[k] = getSettings()[k];
    const blob = new Blob([JSON.stringify({ app: 'Skript Draft', kind: 'profile', version: APP_VERSION, settings: data }, null, 2)], { type: 'application/json' });
    const a = h('a', { href: URL.createObjectURL(blob), download: 'profil-skript-draft.json' });
    document.body.append(a);
    a.click();
    setTimeout(() => (URL.revokeObjectURL(a.href), a.remove()), 1000);
    toast('Profil exporté ✓');
  };
  const importProfile = () => {
    const inp = h('input', { type: 'file', accept: '.json,application/json', style: 'display:none' });
    inp.onchange = async () => {
      try {
        const txt = await inp.files[0].text();
        const j = JSON.parse(txt);
        const src = j && j.settings && typeof j.settings === 'object' ? j.settings : j;
        const patch = {};
        for (const k of Object.keys(src)) if (k in DEFAULTS && !PROFILE_SKIP.has(k)) patch[k] = src[k];
        if (!Object.keys(patch).length) throw new Error('Aucun réglage reconnu dans ce fichier');
        await realUpdate(patch);
        afterChange.forEach((fn) => fn());
        toast('Profil importé ✓');
        rerender();
      } catch (e) {
        toast(`Profil invalide : ${e.message || e}`, 'error');
      }
      inp.remove();
    };
    document.body.append(inp);
    inp.click();
  };
  const resetAll = async () => {
    if (!(await confirmModal('Tout réinitialiser', 'Tous les réglages (apparence, éditeur, page, révision…) reprendront leur valeur par défaut. Tes cours ne sont pas touchés.', 'Tout réinitialiser'))) return;
    const patch = JSON.parse(JSON.stringify(DEFAULTS));
    for (const k of ['lastSeenVersion', 'window', 'ai', 'storageDir']) delete patch[k];
    await realUpdate(patch);
    afterChange.forEach((fn) => fn());
    toast('Réglages réinitialisés ✓');
    rerender();
  };
  const profile = h('div', { class: 'set-profile' },
    h('button', { class: 'set-prof-btn', type: 'button', onclick: exportProfile }, icon('Download'), h('span', {}, 'Exporter mon profil (.json)')),
    h('button', { class: 'set-prof-btn', type: 'button', onclick: importProfile }, icon('Upload'), h('span', {}, 'Importer un profil (.json)')),
    h('button', { class: 'set-prof-btn danger', type: 'button', onclick: resetAll }, icon('RotateCcw'), h('span', {}, 'Tout réinitialiser')));
  const navWrap = h('div', { class: 'set-navwrap' }, searchBox, nav, profile);
  const body = h('div', { class: 'set-layout' }, navWrap, pane);
  const navToggle = h('button', { type: 'button', class: 'btn set-navtoggle', onclick: () => body.classList.toggle('nav-open') }, '☰ Catégories');
  body.prepend(navToggle);
  nav.addEventListener('click', () => body.classList.remove('nav-open'));

  // bouton « Aperçu en direct » (masqué par défaut) en haut de la fenêtre
  const previewBtn = h('button', { class: `set-preview-toggle ${getSettings().showPreview ? 'on' : ''}`, type: 'button', title: 'Afficher ou masquer l’aperçu en direct (onglets Apparence, Éditeur, Page)', 'aria-pressed': String(!!getSettings().showPreview) }, icon('Eye'), h('span', {}, 'Aperçu en direct'));
  previewBtn.onclick = async () => {
    const on = !getSettings().showPreview;
    await updateSettings({ showPreview: on });
    previewBtn.classList.toggle('on', on);
    previewBtn.setAttribute('aria-pressed', String(on));
    const wrap = pane.querySelector('.set-wrap');
    if (!wrap || !PREVIEW.has(activeTab)) return;
    let el = wrap.querySelector(':scope > .live-preview:not(.leaving)');
    if (on && !el) wrap.prepend((el = livePreview()));
    if (!el) return;
    const still = document.documentElement.dataset.anim === 'off';
    const full = { height: `${el.offsetHeight}px`, opacity: 1, transform: 'translateY(0)' };
    const none = { height: '0px', opacity: 0, transform: 'translateY(-24px)', paddingBottom: '0px' };
    el.style.overflow = 'hidden';
    if (!on) el.classList.add('leaving');
    const anim = el.animate(on ? [none, full] : [full, none], { duration: still ? 0 : 320, easing: 'cubic-bezier(.2,.8,.2,1)', fill: on ? 'none' : 'forwards' });
    anim.onfinish = () => {
      if (on) el.style.overflow = '';
      else {
        el.remove();
        if (!wrap.querySelector(':scope > .live-preview')) stopPreview();
      }
    };
  };
  const title = h('div', { class: 'set-title' }, h('span', {}, 'Paramètres'), previewBtn);
  openModal({ title, body, size: 'xl', onClose: () => { document.removeEventListener('keydown', onKey, true); if (observer) observer.disconnect(); stopPreview(); rerender = () => {}; }, actions: [{ label: 'Fermer', primary: true, run: (close) => close(null) }] });
  show(isBlocked(`tab:${TABS.find((x) => x[0] === initialTab)?.[1]}`) ? TABS.find((x) => !isBlocked(`tab:${x[1]}`))?.[0] || initialTab : initialTab);
}


// ───────────── Presets d'ambiance et « Mes thèmes » ─────────────
function presetGallery() {
  const cur = () => getSettings();
  const matches = (patch) => PRESET_KEYS.every((k) => cur()[k] === patch[k]);
  const card = (p, mine) => {
    const c = h('button', { class: `preset-card ${matches(p.patch) ? 'on' : ''}`, type: 'button', title: p.name },
      h('span', { class: 'preset-sw' }, ...p.swatch.map((col) => h('i', { style: `background:${col}` }))),
      h('span', { class: 'preset-name' }, p.name));
    c.onclick = async () => {
      await updateSettings(Object.fromEntries(PRESET_KEYS.filter((k) => p.patch[k] !== undefined).map((k) => [k, p.patch[k]])));
      gallery.querySelectorAll('.preset-card').forEach((x) => x.classList.toggle('on', x === c));
      rerender();
    };
    if (mine) {
      const del = h('span', { class: 'preset-del', role: 'button', title: 'Supprimer ce thème' }, '×');
      del.onclick = (e) => {
        e.stopPropagation();
        updateSettings({ myThemes: cur().myThemes.filter((t) => t.id !== p.id) });
        rerender();
      };
      c.append(del);
    }
    return c;
  };
  const gallery = h('div', { class: 'preset-gallery' }, ...PRESETS.map((p) => card(p, false)));
  const mine = cur().myThemes || [];
  const saveBtn = h('button', { class: 'top-btn sm', type: 'button', onclick: async () => {
    const name = await promptModal('Nom de ce thème', '', 'Ex : Mon thème de révision');
    if (!name) return;
    const patch = Object.fromEntries(PRESET_KEYS.map((k) => [k, cur()[k]]));
    const entry = { id: `my-${Date.now()}`, name: name.slice(0, 40), swatch: [cur().mode === 'light' ? '#f4f6fb' : '#14161f', cur().accent, '#fffefc'], patch };
    await updateSettings({ myThemes: [...mine, entry].slice(-12) });
    toast('Thème enregistré ✓');
    rerender();
  } }, icon('Plus'), 'Enregistrer ma combinaison');
  return h('div', { class: 'preset-block', style: 'grid-column:1/-1' },
    h('div', { class: 'preset-title' }, 'Thèmes prédéfinis'),
    gallery,
    h('div', { class: 'preset-title' }, 'Mes thèmes'),
    mine.length ? h('div', { class: 'preset-gallery' }, ...mine.map((p) => card(p, true))) : h('p', { class: 'set-note' }, 'Aucun thème personnel pour l’instant.'),
    h('div', { class: 'row-gap' }, saveBtn));
}

// ───────────── Aperçu en direct (mini-fenêtre Skript Draft) ─────────────
let stopPreview = () => {};
const PAPERS = { white: '#fffefc', cream: '#fdf6e3', blue: '#f2f7ff', green: '#f3faf4', gray: '#eff0f3', night: '#1d2433' };
function livePreview() {
  stopPreview();
  const div = (cls, ...c) => h('div', { class: cls }, ...c);
  const caret = h('span', { class: 'lpv-caret' });
  const hl = h('mark', { class: 'lpv-hl' }, 'f(x) = ax + b');
  const frame = div('lpv-frame', 'À retenir : a est le coefficient directeur.');
  const title = div('lpv-h', 'Les fonctions affines');
  const p1 = h('p', {}, 'Une fonction affine s’écrit ', hl, ' ; sa courbe est une droite.');
  const p2 = h('p', {}, 'Je trace la droite', caret);
  const p3 = h('p', {}, 'Le coefficient directeur donne la pente.');
  const inner = div('lpv-inner', title, p1, frame, p2, p3);
  const sheet = div('lpv-sheet', inner);
  const stage = div('lpv-stage', sheet);
  const tab1 = h('span', { class: 'lpv-tab on' }, h('i'), 'Fonctions');
  const tab2 = h('span', { class: 'lpv-tab' }, h('i'), 'Exercices');
  const pdf = h('span', { class: 'lpv-btn' }, 'PDF');
  const bar = div('lpv-bar', tab1, tab2, pdf);
  const ribbon = div('lpv-ribbon', h('b', {}, 'G'), h('i', {}, 'I'), h('u', {}, 'S'), h('span', { class: 'lpv-pill' }), h('span', { class: 'lpv-pill' }));
  const win = div('lpv-window', bar, ribbon, stage);
  const el = div('live-preview', div('lp-label', icon('Eye'), 'Aperçu en direct — se met à jour à chaque réglage'), win);
  const update = () => {
    const st = getSettings();
    const cs = getComputedStyle(document.documentElement);
    const v = (n, d) => cs.getPropertyValue(n).trim() || d;
    const text = v('--text', '#1b2333');
    const muted = v('--muted', '#6b7694');
    const line = v('--line', 'rgba(120,130,160,.3)');
    const panel = v('--panel-solid', '#ffffff');
    const accent = v('--accent', '#7c3aed');
    const accent2 = v('--accent-2', '#4f46e5');
    win.style.cssText = `background:${panel};color:${text};border-color:${line}`;
    bar.style.cssText = `border-color:${line};background:color-mix(in srgb, ${panel} 92%, ${accent} 8%)`;
    ribbon.style.cssText = `border-color:${line};color:${muted}`;
    stage.style.cssText = `background:color-mix(in srgb, ${panel} 80%, ${muted} 20%)`;
    el.querySelectorAll('.lpv-pill').forEach((x) => (x.style.background = line));
    tab1.style.cssText = `background:${panel};color:${text};box-shadow:0 1px 4px rgba(0,0,0,.18)`;
    tab2.style.cssText = `color:${muted}`;
    el.querySelectorAll('.lpv-tab i').forEach((x) => (x.style.background = accent2));
    pdf.style.cssText = `background:linear-gradient(135deg, ${accent}, ${accent2});color:#fff`;

    // la feuille reprend la géométrie réelle : format, orientation, carreaux, marges, interligne, taille du texte…
    const page = defaultPage(st);
    const g = pageGeometry(page);
    const sheetW = g.W >= g.H ? 470 : 300;
    const ppm = sheetW / g.W; // pixels de l'aperçu par millimètre
    const kReal = ppm / (96 / 25.4); // rapport avec la taille réelle à l'écran
    const L = g.LINE * ppm;
    // même rendu que la vraie feuille : feuille sombre = fond et lignes sombres, contenu inversé par un filtre (le texte reste au-dessus des lignes)
    const dark = isDarkSheet(page);
    const paper = dark ? '#1b2030' : PAPERS[st.paper] || PAPERS.white;
    const ink = dark ? '#eef2fb' : '#1b2333';
    const sc = st.sheetColors || {};
    const main = sc.main || (dark ? '#353f5e' : '#8fa3d6');
    const minor = sc.minor || (dark ? '#262d44' : '#cdd6ef');
    const vert = sc.vertical || (dark ? '#262d44' : '#cdd6ef');
    const margin = sc.margin || (dark ? '#b04a62' : '#e9667a');
    const mx = g.marginX * ppm;
    const layers = [];
    const sizes = [];
    const poss = [];
    const add = (img, size, pos = '0 0') => (layers.push(img), sizes.push(size), poss.push(pos));
    if (st.redMargin !== false) add(`linear-gradient(to right, ${margin} 0, ${margin} 1.5px, transparent 1.5px)`, '100% 100%', `${mx}px 0`);
    const T = g.TOP * ppm;
    const base = (c, w) => `linear-gradient(to bottom, ${c} 0, ${c} ${w}px, transparent ${w}px)`;
    if (st.grid === 'seyes') {
      add(base(main, 1.1), `100% ${L}px`, `0 ${T}px`);
      add(base(minor, 0.7), `100% ${L / 4}px`, `0 ${T}px`);
      add(`linear-gradient(to right, ${vert} 0, ${vert} 0.8px, transparent 0.8px)`, `${L}px 100%`, `${mx}px 0`);
    } else if (st.grid === 'small') {
      add(base(main, 0.9), `100% ${L}px`, `0 ${T}px`);
      add(`linear-gradient(to right, ${main} 0, ${main} 0.9px, transparent 0.9px)`, `${L}px 100%`, `${mx}px 0`);
    } else if (st.grid === 'lines') {
      add(base(main, 1.1), `100% ${L}px`, `0 ${T}px`);
    } else if (st.grid === 'dots') {
      add(`radial-gradient(circle, ${main} 0 1.1px, transparent 1.4px)`, `${L}px ${L}px`, `${mx}px ${T}px`);
    }
    const heightShown = Math.min(g.H * ppm, 210);
    const fam = (fontById(st.font) || {}).family || (fontById(st.font) || {}).css || 'inherit';
    const fontPx = (+st.fontSize > 0 ? +st.fontSize * (4 / 3) * kReal : L * ((+st.textScale || 100) / 200));
    const lineH = L * (+st.lineSpacing === 2 ? 2 : 1);
    sheet.style.cssText = [
      `width:${sheetW}px`, `height:${heightShown}px`, `box-sizing:border-box`, `overflow:hidden`, `position:relative`,
      `padding:${T}px ${g.marginRight * ppm}px 0 ${mx + 2.5 * ppm}px`,
      `font-family:${fam}`, `font-size:${fontPx}px`, `line-height:${lineH}px`, `color:${ink}`,
      `background-color:${paper}`, `background-image:${layers.join(',') || 'none'}`, `background-size:${sizes.join(',') || 'auto'}`,
      `background-position:${poss.join(',') || '0 0'}`, `background-repeat:repeat`,
    ].join(';');
    const gap = (+st.paraSpacing || 0) * L;
    [title, p1, frame, p2, p3].forEach((x, i) => (x.style.marginTop = i && x !== frame ? `${gap}px` : '0'));
    inner.style.cssText = 'position:relative;z-index:1';
    title.style.color = dark ? '#8fb4ff' : '#1f4fd1';
    title.style.fontSize = `${fontPx * 1.25}px`;
    hl.style.cssText = `background:${dark ? '#6a5a14' : '#fff2a8'};color:${ink};border-radius:3px`;
    frame.style.borderColor = ink;
    const w = { thin: 1, normal: 2, thick: 3, block: Math.max(5, fontPx * 0.55) }[st.caretWidth] || 2;
    const col = st.caretColor === 'custom' ? st.caretCustom : st.caretColor === 'red' ? '#e5484d' : st.caretColor === 'ink' ? ink : accent;
    caret.style.cssText = `display:inline-block;vertical-align:text-bottom;height:${fontPx * 1.1}px;width:${w}px;margin-left:2px;background:${col};opacity:${st.caretWidth === 'block' ? 0.7 : 1};animation:${st.caretBlink === 'solid' ? 'none' : st.caretBlink === 'classic' ? 'lpBlinkSharp 1s steps(1) infinite' : 'lpBlink 1.1s ease-in-out infinite'}`;
  };
  update();
  const off = onSettings(() => requestAnimationFrame(update));
  const mo = new MutationObserver(() => requestAnimationFrame(update));
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-mode', 'data-theme', 'style', 'class'] });
  stopPreview = () => {
    off();
    mo.disconnect();
    stopPreview = () => {};
  };
  return el;
}

const pick3 = (lg, fr, en, es) => (lg === 'en' ? en : lg === 'es' ? es : fr);
const CL_KINDS = {
  new: { fr: 'Nouveautés', en: 'New', es: 'Novedades', icon: 'Sparkles' },
  changed: { fr: 'Modifications', en: 'Changes', es: 'Cambios', icon: 'RefreshCw' },
  fixed: { fr: 'Corrections', en: 'Fixes', es: 'Correcciones', icon: 'Bug' },
};

const LEGACY_CL_SECTIONS = {
  '1.2.0': { new: [0, 1, 2, 3, 4, 5, 6, 7], changed: [8], fixed: [9] },
  '1.1.0': { new: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13], changed: [0, 1, 14] },
  '1.0.0': { new: [0, 1, 2, 3] },
};

function changelogSections(entry, isEn) {
  if (!entry.sections) {
    const items = (isEn === 'es' && entry.itemsEs) || (isEn === 'en' && entry.itemsEn) || entry.items || [];
    const kinds = LEGACY_CL_SECTIONS[entry.version] || { new: items.map((_, index) => index) };
    const sections = Object.entries(kinds).map(([kind, indexes]) => ({
      kind,
      items: indexes.map((index) => items[index]).filter(Boolean).map((item) => item.replace(/^(Corrections|Fixes)\s*:\s*/i, '')),
    }));
    return changelogSections({ sections }, isEn);
  }
  return h(
    'div',
    { class: 'cl-sections' },
    ...entry.sections
      .map((sec) => {
        const items = (isEn === 'es' && sec.itemsEs) || (isEn === 'en' && sec.itemsEn) || sec.items || [];
        if (!items.length) return null;
        const k = CL_KINDS[sec.kind] || CL_KINDS.changed;
        const content = h('div', { class: 'cl-sec-content' }, h('ul', { class: 'cl-items' }, ...items.map((i) => h('li', {}, i))));
        const section = h('section', { class: `cl-sec cl-${sec.kind} collapsed` });
        const toggle = h('button', { class: 'cl-sec-head', type: 'button', 'aria-expanded': 'false' }, h('span', { class: 'cl-sec-ico' }, icon(k.icon)), h('span', { class: 'cl-sec-name' }, pick3(isEn, k.fr, k.en, k.es)), h('span', { class: 'cl-count' }, String(items.length)), icon('ChevronDown'));
        const toggleSection = () => {
          const expanded = section.classList.toggle('expanded');
          section.classList.toggle('collapsed', !expanded);
          toggle.setAttribute('aria-expanded', String(expanded));
          section.dispatchEvent(new CustomEvent('sectiontoggle', { bubbles: true }));
        };
        toggle.addEventListener('click', toggleSection);
        section.addEventListener('click', (event) => {
          if (event.target.closest('button, a')) return;
          toggleSection();
        });
        section.append(toggle, content);
        return section;
      })
      .filter(Boolean)
  );
}

function changelogCard(entry, isEn, isCurrent) {
  const sections = changelogSections(entry, isEn);
  const title = (isEn === 'es' && entry.titleEs) || (isEn === 'en' && entry.titleEn) || entry.title;
  const toggleAll = h('button', { class: 'top-btn sm cl-toggle-all', type: 'button' }, pick3(isEn, 'Tout déplier', 'Expand all', 'Expandir todo'));
  const updateToggle = () => {
    const blocks = [...sections.querySelectorAll('.cl-sec')];
    const allExpanded = blocks.length > 0 && blocks.every((block) => block.classList.contains('expanded'));
    toggleAll.textContent = allExpanded ? (pick3(isEn, 'Tout replier', 'Collapse all', 'Contraer todo')) : (pick3(isEn, 'Tout déplier', 'Expand all', 'Expandir todo'));
  };
  sections.addEventListener('sectiontoggle', updateToggle);
  toggleAll.addEventListener('click', () => {
    const blocks = [...sections.querySelectorAll('.cl-sec')];
    const expand = blocks.some((block) => block.classList.contains('collapsed'));
    for (const block of blocks) {
      block.classList.toggle('expanded', expand);
      block.classList.toggle('collapsed', !expand);
      block.querySelector('.cl-sec-head').setAttribute('aria-expanded', String(expand));
    }
    updateToggle();
  });
  return h(
    'div',
    { class: `cl-entry ${isCurrent ? 'current' : ''}` },
    h(
      'div',
      { class: 'cl-head' },
      h(
        'div',
        { class: 'row-gap', style: 'margin:0;align-items:center' },
        h('strong', { class: isCurrent ? 'cl-ver' : '' }, `Version ${entry.version}`),
        isCurrent ? h('span', { class: 'badge current-ver' }, pick3(isEn, 'Version actuelle', 'Current version', 'Versión actual')) : null
      ),
      h('span', { class: 'cl-date' }, entry.date)
    ),
    h('div', { class: 'cl-title' }, title),
    h('div', { class: 'cl-entry-actions' }, toggleAll),
    sections
  );
}

export function openWhatsNew(version) {
  const isEn = getSettings().language;
  const entry = CHANGELOG.find((c) => c.version === version) || CHANGELOG[0];
  const title = (isEn === 'es' && entry.titleEs) || (isEn === 'en' && entry.titleEn) || entry.title;
  openModal({
    title: `Skript Draft ${entry.version} — ${title}`,
    body: h('div', { class: 'cl-whatsnew' }, changelogCard(entry, isEn, true)),
    wide: true,
    actions: [{ label: pick3(isEn, 'C\'est parti !', 'Let\'s go!', '¡Vamos!'), primary: true, run: (close) => close(null) }],
  });
}
