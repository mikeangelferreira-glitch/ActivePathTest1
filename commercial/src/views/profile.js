/* Perfil: conta, subscrição, treinador, dados pessoais, preferências, lembretes, saúde,
   privacidade (consentimentos, exportação, importação, apagar dados/conta). */
import {$, esc, ic, todayISO, download, csvCell} from '../core/util.js';
import {t, setLang, getLang, LANGS} from '../i18n/index.js';
import {state, save, updateProfile, updatePrefs, activePlan, exportData, resetLocal, replaceState, fromLegacy, isLegacy, markAllDirty} from '../core/store.js';
import {acts, toast, ask, applyTheme, lockBadge} from '../core/ui.js';
import {beep, speak, vibe} from '../core/audio.js';
import {registerView, rerender, tabs} from '../app.js';
import {EXERCISES} from '../data/exercises.js';
import {allWeights, sortedSessions} from '../engine/stats.js';
import {CONFIG, cloudEnabled} from '../config/index.js';
import {tier, can, manageSubscription} from '../services/billing.js';
import * as cloud from '../services/cloud.js';
import {scheduleReminders, cancelReminders, healthSupported, connectHealth} from '../services/native.js';
import {acceptInvite, myCoachLinks, setShare} from '../services/coach.js';
import {accountCard, openPaywall} from './account.js';
import {initials, workoutName} from './home.js';
import {startOnboarding} from './onboarding.js';
import {exName} from './plan.js';

let coachLinks = null; // ligações do cliente a treinadores (carregadas a pedido)

