/* Navegação entre ecrãs e barra de separadores. */
import {$, $$, ic, esc} from './core/util.js';
import {t} from './i18n/index.js';
import {wakeOff} from './core/audio.js';
import {isCoach} from './services/billing.js';

const views = {};
export const nav = {cur:'home', params:null};
export function registerView(id, def) {views[id] = def}

export function tabs() {
  const list = [['home', 'home'], ['plan', 'plan'], isCoach() ? ['coach', 'users'] : ['hiit', 'timer'], ['progress', 'chart'], ['profile', 'user']];
  $('#tabs').innerHTML = `<div class="in">${list.map(([id, i]) => `<button type="button" data-act="go" data-arg="${id}" class="${nav.cur === id ? 'on' : ''}">${ic(i)}<span>${esc(t('nav.' + id))}</span></button>`).join('')}</div>`;
}

export function go(id, params = null, {scroll = true} = {}) {
  const prev = views[nav.cur];
  if (nav.cur !== id && prev?.leave) prev.leave();
  if (!['train', 'hiit'].includes(id) && !views.hiit?.running?.()) wakeOff();
  nav.cur = id; nav.params = params;
  $$('.view').forEach(v => v.classList.toggle('on', v.id === 'v-' + id));
  document.body.classList.toggle('focus', id === 'train' || id === 'onboarding' || id === 'welcome');
  tabs();
  views[id]?.render?.(params);
  if (scroll) scrollTo(0, 0);
}
export function rerender() {views[nav.cur]?.render?.(nav.params)}
export const view = id => views[id];
