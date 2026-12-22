// Thèmes prédéfinis (presets d'ambiance) : un clic applique un jeu cohérent de réglages.
export const PRESETS = [
  { id: 'classic', name: 'Clair classique', swatch: ['#f4f6fb', '#7c3aed', '#fffefc'], patch: { mode: 'light', accent: '#7c3aed', accent2: '#4f46e5', background: 'aurora', glass: 'normal', paper: 'white', sheet: 'light' } },
  { id: 'deep', name: 'Sombre profond', swatch: ['#14161f', '#8b7cf6', '#1d2433'], patch: { mode: 'dark', accent: '#8b7cf6', accent2: '#5b8cff', background: 'aurora', glass: 'normal', paper: 'night', sheet: 'light' } },
  { id: 'amoled', name: 'AMOLED pur', swatch: ['#000000', '#22d3ee', '#0a0a0a'], patch: { mode: 'amoled', accent: '#22d3ee', accent2: '#3b82f6', background: 'flat', glass: 'off', paper: 'night', sheet: 'light' } },
  { id: 'nord', name: 'Nord (bleu polaire)', swatch: ['#2e3440', '#88c0d0', '#eceff4'], patch: { mode: 'dark', accent: '#88c0d0', accent2: '#5e81ac', background: 'mesh', glass: 'soft', paper: 'blue', sheet: 'light' } },
  { id: 'sepia', name: 'Sépia papier', swatch: ['#f1e6cf', '#a0522d', '#fdf6e3'], patch: { mode: 'light', accent: '#a0522d', accent2: '#c2410c', background: 'flat', glass: 'off', paper: 'cream', sheet: 'light' } },
  { id: 'forest', name: 'Forêt', swatch: ['#16251c', '#4ade80', '#f3faf4'], patch: { mode: 'dark', accent: '#4ade80', accent2: '#16a34a', background: 'waves', glass: 'soft', paper: 'green', sheet: 'light' } },
  { id: 'midnight', name: 'Minuit', swatch: ['#0b1026', '#f472b6', '#1d2433'], patch: { mode: 'dark', accent: '#f472b6', accent2: '#a78bfa', background: 'dots', glass: 'max', paper: 'night', sheet: 'dark' } },
];
export const PRESET_KEYS = ['mode', 'accent', 'accent2', 'background', 'glass', 'paper', 'sheet'];
export const SHEET_PRESETS = [
  { id: 'seyes', name: 'Seyès classique', sub: 'violet / bleu', colors: { margin: '#e9667a', main: '#8fa3d6', minor: '#cdd6ef', vertical: '#cdd6ef' } },
  { id: 'soft', name: 'Seyès doux', sub: 'gris bleuté', colors: { margin: '#d98a96', main: '#a9b4c8', minor: '#dde2ec', vertical: '#dde2ec' } },
  { id: 'mm-green', name: 'Papier millimétré', sub: 'vert', colors: { margin: '#d9707a', main: '#7fc08f', minor: '#c8e6cf', vertical: '#c8e6cf' } },
  { id: 'mm-orange', name: 'Papier millimétré', sub: 'orange', colors: { margin: '#d9707a', main: '#e8a15a', minor: '#f6dcbc', vertical: '#f6dcbc' } },
  { id: 'school', name: 'Cahier d’écolier', sub: 'bleu vif / rouge', colors: { margin: '#e5484d', main: '#5b8def', minor: '#b9cdf5', vertical: '#b9cdf5' } },
];
