/* Modo Treinador (B2B): painel de clientes, convites, ficha do cliente e atribuição de planos.
   Do lado do cliente: aviso no início quando o treinador envia um plano novo. */
import {$, esc, ic, uuid} from '../core/util.js';
import {t, nf, dShort, locale} from '../i18n/index.js';
import {state, setActivePlan} from '../core/store.js';
import {acts, toast, ask, openSheet, closeSheet, sheetHead} from '../core/ui.js';
import {registerView, go, rerender, nav} from '../app.js';
import {generatePlan, GOALS, LEVELS, LOCATIONS, HOME_EQUIPMENT} from '../engine/planner.js';
import {sessionSetsDone, sessionVolume} from '../engine/stats.js';
import {isCoach} from '../services/billing.js';
import {currentUser, scheduleSync} from '../services/cloud.js';
import * as coach from '../services/coach.js';
import {PRICING} from '../config/pricing.js';

let clients = null, loading = false, err = null;
let assignments = null; // do lado do cliente

/* ---------- lado do cliente: aviso de plano novo ---------- */
export function coachBanner() {
  if (isCoach() || !currentUser()) return '';
  if (assignments === null) {loadAssignments(); return ''}
  const a = assignments.find(x => !x.seen_at);
  if (!a) return '';
  return `<div class="card" style="border-left:5px solid var(--blue)"><div class="chead"><h3>${ic('users', 's')} ${esc(t('coach.newPlanTitle'))}</h3></div><p class="muted small" style="margin:0 0 6px">${esc(t('coach.newPlanSub', {d:dShort(a.created_at)}))}</p>${a.message ? `<div class="tipbox small" style="margin-bottom:10px">“${esc(a.message)}”</div>` : ''}<div class="row"><button type="button" class="btn grow" data-act="adoptAssignment" data-arg="${a.id}">${esc(t('coach.adopt'))}</button><button type="button" class="btn ghost" data-act="dismissAssignment" data-arg="${a.id}">${esc(t('coach.later'))}</button></div></div>`;
}
async function loadAssignments() {
  try {assignments = await coach.myAssignments()} catch {assignments = []}
  if (nav.cur === 'home' && assignments.some(x => !x.seen_at)) rerender();
}
async function adoptAssignment(id) {
  const a = assignments?.find(x => x.id === id); if (!a?.plan) return;
  if (!await ask(t('coach.adoptTitle'), t('coach.adoptMsg'), t('coach.adopt'))) return;
  setActivePlan({...a.plan, id:uuid(), createdAt:new Date().toISOString(), source:'coach', coachAssignment:a.id});
  scheduleSync();
  await coach.markAssignmentSeen(id).catch(() => {});
  a.seen_at = new Date().toISOString();
  toast(t('coach.adopted')); go('plan');
}
async function dismissAssignment(id) {
  await coach.markAssignmentSeen(id).catch(() => {});
  const a = assignments?.find(x => x.id === id); if (a) a.seen_at = new Date().toISOString();
  rerender();
}

