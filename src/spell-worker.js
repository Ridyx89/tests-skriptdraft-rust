// Correcteur orthographique réel (Hunspell via nspell) exécuté dans un worker : l'interface ne se fige jamais.
import nspell from 'nspell';

const dicts = new Map();
const personal = new Set();

self.onmessage = (e) => {
  const { id, type } = e.data;
  try {
    if (type === 'load') {
      if (!dicts.has(e.data.lang)) {
        const sp = nspell({ aff: e.data.aff, dic: e.data.dic });
        for (const w of personal) sp.add(w);
        dicts.set(e.data.lang, sp);
      }
      self.postMessage({ id, ok: true });
    } else if (type === 'check') {
      const langs = e.data.langs.filter((l) => dicts.has(l));
      if (!langs.length) return self.postMessage({ id, ok: false, bad: [] });
      const bad = [];
      for (const w of e.data.words) {
        // fautif seulement si TOUTES les langues actives le refusent
        if (langs.every((l) => !dicts.get(l).correct(w) && !dicts.get(l).correct(w.toLowerCase()))) bad.push(w);
      }
      self.postMessage({ id, ok: true, bad });
    } else if (type === 'suggest') {
      const out = [];
      for (const l of e.data.langs) if (dicts.has(l)) for (const s of dicts.get(l).suggest(e.data.word).slice(0, 6)) if (!out.includes(s)) out.push(s);
      self.postMessage({ id, ok: true, suggestions: out.slice(0, 8) });
    } else if (type === 'add') {
      personal.add(e.data.word);
      for (const sp of dicts.values()) sp.add(e.data.word);
      self.postMessage({ id, ok: true });
    }
  } catch (err) {
    self.postMessage({ id, ok: false, error: String(err && err.message ? err.message : err) });
  }
};
