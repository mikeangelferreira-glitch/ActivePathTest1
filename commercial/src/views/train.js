/* Treino guiado: preparação (check-in), aquecimento, registo de séries, pausas, HIIT final,
   retorno à calma e resumo (esforço, notas, recordes, partilha). */
import {$, $$, esc, ic, fmtClock, uuid} from '../core/util.js';
import {t, nf, dLong, getLang} from '../i18n/index.js';
import {state, save, activePlan, upsert} from '../core/store.js';
import {acts, act, openSheet, closeSheet, sheetHead, toast, ask, ringSVG, setRing, stage, thumb, mountThumbs, confetti, lockBadge} from '../core/ui.js';
import {beep, speak, vibe, wakeOn, wakeOff} from '../core/audio.js';
import {registerView, go, nav} from '../app.js';
import {EXERCISES, MOVES, WARMUP, COOLDOWN, moveText} from '../data/exercises.js';
import {prescribe, progression} from '../engine/adaptive.js';
import {estimateMinutes} from '../engine/planner.js';
import {prsFor, sessionVolume, sessionSetsDone, computeAchievements, allWeights} from '../engine/stats.js';
import {can} from '../services/billing.js';
import {scheduleSync} from '../services/cloud.js';
import {healthSaveWorkout, shareImage} from '../services/native.js';
import {exName, techHTML, repsLabel, alternativesFor} from './plan.js';
import {workoutName, resetHomePick} from './home.js';
import {startFinisher} from './hiit.js';
import {openPaywall} from './account.js';

let W = {stage:null};              // estado do ecrã de treino
let P = null;                       // prescrição em preparação (antes de começar)
let checkin = {sleep:3, energy:3, soreness:2};
let clockInt = null, pendingId = null, achBefore = null;

const draft = () => state.draft;
const item = k => draft()?.items?.[k] || {sets:2, reps:[8, 12], rest:60};
const repRange = k => item(k).reps;

/* ---------- preparação ---------- */
export function preWorkout(wid) {
  const plan = activePlan(); if (!plan) return;
  if (state.draft) {
    ask(t('train.unfinishedTitle'), t('train.unfinishedMsg'), t('train.startNew'), true).then(ok => {if (ok) {state.draft = null; save(); preWorkout(wid)}});
    return;
  }
  P = {wid, plan};
  W = {stage:'pre'};
  go('train');
}

function renderPre() {
  const v = $('#v-train'), {plan, wid} = P;
  const adaptive = can('adaptive');
  const pr = prescribe(state, plan, wid, {adaptive, checkin:adaptive && can('checkin') ? checkin : null});
  P.pr = pr;
  const w = pr.workout;
  v.innerHTML = trainBar(`${t('plan.workout')} ${w.id}`) + `<div class="trainbody"><div class="exhead"><div class="kick">${esc(t('plan.workout'))} ${w.id} • ${esc(t('home.weekOf', {w:Math.min(pr.flags.week, plan.weeks), n:plan.weeks}))}</div><h2>${esc(t('focus.' + w.key))}</h2><p class="muted" style="margin:6px 0 0">~${estimateMinutes(pr.items, {finisher:w.finisher, warmup:state.prefs.warmup, cooldown:state.prefs.cooldown})} min</p></div>
    ${checkinCard(adaptive)}
    ${pr.notes.length ? `<div class="notice small" style="margin-bottom:12px">${pr.notes.map(n => `<div>${ic('info', 's')} ${esc(t(n.key, n.params))}</div>`).join('')}</div>` : ''}
    <div class="card" style="margin-bottom:12px">${sw('warmup', t('train.warmup'), t('train.warmupSub'))}${sw('cooldown', t('train.cooldown'), t('train.cooldownSub'))}</div>
    <div class="stack" style="padding:0">${pr.items.map((it, i) => {const e = EXERCISES[it.ex]; return `<div class="exrow" data-act="exSheet" data-arg="${it.ex}">${thumb(e.anim, e.pat)}<div class="grow"><h4><span class="muted">${i + 1}.</span> ${esc(exName(it.ex))}</h4><div class="pills"><span class="pill g">${it.sets} × ${esc(repsLabel(it))}</span>${it.kg ? `<span class="pill">${nf(it.kg)} kg</span>` : ''}<span class="pill">${it.rest}s</span></div></div></div>`}).join('')}
    ${w.finisher ? `<div class="card flat small"><b>${esc(t('plan.after'))}</b> <span class="muted">${esc(t('plan.finisher', {r:w.finisher.rounds, w:w.finisher.work, p:w.finisher.rest}))}</span></div>` : ''}
    <div class="dangerbox">${esc(t('train.safety'))}</div></div></div>
    <div class="bottombar"><div class="in"><button type="button" class="btn big block" data-act="startWorkout">${ic('play', 's')} ${esc(t('train.start'))}</button></div></div>`;
  mountThumbs(v);
}
const sw = (k, title, sub) => `<div class="switch"><div class="t"><b>${esc(title)}</b><span>${esc(sub)}</span></div><label class="tg"><input type="checkbox" data-change="prefToggle" data-k="${k}" ${state.prefs[k] ? 'checked' : ''}><span></span></label></div>`;

