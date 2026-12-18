/* Componentes de interface: ações delegadas, avisos, folhas, confirmações, tema, anéis,
   animações dos exercícios e gráficos em canvas. */
import {$, esc, ic} from './util.js';
import {t, nf, cue} from '../i18n/index.js';
import {state} from './store.js';
import {Player} from '../rig/player.js';
import {RIG} from '../rig/rig.js';
import '../rig/anims-base.js';
import '../rig/anims-extra.js';

/* ---------- ações (sem handlers inline: compatível com CSP estrita) ---------- */
const H = {};
export const act = (name, fn) => {H[name] = fn};
export const acts = obj => Object.entries(obj).forEach(([k, v]) => act(k, v));
export function initActions() {
  document.addEventListener('click', e => {
    const el = e.target.closest('[data-act]');
    if (!el || el.disabled) return;
    const fn = H[el.dataset.act];
    if (fn) fn(el.dataset.arg, el, e);
  });
  document.addEventListener('change', e => {const el = e.target.closest('[data-change]'); if (el) H[el.dataset.change]?.(el.type === 'checkbox' ? el.checked : el.value, el, e)});
  document.addEventListener('input', e => {const el = e.target.closest('[data-input]'); if (el) H[el.dataset.input]?.(el.value, el, e)});
  document.addEventListener('keydown', e => {if (e.key === 'Escape' && $('#sheet').classList.contains('on')) closeSheet()});
  act('closeSheet', () => closeSheet());
}

/* ---------- aviso, folha inferior, confirmação ---------- */
let toastT;
export function toast(m) {
  const el = $('#toast'); el.textContent = m; el.classList.add('on');
  clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('on'), 2800);
}
let sheetClose = null;
export function openSheet(html, {onClose} = {}) {
  $('#sheetIn').innerHTML = '<div class="grab"></div>' + html;
  $('#sheet').classList.add('on'); document.body.style.overflow = 'hidden';
  sheetClose = onClose || null;
  mountThumbs($('#sheetIn'));
  const f = $('#sheetIn').querySelector('[autofocus]'); if (f) setTimeout(() => f.focus(), 60);
}
export function closeSheet() {
  $('#sheet').classList.remove('on'); $('#sheetIn').innerHTML = ''; document.body.style.overflow = '';
  const f = sheetClose; sheetClose = null; f && f();
}
export const sheetHead = (title, sub = '') => `<div class="shtop"><div>${sub ? `<div class="muted small">${sub}</div>` : ''}<h3 style="margin:2px 0 0">${title}</h3></div><button class="iconbtn" data-act="closeSheet" aria-label="${esc(t('common.close'))}">${ic('x')}</button></div>`;
export function ask(title, msg, ok = t('common.confirm'), danger = false) {
  return new Promise(res => {
    act('__ask', v => {sheetClose = null; closeSheet(); res(v === '1')});
    openSheet(`<h3 style="margin:4px 0 8px">${esc(title)}</h3><p class="muted" style="margin:0 0 16px">${esc(msg)}</p><div class="row"><button class="btn ghost grow" data-act="__ask" data-arg="0">${esc(t('common.cancel'))}</button><button class="btn grow ${danger ? 'danger' : ''}" data-act="__ask" data-arg="1">${esc(ok)}</button></div>`, {onClose:() => res(false)});
  });
}

/* ---------- tema ---------- */
export function applyTheme() {
  const th = state.prefs.theme, dark = th === 'dark' || (th === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.querySelector('meta[name=theme-color]').content = dark ? '#09131b' : '#12344d';
}

/* ---------- anéis de contagem ---------- */
export function ringSVG(id, size = 220, stroke = 12) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r;
  return `<svg viewBox="0 0 ${size} ${size}"><circle class="bgc" cx="${size / 2}" cy="${size / 2}" r="${r}" stroke-width="${stroke}"/><circle id="${id}" class="fgc" cx="${size / 2}" cy="${size / 2}" r="${r}" stroke-width="${stroke}" stroke-dasharray="${c}" stroke-dashoffset="0" data-c="${c}"/></svg>`;
}
export function setRing(id, frac, color) {
  const el = document.getElementById(id); if (!el) return;
  el.style.strokeDashoffset = (+el.dataset.c * (1 - Math.max(0, Math.min(1, frac)))).toFixed(1);
  if (color) el.style.stroke = color;
}

