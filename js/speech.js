// Hebrew text-to-speech using the device's built-in voices (modern Israeli pronunciation).
// Desktop browsers often have no Hebrew voice at all (Chrome on Windows/Linux, Firefox), so when
// nothing can play we say why and how to add one, instead of failing silently.
import { state, save } from './store.js';
import { sheet, toast } from './ui.js';

const SS = 'speechSynthesis' in window ? window.speechSynthesis : null;
const UA = navigator.userAgent;
const IOS = /iP(hone|ad|od)/.test(UA) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

const isHebrew = v => /^(he|iw)([-_]|$)/i.test(v.lang) || /hebrew|עברית/i.test(v.name);
// Neural voices (Edge's "Online (Natural)", Apple "Enhanced/Premium") sound far better; on-device next.
const score = v => (/natural|neural|online|premium|enhanced/i.test(v.name) ? 2 : 0) + (v.localService ? 1 : 0);

let loaded = false;   // the browser has reported its voice list at least once
let current = null;   // keep a reference: Chrome drops the events of a garbage-collected utterance
let helped = false;   // help sheet shown this session

/** Hebrew voices on this device, best first. */
export function hebrewVoices() {
  if (!SS) return [];
  const vs = SS.getVoices();
  if (vs.length) loaded = true;
  return vs.filter(isHebrew).sort((a, b) => score(b) - score(a));
}
const pickVoice = () => { const hv = hebrewVoices(); return hv.find(v => v.name === state.settings.voice) || hv[0] || null; };

const listeners = new Set();
/** Call fn whenever the browser's voice list changes (it loads asynchronously on desktop). */
export function onVoicesChanged(fn) { listeners.add(fn); return () => listeners.delete(fn); }
let gaveUp = false;   // waited and the list never loaded (Chrome/Firefox on Linux have no voices)
if (SS) {
  hebrewVoices();
  SS.addEventListener?.('voiceschanged', () => { hebrewVoices(); listeners.forEach(fn => fn()); });
  setTimeout(() => { if (!loaded) { gaveUp = true; listeners.forEach(fn => fn()); } }, 2500);
}

export const canSpeak = () => state.settings.audio && !!SS;

export function setVoice(name) { state.settings.voice = name; save(); }

/**
 * Speak Hebrew text. Returns false if it can't. Unless quiet, a failure tells the user why
 * (the first time with a help sheet, then with a short toast).
 */
export function speak(text, { quiet = false } = {}) {
  if (!SS) { if (!quiet) noVoice('unsupported'); return false; }
  const voice = pickVoice();
  // The list has loaded and has no Hebrew voice: the browser would read the word with an English
  // voice (or say nothing), so explain instead.
  if (loaded && !voice) { if (!quiet) noVoice(); return false; }
  // Safari can drop an utterance queued straight after cancel(), so only cancel when something is playing.
  if (SS.speaking || SS.pending) SS.cancel();
  if (SS.paused) SS.resume();   // Chrome can get stuck in the paused state
  say(text, voice, quiet, false);
  return true;
}

function say(text, voice, quiet, retried) {
  // Remove maqaf and our markers; keep niqqud — TTS engines use it when present.
  const u = new SpeechSynthesisUtterance(String(text).replace(/[{}]/g, '').replace(/־/g, ' '));
  u.lang = voice?.lang || 'he-IL';
  if (voice) u.voice = voice;
  u.rate = 0.8;
  let started = false;
  u.onstart = () => { started = true; };
  u.onerror = e => {
    if (current !== u || e.error === 'interrupted' || e.error === 'canceled') return;
    // Online voices (Edge) fail without a connection: fall back to an on-device Hebrew voice if there is one.
    const local = !retried && voice && !voice.localService && hebrewVoices().find(v => v.localService);
    if (local) return say(text, local, quiet, true);
    if (!quiet) noVoice(e.error === 'network' || e.error === 'synthesis-unavailable' ? 'network' : '');
  };
  current = u;
  SS.speak(u);
  // No voice list yet. iOS reports an empty list until the first utterance but still plays with
  // lang="he-IL"; Chrome/Firefox on Linux never load one and play nothing. Only complain if nothing started.
  if (!voice && !quiet) setTimeout(() => {
    if (current === u && !started && !SS.speaking) { SS.cancel(); hebrewVoices(); noVoice(); }
  }, 2500);
}

function noVoice(reason = '') {
  if (helped) {
    toast(reason === 'network' ? 'The Hebrew voice needs an internet connection.' : 'No Hebrew voice on this device — see Progress → Settings → Pronunciation audio.', 3500);
    return;
  }
  helped = true;
  showVoiceHelp(reason);
}

