import './feature-lock.js';


import { splash, BOOT_STEPS } from './splash.js';

const nextFrame = () => new Promise((resolve) => requestAnimationFrame(() => resolve()));

async function stage(file, desc, work, { paint = false } = {}) {
  splash.begin(file, desc);
  if (paint) await nextFrame(); 
  try {
    const out = await work();
    splash.end(file);
    return out;
  } catch (e) {
    splash.fail(file, e);
    throw e;
  }
}


const LOADS = [
  ['styles.css', 'style de l\'interface et polices', () => import('./styles.css')],
  ['styles-1-2.css', 'feuille Seyès, thèmes, animations', () => import('./styles-1-2.css')],
  ['styles-1-4.css', 'onglets, révision, réglages', () => import('./styles-1-4.css')],
  ['editor.js', 'éditeur TipTap, KaTeX, mise en page', () => import('./editor.js'), true],
  ['toolbar.js', 'ruban, icônes, dessin', () => import('./toolbar.js'), true],
  ['annotations.js', 'annotations dans les marges', () => import('./annotations.js')],
  ['ai.js', 'assistant IA, Markdown', () => import('./ai.js')],
];
const HEAVY_INITS = new Set(['layout.js', 'editor-setup.js', 'toolbar-setup.js']);

async function start() {
  splash.plan(LOADS.length + 1 + 12 + BOOT_STEPS);
  for (const [file, desc, load, paint] of LOADS) await stage(file, desc, load, { paint });

  const { INITS, boot } = await stage('app/startup.js', 'modules de l\'interface', () => import('./app/startup.js'), { paint: true });
  splash.plan(LOADS.length + 1 + INITS.length + BOOT_STEPS);
  for (const [file, desc, init] of INITS) await stage(file, desc, init, { paint: HEAVY_INITS.has(file) });

  try {
    await boot(); 
  } catch (e) {
    splash.fail('boot', e);
    throw e;
  }
}

start().catch((e) => console.error('Démarrage impossible', e));