/* ---------- animações dos exercícios ---------- */
const PAT_ICON = {squat:'body', lunge:'body', hinge:'body', glute:'body', hamcurl:'body', hpush:'db', vpush:'db', hpull:'db', vpull:'db', delts:'db', reardelt:'db', biceps:'db', triceps:'db', core:'flame', calf:'body', backext:'body'};
export const hasAnim = key => !!(key && RIG.D[key]);
export function thumb(anim, pat) {
  return hasAnim(anim) ? `<div class="thumb" data-anim="${anim}"></div>` : `<div class="thumb noanim">${ic(PAT_ICON[pat] || 'db', 'l')}</div>`;
}
export function mountThumbs(root = document) {
  root.querySelectorAll('.thumb[data-anim]:not([data-m])').forEach(el => {el.dataset.m = 1; Player.create(el, el.dataset.anim, {pad:8, label:t('anim.label')})});
}
/** Palco grande com controlos (músculos, velocidade, pausa). */
export function stage(key, opt = {}) {
  if (!hasAnim(key)) return {html:opt.fallback || '', mount() {}};
  const id = 'st' + Math.random().toString(36).slice(2, 8);
  return {id, html:`<div class="stagebox" id="${id}">${opt.badge ? `<span class="badge3d">${esc(opt.badge)}</span>` : ''}<div class="ctr"><button type="button" data-a="mus" title="${esc(t('anim.muscles'))}" aria-label="${esc(t('anim.muscles'))}">${ic('heart', 's')}</button><button type="button" data-a="spd" title="${esc(t('anim.speed'))}" aria-label="${esc(t('anim.speed'))}">1×</button><button type="button" data-a="pp" title="${esc(t('anim.pause'))}" aria-label="${esc(t('anim.pause'))}">${ic('pause', 's')}</button></div><div class="phasebar"><span class="dot"></span><span class="lbl grow">${esc(t('anim.loading'))}</span><span class="prog"></span></div></div>`,
    mount() {
      const host = document.getElementById(id); if (!host) return;
      const lbl = host.querySelector('.lbl'), prog = host.querySelector('.prog');
      const pl = Player.create(host, key, {onLabel:s => {lbl.textContent = cue(s)}, muscles:false, label:t('anim.label')});
      host.insertBefore(host.querySelector('svg.fig'), host.firstChild);
      pl.onProgress = f => {prog.style.width = (f * 100).toFixed(1) + '%'};
      host.querySelector('[data-a=pp]').onclick = e => {const r = Player.toggle(pl); e.currentTarget.innerHTML = ic(r ? 'pause' : 'play', 's')};
      const sp = [1, 1.6, 2.4]; let si = 0;
      host.querySelector('[data-a=spd]').onclick = e => {si = (si + 1) % 3; Player.speed(pl, sp[si]); e.currentTarget.textContent = ['1×', '½×', '⅓×'][si]};
      host.querySelector('[data-a=mus]').onclick = e => {const on = !e.currentTarget.classList.contains('on'); e.currentTarget.classList.toggle('on', on); Player.muscles(pl, on)};
      host.querySelector('svg.fig').onclick = () => host.querySelector('[data-a=pp]').click();
      return pl;
    }};
}

