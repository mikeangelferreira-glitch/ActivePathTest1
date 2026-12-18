import {describe, it, expect} from 'vitest';
import {readFileSync, readdirSync, statSync} from 'node:fs';
import {join} from 'node:path';
import pt from '../src/i18n/pt.js';
import en from '../src/i18n/en.js';

function flatten(o, p = '', out = {}) {
  for (const [k, v] of Object.entries(o)) {const kk = p ? p + '.' + k : k; if (v && typeof v === 'object' && !Array.isArray(v)) flatten(v, kk, out); else out[kk] = v}
  return out;
}
const P = flatten(pt), E = flatten(en);
const files = d => readdirSync(d).flatMap(f => {const p = join(d, f); return statSync(p).isDirectory() ? (f === 'i18n' ? [] : files(p)) : p.endsWith('.js') ? [p] : []});
const src = files('src').map(f => readFileSync(f, 'utf8')).join('\n');
const used = [...src.matchAll(/\btn?\(\s*'([^']+)'\s*[,)]/g)].map(m => m[1]);
const engineKeys = [...src.matchAll(/'((?:prog|adapt|rec)\.[a-zA-Z]+)'/g)].map(m => m[1]);
const ph = s => [...String(s).matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort().join(',');

describe('i18n', () => {
  it('PT e EN têm as mesmas chaves', () => {
    expect(Object.keys(E).filter(k => !(k in P))).toEqual([]);
    expect(Object.keys(P).filter(k => !(k in E))).toEqual([]);
  });
  it('todas as chaves usadas no código existem', () => {
    expect([...new Set([...used, ...engineKeys])].filter(k => !(k in P))).toEqual([]);
  });
  it('marcadores {x} e tamanhos de listas coincidem', () => {
    for (const k of Object.keys(P)) {
      if (Array.isArray(P[k])) expect([k, E[k].length]).toEqual([k, P[k].length]);
      else expect([k, ph(E[k])]).toEqual([k, ph(P[k])]);
    }
  });
});
