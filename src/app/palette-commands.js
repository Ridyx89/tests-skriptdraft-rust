// Palette de commandes (Alt+Q / Ctrl+Maj+P) exhaustive : toutes les actions de l'application, tous les réglages,
// les 160 formes, les outils de dessin, les polices, les thèmes, les symboles… (en plus des boutons visibles du ruban).
import { api, editor, state } from './core.js';
import { registerCommands } from '../command-registry.js';
import { defs, shortcuts } from './shortcuts-setup.js';
import { openSettingsUI } from './app-actions.js';
import { openSettings } from '../settings-ui.js';
import { SHAPES, SHAPE_CATS } from '../shapes.js';
import { SHAPE_TOOLS } from '../drawing.js';
import { FONTS, fontById } from '../fonts.js';
import { PRESETS } from '../themes.js';
import { SYMBOLS, newDrawing } from './insert.js';
import { getSettings, updateSettings } from '../settings.js';

const ev = (name) => () => window.dispatchEvent(new Event(name));

function build() {
  const list = [];
  const add = (id, label, sub, icon, run, keywords = '') => list.push({ id, title: label, label, sub, icon, run, keywords });

  // 1. toutes les actions de l'application et de mise en forme (avec leur raccourci)
  for (const d of defs || []) {
    const keys = shortcuts && shortcuts.comboOf ? shortcuts.comboOf(d) : d.keys;
    add(`app:${d.id}`, d.label, `${d.group || 'Application'}${keys ? ` · ${keys}` : ''}`, 'Zap', () => {
      if (d.editorOnly && !state.path) return;
      d.run();
    });
  }

  // 2. fonctions de la version 1.4.0 et autres actions transversales
  const misc = [
    ['Mode focus (masquer tout sauf le document)', 'Affichage', 'Focus', ev('seyes:zen-toggle'), 'zen plein écran concentration'],
    ['Mode révision (masquer / interroger)', 'Révision', 'EyeOff', ev('seyes:revision-toggle'), 'cache cloze flashcards'],
    ['Masquer la sélection pour réviser', 'Révision', 'EyeOff', () => editor && editor.chain().focus().toggleCloze().run(), 'cloze'],
    ['Créer des caches de révision avec l’IA', 'Révision', 'Sparkles', ev('seyes:ai-clozes'), 'ia notions clés'],
    ['Rechercher dans tout le classeur', 'Recherche', 'SearchCode', ev('seyes:gsearch'), 'recherche globale ctrl maj f'],
    ['Historique du presse-papiers', 'Édition', 'ClipboardList', ev('seyes:clipboard'), 'coller ctrl maj v'],
    ['Capture d’écran (zone)', 'Insertion', 'Crop', ev('seyes:capture'), 'screenshot'],
    ['Statistiques du chapitre', 'Document', 'BarChart3', () => document.querySelector('.statusbar .st-click')?.click(), 'mots caractères temps de lecture rédaction'],
    ['Insérer un sommaire dynamique', 'Insertion', 'ListTree', () => editor && editor.chain().focus().insertContent([{ type: 'tableOfContents' }, { type: 'paragraph' }]).run(), 'table des matières'],
    ['Insérer un lien vers un autre chapitre ([[ ]])', 'Insertion', 'Link2', () => editor && editor.chain().focus().insertContent('[[').run(), 'wiki lien interne'],
    ['Enregistrer ce cours comme modèle', 'Fichier', 'LayoutTemplate', ev('seyes:save-template'), 'template'],
    ['Égaliser la largeur des colonnes du tableau', 'Tableau', 'Columns3', () => editor && editor.chain().focus().equalizeColumns().run()],
  ];
  for (const [label, sub, icon, run, kw] of misc) add(`misc:${label}`, label, sub, icon, run, kw);

  // 3. numérotation des titres, interligne, thèmes, langues, performances
  [['none', 'Aucune'], ['classic', 'Classique (I. / A. / 1.)'], ['numeric', 'Numérique (1. / 1.1.)'], ['mixed', 'Mixte (1. / a) / •)']].forEach(([v, l]) => add(`hn:${v}`, `Numérotation des titres : ${l}`, 'Mise en page', 'ListOrdered', () => window.dispatchEvent(new CustomEvent('seyes:set-page', { detail: { headingNumbering: v } }))));
  for (const p of PRESETS) add(`theme:${p.id}`, `Thème : ${p.name}`, 'Apparence', 'Palette', () => updateSettings(Object.fromEntries(Object.entries(p.patch))), 'preset ambiance');
  [['fr', 'Français'], ['en', 'English'], ['es', 'Español']].forEach(([v, l]) => add(`lang:${v}`, `Langue de l’interface : ${l}`, 'Paramètres', 'Languages', () => updateSettings({ language: v }), 'language idioma'));
  [['auto', 'Auto'], ['performance', 'Performance'], ['graphics', 'Graphismes'], ['custom', 'Personnalisé']].forEach(([v, l]) => add(`perf:${v}`, `Mode de performance : ${l}`, 'Paramètres', 'Gauge', () => updateSettings({ perfMode: v }), 'graphismes animations'));

  // 4. outils de dessin et formes
  for (const [id, , label] of SHAPE_TOOLS) add(`draw:${id}`, `Dessin : ${label}`, 'Dessin', 'PencilRuler', () => newDrawing(id));
  const catName = Object.fromEntries(SHAPE_CATS);
  for (const sh of SHAPES) add(`shape:${sh.id}`, `Insérer une forme : ${sh.name}`, `Formes › ${catName[sh.cat]}`, 'Shapes', () => state.path && editor && editor.chain().focus().insertShape(sh.id).run(), `forme shape ${catName[sh.cat]}`);

  // 5. polices et symboles
  for (const f of FONTS) add(`font:${f.id}`, `Police de la sélection : ${f.label}`, `Police · ${f.cat}`, 'Type', () => editor && editor.chain().focus().setFontFamily(fontById(f.id).family).run());
  for (const [cat, chars] of Object.entries(SYMBOLS)) for (const c of chars) add(`sym:${c}`, `Insérer le symbole ${c}`, `Symboles › ${cat}`, 'Omega', () => editor && editor.chain().focus().insertContent(c).run(), `symbole ${cat}`);
  void api;
  return list;
}

let settingsDone = false;
async function registerSettings() {
  if (settingsDone) return;
  settingsDone = true;
  try {
    const entries = openSettings({ defs, shortcuts, appInfo: {}, catalogOnly: true });
    registerCommands(entries.map((e) => ({ id: `set:${e.tab}:${e.label}`, title: `Paramètre : ${e.label}`, label: `Paramètre : ${e.label}`, sub: `Paramètres › ${e.tabLabel}${e.sub ? ` › ${e.sub}` : ''}`, icon: 'Settings', keywords: 'réglage option paramètre', run: () => openSettingsUI(e.tab, e.label) })));
  } catch (err) {
    console.warn('[palette] catalogue des réglages indisponible', err);
  }
}

export function initPaletteCommands() {
  const go = () => {
    registerCommands(build());
    registerSettings();
  };
  window.addEventListener('seyes:library', () => {
    if (!settingsDone) go();
  });
  window.addEventListener('seyes:settings', () => {
    settingsDone = false;
    registerSettings();
  });
  void getSettings;
}