function render() {
  const p = state.profile, pr = state.prefs, c = state.consent, tr = tier();
  const user = cloud.currentUser();
  const sw = (k, title, sub, on, act = 'prefSwitch') => `<div class="switch"><div class="t"><b>${esc(title)}</b><span>${esc(sub)}</span></div><label class="tg"><input type="checkbox" data-change="${act}" data-k="${k}" ${on ? 'checked' : ''}><span></span></label></div>`;

  $('#v-profile').innerHTML = `<div class="top"><div><h2>${esc(t('profile.title'))}</h2><div class="sub">${esc(t('profile.sub'))}</div></div></div>
  <div class="stack">
  <div class="card"><div class="row"><div class="avatar big">${p.photo ? `<img src="${p.photo}" alt="">` : esc(initials(p.name))}</div><div class="grow"><h3 style="margin:0">${esc(p.name || t('profile.noName'))}</h3><div class="muted small">${esc(t('tier.' + tr))}${state.entitlement.until && tr !== 'free' ? ' • ' + esc(t('profile.until', {d:new Date(state.entitlement.until).toLocaleDateString()})) : ''}</div></div></div>
    <div class="row" style="margin-top:12px;gap:8px"><label class="btn ghost sm">${ic('up', 's')} ${esc(t('profile.photo'))}<input hidden type="file" accept="image/*" data-change="photo"></label>${p.photo ? `<button type="button" class="btn ghost sm" data-act="removePhoto">${esc(t('profile.removePhoto'))}</button>` : ''}</div></div>

  ${accountCard()}

  <div class="card"><div class="chead"><h3>${ic('spark', 's')} ${esc(t('profile.subscription'))}</h3><span class="pill ${tr === 'free' ? '' : 'g'}">${esc(t('tier.' + tr))}</span></div>
    ${tr === 'free' ? `<p class="muted small" style="margin:6px 0 12px">${esc(t('profile.freeSub'))}</p><button type="button" class="btn block" data-act="paywall">${esc(t('premium.unlock'))}</button>`
      : `<p class="muted small" style="margin:6px 0 12px">${esc(state.entitlement.demo ? t('profile.demoTier') : t('profile.paidSub'))}</p>${state.entitlement.demo ? `<button type="button" class="btn ghost block" data-act="paywall">${esc(t('profile.changeTier'))}</button>` : `<button type="button" class="btn ghost block" data-act="manageSub">${esc(t('profile.manageSub'))}</button>`}`}</div>

  ${tr !== 'coach' && cloudEnabled() ? coachClientCard(user) : ''}

  <div class="card"><h3>${esc(t('profile.personal'))}</h3><div class="form">
    <label for="pName">${esc(t('profile.name'))}</label><input class="field" id="pName" maxlength="60" autocomplete="name" value="${esc(p.name)}">
    <div class="grid2"><div><label for="pH">${esc(t('profile.height'))}</label><input class="field" id="pH" type="number" inputmode="numeric" min="100" max="230" value="${p.heightCm ?? ''}"></div><div><label for="pBY">${esc(t('profile.birthYear'))}</label><input class="field" id="pBY" type="number" inputmode="numeric" min="1920" max="${new Date().getFullYear() - 16}" value="${p.birthYear ?? ''}"></div></div>
    <div class="grid2"><div><label for="pIW">${esc(t('profile.initialWeight'))}</label><input class="field" id="pIW" type="number" inputmode="decimal" step="0.1" min="20" max="300" value="${p.initialWeight ?? ''}"></div><div><label for="pIWD">${esc(t('common.date'))}</label><input class="field" id="pIWD" type="date" max="${todayISO()}" value="${esc(p.initialWeightDate || '')}"></div></div>
    <label for="pNotes">${esc(t('profile.notes'))}</label><textarea class="field" id="pNotes" maxlength="1000" placeholder="${esc(t('profile.notesPh'))}">${esc(p.notes)}</textarea>
    <button type="button" class="btn block" data-act="saveProfile">${ic('check', 's')} ${esc(t('common.save'))}</button></div></div>

  <div class="card"><h3>${esc(t('profile.training'))}</h3><p class="muted small" style="margin:4px 0 12px">${esc(activePlan() ? t('profile.trainingSub') : t('home.noPlanSub'))}</p><button type="button" class="btn ghost block" data-act="redoQuestionnaire">${ic('spark', 's')} ${esc(t('profile.redo'))}</button></div>

  <div class="card"><h3>${esc(t('profile.prefs'))}</h3>
    <label class="muted small" style="font-weight:700">${esc(t('profile.language'))}</label><div class="seg" style="margin:6px 0 10px">${Object.entries(LANGS).map(([k, n]) => `<button type="button" class="${getLang() === k ? 'on' : ''}" data-act="setLang" data-arg="${k}">${n}</button>`).join('')}</div>
    <label class="muted small" style="font-weight:700">${esc(t('profile.theme'))}</label><div class="seg" style="margin:6px 0 8px">${['auto', 'light', 'dark'].map(v => `<button type="button" class="${pr.theme === v ? 'on' : ''}" data-act="setTheme" data-arg="${v}">${esc(t('theme.' + v))}</button>`).join('')}</div>
    ${['voice', 'beep', 'vibe', 'warmup', 'cooldown', 'stepjacks'].map(k => sw(k, t('pref.' + k), t('pref.' + k + 'Sub'), pr[k])).join('')}
    <button type="button" class="btn ghost block" style="margin-top:10px" data-act="testSound">${ic('sound', 's')} ${esc(t('profile.testSound'))}</button></div>

  <div class="card"><h3>${ic('cal', 's')} ${esc(t('profile.reminders'))}</h3>
    ${sw('reminders', t('profile.remindersOn'), cloud.isNative() ? t('profile.remindersSub') : t('profile.remindersWeb'), pr.reminders?.on, 'remSwitch')}
    ${pr.reminders?.on ? `<div class="form" style="margin-top:8px"><label for="remT">${esc(t('profile.remTime'))}</label><input class="field" id="remT" type="time" value="${esc(pr.reminders.time || '18:00')}" data-change="remTime"></div>` : ''}</div>

  ${healthSupported() ? `<div class="card"><div class="chead"><h3>${ic('heart', 's')} ${esc(t('profile.health'))}</h3>${can('health') ? '' : lockBadge()}</div>${sw('health', t('profile.healthOn'), t('profile.healthSub'), pr.health?.on, 'healthSwitch')}</div>` : ''}

  <div class="card"><h3>${ic('info', 's')} ${esc(t('profile.privacy'))}</h3>
    ${sw('health', t('ob.consent.healthTitle'), t('profile.consentHealthSub'), c.health, 'consentSwitch')}
    ${sw('marketing', t('profile.marketing'), t('profile.marketingSub'), c.marketing, 'consentSwitch')}
    <div class="grid2" style="margin-top:12px"><button type="button" class="btn ghost" data-act="exportJSON">${ic('down', 's')} ${esc(t('profile.exportJSON'))}</button><button type="button" class="btn ghost" data-act="exportCSV">${ic('down', 's')} ${esc(t('profile.exportCSV'))}</button></div>
    <label class="btn ghost block" style="margin-top:8px">${ic('up', 's')} ${esc(t('profile.import'))}<input hidden type="file" accept=".json,application/json" data-change="importFile"></label>
    <div class="row" style="gap:14px;justify-content:center;margin-top:12px"><button type="button" class="linkbtn small" data-act="legal" data-arg="privacy">${esc(t('legal.privacy'))}</button><button type="button" class="linkbtn small" data-act="legal" data-arg="terms">${esc(t('legal.terms'))}</button></div></div>

  <div class="card"><h3 style="color:var(--red)">${esc(t('profile.danger'))}</h3>
    <button type="button" class="btn dangerghost block" data-act="resetLocal">${ic('trash', 's')} ${esc(t('profile.resetLocal'))}</button>
    ${user ? `<button type="button" class="btn dangerghost block" style="margin-top:8px" data-act="deleteAccount">${ic('trash', 's')} ${esc(t('profile.deleteAccount'))}</button>` : ''}</div>

  <p class="muted tiny" style="text-align:center">${esc(CONFIG.appName)} ${esc(CONFIG.version)} • ${esc(t('profile.disclaimer'))}${CONFIG.legal.email ? `<br>${esc(t('profile.contact'))}: ${esc(CONFIG.legal.email)}` : ''}</p></div>`;

  if (tr !== 'coach' && user && coachLinks === null) loadCoachLinks();
}