function checkinCard(adaptive) {
  if (!adaptive || !can('checkin')) return `<button type="button" class="card teaser" style="margin-bottom:12px" data-act="paywall" data-arg="checkin"><span class="cic">${ic('heart')}</span><span class="grow"><b>${esc(t('checkin.teaserTitle'))}</b><span class="muted small">${esc(t('checkin.teaserSub'))}</span></span>${lockBadge()}</button>`;
  const row = (k, lo, hi) => `<div class="ci"><div class="row"><b class="grow">${esc(t('checkin.' + k))}</b><span class="muted small">${esc(t('checkin.' + k + 'Val')[checkin[k] - 1])}</span></div><div class="dots5">${[1, 2, 3, 4, 5].map(n => `<button type="button" class="${checkin[k] === n ? 'on' : ''}" data-act="checkin" data-arg="${k}|${n}" aria-label="${n}">${n}</button>`).join('')}</div><div class="row tiny muted"><span class="grow">${esc(lo)}</span><span>${esc(hi)}</span></div></div>`;
  return `<div class="card" style="margin-bottom:12px"><h3>${ic('heart', 's')} ${esc(t('checkin.title'))}</h3><p class="muted small" style="margin:4px 0 8px">${esc(t('checkin.sub'))}</p>${row('sleep', t('checkin.bad'), t('checkin.great'))}${row('energy', t('checkin.low'), t('checkin.high'))}${row('soreness', t('checkin.none'), t('checkin.lots'))}</div>`;
}

function startWorkout() {
  const {plan, pr} = P;
  const items = {}; pr.items.forEach(it => {items[it.ex] = {sets:it.sets, reps:it.reps, rest:it.rest, kg:it.kg, timed:it.timed, uni:it.uni, msg:it.prog?.msg, action:it.prog?.action, last:it.prog?.last}});
  state.draft = {planId:plan.id, workoutId:pr.workout.id, workoutKey:pr.workout.key, order:pr.items.map(i => i.ex), items, exIndex:0, sets:{}, started:new Date().toISOString(), updated:new Date().toISOString(),
    checkin:can('checkin') ? {...checkin} : null, flags:pr.flags, finisher:pr.finisher || null};
  if (can('checkin')) upsert('checkin', {d:new Date().toISOString(), ...checkin});
  save(); wakeOn(); beep(660, .1);
  achBefore = new Set(computeAchievements(state).filter(a => a.unlocked).map(a => a.id));
  if (state.prefs.warmup) {W.stage = 'warm'; startGuided(WARMUP, t('train.warmup'), () => {W.stage = 'ex'; renderTrain()})}
  else W.stage = 'ex';
  renderTrain();
}

export function resumeWorkout() {
  const d = state.draft; if (!d) return;
  W = {stage:'ex'};
  d.exIndex = Math.min(d.order.length - 1, d.exIndex || 0);
  wakeOn(); go('train');
}
async function discardDraft() {
  if (!(await ask(t('train.discardTitle'), t('train.discardMsg'), t('home.discard'), true))) return;
  state.draft = null; save(); go('home'); toast(t('train.discarded'));
}
function saveDraft() {if (state.draft) {state.draft.updated = new Date().toISOString(); save()}}

async function exitTrain() {
  if (W.stage === 'pre' || W.stage === 'sum') {go('home'); return}
  if (W.stage === 'cool') {stopGuided(); showSummary(); return}
  if (!(await ask(t('train.exitTitle'), t('train.exitMsg'), t('train.exit')))) return;
  stopGuided(); if (W.stage === 'ex') storeSets(); saveDraft(); clearInterval(clockInt); wakeOff(); go('home');
}

function trainBar(title, segs = '') {
  const el = state.draft ? (Date.now() - new Date(state.draft.started)) / 1000 : 0;
  return `<div class="tbar"><div class="row"><button type="button" class="iconbtn" data-act="exitTrain" aria-label="${esc(t('train.exit'))}">${ic('x')}</button><div class="grow"><div class="ttl">${esc(title)}</div><div class="clock" id="tclock">${state.draft ? fmtClock(el) : ''}</div></div>${W.stage === 'ex' ? `<button type="button" class="iconbtn" data-act="exList" aria-label="${esc(t('train.list'))}">${ic('list')}</button>` : ''}${(W.stage === 'warm' || W.stage === 'cool') && GD ? `<button type="button" class="btn ghost sm" data-act="skipGuided">${esc(t('train.skip'))}</button>` : ''}</div>${segs}</div>`;
}
function tickClock() {
  clearInterval(clockInt);
  clockInt = setInterval(() => {const c = $('#tclock'); if (!c || !state.draft) return; c.textContent = fmtClock((Date.now() - new Date(state.draft.started)) / 1000)}, 1000);
}

