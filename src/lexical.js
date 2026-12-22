// Correcteur lexical : choix des mots (pléonasmes, expressions fautives, anglicismes,
// mots vagues, répétitions) avec suggestions. Fonctionne hors ligne, sans dictionnaire externe.

const B = (src) => new RegExp(`(?<![\\p{L}\\p{N}])(?:${src})(?![\\p{L}\\p{N}])`, 'giu');

// [expression, remplacements, explication]
const PHRASES = [
  // pléonasmes
  ['monter en haut', ['monter'], 'Pléonasme : « monter » suffit.'],
  ['descendre en bas', ['descendre'], 'Pléonasme : « descendre » suffit.'],
  ['sortir dehors', ['sortir'], 'Pléonasme : « sortir » suffit.'],
  ['entrer dedans', ['entrer'], 'Pléonasme : « entrer » suffit.'],
  ['reculer en arrière', ['reculer'], 'Pléonasme : « reculer » suffit.'],
  ['avancer en avant', ['avancer'], 'Pléonasme : « avancer » suffit.'],
  ["au jour d'aujourd'hui", ["aujourd'hui", 'de nos jours', 'actuellement'], "Pléonasme : « aujourd'hui » signifie déjà « au jour d'hui »."],
  ['collaborer ensemble', ['collaborer'], 'Pléonasme : collaborer, c’est déjà travailler ensemble.'],
  ["s'entraider mutuellement", ["s'entraider"], 'Pléonasme.'],
  ['prévoir d\'avance', ['prévoir'], 'Pléonasme : prévoir, c’est déjà anticiper.'],
  ['puis ensuite', ['puis', 'ensuite'], 'Pléonasme : l’un des deux mots suffit.'],
  ['voire même', ['voire', 'même'], 'Pléonasme : « voire » signifie déjà « et même ».'],
  ['car en effet', ['car', 'en effet'], 'Pléonasme : un seul connecteur suffit.'],
  ['mais cependant', ['mais', 'cependant'], 'Pléonasme : un seul connecteur d’opposition suffit.'],
  ['comme par exemple', ['comme', 'par exemple'], 'Pléonasme : l’un des deux suffit.'],
  ['réunir ensemble', ['réunir', 'rassembler'], 'Pléonasme.'],
  ['répéter encore', ['répéter', 'recommencer'], 'Pléonasme.'],
  ['refaire de nouveau', ['refaire', 'recommencer'], 'Pléonasme.'],
  ['nouvelle innovation', ['innovation', 'nouveauté'], 'Pléonasme : une innovation est déjà nouvelle.'],
  ['panacée universelle', ['panacée'], 'Pléonasme.'],
  ['à l\'unanimité de tous', ["à l'unanimité"], 'Pléonasme.'],
  ['danger potentiel', ['danger', 'risque'], 'Pléonasme discutable : un danger est déjà potentiel.'],
  ['hasard imprévu', ['hasard', 'imprévu'], 'Pléonasme.'],
  ['joindre ensemble', ['joindre', 'assembler'], 'Pléonasme.'],
  ['conclusion finale', ['conclusion'], 'Pléonasme : une conclusion est toujours finale.'],
  ['achever complètement', ['achever'], 'Pléonasme.'],
  // expressions fautives ou critiquées
  ['malgré que', ['bien que', 'quoique', 'même si'], '« Malgré que » est critiqué : préfère « bien que » (+ subjonctif).'],
  ['pallier à', ['pallier'], '« Pallier » est transitif direct : on pallie un manque.'],
  ['quelque soit', ['quel que soit'], 'Il faut écrire « quel que soit » en trois mots.'],
  ['quelques soient', ['quels que soient'], 'Il faut écrire « quels que soient » en trois mots.'],
  ['au niveau de', ['en matière de', 'concernant', 'pour ce qui est de', 'dans le domaine de'], 'Tournure vague et très employée à l’excès.'],
  ['suite à', ['à la suite de', 'après', 'en raison de'], '« Suite à » est critiqué dans l’écrit soigné.'],
  ['par contre', ['en revanche', 'cependant', 'mais'], '« Par contre » est jugé familier à l’écrit.'],
  ['de suite', ['tout de suite', 'immédiatement', 'aussitôt'], 'Pour « immédiatement », on écrit « tout de suite ».'],
  ['en terme de', ['en termes de', 'sur le plan de', 'côté'], 'On écrit « en termes de » (pluriel).'],
  ['se rappeler de', ['se rappeler', 'se souvenir de'], 'On « se rappelle » quelque chose ; on « se souvient de » quelque chose.'],
  ['plus meilleur', ['meilleur'], '« Meilleur » est déjà un comparatif.'],
  ['au final', ['finalement', 'en définitive', 'en fin de compte'], 'Tournure familière.'],
  ['aller au coiffeur', ['aller chez le coiffeur'], 'On va « chez » une personne.'],
  ['pour ainsi dire pas', ['presque pas'], 'Tournure lourde.'],
  ['de part et d\'autre', ['de part et d’autre'], 'Expression correcte, vérifie l’apostrophe typographique.'],
  ['il y a lieu de', ['il faut', 'on doit'], 'Tournure administrative lourde.'],
  ['dans le cadre de', ['pour', 'lors de', 'durant'], 'Expression souvent superflue.'],
  // anglicismes
  ['digital', ['numérique'], 'Anglicisme : « numérique » est préférable pour la technologie.'],
  ['deadline', ['date limite', 'échéance'], 'Anglicisme.'],
  ['feedbacks?', ['retour', 'commentaire', 'avis'], 'Anglicisme.'],
  ['meetings?', ['réunion', 'rendez-vous'], 'Anglicisme.'],
  ['challenges?', ['défi'], 'Anglicisme.'],
  ['process', ['processus', 'procédé'], 'Anglicisme.'],
  ['planning', ['emploi du temps', 'calendrier', 'planification'], 'Anglicisme.'],
  ['implémenter', ['mettre en œuvre', 'réaliser'], 'Anglicisme.'],
  ['booster', ['stimuler', 'dynamiser'], 'Anglicisme.'],
  ['customiser', ['personnaliser'], 'Anglicisme.'],
  ['checker', ['vérifier', 'contrôler'], 'Anglicisme.'],
  ['mails?', ['courriel', 'message', 'e-mail'], 'Anglicisme courant.'],
];