/* ---------- treinador (lado do cliente) ---------- */
function coachClientCard(user) {
  const links = coachLinks || [];
  return `<div class="card"><h3>${ic('users', 's')} ${esc(t('coach.myCoach'))}</h3>
    ${!user ? `<p class="muted small" style="margin:6px 0 0">${esc(t('coach.loginToLink'))}</p>` : `
    ${links.map(l => `<div class="switch"><div class="t"><b>${esc(l.coach_name || t('coach.coach'))}</b><span>${esc(l.status === 'active' ? t('coach.shareSub') : t('coach.pending'))}</span></div><label class="tg"><input type="checkbox" data-change="coachShare" data-id="${l.id}" ${l.share_data ? 'checked' : ''}><span></span></label></div>`).join('')}
    <p class="muted small" style="margin:6px 0 10px">${esc(links.length ? t('coach.revokeHint') : t('coach.enterCodeSub'))}</p>
    <div class="row"><input class="field grow" id="coachCode" maxlength="12" autocapitalize="characters" placeholder="${esc(t('coach.codePh'))}" aria-label="${esc(t('coach.code'))}"><button type="button" class="btn" data-act="joinCoach">${esc(t('coach.join'))}</button></div>`}</div>`;
}
async function loadCoachLinks() {
  try {coachLinks = await myCoachLinks()} catch {coachLinks = []}
  if (document.querySelector('#v-profile.on')) render();
}
async function joinCoach() {
  const code = $('#coachCode').value.trim();
  if (code.length < 4) {toast(t('coach.codeInvalid')); return}
  const share = await ask(t('coach.shareTitle'), t('coach.shareMsg'), t('coach.shareYes'));
  try {await acceptInvite(code, share); toast(t('coach.joined')); coachLinks = null; render()}
  catch (e) {toast(t('coach.joinError'))}
}

