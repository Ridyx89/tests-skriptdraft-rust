import { h, toast } from './modal.js';
import { icon } from './toolbar.js';
import { markdownToHtml, renderMarkdownSafe } from './io.js';
import { toolSpecs, runTool, isModifying } from './aitools.js';
import { getSettings, updateSettings } from './settings.js';
import { closeHistory } from '@tiptap/pm/history';

const systemPrompt = (lang, st) => `Tu es l'assistant de Skript, un cahier numérique pour élèves et étudiants.
${lang === 'en' ? 'Answer in English' : lang === 'es' ? 'Responde en español' : 'Réponds en français'}, de façon claire et fiable. Écris en Markdown (titres #, listes, **gras**, *italique*, tableaux, \`code\`).
Les formules de maths s'écrivent en LaTeX entre $...$ (dans une ligne) ou $$...$$ (centrées).
Ne mets pas d'introduction ni de conclusion inutiles : va droit au but. Si tu n'es pas sûr, dis-le.
Tu disposes d'outils pour lire le cours ouvert (read_document, read_selection)${st.canEdit ? ', le modifier (insert_content, replace_block, find_replace, format_selection…)' : ' (la modification est désactivée par l\'utilisateur)'}${st.canAct ? ' et agir sur l\'application (ouvrir ou créer un chapitre, changer la page ou le thème, exporter).' : '.'}
Avant de modifier un cours existant, lis-le d'abord. Utilise les outils seulement quand l'utilisateur demande une action sur sa page ou son appli ; pour une simple question, réponds directement. Après une action, dis en une phrase ce que tu as fait.`;

const ACTIONS = [
  ['correct', 'Corriger', 'Corrige l\'orthographe, la grammaire et la ponctuation du texte suivant sans changer le sens ni le style. Renvoie uniquement le texte corrigé.'],
  ['rephrase', 'Reformuler', 'Reformule le texte suivant pour qu\'il soit plus clair, en gardant tout le sens.'],
  ['simplify', 'Simplifier', 'Réécris le texte suivant avec des mots simples, comme pour un élève qui découvre le sujet.'],
  ['summary', 'Résumer', 'Résume le texte suivant en points clés (liste à puces courte).'],
  ['sheet', 'Fiche de révision', 'À partir du cours suivant, crée une fiche de révision : titres, définitions, formules, et un encadré « À retenir ».'],
  ['qcm', 'QCM', 'Crée 5 questions de QCM sur le cours suivant. Chaque question a 4 propositions (a, b, c, d). Donne les bonnes réponses à la fin avec une courte explication.'],
  ['explain', 'Expliquer', 'Explique le passage suivant simplement, avec un exemple concret.'],
  ['continue', 'Continuer', 'Continue le texte suivant de façon cohérente (quelques paragraphes).'],
  ['outline', 'Plan', 'Propose un plan détaillé (titres et sous-titres) pour ce sujet ou à partir de ce texte.'],
];
const LANGS = ['anglais', 'espagnol', 'allemand', 'italien', 'arabe', 'portugais', 'chinois', 'latin'];

