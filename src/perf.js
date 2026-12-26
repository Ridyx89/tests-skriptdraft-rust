// Modes de performance : Auto (selon le matériel), Performance, Graphismes, Personnalisé.
// Les modes ne « simulent » rien : ils écrivent directement les réglages graphiques concernés.
export const PERF_KEYS = ['animations', 'animLevel', 'glass', 'blurPx', 'panelOpacity', 'background', 'sheetEffect', 'shadow'];

export const PERF_PRESETS = {
  performance: { animations: false, animLevel: 'off', glass: 'off', blurPx: 0, panelOpacity: 100, background: 'flat', sheetEffect: 'flat', shadow: 'soft' },
  balanced: { animations: true, animLevel: 'subtle', glass: 'soft', blurPx: 8, panelOpacity: 88, background: 'flat', sheetEffect: 'paper', shadow: 'normal' },
  graphics: { animations: true, animLevel: 'lively', glass: 'normal', blurPx: 22, panelOpacity: 72, background: 'aurora', sheetEffect: 'paper', shadow: 'normal' },
};

let cached = null;
/** Estime la puissance de la machine : cœurs CPU, RAM (navigator.deviceMemory, plafonnée à 8 Go) et GPU (WebGL). */
export function detectHardware() {
  if (cached) return cached;
  const cores = navigator.hardwareConcurrency || 4;
  const ram = navigator.deviceMemory || 4;
  let gpu = '';
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl') || c.getContext('experimental-webgl');
    const ext = gl && gl.getExtension('WEBGL_debug_renderer_info');
    gpu = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '') : gl ? 'WebGL' : '';
  } catch (_) {}
  const soft = /swiftshader|llvmpipe|software|basic render|microsoft basic/i.test(gpu) || !gpu;
  const strong = /rtx|gtx|radeon rx|radeon pro|apple m\d|arc a|quadro|geforce|iris xe|vega/i.test(gpu);
  let score = 0;
  score += cores >= 12 ? 3 : cores >= 8 ? 2 : cores >= 6 ? 1 : cores <= 2 ? -2 : cores <= 4 ? -1 : 0;
  score += ram >= 8 ? 2 : ram >= 4 ? 0 : -2;
  score += soft ? -3 : strong ? 2 : 0;
  cached = { cores, ram, gpu: gpu.replace(/ANGLE \(|\)$/g, '').slice(0, 60), score, level: score >= 4 ? 'graphics' : score <= -1 ? 'performance' : 'balanced' };
  return cached;
}

export const resolveMode = (mode) => (mode === 'auto' ? detectHardware().level : mode);
export const presetFor = (mode) => PERF_PRESETS[resolveMode(mode)] || null;
