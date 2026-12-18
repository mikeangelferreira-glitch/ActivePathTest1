/* i18n mínimo: t('chave.sub', {param}) com fallback para PT e para a própria chave. */
import pt from './pt.js';
import en from './en.js';
import {CUES_EN} from './cues-en.js';

export const LANGS = {pt:'Português', en:'English'};
const DICTS = {pt, en};
let lang = 'pt';

function flatten(obj, prefix = '', out = {}) {
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? prefix + '.' + k : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) flatten(v, key, out); else out[key] = v;
  }
  return out;
}
const FLAT = {pt:flatten(pt), en:flatten(en)};

export function detectLang() {
  const n = (globalThis.navigator?.languages || [globalThis.navigator?.language || 'pt']).map(x => String(x).toLowerCase());
  for (const l of n) {if (l.startsWith('pt')) return 'pt'; if (l.startsWith('en')) return 'en'}
  return 'en';
}
export function setLang(l) {
  lang = DICTS[l] ? l : 'pt';
  if (globalThis.document) document.documentElement.lang = lang === 'pt' ? 'pt-PT' : 'en';
}
export const getLang = () => lang;
export const locale = () => (lang === 'pt' ? 'pt-PT' : 'en-GB');

export function t(key, params) {
  let s = FLAT[lang][key] ?? FLAT.pt[key];
  if (s == null) return key;
  if (Array.isArray(s)) return s;
  if (params) s = String(s).replace(/\{(\w+)\}/g, (m, p) => params[p] ?? m);
  return s;
}
/** Plural simples: usa chave.one / chave.other. */
export function tn(key, n, params = {}) {
  return t(key + (Math.abs(n) === 1 ? '.one' : '.other'), {n:nf(n, 0), ...params});
}
export const nf = (v, d = 1) => Number(v).toLocaleString(locale(), {maximumFractionDigits:d});
export const dShort = d => new Date(d).toLocaleDateString(locale(), {day:'2-digit', month:'short'});
export const dLong = d => new Date(d).toLocaleDateString(locale(), {weekday:'long', day:'numeric', month:'long'});
export const dayShort = dow => t('days.short')[dow];
export const dayLong = dow => t('days.long')[dow];
/** Legendas das animações (escritas em PT no motor). */
export const cue = s => (lang === 'en' ? (CUES_EN[s] || s) : s);
export const keys = l => Object.keys(FLAT[l]);
