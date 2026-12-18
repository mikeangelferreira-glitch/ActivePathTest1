/* Conta (login/registo), conflito de dados entre contas e ecrã Premium (paywall). */
import {$, esc, ic} from '../core/util.js';
import {t, nf} from '../i18n/index.js';
import {state, save} from '../core/store.js';
import {acts, openSheet, closeSheet, sheetHead, toast, ask} from '../core/ui.js';
import {CONFIG, cloudEnabled} from '../config/index.js';
import {PRICING} from '../config/pricing.js';
import * as cloud from '../services/cloud.js';
import {purchase, restorePurchases, tier, demoSetTier} from '../services/billing.js';
import {showLegal} from './legal.js';
import {rerender} from '../app.js';

let mode = 'login', ctx = {};
const money = v => v.toLocaleString(undefined, {style:'currency', currency:PRICING.currency});

export function openAuth(m = 'login', c = {}) {
  if (!cloudEnabled()) {toast(t('account.localOnly')); return}
  mode = m; ctx = c; renderAuth();
}

function renderAuth(msg = '') {
  const signup = mode === 'signup', reset = mode === 'reset';
  const title = reset ? t('account.resetTitle') : signup ? t('account.signupTitle') : t('account.loginTitle');
  openSheet(sheetHead(esc(title), ctx.afterOnboarding ? esc(t('account.saveYourPlan')) : '') + `
    ${signup ? `<p class="muted small" style="margin-top:0">${esc(t('account.signupWhy'))}</p>` : ''}
    ${!reset && CONFIG.oauthProviders.length ? `<div class="stack" style="padding:0;gap:8px">${CONFIG.oauthProviders.map(p => `<button type="button" class="btn ghost block" data-act="authOAuth" data-arg="${p}">${esc(t('account.continueWith', {p:p === 'google' ? 'Google' : p === 'apple' ? 'Apple' : p}))}</button>`).join('')}</div><div class="or"><span>${esc(t('common.or'))}</span></div>` : ''}
    <form class="form" id="authForm" autocomplete="on">
      ${signup ? `<label>${esc(t('profile.name'))}</label><input class="field" name="name" autocomplete="given-name" value="${esc(state.profile.name || '')}" maxlength="60">` : ''}
      <label>${esc(t('account.email'))}</label><input class="field" name="email" type="email" autocomplete="email" required autofocus>
      ${reset ? '' : `<label>${esc(t('account.password'))}</label><input class="field" name="password" type="password" minlength="8" autocomplete="${signup ? 'new-password' : 'current-password'}" required>`}
      ${signup ? `<label class="check"><input type="checkbox" name="health" ${state.consent.health ? 'checked' : ''}><span class="small">${esc(t('account.healthConsent'))}</span></label>
        <p class="muted tiny">${t('account.signupLegal', {terms:`<a href="#" data-act="legal" data-arg="terms">${esc(t('legal.terms'))}</a>`, privacy:`<a href="#" data-act="legal" data-arg="privacy">${esc(t('legal.privacy'))}</a>`})}</p>` : ''}
      ${msg ? `<div class="notice small">${esc(msg)}</div>` : ''}
      <button type="submit" class="btn block big" data-act="authSubmit">${esc(reset ? t('account.sendLink') : signup ? t('account.createAccount') : t('account.login'))}</button>
    </form>
    <div class="row" style="justify-content:space-between;margin-top:12px;flex-wrap:wrap;gap:6px">
      ${signup ? `<button type="button" class="linkbtn" data-act="authMode" data-arg="login">${esc(t('account.haveAccount'))}</button>` : `<button type="button" class="linkbtn" data-act="authMode" data-arg="signup">${esc(t('account.noAccount'))}</button>`}
      ${!reset ? `<button type="button" class="linkbtn" data-act="authMode" data-arg="reset">${esc(t('account.forgot'))}</button>` : `<button type="button" class="linkbtn" data-act="authMagic">${esc(t('account.magicLink'))}</button>`}
    </div>
    ${ctx.afterOnboarding ? `<button type="button" class="btn ghost block" style="margin-top:12px" data-act="closeSheet">${esc(t('account.later'))}</button>` : ''}`);
  $('#authForm').onsubmit = e => {e.preventDefault(); submit()};
}