export function createAiPanel({ getEditor, host }) {
  let history = [];
  let busy = false;
  let closeTimer = null;
  let range = null;
  let online = navigator.onLine;
  const log = h('div', { class: 'ai-log' });
  const input = h('textarea', { class: 'input ai-input', rows: '1', placeholder: 'Pose une question ou donne une consigne… (Entrée pour envoyer, Maj+Entrée : nouvelle ligne)' });
  const scopeLab = h('div', { class: 'ai-scope' });
  const modelSel = h('select', { class: 'tb-select' });
  const langSel = h('select', { class: 'tb-select', title: 'Langue de traduction' }, ...LANGS.map((l) => h('option', { value: l }, `→ ${l}`)));
  const offlineBar = h('div', { class: 'ai-offline hidden' }, icon('WifiOff'), 'Pas de connexion internet');
  const keyWarn = h('div', { class: 'ai-key hidden' }, 'Aucune clé API. ', h('button', { class: 'link-btn', onclick: () => el.dispatchEvent(new CustomEvent('open-settings', { detail: 'ia' })) }, 'Ajouter ma clé Groq gratuite'));

  const fit = () => {
    input.style.height = 'auto';
    const cs = getComputedStyle(input);
    const line = parseFloat(cs.lineHeight) || 20;
    const pad = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom) + parseFloat(cs.borderTopWidth) + parseFloat(cs.borderBottomWidth);
    const max = line * 6 + pad;
    input.style.height = `${Math.min(input.scrollHeight, max)}px`;
    input.style.overflowY = input.scrollHeight > max ? 'auto' : 'hidden';
  };
  input.addEventListener('input', fit);

  const scope = () => {
    const ed = getEditor();
    const { from, to, empty } = ed.state.selection;
    if (!empty) return { text: ed.state.doc.textBetween(from, to, '\n', ' '), label: 'la sélection', from, to };
    return { text: ed.state.doc.textBetween(0, ed.state.doc.content.size, '\n', ' '), label: 'tout le cours', from: null, to: null };
  };
  const refreshScope = () => {
    try {
      const s = scope();
      scopeLab.textContent = `Portée : ${s.label} (${s.text.length.toLocaleString(({ en: 'en-US', es: 'es-ES' })[getSettings().language] || 'fr-FR')} caractères)`;
    } catch (_) {}
  };

  function bubble(role, content) {
    const b = h('div', { class: `ai-msg ${role}` });
    const txt = h('div', { class: 'ai-text' });
    if (role === 'assistant') txt.innerHTML = renderMarkdownSafe(content);
    else txt.textContent = content;
    b.append(txt);
    if (role === 'assistant' || role === 'user') {
      const bar = h('div', { class: 'ai-actions' });
      const copy = () => Promise.resolve().then(() => navigator.clipboard.writeText(content)).then(
        () => toast('Copié ✓'),
        (error) => toast(`Copie impossible : ${error.message || error}`, 'error')
      );
      const mk = (label, fn, title) => h('button', { class: 'top-btn sm', type: 'button', title, onclick: fn }, label);
      if (role === 'assistant') {
        bar.append(
          mk('Insérer', () => insert(content, false)),
          mk('Remplacer la sélection', () => insert(content, true))
        );
      }
      bar.append(mk(icon('Copy'), copy, 'Copier le message'));
      b.append(bar);
    }
    log.append(b);
    log.scrollTop = log.scrollHeight;
    return txt;
  }
  const note = (text, ico = 'Wrench') => {
    const n = h('div', { class: 'ai-tool' }, icon(ico), h('span', {}, text));
    log.append(n);
    log.scrollTop = log.scrollHeight;
  };

  function insert(md, replace) {
    const ed = getEditor();
    const html = markdownToHtml(md);
    const max = ed.state.doc.content.size;
    ed.view.dispatch(closeHistory(ed.state.tr));
    if (replace && range && range.from != null) ed.chain().focus().insertContentAt({ from: Math.min(range.from, max), to: Math.min(range.to, max) }, html).run();
    else ed.chain().focus().insertContentAt(Math.min(ed.state.selection.to, max), html).run();
    ed.view.dispatch(closeHistory(ed.state.tr));
  }

  const TOOL_LABEL = {
    read_document: 'Lecture du cours', read_selection: 'Lecture de la sélection', insert_content: 'Contenu inséré', replace_selection: 'Sélection remplacée', replace_block: 'Bloc modifié',
    delete_block: 'Bloc supprimé', replace_document: 'Cours réécrit', find_replace: 'Remplacement dans le cours', format_selection: 'Mise en forme', set_page_settings: 'Page modifiée',
    list_library: 'Lecture du classeur', open_chapter: 'Chapitre ouvert', create_chapter: 'Chapitre créé', create_folder: 'Matière créée', set_theme: 'Thème changé', export_document: 'Export lancé',
  };

  async function ask(userText, withContext) {
    if (busy) return;
    if (!navigator.onLine) return toast('Pas de connexion internet', 'error');
    const s = getSettings();
    if (!(await window.seyes.aiHasKey())) {
      keyWarn.classList.remove('hidden');
      return toast('Ajoute d\'abord ta clé API Groq (Paramètres > IA)', 'error');
    }
    const ed = getEditor();
    const sc = scope();
    range = { from: sc.from, to: sc.to };
    ed.view.dispatch(closeHistory(ed.state.tr));
    let outgoing = userText;
    if (withContext) outgoing = `${userText}\n\n---\n${sc.text.slice(0, 24000)}`;
    else if (sc.from != null && sc.text.trim()) outgoing = `${userText}\n\n(Texte actuellement sélectionné :\n${sc.text.slice(0, 4000)})`;
    bubble('user', userText);
    const wait = bubble('assistant pending', 'Réflexion en cours…');
    busy = true;
    el.classList.add('busy');
    const before = JSON.stringify(ed.getJSON());
    let edits = 0;
    const tools = withContext ? [] : toolSpecs(s);
    const ctx = { editor: ed, host };
    const base = [{ role: 'system', content: systemPrompt(s.language, s.ai) + (s.ai.systemPrompt ? `\n${s.ai.systemPrompt}` : '') }, ...history.slice(-8)];
    const msgs = [...base, { role: 'user', content: outgoing }];
    try {
      let text = '';
      let useTools = tools.length > 0;
      for (let round = 0; round < 7; round++) {
        let res;
        try {
          res = await window.seyes.aiChat({ model: s.ai.model, temperature: s.ai.temperature, messages: msgs, tools: useTools ? tools : undefined });
        } catch (e) {
          if (useTools && /tool|function|400/i.test(String(e.message))) {
            useTools = false;
            continue;
          }
          throw e;
        }
        if (!res.toolCalls || !res.toolCalls.length) {
          text = res.text;
          break;
        }
        msgs.push({ role: 'assistant', content: res.text || null, tool_calls: res.toolCalls });
        for (const call of res.toolCalls) {
          let args = {};
          try {
            args = JSON.parse(call.function.arguments || '{}');
          } catch (_) {}
          const name = call.function.name;
          if (isModifying(name)) ed.view.dispatch(closeHistory(ed.state.tr));
          const out = await runTool(name, args, ctx);
          if (isModifying(name)) ed.view.dispatch(closeHistory(ed.state.tr));
          if (isModifying(name) && !/^Erreur/.test(out)) edits++;
          if (!/^Erreur/.test(out)) note(TOOL_LABEL[name] || name);
          else note(out, 'AlertTriangle');
          msgs.push({ role: 'tool', tool_call_id: call.id, content: String(out).slice(0, 24000) });
        }
        if (round === 6) text = 'J\'ai effectué les actions demandées.';
      }
      history.push({ role: 'user', content: userText }, { role: 'assistant', content: text });
      history = history.slice(-10);
      wait.closest('.ai-msg').remove();
      if (text) bubble('assistant', text);
      if (edits && JSON.stringify(ed.getJSON()) !== before) {
        const undo = h('button', { class: 'top-btn sm', type: 'button' }, icon('Undo2'), 'Annuler les modifications de l\'IA');
        undo.onclick = () => {
          ed.chain().focus().setContent(JSON.parse(before)).run();
          undo.remove();
        };
        log.append(h('div', { class: 'ai-undo' }, undo));
        log.scrollTop = log.scrollHeight;
      }
    } catch (e) {
      wait.closest('.ai-msg').remove();
      bubble('error', String(e.message || e).replace(/^Error invoking remote method '[^']+': (Error: )?/, ''));
    } finally {
      busy = false;
      el.classList.remove('busy');
      refreshScope();
    }
  }

  const chips = h(
    'div',
    { class: 'ai-chips' },
    ...ACTIONS.map(([id, label, prompt]) => h('button', { class: 'chip', type: 'button', onclick: () => ask(prompt, true) }, label)),
    h('button', { class: 'chip', type: 'button', title: 'Repère les notions clés du chapitre et les transforme en zones masquables', onclick: () => window.dispatchEvent(new Event('seyes:ai-clozes')) }, 'Créer des caches de révision'),
    h('div', { class: 'chip-group' }, h('button', { class: 'chip', type: 'button', onclick: () => ask(`Traduis le texte suivant en ${langSel.value}. Renvoie uniquement la traduction.`, true) }, 'Traduire'), langSel)
  );

  const send = () => {
    const t = input.value.trim();
    if (!t) return;
    input.value = '';
    fit();
    ask(t, false);
  };
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  });
  modelSel.addEventListener('change', () => updateSettings({ ai: { model: modelSel.value } }));

  async function loadModels() {
    const cur = getSettings().ai.model;
    modelSel.replaceChildren(h('option', { value: cur }, cur));
    try {
      if (!(await window.seyes.aiHasKey())) return keyWarn.classList.remove('hidden');
      keyWarn.classList.add('hidden');
      const list = await window.seyes.aiModels();
      if (list && list.length) {
        const ids = list.includes(cur) ? list : [cur, ...list];
        modelSel.replaceChildren(...ids.map((m) => h('option', { value: m }, m)));
        modelSel.value = cur;
      }
    } catch (_) {}
  }

  const el = h(
    'aside',
    { class: 'ai-panel' },
    h('div', { class: 'ai-head' }, icon('Sparkles'), h('strong', {}, 'Assistant IA'), h('div', { class: 'spacer' }), modelSel, h('button', { class: 'icon-btn', title: 'Nouvelle discussion', onclick: () => ((history = []), log.replaceChildren()) }, icon('RotateCcw')), h('button', { class: 'icon-btn', title: 'Fermer', onclick: () => api.close() }, icon('X'))),
    offlineBar,
    keyWarn,
    chips,
    scopeLab,
    log,
    h('div', { class: 'ai-compose' }, input, h('button', { class: 'top-btn primary', type: 'button', onclick: send }, icon('Send'), 'Envoyer')),
    h('div', { class: 'ai-foot' }, 'Les réponses de l\'IA peuvent contenir des erreurs : relis toujours avant d\'apprendre.')
  );
  const api = {
    el,
    open() {
      clearTimeout(closeTimer);
      window.dispatchEvent(new Event('spellcheck:close'));
      el.classList.remove('closing');
      el.classList.add('show');
      document.getElementById('app').classList.remove('ai-closing');
      document.getElementById('app').classList.add('ai-open');
      loadModels();
      refreshScope();
      input.focus();
      fit();
    },
    close(immediate = false) {
      const app = document.getElementById('app');
      if (!el.classList.contains('show') && !el.classList.contains('closing')) return;
      clearTimeout(closeTimer);
      if (!el.classList.contains('show')) {
        el.classList.remove('closing');
        app.classList.remove('ai-open', 'ai-closing');
        return;
      }
      el.classList.remove('show');
      el.classList.add('closing');
      app.classList.add('ai-closing');
      const finish = () => {
        el.classList.remove('closing');
        app.classList.remove('ai-open', 'ai-closing');
      };
      if (immediate || document.documentElement.dataset.anim === 'off') finish();
      else closeTimer = setTimeout(finish, 220);
    },
    toggle() {
      el.classList.contains('show') ? api.close() : api.open();
    },
    refreshScope,
    loadModels,
    quick(id) {
      const a = ACTIONS.find((x) => x[0] === id);
      if (!a) return;
      api.open();
      ask(id === 'translate' ? `Traduis le texte suivant en ${langSel.value}. Renvoie uniquement la traduction.` : a[2], true);
    },
    setOnline(on) {
      online = !!on;
      offlineBar.classList.toggle('hidden', online);
      el.classList.toggle('offline', !online);
      input.disabled = !online;
      if (!online) api.close();
    },
  };
  api.setOnline(online);
  return api;
}
