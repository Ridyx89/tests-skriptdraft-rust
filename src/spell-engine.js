// Interface du correcteur orthographique (worker + dictionnaires chargés à la demande depuis le processus principal).
let worker = null;
let seq = 0;
const pending = new Map();
const loaded = new Map(); // lang -> Promise<boolean>

function ensureWorker() {
  if (worker) return worker;
  worker = new Worker(new URL('./spell-worker.js', import.meta.url), { type: 'module' });
  worker.onmessage = (e) => {
    const p = pending.get(e.data.id);
    if (p) {
      pending.delete(e.data.id);
      p(e.data);
    }
  };
  worker.onerror = () => {
    worker = null;
    loaded.clear();
  };
  return worker;
}
const call = (msg) => new Promise((resolve) => {
  const w = ensureWorker();
  const id = ++seq;
  pending.set(id, resolve);
  w.postMessage({ ...msg, id });
});

/** Charge (une seule fois) le dictionnaire d'une langue. Renvoie false s'il est indisponible. */
export function loadDictionary(lang) {
  if (!loaded.has(lang)) {
    loaded.set(lang, (async () => {
      try {
        const d = await window.seyes.spellDictionary(lang);
        if (!d || !d.aff || !d.dic) return false;
        const r = await call({ type: 'load', lang, aff: d.aff, dic: d.dic });
        return !!r.ok;
      } catch (_) {
        return false;
      }
    })().then((ok) => {
      if (ok) personalWords().forEach((word) => call({ type: 'add', word }));
      // un échec (dictionnaire pas encore prêt, worker relancé…) ne doit pas être mémorisé : on réessaiera à la prochaine analyse
      if (!ok) loaded.delete(lang);
      return ok;
    }));
  }
  return loaded.get(lang);
}

export async function checkWords(words, langs) {
  const ready = [];
  for (const l of langs) if (await loadDictionary(l)) ready.push(l);
  if (!ready.length) return { available: false, bad: [] };
  const r = await call({ type: 'check', words, langs: ready });
  return { available: !!r.ok, bad: r.bad || [], langs: ready };
}

export async function suggestWord(word, langs) {
  const r = await call({ type: 'suggest', word, langs });
  return r.suggestions || [];
}

export const addToPersonal = (word) => call({ type: 'add', word });

/** Dictionnaire personnel de la version Tauri (Electron garde le sien côté système). */
function personalWords() {
  try {
    return window.__TAURI__ ? JSON.parse(localStorage.getItem('skript:dictionary') || '[]') : [];
  } catch (_) {
    return [];
  }
}
export function rememberWord(word) {
  localStorage.setItem('skript:dictionary', JSON.stringify([...new Set([...personalWords(), word])]));
  return addToPersonal(word);
}
