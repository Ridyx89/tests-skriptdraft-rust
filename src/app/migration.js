import { api } from './core.js';
import { cleanError } from './import-export.js';
import { h, openModal, toast } from '../modal.js';

const fmtDate = (t) => (t ? new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : '—');


function remapStoredPaths(from, to) {
  const variants = [
    [from, to],
    [JSON.stringify(from).slice(1, -1), JSON.stringify(to).slice(1, -1)], 
  ];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (!k || !k.startsWith('seyes:')) continue;
    const v = localStorage.getItem(k);
    if (!v) continue;
    let out = v;
    for (const [a, b] of variants) out = out.split(a).join(b);
    if (out !== v) localStorage.setItem(k, out);
  }
}





export async function offerMigration() {
  let st;
  try {
    st = await api.migrationStatus();
  } catch (_) {
    return false;
  }
  if (!st || !st.needed) return false;

  const best = st.recommended;
  const others = st.dirs.filter((d) => d.dir !== best.dir);
  const choice = await new Promise((resolve) => {
    const body = h(
      'div',
      {},
      h('p', { class: 'modal-text' }, 'Seyes s\'appelle désormais « Skript Draft ». Ton dossier de cours doit suivre ce changement de nom.'),
      h('p', { class: 'modal-text' }, `Dossier détecté : ${best.dir}\n${best.courses} cours · dernière modification : ${fmtDate(best.newest)}`),
      others.length && !window.__TAURI__ ? h('p', { class: 'modal-text' }, `Autres dossiers trouvés (plus anciens, ils seront supprimés après sauvegarde) : ${others.map((d) => d.name).join(', ')}`) : null,
      h(
        'p',
        { class: 'modal-text' },
        window.__TAURI__ ? `✅ Migrer (recommandé) : tes cours sont copiés dans ${st.target}, avec une sauvegarde dans ${st.backup}. Rien n’est supprimé.` : `✅ Migrer (recommandé)\n• une sauvegarde complète est d'abord faite dans ${st.backup}\n• tes cours, paramètres et dossiers sont copiés dans ${st.target}\n• l'ancien dossier est renommé « Skript-old »\n• ta clé API Groq et tes réglages sont conservés`
      ),
      h('p', { class: 'modal-text' }, '⚠️ Rester dans l\'ancien dossier (non recommandé) : rien ne change, mais mélanger les anciens et nouveaux noms de dossiers risque de corrompre des fichiers.')
    );
    openModal({
      title: 'Mise à jour 1.3.0 : nouveau dossier de cours',
      body,
      wide: true,
      onClose: (v) => resolve(v || 'later'),
      actions: [
        { label: 'Rester dans l\'ancien dossier (non recommandé)', left: true, run: (c) => c('keep') },
        { label: 'Migrer vers « Skript Draft » (recommandé)', primary: true, run: (c) => c('migrate') },
      ],
    });
  });

  if (choice === 'later') return false; 

  if (choice === 'keep') {
    try {
      await api.migrationKeep();
      toast('Dossier conservé tel quel');
    } catch (e) {
      toast(cleanError(e), 'error');
    }
    return false;
  }

  const wait = openModal({ title: 'Migration en cours…', body: h('p', { class: 'modal-text' }, 'Sauvegarde puis copie de tes cours. Ne ferme pas l\'application.'), actions: [] });
  try {
    const r = await api.migrationRun();
    wait.close(null);
    if (r && r.from && r.to) remapStoredPaths(r.from, r.to);
    if (r && r.warnings && r.warnings.length) {
      await new Promise((resolve) =>
        openModal({
          title: 'Migration terminée avec remarques',
          body: h('p', { class: 'modal-text' }, `Tes cours sont dans ${r.to}.\nSauvegarde : ${r.backup}\n\n${r.warnings.join('\n')}`),
          onClose: resolve,
          actions: [{ label: 'OK', primary: true, run: (c) => c(true) }],
        })
      );
    } else if (r && r.backup) toast('Migration terminée ✓ (sauvegarde dans ' + r.backup + ')');
    location.reload();
    return true;
  } catch (e) {
    wait.close(null);
    toast(`Migration impossible : ${cleanError(e)}`, 'error');
    return false;
  }
}