/** Where are we? Used to give the right steps. */
function platform() {
  const os = IOS ? 'ios' : /Android/.test(UA) ? 'android' : /CrOS/.test(UA) ? 'chromeos'
    : /Windows/.test(UA) ? 'windows' : /Mac/.test(UA) ? 'mac' : /Linux/.test(UA) ? 'linux' : 'other';
  const browser = /Edg\//.test(UA) ? 'edge' : /Firefox\//.test(UA) ? 'firefox' : /Chrome\//.test(UA) ? 'chrome' : /Safari\//.test(UA) ? 'safari' : 'other';
  return { os, browser };
}

/** Steps for adding a Hebrew voice on this device, as HTML. */
export function voiceHelpHTML(reason = '') {
  const { os, browser } = platform();
  const edge = browser === 'edge';
  const tryEdge = '<li><b>Quickest:</b> open this page in <b>Microsoft Edge</b>. It comes with free, natural-sounding Hebrew voices (Hila and Avri) that need an internet connection.</li>';
  const restart = 'then close every window of your browser and open it again.';
  if (reason === 'unsupported') return '<p>This browser can’t speak text aloud. Try a current version of Edge, Chrome, Safari or Firefox.</p>';
  if (reason === 'network') return '<p>The Hebrew voice in use is an online voice and couldn’t be reached. Check your internet connection and try again.</p>' +
    (os === 'windows' ? `<p>To have a voice that works offline too, add Hebrew in Windows: <b>Settings → Time &amp; language → Speech → Add voices → Hebrew (Israel)</b>, ${restart}</p>` : '');
  const steps = {
    windows: `${edge ? '' : tryEdge}<li>${edge ? '' : '<b>Or</b> '}add a Hebrew voice to Windows: <b>Settings → Time &amp; language → Speech → Add voices</b> (under “Manage voices”), choose <b>Hebrew (Israel)</b>, ${restart}</li>`,
    mac: `<li>Open <b>System Settings → Accessibility → Spoken Content</b>, click <b>System voice → Manage Voices…</b>, tick <b>Hebrew → Carmit</b> and wait for the download; ${restart}</li>${edge ? '' : '<li><b>Or</b> use <b>Microsoft Edge</b>, which includes online Hebrew voices.</li>'}`,
    linux: `${edge ? '<li>Edge’s Hebrew voices are online voices: check that you are connected to the internet.</li>' : '<li>Chrome and Firefox on Linux don’t come with a Hebrew voice. <b>Microsoft Edge</b> for Linux includes online Hebrew voices.</li>'}<li><b>Or</b> install <code>speech-dispatcher</code> and <code>espeak-ng</code> from your package manager (it sounds robotic), ${restart}</li>`,
    chromeos: '<li>Open <b>Settings → Accessibility → Text-to-Speech</b> and look for a Hebrew voice to install. If there isn’t one, use the app on a phone or a Windows or Mac computer.</li>',
    android: '<li>Open <b>Settings → System → Languages &amp; input → Text-to-speech output</b>, tap the gear next to <b>Speech Services by Google</b>, choose <b>Install voice data → Hebrew</b>.</li>',
    ios: '<li>The Hebrew voice is built in. Turn off silent mode (the switch on the side) and turn the volume up.</li><li>If it’s still silent: <b>Settings → Accessibility → Spoken Content → Voices → Hebrew</b>, and download Carmit.</li>',
    other: '<li>Add a Hebrew voice in your system’s text-to-speech settings, then restart the browser.</li>',
  };
  return `<p>Pronunciation uses a Hebrew voice that your ${os === 'ios' || os === 'android' ? 'phone' : 'computer'} provides, and this browser can’t find one.</p>
    <ol class="voice-steps">${steps[os]}</ol>
    <p class="muted small">Afterwards, use <b>Test</b> in Progress → Settings → Pronunciation audio.</p>`;
}

export function showVoiceHelp(reason = '') {
  sheet(`<h2>${reason === 'network' ? 'Hebrew voice is offline' : reason === 'unsupported' ? 'No speech in this browser' : 'Add a Hebrew voice'}</h2>${voiceHelpHTML(reason)}
    <div class="row" style="margin-top:14px"><button class="btn primary grow" id="vh-ok">OK</button></div>`, (el, close) => {
    el.querySelector('#vh-ok').onclick = close;
  });
}

/** Short description of the voice in use, for Settings. */
export function voiceStatus() {
  if (!SS) return { voices: [], text: 'This browser can’t speak text aloud.' };
  const voices = hebrewVoices();
  if (voices.length) return { voices, current: pickVoice(), text: '' };
  if (!loaded && IOS) return { voices, text: 'Uses your device’s Hebrew voice (modern pronunciation).' };
  return { voices, text: loaded || gaveUp ? 'No Hebrew voice found on this device.' : 'Looking for a Hebrew voice…' };
}
/** Plain-text voice name without vendor and language, e.g. "Hila Online (Natural) (online)" → "Hila (online)". */
export const voiceLabel = v => v.name.replace(/^(Microsoft|Google|Apple)\s+/, '').replace(/\s*-\s*Hebrew.*$/i, '').replace(/\s+Online \(Natural\)/i, '').trim() + (v.localService ? '' : ' (online)');