/* ---------- painel do treinador ---------- */
function render() {
  const v = $('#v-coach');
  if (!isCoach()) {
    v.innerHTML = `<div class="top"><div><h2>${esc(t('coach.title'))}</h2></div></div><div class="stack"><div class="card"><p class="muted">${esc(t('coach.notCoach'))}</p><button type="button" class="btn block" data-act="paywall">${esc(t('premium.coachCta'))}</button></div></div>`;
    return;
  }
  if (!currentUser()) {
    v.innerHTML = `<div class="top"><div><h2>${esc(t('coach.title'))}</h2></div></div><div class="stack"><div class="card"><p class="muted">${esc(t('coach.loginRequired'))}</p><button type="button" class="btn block" data-act="authOpen" data-arg="login">${esc(t('account.login'))}</button></div></div>`;
    return;
  }
  if (clients === null && !loading) load();
  const list = clients || [], active = list.filter(c => c.status === 'active'), pending = list.filter(c => c.status === 'pending');
  const max = state.entitlement.maxClients || PRICING.coach.clients;
  v.innerHTML = `<div class="top"><div><h2>${esc(t('coach.title'))}</h2><div class="sub">${esc(t('coach.sub', {a:active.length, b:max}))}</div></div><button type="button" class="iconbtn" data-act="coachReload" aria-label="${esc(t('coach.reload'))}">${ic('swap')}</button></div>
  <div class="stack">
    <button type="button" class="btn big block" data-act="coachInvite">${ic('users', 's')} ${esc(t('coach.invite'))}</button>
    ${err ? `<div class="notice">${esc(t('common.error'))}</div>` : ''}
    ${loading && !clients ? `<div class="empty">${esc(t('common.loading'))}</div>` : ''}
    ${active.length ? `<div class="card"><h3>${esc(t('coach.clients'))}</h3>${active.map(c => `<button type="button" class="log" data-act="coachClient" data-arg="${c.link_id}"><div class="ic">${esc((c.label || '?').slice(0, 1).toUpperCase())}</div><div class="grow"><b>${esc(c.label || t('coach.client'))}</b><div class="muted tiny">${c.share_data ? esc(t('coach.clientLine', {n:c.sessions_30d ?? 0, d:c.last_session ? dShort(c.last_session) : '—'})) + (c.last_weight ? ' • ' + nf(c.last_weight) + ' kg' : '') : esc(t('coach.notSharing'))}</div></div>${activityDot(c)}${ic('right', 's')}</button>`).join('')}</div>` : (clients ? `<div class="card"><div class="empty">${esc(t('coach.empty'))}</div></div>` : '')}
    ${pending.length ? `<div class="card"><h3>${esc(t('coach.pendingInvites'))}</h3>${pending.map(c => `<div class="log" style="cursor:default"><div class="ic">${ic('clock', 's')}</div><div class="grow"><b>${esc(c.label || t('coach.client'))}</b><div class="muted tiny">${esc(t('coach.code'))}: <b>${esc(c.invite_code)}</b></div></div><button type="button" class="iconbtn" data-act="coachShareCode" data-arg="${esc(c.invite_code)}" aria-label="${esc(t('coach.shareCode'))}">${ic('link', 's')}</button><button type="button" class="iconbtn" data-act="coachRevoke" data-arg="${c.link_id}" aria-label="${esc(t('coach.revoke'))}">${ic('trash', 's')}</button></div>`).join('')}</div>` : ''}
    <div class="notice small">${esc(t('coach.privacyNote'))}</div>
  </div>`;
}
function activityDot(c) {
  if (!c.share_data) return '';
  const days = c.last_session ? (Date.now() - new Date(c.last_session)) / 864e5 : 99;
  const col = days <= 4 ? 'var(--green)' : days <= 10 ? 'var(--amber)' : 'var(--red)';
  return `<span title="${esc(t('coach.activity'))}" style="width:10px;height:10px;border-radius:50%;background:${col};flex:none"></span>`;
}
async function load() {
  loading = true; err = null;
  try {clients = await coach.clientsOverview()} catch (e) {err = e; clients = clients || []}
  loading = false;
  if (nav.cur === 'coach') render();
}

async function invite() {
  openSheet(sheetHead(esc(t('coach.invite'))) + `<div class="form"><label for="invLabel">${esc(t('coach.clientName'))}</label><input class="field" id="invLabel" maxlength="80" autofocus placeholder="${esc(t('coach.clientNamePh'))}"></div><button type="button" class="btn block" data-act="coachCreateInvite">${esc(t('coach.createCode'))}</button>`);
}
async function createInvite() {
  const label = $('#invLabel').value.trim();
  try {
    const r = await coach.createInvite(label);
    clients = null; render();
    openSheet(sheetHead(esc(t('coach.codeReady'))) + `<p class="muted small">${esc(t('coach.codeReadySub'))}</p><div class="codebox">${esc(r.invite_code)}</div><button type="button" class="btn block" data-act="coachShareCode" data-arg="${esc(r.invite_code)}">${ic('link', 's')} ${esc(t('coach.shareCode'))}</button>`);
  } catch (e) {
    toast(String(e?.message || '').includes('client_limit') ? t('coach.limit') : t('common.error'));
  }
}
async function shareCode(code) {
  const text = t('coach.inviteText', {code, url:location.origin + location.pathname});
  try {
    if (navigator.share) await navigator.share({text});
    else {await navigator.clipboard.writeText(text); toast(t('coach.copied'))}
  } catch {}
}
async function revoke(id) {
  if (!await ask(t('coach.revokeTitle'), t('coach.revokeMsg'), t('coach.revoke'), true)) return;
  try {await coach.revokeLink(id); closeSheet(); clients = null; render()} catch {toast(t('common.error'))}
}

