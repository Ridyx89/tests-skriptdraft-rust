// Dictée (Whisper chez Groq) et lecture à voix haute (voix du système).
import { editor, api } from './core.js';
import { h, toast } from '../modal.js';
import { t } from '../i18n.js';
import { getSettings } from '../settings.js';

export function setupAudio(statusbar) {
  let recorder = null;

  const read = h('button', { class: 'side-btn', style: 'width:auto', title: t('Lit la sélection, ou tout le chapitre') }, t('Écouter'));
  read.onclick = () => {
    const voice = window.speechSynthesis;
    if (!voice) return toast(t('Lecture à voix haute indisponible'), 'error');
    if (voice.speaking) {
      voice.cancel();
      read.textContent = t('Écouter');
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
      if (i === parts.length - 1) u.onend = () => (read.textContent = t('Écouter'));
      voice.speak(u);
    });
    if (parts.length) read.textContent = t('Arrêter');
  };
  statusbar.append(read);

  if (!window.__TAURI__) return; // la dictée passe par Rust
  const mic = h('button', { class: 'side-btn', style: 'width:auto' }, t('Dicter'));
  mic.onclick = async () => {
    if (recorder) return recorder.stop();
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
        mic.textContent = t('Transcription…');
        try {
          const blob = new Blob(chunks, { type: 'audio/webm' });
          const text = await api.aiTranscribe(Array.from(new Uint8Array(await blob.arrayBuffer())), getSettings().language || 'fr');
          if (text) editor.chain().focus().insertContent({ type: 'text', text: `${text} ` }).run();
        } catch (e) {
          toast(e.message, 'error');
        }
        mic.disabled = false;
        mic.textContent = t('Dicter');
      };
      recorder.start();
      mic.textContent = t('Terminer la dictée');
    } catch (_) {
      recorder = null;
      toast(t('Micro indisponible ou refusé'), 'error');
    }
    mic.disabled = false;
  };
  statusbar.append(mic);
}
