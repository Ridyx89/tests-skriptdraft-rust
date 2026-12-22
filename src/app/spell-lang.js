// Langue de correction « Automatique » : détecte la langue du texte (français, anglais, espagnol)
// et la transmet au correcteur orthographique du navigateur.
import { api, editor, state } from './core.js';
import { getSettings } from '../settings.js';

const WORDS = {
  fr: 'le la les des du de un une et est que qui dans pour pas sur avec au aux ce cette nous vous ils elles sont être avoir plus mais ou où par je tu il elle on ne se son sa ses leur leurs comme aussi très tout tous fait faire peut cela ces été était'.split(' '),
  en: 'the of and to in is that it for as with was on are by this be at or from have not but they which you he she we his her their there been will would can all more one has had were what when who about into than them'.split(' '),
  es: 'el la los las de del y que en un una es por con para no se su al lo como más pero sus le ya o este sí porque esta entre cuando muy sin sobre también me hasta hay donde quien desde todo nos durante todos uno les ni contra otros ese eso ante ellos son está ser fue han'.split(' '),
};
const SETS = Object.fromEntries(Object.entries(WORDS).map(([k, v]) => [k, new Set(v)]));

export function detectLanguage(text, previous = null) {
  const tokens = (text.toLocaleLowerCase().match(/[\p{L}']+/gu) || []).slice(0, 1500);
  if (tokens.length < 12) return previous;
  const score = { fr: 0, en: 0, es: 0 };
  for (const t of tokens) for (const k of Object.keys(SETS)) if (SETS[k].has(t)) score[k]++;
  const ranked = Object.entries(score).sort((a, b) => b[1] - a[1]);
  const [best, second] = ranked;
  if (best[1] < 4) return previous;
  if (previous && previous !== best[0] && best[1] < second[1] * 1.3 + 1) return previous;
  return best[0];
}

let current = null;
export const docLanguage = () => current || (getSettings().language || 'fr');

async function push() {
  const s = getSettings();
  if (s.spellLang !== 'auto' || !editor || !state.path) return;
  const text = editor.state.doc.textBetween(0, Math.min(editor.state.doc.content.size, 12000), ' ', ' ');
  const lang = detectLanguage(text, current);
  if (lang && lang !== current) {
    current = lang;
    try {
      await api.setSpellAutoLang(lang);
    } catch (_) {}
    window.dispatchEvent(new CustomEvent('seyes:doclang', { detail: { lang } }));
  }
}

export function initSpellLang() {
  let timer = 0;
  const later = () => {
    clearTimeout(timer);
    timer = setTimeout(push, 2500);
  };
  window.addEventListener('seyes:opened', () => {
    current = null;
    setTimeout(push, 400);
  });
  window.addEventListener('seyes:edited', later);
  window.addEventListener('seyes:settings', later);
}
