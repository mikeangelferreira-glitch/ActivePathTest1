/* ActivePath — arranque da aplicação. */
import './styles/app.css';
import {LOGO} from './assets/logo.js';
import {$} from './core/util.js';
import {t, setLang, detectLang} from './i18n/index.js';
import {state, subscribe, activePlan} from './core/store.js';
import {initActions, act, applyTheme, toast, closeSheet} from './core/ui.js';
import {go, rerender, nav, tabs} from './app.js';
import {initCloud, handleDeepLink, refreshEntitlement, isNative, scheduleSync, currentUser} from './services/cloud.js';
import {webReminderTick} from './services/native.js';

// ecrãs (registam-se ao importar)
import './views/home.js';
import './views/plan.js';
import './views/train.js';
import './views/hiit.js';
import './views/progress.js';
import './views/profile.js';
import './views/coach.js';
import './views/account.js';
import './views/legal.js';
import {startOnboarding} from './views/onboarding.js';
import {resolveAccountConflict} from './views/account.js';
import {resetCoachCache} from './views/coach.js';

globalThis.LOGO = LOGO;
setLang(state.prefs.lang || detectLang());
applyTheme();
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', () => {if (state.prefs.theme === 'auto') applyTheme()});
initActions();
act('go', id => go(id));

/* ---------- primeiro ecrã ---------- */
$('#boot')?.remove();
if (!state.profile.onboarded) startOnboarding();
else go('home');

/* ---------- regresso do Stripe Checkout ---------- */
if (location.hash.startsWith('#/billing/')) {
  const ok = location.hash === '#/billing/success';
  history.replaceState(null, '', location.pathname + location.search);
  if (ok) setTimeout(() => toast(t('premium.thanks')), 600);
}

/* ---------- nuvem ---------- */
const QUIET = ['train', 'hiit', 'onboarding'];
subscribe(reason => {
  if (reason === 'account-conflict') resolveAccountConflict();
  else if (reason === 'auth') {resetCoachCache(); tabs(); if (!QUIET.includes(nav.cur)) rerender()}
  else if (reason === 'entitlement') {tabs(); if (!QUIET.includes(nav.cur)) rerender()}
  else if (reason === 'sync-changed' && !QUIET.includes(nav.cur)) rerender();
  else if (reason === 'quota') toast(t('common.error'));
});
initCloud().then(s => {if (s) refreshEntitlement().catch(() => {})}).catch(e => console.warn('cloud', e));
addEventListener('online', () => {if (currentUser()) scheduleSync()});
addEventListener('offline', () => toast(t('boot.offline')));
document.addEventListener('visibilitychange', () => {if (document.visibilityState === 'visible' && currentUser()) scheduleSync()});

/* ---------- app nativa (Capacitor): ligações de autenticação e botão "voltar" ---------- */
if (isNative()) {
  import('@capacitor/app').then(({App}) => {
    App.addListener('appUrlOpen', ({url}) => handleDeepLink(url));
    App.addListener('backButton', () => {
      if ($('#sheet').classList.contains('on')) {closeSheet(); return}
      if (nav.cur !== 'home' && !QUIET.includes(nav.cur)) go('home');
      else if (nav.cur === 'home') App.minimizeApp();
    });
  }).catch(() => {});
}

/* ---------- PWA: atualização do service worker ---------- */
if (!isNative() && import.meta.env.PROD) {
  import('virtual:pwa-register').then(({registerSW}) => {
    const update = registerSW({
      onNeedRefresh() {
        $('#updTxt').textContent = t('update.available');
        $('#updBtn').textContent = t('update.reload');
        $('#updbar').style.display = 'flex';
      },
    });
    act('applyUpdate', () => {
      update(true);
    });
  }).catch(() => {});
}

/* ---------- lembretes na web (com a app aberta) ---------- */
setInterval(() => webReminderTick(activePlan(), {title:t('reminder.title'), body:t('reminder.body')}), 60000);