function renderTrain() {
  if (nav.cur !== 'train') return;
  tickClock();
  if (W.stage === 'pre') return renderPre();
  if (W.stage === 'warm' || W.stage === 'cool') return renderGuided();
  if (W.stage === 'ex') return state.draft ? renderExercise() : go('home');
  if (W.stage === 'sum') return renderSummary();
  go('home');
}

/* ---------- exercício ---------- */
const segsHTML = () => {const d = draft(); return `<div class="segs">${d.order.map((k, i) => {const s = d.sets[k] || [], n = item(k).sets, dn = s.filter(x => x.done).length; return `<i class="${dn >= n ? 'd' : i === d.exIndex ? 'c' : ''}"></i>`}).join('')}</div>`};

function renderExercise() {
  const v = $('#v-train'), d = draft(), k = d.order[d.exIndex], e = EXERCISES[k], it = item(k), i = d.exIndex, n = it.sets, last = i === d.order.length - 1;
  const saved = d.sets[k] || [], st = stage(e.anim);
  const unit = e.timed ? 's' : t('train.repsShort');
  let rows = '';
  for (let s = 0; s < n; s++) {
    const x = saved[s] || {};
    const lastKg = it.last?.sets?.[s]?.kg ?? it.last?.sets?.at(-1)?.kg;
    const kgVal = x.kg != null && x.kg !== '' ? x.kg : (it.kg ?? lastKg ?? '');
    rows += `<div class="set ${x.done ? 'done' : ''}" id="set${s}"><span class="n">${s + 1}</span>${!e.load ? `<div class="step bw">${esc(e.timed ? t('train.hold') : t('tech.bodyweight'))}</div>` : `<div class="step"><button type="button" data-act="stepV" data-arg="${s}|kg|-1" aria-label="−">−</button><input id="kg${s}" inputmode="decimal" type="number" step="0.5" min="0" value="${kgVal}" placeholder="kg" data-input="setChanged" data-s="${s}"><button type="button" data-act="stepV" data-arg="${s}|kg|1" aria-label="+">+</button></div>`}<div class="step"><button type="button" data-act="stepV" data-arg="${s}|rp|-1" aria-label="−">−</button><input id="rp${s}" inputmode="numeric" type="number" min="1" value="${x.reps || ''}" placeholder="${it.reps[0]}" data-input="setChanged" data-s="${s}"><button type="button" data-act="stepV" data-arg="${s}|rp|1" aria-label="+">+</button></div>${e.timed && !x.done ? `<button type="button" class="chk" data-act="holdTimer" data-arg="${s}" aria-label="${esc(t('train.startHold'))}">${ic('timer')}</button>` : `<button type="button" class="chk" data-act="completeSet" data-arg="${s}" aria-label="${esc(t('train.markSet', {n:s + 1}))}">${ic('check')}</button>`}</div>`;
  }
  const msg = it.msg ? t(it.msg.key, {...it.msg.params, ex:it.msg.params?.ex ? exName(it.msg.params.ex) : ''}) : '';
  const lastTxt = it.last ? t('train.lastTime', {d:new Date(it.last.d).toLocaleDateString(getLang() === 'pt' ? 'pt-PT' : 'en-GB', {day:'2-digit', month:'short'}), s:it.last.sets.map(x => (e.load ? nf(x.kg) + ' kg × ' : '') + x.reps + (e.timed ? ' s' : '')).join(' • ')}) : '';
  const up = ['increase', 'harder', 'addtime'].includes(it.action);
  v.innerHTML = trainBar(`${t('plan.workout')} ${d.workoutId} • ${i + 1}/${d.order.length}`, segsHTML()) + `<div class="trainbody">${st.html || `<div class="noanimbox big">${ic('db', 'l')}<span>${esc(t('tech.noAnim'))}</span></div>`}
    <div class="exhead"><div class="kick">${esc(t('train.exerciseOf', {i:i + 1, n:d.order.length}))}</div><h2>${esc(exName(k))}</h2><div class="pills" style="margin-top:8px"><span class="pill g">${n} × ${esc(repsLabel({...it, ex:k}))}</span><span class="pill">${ic('clock', 's')} ${it.rest}s</span><button type="button" class="pill" style="cursor:pointer" data-act="swapSession">${ic('swap', 's')} ${esc(t('train.swap'))}</button></div></div>
    ${msg ? `<div class="lastinfo">${ic(up ? 'trophy' : 'info', 's')}<div>${lastTxt ? `<span class="muted">${esc(lastTxt)}</span><br>` : ''}<b>${esc(msg)}</b></div></div>` : ''}
    <div class="sethead"><span>${esc(t('train.set'))}</span><span style="text-align:center">${e.load ? esc(t('train.load')) : ''}</span><span style="text-align:center">${esc(unit)}</span><span style="text-align:center">${esc(t('train.done'))}</span></div>
    <div class="sets">${rows}</div>
    <details class="tech"><summary>${ic('info', 's')} ${esc(t('train.techSummary'))}</summary>${techHTML(k)}</details>
    </div><div class="bottombar"><div class="in"><button type="button" class="btn ghost" data-act="prevExercise" ${i === 0 ? 'disabled style="opacity:.4"' : ''} aria-label="${esc(t('common.back'))}">${ic('left')}</button><button type="button" class="btn big grow" data-act="nextExercise">${esc(last ? t('train.finishStrength') : t('train.next'))} ${ic(last ? 'check' : 'right', 's')}</button></div></div>`;
  st.mount();
}