async function submit() {
  const f = new FormData($('#authForm'));
  const email = String(f.get('email') || '').trim(), password = String(f.get('password') || '');
  if (!/^\S+@\S+\.\S+$/.test(email)) return renderAuth(t('account.badEmail'));
  try {
    if (mode === 'reset') {
      const {error} = await cloud.resetPassword(email);
      if (error) throw error;
      return renderAuth(t('account.checkEmail'));
    }
    if (password.length < 8) return renderAuth(t('account.shortPassword'));
    if (mode === 'signup') {
      const health = f.get('health') === 'on';
      await cloud.updateConsent({health});
      const {data, error} = await cloud.signUp(email, password, String(f.get('name') || '').trim());
      if (error) throw error;
      if (!data.session) return renderAuth(t('account.confirmEmail'));
    } else {
      const {error} = await cloud.signIn(email, password);
      if (error) throw error;
    }
    closeSheet(); toast(t('account.welcome'));
  } catch (e) {
    renderAuth(String(e?.message || e).includes('Invalid login') ? t('account.invalidLogin') : String(e?.message || e));
  }
}

acts({
  authMode:m => {mode = m; renderAuth()},
  authSubmit:(a, el, e) => {e.preventDefault(); submit()},
  authOAuth:async p => {const {error} = await cloud.oauth(p); if (error) renderAuth(error.message)},
  authMagic:async () => {
    const email = String(new FormData($('#authForm')).get('email') || '').trim();
    if (!/^\S+@\S+\.\S+$/.test(email)) return renderAuth(t('account.badEmail'));
    const {error} = await cloud.magicLink(email);
    renderAuth(error ? error.message : t('account.checkEmail'));
  },
  legal:(k, el, e) => {e?.preventDefault(); showLegal(k)},
  logout:async () => {
    if (!(await ask(t('account.logoutTitle'), t('account.logoutMsg'), t('account.logout')))) return;
    await cloud.signOut(); rerender(); toast(t('account.loggedOut'));
  },
  syncNow:async () => {
    if (!state.consent.health) {
      if (!(await ask(t('account.healthTitle'), t('account.healthConsent'), t('common.accept')))) return;
      await cloud.updateConsent({health:true});
    }
    const r = await cloud.sync(); toast(r?.error ? t('account.syncError') : t('account.synced')); rerender();
  },
  paywall:reason => openPaywall(reason),
  buy:async key => {
    if (!cloud.currentUser()) {closeSheet(); openAuth('signup', {afterPaywall:key}); return}
    const r = await purchase(key);
    if (r.error === 'payments-not-configured') toast(t('premium.notConfigured'));
    else if (r.error) toast(t('premium.error') + ' ' + r.error);
    else if (r.purchased) {closeSheet(); toast(t('premium.thanks')); rerender()}
  },
  restore:async () => {await restorePurchases(); toast(tier() === 'free' ? t('premium.nothingToRestore') : t('premium.restored')); rerender()},
  demoTier:tr => {demoSetTier(tr); closeSheet(); toast('Demo: ' + tr); rerender()},
});

/* ---------- conflito: dados locais pertencem a outra conta ---------- */
export async function resolveAccountConflict() {
  const wipe = await ask(t('account.conflictTitle'), t('account.conflictMsg'), t('account.conflictWipe'), true);
  if (wipe) await cloud.adoptAccountWipingLocal(true);
  else await cloud.signOut();
  rerender();
}

