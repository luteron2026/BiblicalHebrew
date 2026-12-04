// Hebrew text-to-speech using the device's built-in voices (modern Israeli pronunciation).
import { state } from './store.js';

let voice = null;
function findVoice() {
  if (!('speechSynthesis' in window)) return null;
  const vs = speechSynthesis.getVoices();
  voice = vs.find(v => /^he|^iw/i.test(v.lang)) || null;
  return voice;
}
if ('speechSynthesis' in window) {
  findVoice();
  speechSynthesis.addEventListener?.('voiceschanged', findVoice);
}

export const canSpeak = () => state.settings.audio && 'speechSynthesis' in window;

export function speak(text) {
  if (!('speechSynthesis' in window)) return false;
  // Safari can drop an utterance queued straight after cancel(), so only cancel when something is playing.
  if (speechSynthesis.speaking || speechSynthesis.pending) speechSynthesis.cancel();
  // Remove maqaf and our markers; keep niqqud — TTS engines use it when present.
  const u = new SpeechSynthesisUtterance(text.replace(/[{}]/g, '').replace(/־/g, ' '));
  u.lang = 'he-IL';
  if (voice || findVoice()) u.voice = voice;
  u.rate = 0.8;
  speechSynthesis.speak(u);
  // iOS often reports an empty voice list until after the first utterance; lang="he-IL" still picks
  // the built-in Hebrew voice. Only report "no voice" when the list has loaded and has no Hebrew in it.
  return !!voice || speechSynthesis.getVoices().length === 0;
}