function readSet(s) {
  const k = draft().order[draft().exIndex], e = EXERCISES[k];
  const kg = !e.load ? 0 : $('#kg' + s)?.value, rp = $('#rp' + s)?.value;
  return {kg:kg === '' ? '' : +kg, reps:rp === '' || rp == null ? 0 : +rp, done:$('#set' + s)?.classList.contains('done') || false};
}
function storeSets() {
  const d = draft(); if (!d || W.stage !== 'ex') return;
  const k = d.order[d.exIndex], n = item(k).sets, a = [];
  for (let s = 0; s < n; s++) {const r = readSet(s); a.push({kg:r.kg === '' ? 0 : r.kg, reps:r.reps, done:r.done})}
  d.sets[k] = a;
}
function setChanged(v, el) {
  const s = +el.dataset.s, r = readSet(s);
  if (r.done && (!(r.reps > 0) || r.kg === '')) $('#set' + s).classList.remove('done');
  storeSets(); saveDraft();
}
function stepV(arg) {
  const [s, f, dd] = arg.split('|'), d = +dd, el = $('#' + f + s); if (!el) return;
  const k = draft().order[draft().exIndex];
  let v = parseFloat(el.value);
  if (!Number.isFinite(v)) v = f === 'kg' ? 0 : repRange(k)[0] - d;
  const step = f === 'kg' ? (v >= 10 ? 1 : .5) : (EXERCISES[k].timed ? 5 : 1);
  el.value = Math.max(f === 'kg' ? 0 : 1, +(v + d * step).toFixed(1));
  setChanged(null, {dataset:{s}});
}
function completeSet(sArg) {
  const s = +sArg, row = $('#set' + s), d = draft(), k = d.order[d.exIndex], e = EXERCISES[k], it = item(k);
  if (row.classList.contains('done')) {row.classList.remove('done'); storeSets(); saveDraft(); return}
  const r = readSet(s);
  if (!(r.reps > 0)) {$('#rp' + s).focus(); toast(e.timed ? t('train.needSeconds') : t('train.needReps')); return}
  if (e.load && (r.kg === '' || !Number.isFinite(+r.kg))) {$('#kg' + s).focus(); toast(t('train.needKg')); return}
  row.classList.add('done'); vibe(30); beep(990, .08, .12); storeSets(); saveDraft();
  const n = it.sets, nextOpen = [...Array(n).keys()].find(x => !$('#set' + x).classList.contains('done'));
  if (nextOpen != null && e.load) {const nk = $('#kg' + nextOpen); if (nk && nk.value === '') nk.value = r.kg}
  if (nextOpen != null) startRest(it.rest, {label:exName(k), sub:t('train.setOf', {i:nextOpen + 1, n}), anim:e.anim, pat:e.pat});
  else {
    const nx = d.order[d.exIndex + 1];
    if (nx) startRest(Math.max(45, it.rest), {label:exName(nx), sub:t('train.nextExercise'), anim:EXERCISES[nx].anim, pat:EXERCISES[nx].pat, advance:true});
    else {speak(t('voice.lastSet')); toast(t('train.strengthDone'))}
  }
}
function prevExercise() {const d = draft(); if (d.exIndex > 0) {storeSets(); d.exIndex--; saveDraft(); renderTrain(); scrollTo(0, 0)}}
async function nextExercise() {
  storeSets();
  const d = draft(), k = d.order[d.exIndex], n = item(k).sets, dn = (d.sets[k] || []).filter(x => x.done).length;
  if (dn < n && !(await ask(t('train.setsLeftTitle'), t('train.setsLeftMsg', {a:dn, b:n}), t('train.advance')))) return;
  if (d.exIndex < d.order.length - 1) {d.exIndex++; saveDraft(); renderTrain(); scrollTo(0, 0); speak(t('voice.nextExercise', {n:exName(d.order[d.exIndex])}))}
  else finishStrength();
}
function exList() {
  const d = draft();
  openSheet(sheetHead(esc(t('train.list'))) + `<div class="stack" style="padding:0">${d.order.map((k, i) => {const s = (d.sets[k] || []).filter(x => x.done).length, n = item(k).sets; return `<button type="button" class="exrow" data-act="jumpTo" data-arg="${i}">${thumb(EXERCISES[k].anim, EXERCISES[k].pat)}<div class="grow"><h4>${i + 1}. ${esc(exName(k))}</h4><span class="pill ${s >= n ? 'g' : ''}">${s >= n ? '✓ ' : ''}${s}/${n} ${esc(t('train.sets'))}</span></div></button>`}).join('')}</div>`);
}
function swapSession() {
  const d = draft(), k = d.order[d.exIndex];
  const alts = alternativesFor(k, activePlan(), d.order);
  openSheet(sheetHead(esc(t('train.swapTitle'))) + `<p class="muted small" style="margin-top:0">${esc(t('train.swapSub'))}</p><div class="stack" style="padding:0">${alts.map(a => `<button type="button" class="exrow" data-act="doSwapSession" data-arg="${a}">${thumb(EXERCISES[a].anim, EXERCISES[a].pat)}<div class="grow"><h4>${esc(exName(a))}</h4></div></button>`).join('') || `<div class="empty">${esc(t('plan.noAlt'))}</div>`}</div>`);
}
function doSwapSession(a) {
  storeSets();
  const d = draft(), k = d.order[d.exIndex];
  if (d.sets[k] && !d.sets[k].some(x => x.done)) delete d.sets[k];
  const e = EXERCISES[a], old = d.items[k];
  const reps = e.timed && !old.timed ? [20, 40] : !e.timed && old.timed ? [8, 12] : old.reps;
  const prog = progression(state, a, {ex:a, sets:old.sets, reps}, {adaptive:can('adaptive')});
  d.items[a] = {...old, reps, timed:e.timed ? 1 : undefined, uni:e.uni ? 1 : undefined, kg:prog.kg, msg:prog.msg, action:prog.action, last:prog.last};
  d.order[d.exIndex] = a; saveDraft(); closeSheet(); renderTrain(); toast(t('train.swapped'));
}