/* ---------- Premium ---------- */
export function openPaywall(reason = '') {
  const P = PRICING.premium, yearlyMonth = P.yearly / 12, save = Math.round((1 - P.yearly / (P.monthly * 12)) * 100);
  const feats = t('premium.features');
  openSheet(sheetHead(esc(t('premium.title'))) + `
    ${reason ? `<div class="notice small" style="margin-bottom:12px">${esc(t('premium.reason.' + reason))}</div>` : ''}
    <ul class="ticks">${feats.map(f => `<li>${ic('check', 's')} ${esc(f)}</li>`).join('')}</ul>
    <div class="plans">
      <button type="button" class="plancard best" data-act="buy" data-arg="premiumYearly"><span class="tag">${esc(t('premium.save', {n:save}))}</span><b>${esc(t('premium.yearly'))}</b><span class="price">${money(P.yearly)}<small>/${esc(t('premium.year'))}</small></span><span class="muted tiny">${esc(t('premium.perMonth', {v:money(yearlyMonth)}))}</span></button>
      <button type="button" class="plancard" data-act="buy" data-arg="premiumMonthly"><b>${esc(t('premium.monthly'))}</b><span class="price">${money(P.monthly)}<small>/${esc(t('premium.month'))}</small></span><span class="muted tiny">${esc(t('premium.cancelAnytime'))}</span></button>
    </div>
    ${P.trialDays ? `<p class="muted small" style="text-align:center;margin:10px 0 0">${esc(t('premium.trial', {n:P.trialDays}))}</p>` : ''}
    <div class="card flat" style="margin-top:14px"><b>${ic('users', 's')} ${esc(t('premium.coachTitle'))}</b><p class="muted small" style="margin:4px 0 10px">${esc(t('premium.coachSub', {n:PRICING.coach.clients, v:money(PRICING.coach.monthly)}))}</p><button type="button" class="btn ghost sm" data-act="buy" data-arg="coachMonthly">${esc(t('premium.coachCta'))}</button></div>
    <p class="muted tiny" style="margin-top:12px">${esc(t('premium.legal'))}</p>
    <div class="row" style="justify-content:center;gap:14px"><button type="button" class="linkbtn small" data-act="restore">${esc(t('premium.restore'))}</button><button type="button" class="linkbtn small" data-act="legal" data-arg="terms">${esc(t('legal.terms'))}</button></div>
    ${CONFIG.demoUnlock ? `<div class="card flat small" style="margin-top:12px"><b>Modo de testes</b> (não aparece em produção)<div class="row" style="margin-top:8px;gap:6px">${['free', 'premium', 'coach'].map(x => `<button type="button" class="btn ghost sm" data-act="demoTier" data-arg="${x}">${x}</button>`).join('')}</div></div>` : ''}`);
}

export function accountCard() {
  if (!cloudEnabled()) return `<div class="card"><h3>${esc(t('account.title'))}</h3><p class="muted small" style="margin:6px 0 0">${esc(t('account.localMode'))}</p></div>`;
  const u = cloud.currentUser();
  if (!u) return `<div class="card"><h3>${esc(t('account.title'))}</h3><p class="muted small" style="margin:6px 0 12px">${esc(t('account.why'))}</p><div class="grid2"><button type="button" class="btn" data-act="authOpen" data-arg="signup">${esc(t('account.createAccount'))}</button><button type="button" class="btn ghost" data-act="authOpen" data-arg="login">${esc(t('account.login'))}</button></div></div>`;
  const last = state.meta.lastSync ? new Date(state.meta.lastSync).toLocaleString() : '—';
  const pending = Object.keys(state.meta.dirty).length;
  return `<div class="card"><div class="chead"><h3>${esc(t('account.title'))}</h3><span class="pill g">${ic('check', 's')} ${esc(t('account.connected'))}</span></div>
    <div class="muted small">${esc(u.email || '')}</div>
    <div class="muted tiny" style="margin:4px 0 12px">${esc(t('account.lastSync', {d:last}))}${pending ? ' • ' + esc(t('account.pending', {n:nf(pending, 0)})) : ''}${state.consent.health ? '' : ' • ' + esc(t('account.syncOff'))}</div>
    <div class="grid2"><button type="button" class="btn ghost" data-act="syncNow">${ic('swap', 's')} ${esc(t('account.syncNow'))}</button><button type="button" class="btn ghost" data-act="logout">${esc(t('account.logout'))}</button></div></div>`;
}
acts({authOpen:m => openAuth(m)});