/* ---------- dados pessoais ---------- */
function saveProfile() {
  const iw = $('#pIW').value, iwd = $('#pIWD').value, h = $('#pH').value, by = $('#pBY').value;
  if (iw && (+iw < 20 || +iw > 300)) {toast(t('progress.weightInvalid')); return}
  if (iw && !iwd) {toast(t('profile.needDate')); return}
  if (h && (+h < 100 || +h > 230)) {toast(t('profile.heightInvalid')); return}
  updateProfile({name:$('#pName').value.trim(), heightCm:h ? +h : null, birthYear:by ? +by : null, initialWeight:iw ? +iw : null, initialWeightDate:iw ? iwd : '', notes:$('#pNotes').value});
  cloud.scheduleSync(); render(); toast(t('common.saved'));
}
function choosePhoto(_v, el) {
  const f = el.files?.[0]; if (!f) return;
  if (!f.type.startsWith('image/')) {toast(t('profile.photoInvalid')); return}
  const r = new FileReader();
  r.onload = () => {
    const im = new Image();
    im.onload = () => {
      const c = document.createElement('canvas'); c.width = c.height = 256;
      const s = Math.max(256 / im.width, 256 / im.height), w = im.width * s, h = im.height * s;
      c.getContext('2d').drawImage(im, (256 - w) / 2, (256 - h) / 2, w, h);
      updateProfile({photo:c.toDataURL('image/jpeg', .82)}); cloud.scheduleSync(); render();
    };
    im.src = r.result;
  };
  r.readAsDataURL(f);
}

/* ---------- exportar / importar ---------- */
const slug = () => (state.profile.name || 'activepath').toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '') || 'activepath';
function exportJSON() {download(`${slug()}-activepath-${todayISO()}.json`, JSON.stringify(exportData(), null, 2), 'application/json')}
function exportCSV() {
  const rows = [['type', 'date', 'workout', 'exercise', 'set', 'kg', 'reps', 'done', 'rpe', 'note']];
  allWeights(state).forEach(x => rows.push(['bodyweight', x.d, '', '', '', x.v, '', '', '', x.note || '']));
  sortedSessions(state).reverse().forEach(s => Object.entries(s.sets || {}).forEach(([k, v]) => v.forEach((x, i) => rows.push(['set', s.d, workoutName(state.plans.find(p => p.id === s.planId), s.workoutId), EXERCISES[k] ? exName(k) : k, i + 1, x.kg ?? '', x.reps ?? '', x.done ? 1 : 0, s.rpe || '', s.note || '']))));
  download(`${slug()}-activepath-${todayISO()}.csv`, '\ufeff' + rows.map(r => r.map(csvCell).join(';')).join('\n'), 'text/csv;charset=utf-8');
}
/** Importa uma cópia JSON (formato v4 ou cópia da v2/v3). Usado também no ecrã de boas-vindas. */
export function importFile(el) {
  const f = el.files?.[0]; if (!f) return;
  const r = new FileReader();
  r.onload = async () => {
    el.value = '';
    let d;
    try {d = JSON.parse(r.result)} catch {toast(t('profile.importInvalid')); return}
    const legacy = isLegacy(d);
    if (!legacy && !(d && d.v === 4 && Array.isArray(d.sessions))) {toast(t('profile.importInvalid')); return}
    const n = (d.sessions || []).filter(s => !s.del).length;
    if (!await ask(t('profile.importTitle'), t('profile.importMsg', {n}), t('profile.importOk'), true)) return;
    const keep = {meta:state.meta, consent:state.consent, entitlement:state.entitlement};
    const next = legacy ? fromLegacy(d) : d;
    replaceState({...next, meta:{...keep.meta, dirty:{}}, consent:{...(next.consent || {}), ...keep.consent}, entitlement:keep.entitlement, draft:null});
    if (legacy) updateProfile({onboarded:false});   // a cópia antiga não tem plano gerado: fazer o questionário
    markAllDirty(); save();
    location.reload();
  };
  r.readAsText(f);
}