/* ---------- concluir a parte de força ---------- */
function finishStrength() {
  clearInterval(clockInt);
  const d = draft(), sets = {}, prescribed = {};
  d.order.forEach(k => {if (d.sets[k]) sets[k] = d.sets[k]; prescribed[k] = {sets:d.items[k].sets, reps:d.items[k].reps, kg:d.items[k].kg ?? null}});
  const s = {id:uuid(), d:new Date().toISOString(), planId:d.planId, workoutId:d.workoutId, workoutKey:d.workoutKey, order:d.order, sets, prescribed, rpe:null, tabata:false, started:d.started, checkin:d.checkin, flags:d.flags, warmup:!!state.prefs.warmup};
  upsert('session', s);
  pendingId = s.id; state.draft = null; save();
  if (d.finisher) {speak(t('voice.finisher')); W.stage = 'finisher'; startFinisher(d.finisher, {onDone:afterFinisher, sessionId:s.id})}
  else afterFinisher();
}
function afterFinisher(tabataDone) {
  if (tabataDone && pendingId) {const s = state.sessions.find(x => x.id === pendingId); if (s) upsert('session', {id:s.id, tabata:true})}
  if (state.prefs.cooldown) startCooldown(); else showSummary();
}
function startCooldown() {
  W.stage = 'cool'; go('train');
  startGuided(COOLDOWN, t('train.cooldown'), () => {const s = state.sessions.find(x => x.id === pendingId); if (s) upsert('session', {id:s.id, cooldown:true}); showSummary()});
}
function showSummary() {W.stage = 'sum'; go('train')}