// mots vagues → alternatives plus précises
const VAGUE = {
  chose: ['élément', 'point', 'notion', 'aspect', 'idée'],
  choses: ['éléments', 'points', 'notions', 'aspects', 'idées'],
  truc: ['élément', 'objet', 'notion', 'point'],
  trucs: ['éléments', 'objets', 'notions', 'points'],
  machin: ['objet', 'élément', 'dispositif'],
  faire: ['réaliser', 'effectuer', 'créer', 'produire', 'accomplir'],
  mettre: ['placer', 'poser', 'insérer', 'déposer'],
  dire: ['affirmer', 'préciser', 'expliquer', 'déclarer'],
  beaucoup: ['de nombreux', 'un grand nombre de', 'énormément'],
  très: ['fortement', 'extrêmement', 'particulièrement'],
  bien: ['correctement', 'efficacement', 'convenablement'],
};

const SYN = {
  important: ['essentiel', 'majeur', 'crucial', 'capital'], importante: ['essentielle', 'majeure', 'cruciale', 'capitale'],
  permet: ['autorise', 'offre la possibilité de', 'donne les moyens de'], permettre: ['autoriser', 'rendre possible'],
  utiliser: ['employer', 'recourir à', 'se servir de', 'mobiliser'], utilise: ['emploie', 'recourt à', 'se sert de'],
  montrer: ['illustrer', 'démontrer', 'révéler', 'mettre en évidence'], montre: ['illustre', 'démontre', 'révèle'],
  problème: ['difficulté', 'souci', 'obstacle', 'question'], exemple: ['cas', 'illustration', 'modèle'],
  grand: ['vaste', 'considérable', 'important', 'immense'], grande: ['vaste', 'considérable', 'importante', 'immense'],
  petit: ['réduit', 'modeste', 'faible', 'minime'], petite: ['réduite', 'modeste', 'faible', 'minime'],
  changer: ['modifier', 'transformer', 'varier', 'faire évoluer'], trouver: ['découvrir', 'déterminer', 'repérer', 'identifier'],
  donner: ['fournir', 'offrir', 'accorder', 'procurer'], prendre: ['saisir', 'retenir', 'choisir', 'adopter'],
  obtenir: ['acquérir', 'atteindre', 'récupérer', 'parvenir à'], aussi: ['également', 'de même', 'en outre'],
  ensuite: ['puis', 'après', 'par la suite', 'dans un second temps'], donc: ['ainsi', 'par conséquent', 'dès lors', 'de ce fait'],
  aider: ['assister', 'soutenir', 'faciliter'], commencer: ['débuter', 'amorcer', 'entamer'], finir: ['terminer', 'achever', 'conclure'],
  résultat: ['conséquence', 'aboutissement', 'issue', 'bilan'], méthode: ['procédé', 'démarche', 'technique', 'manière de faire'],
  idée: ['notion', 'concept', 'pensée', 'principe'], fonction: ['rôle', 'utilité', 'application', 'relation'],
  valeur: ['grandeur', 'nombre', 'quantité', 'mesure'], calculer: ['déterminer', 'évaluer', 'chiffrer'],
  expliquer: ['détailler', 'clarifier', 'justifier', 'éclaircir'], représenter: ['symboliser', 'figurer', 'traduire'],
  contenir: ['renfermer', 'comporter', 'inclure'], augmenter: ['accroître', 'croître', 'monter', 'progresser'],
  diminuer: ['réduire', 'décroître', 'baisser', 'régresser'], différent: ['distinct', 'dissemblable', 'autre'],
  semblable: ['similaire', 'analogue', 'comparable', 'proche'], permettent: ['autorisent', 'donnent les moyens de'],
  nécessaire: ['indispensable', 'requis', 'essentiel'], possible: ['envisageable', 'réalisable', 'concevable'],
  difficile: ['complexe', 'ardu', 'délicat', 'compliqué'], facile: ['simple', 'aisé', 'accessible'],
  rapide: ['prompt', 'vif', 'express'], lent: ['progressif', 'graduel', 'posé'],
  principal: ['majeur', 'central', 'essentiel', 'premier'], principale: ['majeure', 'centrale', 'essentielle', 'première'],
  manière: ['façon', 'méthode', 'procédé'], façon: ['manière', 'méthode', 'procédé'],
  partie: ['élément', 'portion', 'section', 'fraction'], ensemble: ['totalité', 'groupe', 'collection'],
  cause: ['origine', 'raison', 'motif', 'source'], effet: ['conséquence', 'résultat', 'impact'],
  ainsi: ['de cette façon', 'de la sorte', 'par conséquent'], chaque: ['tout', 'chacun des'],
  plusieurs: ['divers', 'nombreux', 'maints'], quelques: ['certains', 'un petit nombre de'],
  comprendre: ['saisir', 'assimiler', 'appréhender'], savoir: ['connaître', 'maîtriser'],
  voir: ['observer', 'constater', 'remarquer'], regarder: ['observer', 'examiner', 'considérer'],
  travail: ['tâche', 'ouvrage', 'activité', 'labeur'], étude: ['analyse', 'examen', 'recherche'],
  début: ['commencement', 'origine', 'amorce'], fin: ['terme', 'conclusion', 'issue'],
  but: ['objectif', 'finalité', 'cible'], objectif: ['but', 'finalité', 'visée'],
  moyen: ['outil', 'procédé', 'méthode'], système: ['dispositif', 'mécanisme', 'ensemble'],
};
const STOP = new Set(['avoir', 'avait', 'avons', 'être', 'cette', 'comme', 'depuis', 'pendant', 'toujours', 'jamais', 'encore', 'alors', 'quand', 'parce', 'ainsi', 'aussi', 'entre', 'après', 'avant', 'autre', 'autres', 'leurs', 'notre', 'votre', 'celui', 'celle', 'ceux', 'dont', 'sont', 'était', 'seront', 'peut', 'peuvent', 'doit', 'faut', 'selon', 'chez', 'sous', 'sans', 'vers', 'tout', 'tous', 'toute', 'toutes', 'plus', 'moins', 'très', 'bien', 'même', 'mêmes']);
const RULES = PHRASES.map(([src, rep, msg]) => ({ re: B(src.replace(/ /g, '\\s+').replace(/'/g, "['’]")), rep, msg }));

export const matchCase = (orig, rep) => {
  if (!orig || !rep) return rep;
  if (orig === orig.toUpperCase() && orig.length > 1 && /\p{L}/u.test(orig)) return rep.toUpperCase();
  if (/^\p{Lu}/u.test(orig)) return rep[0].toUpperCase() + rep.slice(1);
  return rep;
};

const norm = (t) => t.replace(/’/g, "'");

/** Zones entre guillemets (« », “ ”, \" \") : une citation n'est jamais corrigée lexicalement. */
export function quotedRanges(text) {
  const out = [];
  const pairs = [['«', '»'], ['“', '”'], ['„', '“'], ['‹', '›']];
  for (const [o, c] of pairs) {
    let i = text.indexOf(o);
    while (i >= 0) {
      const j = text.indexOf(c, i + 1);
      if (j < 0) break;
      out.push([i, j + 1]);
      i = text.indexOf(o, j + 1);
    }
  }
  let k = text.indexOf('"');
  while (k >= 0) {
    const j = text.indexOf('"', k + 1);
    if (j < 0) break;
    out.push([k, j + 1]);
    k = text.indexOf('"', j + 1);
  }
  return out;
}
const inQuote = (ranges, from, to) => ranges.some(([a, b]) => from >= a && to <= b);

/** Analyse un texte (un bloc) et renvoie les problèmes lexicaux avec leur position. */
export function analyzeText(text, cfg = {}) {
  const c = { enabled: true, phrases: true, repetitions: true, vague: true, ...cfg };
  if (c.enabled === false || !text) return [];
  const t = norm(text);
  const out = [];
  if (c.phrases) {
    for (const r of RULES) {
      r.re.lastIndex = 0;
      let m;
      while ((m = r.re.exec(t))) {
        out.push({ from: m.index, to: m.index + m[0].length, found: text.slice(m.index, m.index + m[0].length), kind: 'phrase', msg: r.msg, suggestions: r.rep.map((x) => matchCase(m[0], x)) });
        if (m[0].length === 0) r.re.lastIndex++;
      }
    }
  }
  const words = [...t.matchAll(/[\p{L}][\p{L}'-]*/gu)].map((m) => ({ w: m[0].toLowerCase(), from: m.index, to: m.index + m[0].length }));
  if (c.vague) {
    for (const x of words) {
      if (VAGUE[x.w] && !['très', 'bien', 'beaucoup', 'dire', 'mettre', 'faire'].includes(x.w)) {
        out.push({ from: x.from, to: x.to, found: text.slice(x.from, x.to), kind: 'vague', msg: 'Mot vague : un terme plus précis rendra la phrase plus claire.', suggestions: VAGUE[x.w].map((s) => matchCase(text.slice(x.from, x.to), s)) });
      }
    }
  }
  if (c.repetitions) {
    const seen = new Map();
    words.forEach((x, i) => {
      if (x.w.length < 5 || STOP.has(x.w)) return;
      const prev = seen.get(x.w);
      seen.set(x.w, i);
      if (prev !== undefined && i - prev <= 14 && (SYN[x.w] || x.w.length >= 7)) {
        out.push({ from: x.from, to: x.to, found: text.slice(x.from, x.to), kind: 'repeat', msg: `Répétition de « ${x.w} » à quelques mots d’intervalle.`, suggestions: (SYN[x.w] || []).map((s) => matchCase(text.slice(x.from, x.to), s)) });
      }
    });
  }
  out.sort((a, b) => a.from - b.from);
  // pas de chevauchement : on garde le premier problème rencontré ; rien dans les guillemets
  const quotes = quotedRanges(text);
  const clean = [];
  for (const i of out) {
    if (inQuote(quotes, i.from, i.to)) continue;
    if (!clean.length || i.from >= clean[clean.length - 1].to) clean.push(i);
  }
  return clean;
}

/** Ce que le correcteur propose au clic droit à un endroit précis du texte. */
export function lexicalAt(text, offset, cfg = {}) {
  const c = { enabled: true, ...cfg };
  if (c.enabled === false || !text) return null;
  const hit = analyzeText(text, { ...c, repetitions: false, vague: true }).find((i) => offset >= i.from && offset <= i.to);
  if (hit) return hit;
  const t = norm(text);
  const quotes = quotedRanges(text);
  if (inQuote(quotes, offset, offset)) return null;
  for (const m of t.matchAll(/[\p{L}][\p{L}'-]*/gu)) {
    if (offset >= m.index && offset <= m.index + m[0].length) {
      const w = m[0].toLowerCase();
      const alt = SYN[w] || (VAGUE[w] && VAGUE[w]);
      if (alt) return { from: m.index, to: m.index + m[0].length, found: text.slice(m.index, m.index + m[0].length), kind: 'synonym', msg: 'Synonymes possibles', suggestions: alt.map((s) => matchCase(m[0], s)) };
      return null;
    }
  }
  return null;
}

export const KIND_LABEL = { phrase: 'Expression', vague: 'Mot vague', repeat: 'Répétition', synonym: 'Synonymes' };