/* ---------- gráficos ---------- */
const cssv = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
function prepCanvas(c) {
  if (!c) return null;
  const dpr = devicePixelRatio || 1, w = c.clientWidth, h = c.clientHeight;
  c.width = w * dpr; c.height = h * dpr;
  const x = c.getContext('2d'); x.scale(dpr, dpr); x.clearRect(0, 0, w, h); x.font = '600 11px system-ui,sans-serif';
  return {x, w, h};
}
function emptyChart(g, txt) {g.x.fillStyle = cssv('--muted'); g.x.textAlign = 'center'; g.x.font = '600 13px system-ui,sans-serif'; g.x.fillText(txt || t('charts.empty'), g.w / 2, g.h / 2)}
function niceRange(min, max) {if (min === max) {min -= 1; max += 1} const pad = (max - min) * .15; return [Math.max(0, min - pad), max + pad]}
export function roundRect(x, a, b, w, h, r) {x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath()}
export function drawLine(c, data, colorVar, unit = '') {
  const g = prepCanvas(c); if (!g) return;
  if (!data.length) {emptyChart(g); return}
  const {x, w, h} = g, col = cssv(colorVar) || '#159a6d', P = {l:36, r:14, t:16, b:26};
  const ys = data.map(d => d.y), [lo, hi] = niceRange(Math.min(...ys), Math.max(...ys));
  const X = i => P.l + (data.length === 1 ? (w - P.l - P.r) / 2 : i * (w - P.l - P.r) / (data.length - 1)), Y = v => P.t + (hi - v) / (hi - lo) * (h - P.t - P.b);
  x.strokeStyle = cssv('--line'); x.lineWidth = 1; x.fillStyle = cssv('--muted'); x.textAlign = 'right';
  for (let i = 0; i <= 3; i++) {const v = lo + (hi - lo) * i / 3, y = Y(v); x.beginPath(); x.moveTo(P.l, y); x.lineTo(w - P.r, y); x.stroke(); x.fillText(nf(v, (hi - lo) < 8 ? 1 : 0), P.l - 6, y + 4)}
  x.textAlign = 'center'; const step = Math.ceil(data.length / 5);
  data.forEach((d, i) => {if (i % step === 0 || i === data.length - 1) x.fillText(d.x, X(i), h - 8)});
  const curve = () => {x.beginPath(); data.forEach((d, i) => {const px = X(i), py = Y(d.y); if (!i) x.moveTo(px, py); else {const qx = X(i - 1), qy = Y(data[i - 1].y), mx = (qx + px) / 2; x.bezierCurveTo(mx, qy, mx, py, px, py)}})};
  const gr = x.createLinearGradient(0, P.t, 0, h - P.b); gr.addColorStop(0, col + '55'); gr.addColorStop(1, col + '00');
  curve(); x.lineTo(X(data.length - 1), h - P.b); x.lineTo(X(0), h - P.b); x.closePath(); x.fillStyle = gr; x.fill();
  curve(); x.strokeStyle = col; x.lineWidth = 3; x.lineJoin = 'round'; x.stroke();
  data.forEach((d, i) => {x.beginPath(); x.arc(X(i), Y(d.y), i === data.length - 1 ? 5 : 3.2, 0, 7); x.fillStyle = i === data.length - 1 ? col : cssv('--surf'); x.fill(); x.lineWidth = 2; x.strokeStyle = col; x.stroke()});
  const l = data.at(-1), lx = X(data.length - 1), ly = Y(l.y), tx = nf(l.y) + unit;
  x.font = '800 12px system-ui,sans-serif'; const tw = x.measureText(tx).width + 12;
  const bx = Math.min(w - P.r - tw, Math.max(P.l, lx - tw / 2)), by = Math.max(2, ly - 30);
  x.fillStyle = col; roundRect(x, bx, by, tw, 20, 8); x.fill(); x.fillStyle = '#fff'; x.textAlign = 'center'; x.fillText(tx, bx + tw / 2, by + 14);
}
export function drawBars(c, data, emptyTxt) {
  const g = prepCanvas(c); if (!g) return;
  if (!data.length) {emptyChart(g, emptyTxt); return}
  const {x, w, h} = g, P = {l:8, r:8, t:22, b:24}, max = Math.max(...data.map(d => d.y), 1), bw = Math.min(34, (w - P.l - P.r) / data.length * .62), gap = (w - P.l - P.r) / data.length, col = cssv('--green');
  data.forEach((d, i) => {
    const bh = Math.max(3, (d.y / max) * (h - P.t - P.b)), bx = P.l + i * gap + (gap - bw) / 2, by = h - P.b - bh;
    const gr = x.createLinearGradient(0, by, 0, h - P.b); gr.addColorStop(0, col); gr.addColorStop(1, col + '88');
    x.fillStyle = i === data.length - 1 ? gr : col + '55'; roundRect(x, bx, by, bw, bh, 6); x.fill();
    x.fillStyle = cssv('--muted'); x.textAlign = 'center'; x.fillText(d.x, bx + bw / 2, h - 8);
    if (i === data.length - 1) {x.fillStyle = cssv('--ink'); x.font = '800 11px system-ui'; x.fillText(nf(d.y, 0), bx + bw / 2, by - 6)}
  });
}
export function drawHBars(c, data) {
  const g = prepCanvas(c); if (!g) return;
  if (!data.length) {emptyChart(g); return}
  const {x, w, h} = g, rowH = Math.min(26, h / data.length), max = Math.max(...data.map(d => d.y), 1), L = 96;
  data.forEach((d, i) => {
    const y = i * rowH + 4, bw = (w - L - 34) * d.y / max;
    x.fillStyle = cssv('--muted'); x.textAlign = 'right'; x.fillText(d.x, L - 8, y + rowH / 2 + 2);
    x.fillStyle = d.color || cssv('--green'); roundRect(x, L, y + 3, Math.max(3, bw), rowH - 8, 5); x.fill();
    x.fillStyle = cssv('--ink'); x.textAlign = 'left'; x.fillText(nf(d.y, 0), L + bw + 6, y + rowH / 2 + 2);
  });
}
export function drawWeekBars(c, a, b, la, lb) {
  const g = prepCanvas(c); if (!g) return;
  const {x, w, h} = g, va = a ?? 0, vb = b ?? 0;
  let mn = Math.min(0, va, vb), mx = Math.max(0, va, vb); if (mx === mn) mx = mn + 1;
  const P = {t:26, b:26}, Y = v => P.t + (mx - v) / (mx - mn) * (h - P.t - P.b);
  x.strokeStyle = cssv('--line'); x.beginPath(); x.moveTo(20, Y(0)); x.lineTo(w - 20, Y(0)); x.stroke();
  [[va, a, cssv('--blue'), la, .33], [vb, b, cssv('--green'), lb, .67]].forEach(([v, raw, col, l, f]) => {
    const bw = Math.min(80, w * .22), bx = w * f - bw / 2, y0 = Y(0), y1 = Y(v);
    x.fillStyle = col; roundRect(x, bx, Math.min(y0, y1), bw, Math.max(2, Math.abs(y1 - y0)), 8); x.fill();
    x.fillStyle = cssv('--ink'); x.textAlign = 'center'; x.font = '800 13px system-ui'; x.fillText(raw == null ? '—' : nf(raw), bx + bw / 2, Math.min(y0, y1) - 8);
    x.fillStyle = cssv('--muted'); x.font = '600 11px system-ui'; x.fillText(l, bx + bw / 2, h - 8);
  });
}

export function confetti() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const c = document.createElement('canvas'); c.className = 'confetti'; document.body.appendChild(c);
  const w = c.width = innerWidth, h = c.height = innerHeight, x = c.getContext('2d');
  const ps = Array.from({length:110}, () => ({x:w / 2 + (Math.random() - .5) * 80, y:h * .28, vx:(Math.random() - .5) * 9, vy:-Math.random() * 9 - 3, s:4 + Math.random() * 5, r:Math.random() * 6, c:['#159a6d', '#7cc242', '#12344d', '#f0a43c', '#3578c6'][Math.random() * 5 | 0]}));
  let k = 0;
  (function f() {k++; x.clearRect(0, 0, w, h); ps.forEach(p => {p.vy += .25; p.x += p.vx; p.y += p.vy; p.r += .1; x.save(); x.translate(p.x, p.y); x.rotate(p.r); x.fillStyle = p.c; x.fillRect(-p.s / 2, -p.s / 2, p.s, p.s * .6); x.restore()}); if (k < 130) requestAnimationFrame(f); else c.remove()})();
}

/** Selo "Premium" para funcionalidades bloqueadas. */
export const lockBadge = () => `<span class="pill prem">${ic('spark', 's')} ${esc(t('premium.badge'))}</span>`;