/* ---------- pausa entre séries / isometria ---------- */
let restInt = null, restEnd = 0, restTotal = 0, restCtx = null, restWarn = false, restLast = -1;
function startRest(sec, ctx) {
  restCtx = ctx; restTotal = sec; restEnd = Date.now() + sec * 1000; restWarn = false; restLast = -1;
  const o = $('#rest'), hold = ctx.hold;
  o.innerHTML = `<div class="restcard"><div class="muted small" style="font-weight:800;letter-spacing:.08em;text-transform:uppercase">${esc(hold ? t('train.hold') : t('train.rest'))}</div><div class="ring">${ringSVG('restRing')}<div class="mid"><div class="t" id="restT">${fmtClock(sec)}</div><div class="s" id="restS">${esc(hold ? t('train.holdOn') : t('train.restOn'))}</div></div></div>
    ${hold ? '' : `<div class="nextup">${thumb(ctx.anim, ctx.pat)}<div class="grow"><div class="muted tiny" style="font-weight:800;text-transform:uppercase;letter-spacing:.06em">${esc(t('train.upNext'))} • ${esc(ctx.sub)}</div><b>${esc(ctx.label)}</b></div></div>
    <div class="row"><button type="button" class="btn ghost grow" data-act="addRest" data-arg="-15">−15 s</button><button type="button" class="btn ghost grow" data-act="addRest" data-arg="15">+15 s</button></div>`}
    <button type="button" class="btn block big" id="restGo" style="margin-top:8px" data-act="endRest">${esc(hold ? t('train.stopHold') : t('train.skipRest'))}</button></div>`;
  o.classList.add('on'); mountThumbs(o);
  speak(hold ? t('voice.hold', {n:sec}) : t('voice.rest', {n:sec}));
  clearInterval(restInt); restInt = setInterval(restTick, 200); restTick();
}
function restTick() {
  const n = Math.max(0, Math.ceil((restEnd - Date.now()) / 1000));
  setRing('restRing', (restEnd - Date.now()) / 1000 / restTotal, n <= 5 ? 'var(--amber)' : '');
  if (n === restLast) return; restLast = n;
  const el = $('#restT'); if (el) el.textContent = fmtClock(n);
  if (n === 5 && !restWarn && !restCtx?.hold) {restWarn = true; speak(t('voice.fiveSeconds')); vibe([80, 60, 80])}
  else if (n > 0 && n <= 3) beep(740, .09);
  if (n <= 0) {
    clearInterval(restInt); restInt = null; beep(1046, .35, .22); vibe([200, 90, 200]);
    if (restCtx?.hold) {endRest(true); return}
    $('#restS').textContent = t('train.ready');
    $('#restGo').textContent = restCtx?.advance ? t('train.goNext') : t('train.startNextSet');
    speak(restCtx?.advance ? t('voice.restDoneNext') : t('voice.restDone'));
  }
}
function addRest(d) {
  if (restEnd < Date.now()) restEnd = Date.now();
  restEnd += +d * 1000; restTotal = Math.max(restTotal, (restEnd - Date.now()) / 1000);
  if (!restInt) {restInt = setInterval(restTick, 200); $('#restGo').textContent = t('train.skipRest'); $('#restS').textContent = t('train.restOn')}
  restLast = -1; restTick();
}
function endRest(auto) {
  const ctx = restCtx;
  const elapsed = ctx?.hold ? Math.round(restTotal - Math.max(0, (restEnd - Date.now()) / 1000)) : 0;
  clearInterval(restInt); restInt = null; restEnd = 0; $('#rest').classList.remove('on'); $('#rest').innerHTML = ''; restCtx = null;
  if (ctx?.hold) {const el = $('#rp' + ctx.set); if (el) {el.value = auto === true ? ctx.target : Math.max(1, elapsed); storeSets(); completeSet(ctx.set)} return}
  if (ctx?.advance && W.stage === 'ex') {storeSets(); const d = draft(); d.exIndex = Math.min(d.order.length - 1, d.exIndex + 1); saveDraft(); renderTrain(); scrollTo(0, 0)}
}
function holdTimer(s) {
  const k = draft().order[draft().exIndex], it = item(k);
  const target = +($('#rp' + s)?.value || 0) || it.reps[0];
  startRest(target, {hold:true, set:+s, target});
}