/* ---------- apagar ---------- */
async function doResetLocal() {
  if (!await ask(t('profile.resetTitle'), cloud.currentUser() ? t('profile.resetMsgCloud') : t('profile.resetMsg'), t('profile.resetOk'), true)) return;
  if (cloud.currentUser()) await cloud.signOut().catch(() => {});
  resetLocal(); location.reload();
}
async function doDeleteAccount() {
  if (!await ask(t('profile.deleteTitle'), t('profile.deleteMsg'), t('profile.deleteOk'), true)) return;
  const r = await cloud.deleteAccount();
  if (r.error) {toast(t('profile.deleteError')); return}
  resetLocal(); location.reload();
}

/* ---------- lembretes e saúde ---------- */
async function remindersSet(on) {
  updatePrefs({reminders:{...state.prefs.reminders, on}});
  if (on) {
    const r = await scheduleReminders(activePlan(), {time:state.prefs.reminders.time, title:t('reminder.title'), body:t('reminder.body')});
    if (r.granted === false) {updatePrefs({reminders:{...state.prefs.reminders, on:false}}); toast(t('profile.notifDenied'))}
    else toast(t('profile.remindersSaved'));
  } else await cancelReminders();
  render();
}
async function healthSet(on, el) {
  if (on && !can('health')) {el.checked = false; openPaywall('health'); return}
  if (on) {
    const r = await connectHealth();
    if (r.error) {el.checked = false; toast(t('profile.healthError')); return}
  }
  updatePrefs({health:{on}}); render();
}

acts({
  photo:choosePhoto, removePhoto:() => {updateProfile({photo:''}); render()},
  saveProfile,
  redoQuestionnaire:() => startOnboarding({redo:true}),
  setLang:l => {setLang(l); updatePrefs({lang:l}); document.documentElement.lang = l === 'pt' ? 'pt-PT' : 'en'; tabs(); rerender()},
  setTheme:v => {updatePrefs({theme:v}); applyTheme(); render()},
  prefSwitch:(v, el) => {updatePrefs({[el.dataset.k]:v})},
  testSound:() => {beep(880, .15); setTimeout(() => beep(1046, .2), 200); speak(t('voice.test')); vibe(80); if (!state.prefs.voice && !state.prefs.beep) toast(t('profile.soundOff'))},
  remSwitch:v => remindersSet(v),
  remTime:v => {updatePrefs({reminders:{...state.prefs.reminders, time:v}}); remindersSet(true)},
  healthSwitch:(v, el) => healthSet(v, el),
  consentSwitch:async (v, el) => {
    const k = el.dataset.k;
    if (k === 'health' && !v && cloud.currentUser() && !await ask(t('profile.consentOffTitle'), t('profile.consentOffMsg'), t('common.confirm'), true)) {el.checked = true; return}
    await cloud.updateConsent({[k]:v});
    if (k === 'health' && v) {markAllDirty(); save(); cloud.scheduleSync()}
    render();
  },
  exportJSON, exportCSV, importFile:(_v, el) => importFile(el),
  resetLocal:doResetLocal, deleteAccount:doDeleteAccount,
  manageSub:() => manageSubscription().catch(() => toast(t('common.error'))),
  joinCoach,
  coachShare:async (v, el) => {try {await setShare(el.dataset.id, v); toast(t('common.saved'))} catch {el.checked = !v; toast(t('common.error'))}},
});

registerView('profile', {render});
