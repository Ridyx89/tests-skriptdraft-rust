import { icon } from '../toolbar.js';
// Dictée (Whisper chez Groq) et lecture à voix haute (voix du système).
import { editor, api } from './core.js';
import { h, toast } from '../modal.js';
import { t } from '../i18n.js';
import { getSettings } from '../settings.js';

const label = (button, name, text) => button.replaceChildren(icon(name), h('span', {}, t(text)));

export function setupAudio() {
  const tools = h('div', { class: 'rb-items' });
  let recorder = null;

  const read = h('button', { class: 'tb-btn big', title: t('Lit la sélection, ou tout le chapitre') }, icon('Volume2'), h('span', {}, t('Écouter')));
  read.onclick = () => {
    const voice = window.speechSynthesis;
    if (!voice) return toast(t('Lecture à voix haute indisponible'), 'error');
    if (voice.speaking) {
      voice.cancel();
      label(read, 'Volume2', 'Écouter');
      return;
    }
    const { from, to, empty } = editor.state.selection;
    const doc = editor.state.doc;
    const text = doc.textBetween(empty ? 0 : from, empty ? doc.content.size : to, '\n', ' ');
    const lang = { en: 'en-US', es: 'es-ES' }[getSettings().language] || 'fr-FR';
    // des morceaux courts : certaines voix s'arrêtent sur un très long texte
    const parts = text.match(/[^.!?\n]{1,200}[.!?\n]?/g) || [];
    parts.forEach((part, i) => {
      const u = new SpeechSynthesisUtterance(part);
      u.lang = lang;
      if (i === parts.length - 1) u.onend = () => label(read, 'Volume2', 'Écouter');
      voice.speak(u);
    });
    if (parts.length) label(read, 'Volume2', 'Arrêter');
  };
  tools.append(read);
  const place = (tries = 0) => {
    const home = document.querySelector('.rb-pane');
    if (home) home.append(h('div', { class: 'rb-group' }, tools, h('div', { class: 'rb-label' }, t('Audio'))));
    else if (tries < 50) setTimeout(() => place(tries + 1), 100);
  };
  place();

  if (!window.__TAURI__) return; // la dictée passe par Rust
  const mic = h('button', { class: 'tb-btn big' }, icon('Mic'), h('span', {}, t('Dicter')));
  const refreshKey = () => api.aiHasGroq().then((ok) => (mic.style.opacity = ok ? '' : '.4'));
  refreshKey();
  document.addEventListener('pointerover', (e) => tools.contains(e.target) && refreshKey());
  mic.onclick = async () => {
    if (recorder) return recorder.stop();
    if (!(await api.aiHasGroq())) return toast(t('La dictée demande une clé API Groq (Paramètres > IA).'), 'error');
    mic.disabled = true;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const chunks = [];
      recorder = new MediaRecorder(stream);
      recorder.ondataavailable = (e) => chunks.push(e.data);
      recorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop());
        recorder = null;
        mic.disabled = true;
        label(mic, 'Mic', 'Transcription…');
        try {
          const blob = new Blob(chunks, { type: 'audio/webm' });
          const text = await api.aiTranscribe(Array.from(new Uint8Array(await blob.arrayBuffer())), getSettings().language || 'fr');
          if (text) editor.chain().focus().insertContent({ type: 'text', text: `${text} ` }).run();
        } catch (e) {
          toast(e.message, 'error');
        }
        mic.disabled = false;
        label(mic, 'Mic', 'Dicter');
      };
      recorder.start();
      label(mic, 'Mic', 'Terminer la dictée');
    } catch (_) {
      recorder = null;
      toast(t('Micro indisponible ou refusé'), 'error');
    }
    mic.disabled = false;
  };
  tools.append(mic);
}