/* ---------- sessões guiadas (aquecimento / retorno à calma) ---------- */
let GD = null;
function startGuided(list, title, onDone) {stopGuided(); GD = {list, title, idx:0, onDone, paused:false}; guidedStep(0)}
function guidedStep(i) {
  if (!GD) return;
  if (i >= GD.list.length) {const f = GD.onDone; stopGuided(); beep(1046, .3); f && f(); return}
  GD.idx = i; const [k, sec] = GD.list[i];
  GD.total = sec; GD.end = Date.now() + sec * 1000; GD.paused = false; GD.last = -1;
  speak(moveText(k, getLang()).n + '. ' + t('voice.seconds', {n:sec})); beep(880, .12);
  renderGuided(); clearInterval(GD.int); GD.int = setInterval(guidedTick, 200);
}
function guidedTick() {
  if (!GD || GD.paused) return;
  const left = (GD.end - Date.now()) / 1000, n = Math.max(0, Math.ceil(left));
  setRing('gRing', left / GD.total);
  if (n === GD.last) return; GD.last = n;
  const el = $('#gT'); if (el) el.textContent = fmtClock(n);
  if (n > 0 && n <= 3) beep(700, .08);
  const [k] = GD.list[GD.idx];
  if (MOVES[k]?.side && n === Math.round(GD.total / 2)) speak(t('voice.switchSide'));
  if (n <= 0) guidedStep(GD.idx + 1);
}
function guidedPause() {
  if (!GD) return;
  if (GD.paused) {GD.end = Date.now() + GD.rem * 1000; GD.paused = false} else {GD.rem = (GD.end - Date.now()) / 1000; GD.paused = true}
  const b = $('#gPP'); if (b) b.innerHTML = ic(GD.paused ? 'play' : 'pause') + ' ' + esc(GD.paused ? t('train.resume') : t('train.pause'));
}
function skipGuided() {if (!GD) return; const f = GD.onDone; stopGuided(); f && f()}
function stopGuided() {if (GD) clearInterval(GD.int); GD = null}
function renderGuided() {
  if (!GD || nav.cur !== 'train') return;
  const v = $('#v-train'), [k, sec] = GD.list[GD.idx], m = MOVES[k], mt = moveText(k, getLang()), nx = GD.list[GD.idx + 1], st = stage(m.anim);
  v.innerHTML = trainBar(GD.title, `<div class="segs">${GD.list.map((x, i) => `<i class="${i < GD.idx ? 'd' : i === GD.idx ? 'c' : ''}"></i>`).join('')}</div>`) + `<div class="trainbody">${st.html}
    <div class="exhead" style="text-align:center"><div class="kick">${esc(GD.title)} • ${GD.idx + 1} / ${GD.list.length}</div><h2>${esc(mt.n)}</h2><p class="muted" style="margin:6px 0 0">${esc(mt.cue)}</p></div>
    <div class="ring" style="width:170px;height:170px">${ringSVG('gRing', 170, 10)}<div class="mid"><div class="t" id="gT" style="font-size:44px">${fmtClock(sec)}</div><div class="s">${esc(t('train.remaining'))}</div></div></div>
    ${nx ? `<div class="lastinfo">${thumb(MOVES[nx[0]].anim)}<div><span class="muted tiny" style="font-weight:800;text-transform:uppercase">${esc(t('train.upNext'))}</span><br><b>${esc(moveText(nx[0], getLang()).n)}</b> <span class="muted">• ${nx[1]} s</span></div></div>` : ''}
    </div><div class="bottombar"><div class="in"><button type="button" class="btn ghost grow" id="gPP" data-act="guidedPause">${ic('pause')} ${esc(t('train.pause'))}</button><button type="button" class="btn grow" data-act="guidedNext">${esc(nx ? t('train.next') : t('train.finish'))} ${ic('right', 's')}</button></div></div>`;
  st.mount(); mountThumbs(v);
}

/* ---------- resumo ---------- */
function renderSummary() {
  const v = $('#v-train'), s = state.sessions.find(x => x.id === pendingId);
  if (!s) {go('home'); return}
  const plan = state.plans.find(p => p.id === s.planId);
  const dur = s.started ? Math.round((new Date(s.completedAt || Date.now()) - new Date(s.started)) / 60000) : null;
  const prs = prsFor(state, s);
  v.innerHTML = `<div class="summary"><div class="hero2"><div class="medal">${ic('trophy', 'l')}</div><h2>${esc(t('sum.title'))}</h2><p class="muted" style="margin:6px 0 0">${esc(workoutName(plan, s.workoutId))} • ${esc(dLong(s.d))}</p></div>
    <div class="stack"><div class="grid2"><div class="card stat"><span class="k">${ic('check', 's')} ${esc(t('stats.sets'))}</span><span class="v">${sessionSetsDone(s)}</span></div><div class="card stat"><span class="k">${ic('db', 's')} ${esc(t('stats.volume'))}</span><span class="v">${nf(sessionVolume(s), 0)}</span><span class="tiny muted">kg·rep</span></div><div class="card stat"><span class="k">${ic('clock', 's')} ${esc(t('stats.duration'))}</span><span class="v">${dur != null && dur < 300 ? dur + '<small style="font-size:14px"> min</small>' : '—'}</span></div><div class="card stat"><span class="k">${ic('timer', 's')} HIIT</span><span class="v">${s.tabata ? '✓' : '—'}</span></div></div>
    ${prs.length ? `<div class="card"><h3>${ic('trophy', 's')} ${esc(t('sum.prs'))}</h3>${prs.map(p => `<div class="pr"><div class="tro">${ic('trophy', 's')}</div><div class="grow"><b>${esc(exName(p.k))}</b></div><b>${p.kg != null ? nf(p.kg) + ' kg' : p.reps + (p.timed ? ' s' : ' reps')}</b></div>`).join('')}</div>` : ''}
    <div class="card"><h3>${esc(t('sum.effort'))}</h3><p class="muted small" style="margin:0">${esc(t('sum.effortSub'))}</p><div class="rpe">${Array.from({length:10}, (_, i) => `<button type="button" class="${s.rpe === i + 1 ? 'on' : ''}" data-act="setRPE" data-arg="${i + 1}">${i + 1}</button>`).join('')}</div>
    <div class="form" style="margin-top:12px"><label>${esc(t('sum.notes'))}</label><textarea class="field" id="sumNote" placeholder="${esc(t('common.optional'))}" maxlength="1000">${esc(s.note || '')}</textarea></div></div>
    <button type="button" class="btn ghost block" data-act="shareSession">${ic('up', 's')} ${esc(t('sum.share'))}</button>
    <button type="button" class="btn big block" data-act="finishSummary">${esc(t('sum.save'))}</button></div></div>`;
  confetti();
}
function setRPE(n) {
  const s = state.sessions.find(x => x.id === pendingId); if (!s) return;
  upsert('session', {id:s.id, rpe:+n});
  $$('.rpe button').forEach((b, i) => b.classList.toggle('on', i + 1 === +n));
}
async function finishSummary() {
  const s = state.sessions.find(x => x.id === pendingId);
  if (s) {
    upsert('session', {id:s.id, note:$('#sumNote').value.trim(), completedAt:s.completedAt || new Date().toISOString()});
    healthSaveWorkout(s, allWeights(state).at(-1)?.v);
  }
  const now = computeAchievements(state).filter(a => a.unlocked && !achBefore?.has(a.id));
  pendingId = null; W = {stage:null}; wakeOff(); resetHomePick(); scheduleSync();
  go('home');
  toast(now.length ? t('ach.unlocked', {n:t('ach.' + now[0].id + '.n')}) : t('sum.saved'));
}

