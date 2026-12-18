/* Mostra os textos legais (markdown simples) numa folha. */
import {esc} from '../core/util.js';
import {getLang} from '../i18n/index.js';
import {openSheet, sheetHead} from '../core/ui.js';
import {LEGAL} from '../legal/texts.js';
import {CONFIG} from '../config/index.js';

const inline = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');

export function md(src) {
  const lines = src.split('\n'); let out = '', list = false, table = null;
  const flush = () => {if (list) {out += '</ul>'; list = false} if (table) {out += '</table>'; table = null}};
  for (const raw of lines) {
    const l = raw.trimEnd();
    if (/^\|/.test(l)) {
      if (/^\|[-| ]+\|$/.test(l)) continue;
      const cells = l.slice(1, -1).split('|').map(c => c.trim());
      if (!table) {flush(); table = true; out += '<table class="legaltbl"><tr>' + cells.map(c => `<th>${inline(c)}</th>`).join('') + '</tr>'; continue}
      out += '<tr>' + cells.map(c => `<td>${inline(c)}</td>`).join('') + '</tr>'; continue;
    }
    if (/^- /.test(l)) {if (!list) {flush(); out += '<ul>'; list = true} out += `<li>${inline(l.slice(2))}</li>`; continue}
    flush();
    if (/^# /.test(l)) out += `<h2>${inline(l.slice(2))}</h2>`;
    else if (/^## /.test(l)) out += `<h4>${inline(l.slice(3))}</h4>`;
    else if (l) out += `<p>${inline(l)}</p>`;
  }
  flush();
  return out;
}

export function legalText(kind, lang = getLang()) {
  const src = (LEGAL[lang] || LEGAL.pt)[kind] || '';
  return src.replace(/\{(\w+)\}/g, (m, k) => CONFIG.legal[k] ?? m);
}

export function showLegal(kind) {
  openSheet(sheetHead('') + `<div class="legal">${md(legalText(kind))}</div>`);
}
