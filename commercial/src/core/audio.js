/* Som, voz, vibração e ecrã sempre ligado durante o treino. */
import {state} from './store.js';
import {getLang} from '../i18n/index.js';

let AC;
export function beep(f = 880, d = .12, v = .18) {
  if (!state.prefs.beep) return;
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    const o = AC.createOscillator(), g = AC.createGain();
    o.frequency.value = f; o.type = 'sine';
    g.gain.setValueAtTime(v, AC.currentTime); g.gain.exponentialRampToValueAtTime(.001, AC.currentTime + d);
    o.connect(g).connect(AC.destination); o.start(); o.stop(AC.currentTime + d);
  } catch {}
}
export function speak(text) {
  if (!state.prefs.voice || !('speechSynthesis' in window)) return;
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = getLang() === 'pt' ? 'pt-PT' : 'en-GB'; u.rate = 1.02;
    speechSynthesis.speak(u);
  } catch {}
}
export const vibe = p => {if (state.prefs.vibe) navigator.vibrate?.(p)};

let wl = null;
export let wantWake = false;
export async function wakeOn() {
  wantWake = true;
  try {if ('wakeLock' in navigator && !wl) {wl = await navigator.wakeLock.request('screen'); wl.addEventListener('release', () => {wl = null})}} catch {}
}
export function wakeOff() {wantWake = false; try {wl && wl.release()} catch {} wl = null}
export const wakeHeld = () => !!wl;