/* cartão de partilha (sem dados pessoais além do que o utilizador escolhe partilhar) */
async function shareSession() {
  const s = state.sessions.find(x => x.id === pendingId); if (!s) return;
  const plan = state.plans.find(p => p.id === s.planId);
  const c = document.createElement('canvas'); c.width = 1080; c.height = 1350;
  const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 1080, 1350); g.addColorStop(0, '#12344d'); g.addColorStop(1, '#159a6d');
  x.fillStyle = g; x.fillRect(0, 0, 1080, 1350);
  x.fillStyle = '#fff'; x.textAlign = 'left';
  x.font = '800 54px system-ui,sans-serif'; x.fillText('ActivePath', 80, 140);
  x.font = '500 30px system-ui,sans-serif'; x.globalAlpha = .8; x.fillText('Your path. Your pace. Your progress.', 80, 190); x.globalAlpha = 1;
  x.font = '800 84px system-ui,sans-serif'; x.fillText(t('sum.shareTitle'), 80, 380);
  x.font = '600 40px system-ui,sans-serif'; x.fillText(workoutName(plan, s.workoutId), 80, 450);
  const stats = [[t('stats.sets'), sessionSetsDone(s)], [t('stats.volume'), nf(sessionVolume(s), 0) + ' kg'], [t('stats.duration'), s.started ? Math.round((Date.now() - new Date(s.started)) / 60000) + ' min' : '—']];
  stats.forEach(([k, v], i) => {x.globalAlpha = .75; x.font = '600 32px system-ui'; x.fillText(k, 80 + i * 320, 600); x.globalAlpha = 1; x.font = '800 64px system-ui'; x.fillText(String(v), 80 + i * 320, 680)});
  const prs = prsFor(state, s).slice(0, 4);
  if (prs.length) {x.font = '800 44px system-ui'; x.fillText('🏆 ' + t('sum.prs'), 80, 820); x.font = '600 36px system-ui'; prs.forEach((p, i) => x.fillText(`${exName(p.k)} — ${p.kg != null ? nf(p.kg) + ' kg' : p.reps}`, 80, 890 + i * 60))}
  x.font = '600 30px system-ui'; x.globalAlpha = .7; x.fillText(new Date(s.d).toLocaleDateString(), 80, 1270);
  await shareImage(c, t('sum.shareText'));
}

acts({
  preWorkout:wid => preWorkout(wid), startWorkout, resumeWorkout, discardDraft, exitTrain,
  prefToggle:(v, el) => {state.prefs[el.dataset.k] = v; save()},
  checkin:arg => {const [k, n] = arg.split('|'); checkin[k] = +n; renderPre()},
  setChanged, stepV, completeSet, prevExercise, nextExercise, exList, swapSession,
  doSwapSession:a => doSwapSession(a),
  jumpTo:i => {closeSheet(); storeSets(); draft().exIndex = +i; saveDraft(); renderTrain()},
  addRest:d => addRest(d), endRest:() => endRest(), holdTimer,
  guidedPause, skipGuided, guidedNext:() => guidedStep(GD.idx + 1),
  setRPE, finishSummary, shareSession,
});

registerView('train', {render:renderTrain, leave() {}});
document.addEventListener('visibilitychange', () => {if (document.visibilityState === 'visible' && restInt) restTick()});
export const trainStage = () => W.stage;
export {showSummary, startCooldown};
