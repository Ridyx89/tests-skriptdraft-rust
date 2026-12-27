import { isBlocked, startLockSync } from '../feature-lock.js';
import { APP_VERSION } from '../changelog.js';
import { WELCOME_HTML } from './welcome-content.js';
import { api, editor, setAppInfo, state } from './core.js';
import { applyOnline } from './app-actions.js';
import { closeDoc, openPath, saveNow } from './document.js';
import { defaultPage, newDocument } from '../format.js';
import { flat, lastKey, refreshLibrary, toRel } from './library.js';
import { toast } from '../modal.js';
import { loadCustomFonts } from '../custom-fonts.js';
import { generateJSON } from '@tiptap/core';
import { getSettings, loadSettings, onSettings, updateSettings } from '../settings.js';
import { initLanguage } from '../i18n.js';
import { applyPerfMode } from './display.js';
import { openWhatsNew } from '../settings-ui.js';
import { pageCount, refreshLook, renderPages, setZoom } from './pages.js';
import { splash } from '../splash.js';
import '../password.js';

export let langAtStart;
let spellLangAtStart;


export async function boot() {
  langAtStart = null;

  const applySpellcheckSettings = (s) => {
    if (!editor) return;
    const attributes = { spellcheck: String(s.spellcheck !== false) };
    attributes.lang = s.spellLang === 'both' ? '' : s.spellLang === 'en' ? 'en-US' : s.spellLang === 'fr' ? 'fr' : s.spellLang === 'es' ? 'es' : s.language === 'en' ? 'en' : s.language === 'es' ? 'es' : 'fr';
    editor.setOptions({ editorProps: { attributes } });
  };

  onSettings((s) => {
    applySpellcheckSettings(s);
    if (langAtStart && s.language !== langAtStart) {
      langAtStart = s.language;
      (async () => {
        await saveNow();
        await api.languageChanged();
        location.reload();
      })();
    } else if (s.spellLang !== spellLangAtStart) {
      spellLangAtStart = s.spellLang;
      api.languageChanged();
    }
    renderPages(pageCount || 1);
  });

  const wasUser = !!localStorage.getItem('seyes:welcomed');

  
  splash.begin('settings.json', 'préférences et réglages');
  const [, info] = await Promise.all([loadSettings(), api.getAppInfo().catch(() => null)]);
  if (info) setAppInfo(info);
  splash.end('settings.json');

  await applyPerfMode();
  const s = getSettings();
  await loadCustomFonts().catch(() => {});
  applySpellcheckSettings(s);
  spellLangAtStart = s.spellLang;
  initLanguage(s.language);
  langAtStart = s.language;
  state.page = defaultPage(s);
  state.font = s.font || 'inter';
  const z = +localStorage.getItem('seyes:zoom') || 100;

  
  const look = (async () => {
    splash.begin('polices et grille', 'carreaux Seyès, police du cours');
    await document.fonts.ready;
    await refreshLook();
    if (z !== 100) setZoom(z);
    splash.end('polices et grille');
  })();
  const lib = (async () => {
    splash.begin('classeur', 'arborescence des cours');
    await refreshLibrary();
    splash.end('classeur');
  })();
  const pendingOpen = api.pendingOpen();
  await Promise.all([look, lib]);

  const files = () => [...flat.values()].filter((x) => x.node.type === 'file').map((x) => x.node.path);
  if (!localStorage.getItem('seyes:welcomed')) {
    localStorage.setItem('seyes:welcomed', '1');
    if (!files().length) {
      const folder = state.tree.find((n) => n.type === 'folder')?.path || (await api.createFolder(null, 'Mes premiers cours'));
      const doc = generateJSON(WELCOME_HTML, editor.extensionManager.extensions);
      const p = await api.createChapter(folder, 'Bienvenue dans Skript', { ...newDocument('Bienvenue dans Skript', s), doc });
      localStorage.setItem(lastKey(), p);
      await refreshLibrary();
    }
  }

  
  splash.begin('dernier cours', 'ouverture du chapitre');
  const pending = await pendingOpen;
  if (state.classeur.id === 'main' && !localStorage.getItem(lastKey()) && localStorage.getItem('seyes:last')) localStorage.setItem(lastKey(), localStorage.getItem('seyes:last'));
  const all = files();
  // le dernier cours ouvert est mémorisé avec son chemin : il suit le passage de .cahier à .skdt et le repli sur la copie de sécurité
  const resolveLast = (raw) => {
    if (!raw) return raw;
    const p = raw.replace(/\.cahier$/i, '.skdt');
    if (all.includes(p)) return p;
    const norm = (x) => x.replace(/\\/g, '/').toLowerCase();
    const np = norm(p);
    return all.find((f) => np.endsWith('/' + norm(toRel(f)))) || p;
  };
  const last = isBlocked('reopen-last') ? null : resolveLast(localStorage.getItem(lastKey()));
  applyOnline();
  const asked = new Promise((resolve) => window.addEventListener('skript:password', resolve, { once: true }));
  const first = pending || (last && all.includes(last) ? last : all[0]);
  if (first) await Promise.race([openPath(first, { external: !!pending && !all.includes(pending) }), asked]);
  else closeDoc();
  splash.end('dernier cours');

  
  startLockSync(api);
  splash.begin('finalisation', 'interface prête');
  splash.end('finalisation');
  splash.finish();

  const stg = state.storage;
  if (stg && stg.fallback) toast('Dossier de sauvegarde introuvable : tu travailles sur la copie locale de « Documents › Skript Draft ». Tes modifications y sont conservées et seront reportées dès qu’il sera de nouveau disponible.', 'warning');
  else if (stg && stg.restored) toast(`${stg.restored} fichier(s) modifié(s) hors connexion remis à jour dans le dossier de sauvegarde ✓`);

  if (s.lastSeenVersion !== APP_VERSION) {
    const upgrade = s.lastSeenVersion || wasUser;
    await updateSettings({ lastSeenVersion: APP_VERSION });
    if (upgrade && !isBlocked('whats-new')) openWhatsNew(APP_VERSION);
  }
}