/* ---------- ficha do cliente ---------- */
let cur = null;
async function clientSheet(linkId) {
  const c = clients?.find(x => x.link_id === linkId); if (!c) return;
  cur = {c, data:null};
  openSheet(sheetHead(esc(c.label || t('coach.client')), esc(t('coach.since', {d:c.accepted_at ? dShort(c.accepted_at) : '—'}))) + `<div id="clientBody"><div class="empty">${esc(t('common.loading'))}</div></div>`);
  if (c.share_data) {
    try {cur.data = await coach.clientData(c.client_id)} catch {cur.data = null}
  }
  const b = $('#clientBody'); if (!b) return;
  const d = cur.data;
  b.innerHTML = `${!c.share_data ? `<div class="notice small" style="margin-bottom:12px">${esc(t('coach.notSharingLong'))}</div>` : ''}
    ${d ? `<div class="grid2"><div class="card stat"><span class="k">${ic('flame', 's')} ${esc(t('coach.sessions30'))}</span><span class="v">${c.sessions_30d ?? 0}</span></div><div class="card stat"><span class="k">${ic('scale', 's')} ${esc(t('stats.weight'))}</span><span class="v">${c.last_weight ? nf(c.last_weight) : '—'}</span></div></div>
    <h4 style="margin:14px 0 6px">${esc(t('coach.recent'))}</h4>${d.sessions.slice(0, 8).map(s => `<div class="log" style="cursor:default"><div class="ic">${esc(s.workoutId || '•')}</div><div class="grow"><b>${new Date(s.d).toLocaleDateString(locale(), {weekday:'short', day:'numeric', month:'short'})}</b><div class="muted tiny">${esc(t('progress.sessionLine', {s:sessionSetsDone(s), v:nf(sessionVolume(s), 0)}))}${s.rpe ? ' • ' + esc(t('progress.effort', {n:s.rpe})) : ''}${s.note ? ' • ' + esc(s.note.slice(0, 60)) : ''}</div></div></div>`).join('') || `<div class="empty">${esc(t('progress.sessionsEmpty'))}</div>`}` : ''}
    <button type="button" class="btn block" style="margin-top:14px" data-act="coachAssign">${ic('spark', 's')} ${esc(t('coach.assign'))}</button>
    <button type="button" class="btn dangerghost block" style="margin-top:8px" data-act="coachRevoke" data-arg="${c.link_id}">${esc(t('coach.revoke'))}</button>`;
}

let AA = null;
function assignForm() {
  AA = AA || {goal:'muscle', level:'intermediate', location:'gym', equipment:[], days:3, minutes:50, limits:[]};
  const sel = (k, opts, lab) => `<label>${esc(t(lab))}</label><select class="field" data-change="coachAF" data-k="${k}">${opts.map(([v, l]) => `<option value="${v}" ${String(AA[k]) === String(v) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  openSheet(sheetHead(esc(t('coach.assign')), esc(cur?.c.label || '')) + `<div class="form">
    ${sel('goal', GOALS.map(g => [g, t('goal.' + g)]), 'ob.goal.title')}
    ${sel('level', LEVELS.map(g => [g, t('level.' + g)]), 'ob.level.title')}
    ${sel('location', LOCATIONS.map(g => [g, t('place.' + g)]), 'ob.place.title')}
    ${AA.location !== 'gym' ? `<div class="chips">${HOME_EQUIPMENT.map(k => `<button type="button" class="chip ${AA.equipment.includes(k) ? 'on' : ''}" data-act="coachAEq" data-arg="${k}">${esc(t('eq.' + k))}</button>`).join('')}</div>` : ''}
    <div class="grid2"><div>${sel('days', [2, 3, 4, 5, 6].map(n => [n, String(n)]), 'coach.daysWeek')}</div><div>${sel('minutes', [30, 40, 50, 60, 75, 90].map(n => [n, n + ' min']), 'coach.minutes')}</div></div>
    <label for="asgMsg">${esc(t('coach.message'))}</label><textarea class="field" id="asgMsg" maxlength="500" placeholder="${esc(t('coach.messagePh'))}"></textarea></div>
    <button type="button" class="btn block" data-act="coachSend">${ic('check', 's')} ${esc(t('coach.send'))}</button>`);
}
async function sendAssignment() {
  const plan = generatePlan({...AA, days:+AA.days, minutes:+AA.minutes}, {seed:Date.now()});
  plan.id = uuid(); plan.source = 'coach';
  try {await coach.assignPlan(cur.c.client_id, plan, $('#asgMsg').value.trim()); closeSheet(); toast(t('coach.sent'))}
  catch {toast(t('common.error'))}
}

acts({
  adoptAssignment:id => adoptAssignment(id), dismissAssignment:id => dismissAssignment(id),
  coachReload:() => {clients = null; render()},
  coachInvite:invite, coachCreateInvite:createInvite,
  coachShareCode:c => shareCode(c), coachRevoke:id => revoke(id),
  coachClient:id => clientSheet(id), coachAssign:assignForm, coachSend:sendAssignment,
  coachAF:(v, el) => {AA[el.dataset.k] = v; if (el.dataset.k === 'location') assignForm()},
  coachAEq:k => {AA.equipment = AA.equipment.includes(k) ? AA.equipment.filter(x => x !== k) : [...AA.equipment, k]; assignForm()},
});
registerView('coach', {render});
export const resetCoachCache = () => {clients = null; assignments = null};
