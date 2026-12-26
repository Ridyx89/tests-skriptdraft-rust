import { Extension } from '@tiptap/core';
import { Plugin, PluginKey } from '@tiptap/pm/state';

const NBSP = '\u00A0';
const NNBSP = '\u202F';

const ES_TYPOS = {
  tambien: 'también', ademas: 'además', despues: 'después', asi: 'así', aqui: 'aquí', alli: 'allí', ahi: 'ahí', facil: 'fácil', dificil: 'difícil', util: 'útil',
  numero: 'número', telefono: 'teléfono', informacion: 'información', educacion: 'educación', habia: 'había', decia: 'decía', maquina: 'máquina', pagina: 'página',
  musica: 'música', rapido: 'rápido', ultimo: 'último', exito: 'éxito', arbol: 'árbol', azucar: 'azúcar', dia: 'día', dias: 'días', cafe: 'café', mama: 'mamá', papa: 'papá',
  ingles: 'inglés', frances: 'francés', espanol: 'español', leccion: 'lección', cancion: 'canción', corazon: 'corazón', razon: 'razón', opinion: 'opinión', pais: 'país',
  matematicas: 'matemáticas', fisica: 'física', quimica: 'química', biologia: 'biología', geografia: 'geografía',   segun: 'según', quizas: 'quizás', jamas: 'jamás', adios: 'adiós', detras: 'detrás', periodico: 'periódico', publico: 'público',
};
export const TYPOS = {
  es: ES_TYPOS,
  fr: {
    jai: "j'ai", cest: "c'est", nest: "n'est", quil: "qu'il", quils: "qu'ils", dun: "d'un", dune: "d'une", lorsquil: "lorsqu'il", parceque: 'parce que', quelquun: "quelqu'un",
    deja: 'déjà', déja: 'déjà', voila: 'voilà', tres: 'très', apres: 'après', aprés: 'après', malgrés: 'malgré', cependent: 'cependant', toujour: 'toujours',
    probleme: 'problème', problemes: 'problèmes', systeme: 'système', systemes: 'systèmes', theoreme: 'théorème', theoremes: 'théorèmes',
    equation: 'équation', equations: 'équations', derivee: 'dérivée', derivees: 'dérivées', integrale: 'intégrale', integrales: 'intégrales',
    definition: 'définition', definitions: 'définitions', resultat: 'résultat', resultats: 'résultats', premiere: 'première', deuxieme: 'deuxième', troisieme: 'troisième',
    etre: 'être', meme: 'même', ecole: 'école', eleve: 'élève', eleves: 'élèves', different: 'différent', differente: 'différente', differents: 'différents', differentes: 'différentes',
    fonctoin: 'fonction', evenement: 'événement', evenements: 'événements', necessaire: 'nécessaire', mathematique: 'mathématique', mathematiques: 'mathématiques',
    siecle: 'siècle', siecles: 'siècles', rèvolution: 'révolution', revolution: 'révolution', republique: 'république',
  },
  en: {
    teh: 'the', recieve: 'receive', adress: 'address', definately: 'definitely', seperate: 'separate', occured: 'occurred', wich: 'which', becuase: 'because',
    thier: 'their', dont: "don't", doesnt: "doesn't", cant: "can't", didnt: "didn't", isnt: "isn't", wasnt: "wasn't", thats: "that's", i: 'I',
  },
};
const SYMBOLS = [
  [/<=$/, '≤'], [/>=$/, '≥'], [/!=$/, '≠'], [/\+-$/, '±'], [/=>$/, '⇒'], [/<->$/, '↔'], [/\(c\)$/i, '©'], [/\(tm\)$/i, '™'], [/\(r\)$/i, '®'],
];
const ABBR = /(?:^|[\s(])(?:etc|cf|ex|env|fig|p|pp|vs|av|apr|M|Mme|Mlle|Dr|Pr|St|Ste|n°|cm|mm|km|kg|éd|vol|art|chap|resp|c-à-d|i\.e|e\.g)$/i;

const key = new PluginKey('seyesAutocorrect');

export const AutoCorrect = Extension.create({
  name: 'autocorrect',
  addOptions: () => ({ getConfig: () => ({ enabled: true, lang: 'fr' }) }),
  addProseMirrorPlugins() {
    const getConfig = this.options.getConfig;
    return [
      new Plugin({
        key,
        props: {
          handleTextInput(view, from, to, text) {
            const cfg = getConfig();
            if (!cfg || cfg.enabled === false || text.length !== 1 || from !== to) return false;
            const { state } = view;
            const $from = state.doc.resolve(from);
            const block = $from.parent;
            if (!block.isTextblock || block.type.spec.code || $from.marks().some((m) => m.type.name === 'code')) return false;
            const lang = cfg.lang === 'en' || cfg.lang === 'es' ? cfg.lang : 'fr';
            const fr = lang === 'fr';
            const before = block.textBetween(0, $from.parentOffset, undefined, '\ufffc');
            const prev = before.slice(-1);
            const put = (str, start = from) => {
              view.dispatch(state.tr.insertText(str, start, to));
              return true;
            };

            if (text === '.' && cfg.ellipsis !== false && before.endsWith('..') && !before.endsWith('...')) {
              return put('…', from - 2);
            }

            if (text === "'" && cfg.apostrophe !== false) {
              const open = !prev || /[\s([{«“]/.test(prev);
              return put(!fr && open ? '‘' : '’');
            }
            if (text === '"' && cfg.quotes !== false) {
              const open = !prev || /[\s([{—–]/.test(prev) || prev === NBSP;
              if (fr) {
                if (open) return put(`«${NBSP}`);
                if (prev === ' ') return put(`${NBSP}»`, from - 1);
                return put(prev === NBSP || prev === NNBSP ? '»' : `${NBSP}»`);
              }
              if (lang === 'es') return put(open ? '«' : '»');
              return put(open ? '“' : '”');
            }

            if (fr && cfg.frenchSpacing !== false && /[;:!?]/.test(text)) {
              const token = before.split(/\s/).pop() || '';
              if (!/[/@=\\]|https?|www/i.test(token)) {
                const sp = text === ':' ? NBSP : NNBSP;
                if (prev === ' ') return put(sp + text, from - 1);
                // tout caractère précédent (sauf espace ou autre ponctuation double : « ?! »)
                if (prev && !/[\s;:!?]/.test(prev)) return put(sp + text);
              }
              return false;
            }

            if (text === ' ' && cfg.autoFraction === true && state.schema.nodes.inlineMath) {
              
              const fm = before.match(/(?:^|[\s(])(-?)(\d{1,4})\/(\d{1,4})$/);
              if (fm) {
                const len = fm[1].length + fm[2].length + 1 + fm[3].length;
                const node = state.schema.nodes.inlineMath.create({ latex: `${fm[1]}\\frac{${fm[2]}}{${fm[3]}}` });
                view.dispatch(state.tr.replaceWith(from - len, to, [node, state.schema.text(' ')]));
                return true;
              }
            }

            // chiffres romains : Ier, Ire, IIe, XIXème
            if (fr && cfg.ordinals !== false && /^[\s.,;:!?)\]»”]$/.test(text) && state.schema.marks.superscript) {
              const rm = before.match(/(?:^|[^\p{L}\p{N}])(?=[IVX])(X{0,3}(?:IX|IV|V?I{0,3}))(er|re|ère|e|ème|ième|nd|nde)$/u);
              if (rm && (rm[1] === 'I' ? /^(er|re|ère)$/ : /^(e|ème|ième|nd|nde)$/).test(rm[2])) {
                const suffix = { ère: 're', ème: 'e', ième: 'e' }[rm[2]] || rm[2];
                const start = from - rm[1].length - rm[2].length;
                const tr = state.tr.replaceWith(start, to, [state.schema.text(rm[1]), state.schema.text(suffix, [state.schema.marks.superscript.create()]), state.schema.text(text)]);
                tr.removeStoredMark(state.schema.marks.superscript);
                view.dispatch(tr);
                return true;
              }
            }

            if (cfg.ordinals !== false && /^[\s.,;:!?)\]»”]$/.test(text) && state.schema.marks.superscript) {
              const om = before.match(/(?:^|[^\p{L}\p{N}])(\d+)(er|ers|ère|ères|ere|eres|re|res|ème|èmes|eme|emes|ieme|iemes|ième|ièmes|nde|ndes|nd|nds|e|es|è|st|rd|th)$/iu);
              if (om) {
                const num = om[1];
                const raw = om[2].toLowerCase();
                const map = { ere: 're', ère: 're', eres: 'res', ères: 'res', eme: 'e', ème: 'e', ieme: 'e', ième: 'e', emes: 'es', èmes: 'es', iemes: 'es', ièmes: 'es', è: 'e' };
                const suffix = lang === 'en' ? raw : map[raw] || raw;
                const validFr = ['er', 'ers', 're', 'res', 'e', 'es', 'nd', 'nde', 'nds', 'ndes'].includes(suffix);
                const validEn = ['st', 'nd', 'rd', 'th'].includes(suffix);
                if ((lang === 'en' ? validEn : validFr) && (lang === 'en' || !['st', 'rd', 'th'].includes(suffix))) {
                  const len = om[0].length - (om[0].length - (num.length + om[2].length));
                  const start = from - len;
                  const tr = state.tr.replaceWith(start, to, [state.schema.text(num), state.schema.text(suffix, [state.schema.marks.superscript.create()]), state.schema.text(text)]);
                  tr.removeStoredMark(state.schema.marks.superscript);
                  view.dispatch(tr);
                  return true;
                }
              }
            }

            if (text === ' ') {
              if (cfg.doubleSpace !== false && prev === ' ' && before.trim()) return true;
              const m = before.match(/([\p{L}][\p{L}’'-]*)$/u);
              if (m) {
                const w = m[1];
                const start = from - w.length;
                let nw = w;
                const dict = TYPOS[lang] || {};
                const lower = w.toLowerCase();
                if (cfg.typos !== false && dict[lower]) {
                  const rep = dict[lower];
                  nw = w[0] !== w[0].toLowerCase() ? rep[0].toUpperCase() + rep.slice(1) : rep;
                }
                if (cfg.capitalize !== false && nw.length >= 2 && /^\p{Ll}[\p{Ll}’'-]*$/u.test(nw)) {
                  const pre = before.slice(0, before.length - w.length);
                  const startOfBlock = pre.trim() === '' && !/\S/.test(pre);
                  const END = /[.!?…]["»”)]*[\s\u00A0\u202F]+$/;
                  const head = pre.replace(END, '');
                  const afterEnd = END.test(pre) && !(/\.["»”)]*[\s\u00A0\u202F]+$/.test(pre) && ABBR.test(head));
                  if (startOfBlock || afterEnd) nw = nw[0].toUpperCase() + nw.slice(1);
                }
                if (nw !== w) return put(nw + ' ', start);
              }
              return false;
            }

            if (cfg.symbols) {
              const probe = before + text;
              for (const [re, rep] of SYMBOLS) {
                const mm = probe.match(re);
                if (mm) return put(rep, from - (mm[0].length - 1));
              }
            }
            return false;
          },
        },
      }),
    ];
  },
});
