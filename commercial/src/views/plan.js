/* Plano: sessões do plano, biblioteca de exercícios, edição de dias, trocas e renovação. */
import {$, esc, ic} from '../core/util.js';
import {t, getLang, dShort, nf} from '../i18n/index.js';
import {state, activePlan, upsert, setActivePlan} from '../core/store.js';
import {acts, thumb, mountThumbs, openSheet, closeSheet, sheetHead, stage, toast, ask, lockBadge} from '../core/ui.js';
import {registerView, go, rerender} from '../app.js';
import {EXERCISES, exText, hasEquipment} from '../data/exercises.js';
import {estimateMinutes, equipmentFor, nextBlock, planWeek} from '../engine/planner.js';
import {history} from '../engine/adaptive.js';
import {can, regenerationsLeft, noteRegeneration} from '../services/billing.js';
import {startOnboarding} from './onboarding.js';
import {openPaywall} from './account.js';

let tab = null, libFilter = 'all', libMine = true;
const GROUPS = {legs:['squat', 'lunge', 'hinge', 'glute', 'hamcurl', 'calf'], push:['hpush', 'vpush', 'triceps', 'delts'], pull:['hpull', 'vpull', 'backext', 'reardelt', 'biceps'], core:['core']};
const L = () => getLang();
export const exName = k => exText(k, L()).n;
export const repsLabel = (it, ex = EXERCISES[it.ex]) => `${it.reps[0]}–${it.reps[1]}${ex?.timed ? ' s' : ''}${it.uni ? ' ' + t('common.perSide') : ''}`;

function render() {
  const v = $('#v-plan'), plan = activePlan();
  if (!plan) {v.innerHTML = `<div class="top"><div><h2>${esc(t('plan.title'))}</h2></div></div><div class="stack"><div class="card"><p>${esc(t('home.noPlanSub'))}</p><button type="button" class="btn block" data-act="createPlan">${esc(t('home.createPlan'))}</button></div>${libraryHTML()}</div>`; mountThumbs(v); return}
  if (!tab || (tab !== 'lib' && !plan.workouts.some(w => w.id === tab))) tab = plan.workouts[0].id;
  const lib = tab === 'lib';
  const w = lib ? null : plan.workouts.find(x => x.id === tab);
  const a = plan.answers || {};
  v.innerHTML = `<div class="top"><div><h2>${esc(t('plan.title'))}</h2><div class="sub">${esc([t('goal.' + a.goal), t('level.' + a.level), t('place.' + a.location)].filter(x => !x.includes('undefined')).join(' • '))}${plan.source === 'coach' ? ' • ' + esc(t('plan.fromCoach')) : ''}</div></div><button type="button" class="iconbtn" data-act="planMenu" aria-label="${esc(t('plan.options'))}">${ic('spark')}</button></div>
  <div class="pad"><div class="seg scroll">${plan.workouts.map(x => `<button type="button" class="${tab === x.id ? 'on' : ''}" data-act="planTab" data-arg="${x.id}">${esc(t('plan.workout'))} ${x.id}</button>`).join('')}<button type="button" class="${lib ? 'on' : ''}" data-act="planTab" data-arg="lib">${esc(t('plan.library'))}</button></div></div>
  <div class="stack">${lib ? libraryHTML() : workoutHTML(plan, w)}</div>`;
  mountThumbs(v);
}

function workoutHTML(plan, w) {
  const days = Object.entries(plan.schedule).filter(([, id]) => id === w.id).map(([d]) => t('days.long')[d]);
  return `<div class="card flat" style="padding:12px 14px"><div class="row"><div class="letter sm">${w.id}</div><div class="grow"><b>${esc(t('focus.' + w.key))}</b><div class="muted small">${w.items.length} ${esc(t('common.exercises'))} • ~${estimateMinutes(w.items, {finisher:w.finisher, warmup:state.prefs.warmup, cooldown:state.prefs.cooldown})} min${days.length ? ' • ' + esc(days.join(', ')) : ''}</div></div></div></div>
  ${w.items.map((it, i) => {const e = EXERCISES[it.ex]; return `<div class="exrow" data-act="exSheet" data-arg="${it.ex}|${w.id}|${i}">${thumb(e.anim, e.pat)}<div class="grow"><h4><span class="muted">${i + 1}.</span> ${esc(exName(it.ex))}</h4><div class="pills"><span class="pill g">${it.sets} × ${esc(repsLabel(it))}</span><span class="pill">${ic('clock', 's')} ${it.rest}s</span>${it.caution ? `<span class="pill warn">${esc(t('plan.caution'))}</span>` : ''}</div></div><button type="button" class="iconbtn" data-act="planSwap" data-arg="${w.id}|${i}" aria-label="${esc(t('train.swap'))}">${ic('swap', 's')}</button></div>`}).join('')}
  ${w.finisher ? `<div class="card flat"><b>${esc(t('plan.after'))}</b> <span class="muted">${esc(t('plan.finisher', {r:w.finisher.rounds, w:w.finisher.work, p:w.finisher.rest}))}${state.prefs.cooldown ? ' ' + esc(t('plan.andCooldown')) : ''}</span></div>` : ''}
  <button type="button" class="btn ghost block" data-act="go" data-arg="hiit">${ic('timer', 's')} ${esc(t('plan.openHiit'))}</button>`;
}

function libraryHTML() {
  const plan = activePlan();
  const equip = plan ? equipmentFor(plan.answers) : null;
  const inPlan = new Set(plan ? plan.workouts.flatMap(w => w.items.map(i => i.ex)) : []);
  const list = Object.entries(EXERCISES).filter(([, e]) => (libFilter === 'all' || GROUPS[libFilter].includes(e.pat)) && (!libMine || !equip || hasEquipment(e, equip)));
  return `<div class="chips">${['all', 'legs', 'push', 'pull', 'core'].map(g => `<button type="button" class="chip ${libFilter === g ? 'on' : ''}" data-act="libFilter" data-arg="${g}">${esc(t('lib.' + g))}</button>`).join('')}</div>
  ${equip ? `<div class="switch"><div class="t"><b>${esc(t('lib.mine'))}</b><span>${esc(t('lib.mineSub'))}</span></div><label class="tg"><input type="checkbox" data-change="libMine" ${libMine ? 'checked' : ''}><span></span></label></div>` : ''}
  <p class="muted small" style="margin:0">${esc(t('lib.count', {n:list.length}))}</p>
  ${list.map(([k, e]) => `<button type="button" class="exrow" data-act="exSheet" data-arg="${k}">${thumb(e.anim, e.pat)}<div class="grow"><h4>${esc(exName(k))}</h4><div class="pills">${e.eq.length ? e.eq.filter(x => x !== 'rack').map(x => `<span class="pill">${esc(t('eq.' + x))}</span>`).join('') : `<span class="pill">${esc(t('eq.none'))}</span>`}${inPlan.has(k) ? `<span class="pill g">${esc(t('lib.inPlan'))}</span>` : ''}</div></div>${ic('right', 's')}</button>`).join('')}`;
}

export function techHTML(k) {
  const e = EXERCISES[k], x = exText(k, L());
  const yt = 'https://www.youtube.com/results?search_query=' + encodeURIComponent(x.yt || x.n);
  return `<div class="kv"><b>${esc(t('tech.muscles'))}</b><span>${esc(e.mus.map(m => t('mus.' + m)).join(', '))}</span><b>${esc(t('tech.equipment'))}</b><span>${esc(e.eq.length ? e.eq.map(q => t('eq.' + q)).join(', ') : t('eq.none'))}</span><b>${esc(t('tech.breath'))}</b><span>${esc(x.breath)}</span></div>
  <h4 style="margin:4px 0 10px">${esc(t('tech.how'))}</h4><ol class="steps">${x.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>
  <h4 style="margin:4px 0 10px">${esc(t('tech.avoid'))}</h4><ul class="avoid">${x.avoid.map(s => `<li>${esc(s)}</li>`).join('')}</ul>
  <div class="grid2" style="margin-bottom:12px"><div class="tipbox"><b>${esc(t('tech.easier'))}</b><br>${esc(x.easier)}</div><div class="tipbox"><b>${esc(t('tech.harder'))}</b><br>${esc(x.harder)}</div></div>
  <div class="links"><a class="btn ghost sm" href="${yt}" target="_blank" rel="noopener">${ic('video', 's')} ${esc(t('tech.videos'))}</a>${e.ref ? `<a class="btn ghost sm" href="${e.ref}" target="_blank" rel="noopener">${ic('link', 's')} MuscleWiki</a>` : ''}</div>`;
}

export function lastPerfHTML(k) {
  const H = history(state, k, {n:1})[0];
  if (!H) return '';
  const e = EXERCISES[k];
  return `<div class="lastinfo">${ic('chart', 's')}<div><b>${esc(t('tech.last'))}</b><br><span class="muted">${dShort(H.s.d)}: ${H.sets.map(x => (e?.load ? nf(x.kg) + ' kg × ' : '') + x.reps + (e?.timed ? ' s' : '')).join(' • ')}</span></div></div>`;
}

export function exSheet(k, sub = '') {
  const e = EXERCISES[k]; if (!e) return;
  const st = stage(e.anim);
  openSheet(sheetHead(esc(exName(k)), esc(sub || t('plan.library'))) + st.html + (st.html ? '' : `<div class="noanimbox">${ic('info', 's')} ${esc(t('tech.noAnim'))}</div>`) + `<div class="pills" style="margin:12px 0">${e.timed ? `<span class="pill">${esc(t('tech.timed'))}</span>` : ''}${e.uni ? `<span class="pill">${esc(t('tech.unilateral'))}</span>` : ''}${!e.load ? `<span class="pill">${esc(t('tech.bodyweight'))}</span>` : ''}<span class="pill">${esc(t('tech.level', {n:e.lvl}))}</span></div>` + techHTML(k) + lastPerfHTML(k));
  st.mount();
}

/* ---------- trocar exercício no plano ---------- */
export function alternativesFor(k, plan, exclude = []) {
  const e = EXERCISES[k], equip = equipmentFor(plan?.answers || {location:'gym'});
  const same = Object.entries(EXERCISES).filter(([id, x]) => id !== k && !exclude.includes(id) && x.pat === e.pat && hasEquipment(x, equip)).map(([id]) => id);
  const listed = (e.alt || []).filter(id => EXERCISES[id] && !exclude.includes(id) && hasEquipment(EXERCISES[id], equip));
  return [...new Set([...listed, ...same])];
}

function swapSheet(wid, i) {
  const plan = activePlan(), w = plan.workouts.find(x => x.id === wid), it = w.items[+i];
  const alts = alternativesFor(it.ex, plan, w.items.map(x => x.ex));
  openSheet(sheetHead(esc(t('plan.swapTitle')), esc(exName(it.ex))) + `<p class="muted small" style="margin-top:0">${esc(t('plan.swapSub'))}</p><div class="stack" style="padding:0">${alts.map(a => `<button type="button" class="exrow" data-act="planDoSwap" data-arg="${wid}|${i}|${a}">${thumb(EXERCISES[a].anim, EXERCISES[a].pat)}<div class="grow"><h4>${esc(exName(a))}</h4><span class="pill">${esc(EXERCISES[a].eq.length ? EXERCISES[a].eq.filter(x => x !== 'rack').map(x => t('eq.' + x)).join(', ') : t('eq.none'))}</span></div></button>`).join('') || `<div class="empty">${esc(t('plan.noAlt'))}</div>`}</div>`);
}

function scheduleSheet() {
  const plan = activePlan(), sch = plan.schedule;
  openSheet(sheetHead(esc(t('plan.daysTitle'))) + `<p class="muted small" style="margin-top:0">${esc(t('plan.daysSub'))}</p><div class="form">${[1, 2, 3, 4, 5, 6, 0].map(d => `<div class="row" style="margin-bottom:8px"><b class="grow">${esc(t('days.long')[d])}</b><select class="field" style="width:120px;margin:0" data-d="${d}"><option value="">—</option>${plan.workouts.map(w => `<option value="${w.id}" ${sch[d] === w.id ? 'selected' : ''}>${esc(t('plan.workout'))} ${w.id}</option>`).join('')}</select></div>`).join('')}</div><button type="button" class="btn block" data-act="saveSchedule">${esc(t('common.save'))}</button>`);
}

acts({
  planTab:id => {tab = id; render()},
  libFilter:g => {libFilter = g; render()},
  libMine:v => {libMine = v; render()},
  exSheet:arg => {const [k, wid, i] = arg.split('|'); const plan = activePlan(); const it = wid ? plan.workouts.find(w => w.id === wid)?.items[+i] : null; exSheet(k, it ? `${t('plan.workout')} ${wid} • ${it.sets} × ${repsLabel(it)}` : '')},
  planSwap:(arg, el, e) => {e.stopPropagation(); const [wid, i] = arg.split('|'); swapSheet(wid, i)},
  planDoSwap:arg => {
    const [wid, i, a] = arg.split('|'); const plan = activePlan(); const w = plan.workouts.find(x => x.id === wid);
    const e = EXERCISES[a]; const it = w.items[+i];
    w.items[+i] = {...it, ex:a, timed:e.timed ? 1 : undefined, uni:e.uni ? 1 : undefined, caution:undefined, reps:e.timed && !it.timed ? [20, 40] : !e.timed && it.timed ? [8, 12] : it.reps};
    upsert('plan', plan); closeSheet(); render(); toast(t('plan.swapped'));
  },
  planMenu:() => {
    const plan = activePlan(); const left = regenerationsLeft();
    openSheet(sheetHead(esc(t('plan.options'))) + `<div class="stack" style="padding:0">
      <button type="button" class="exrow" data-act="planSchedule">${ic('cal')}<div class="grow"><h4>${esc(t('plan.daysTitle'))}</h4><span class="muted small">${esc(t('plan.daysSub'))}</span></div></button>
      <button type="button" class="exrow" data-act="planRegenerate">${ic('swap')}<div class="grow"><h4>${esc(t('plan.regenerate'))}</h4><span class="muted small">${esc(left === Infinity ? t('plan.regenerateSub') : t('plan.regenerateLeft', {n:left}))}</span></div>${left === 0 ? lockBadge() : ''}</button>
      <button type="button" class="exrow" data-act="newBlock">${ic('spark')}<div class="grow"><h4>${esc(t('plan.newBlock'))}</h4><span class="muted small">${esc(t('plan.newBlockSub', {n:plan.block || 1}))}</span></div>${can('newBlock') ? '' : lockBadge()}</button>
      ${state.plans.filter(p => !p.del && p.id !== plan.id).length ? `<button type="button" class="exrow" data-act="planHistory">${ic('list')}<div class="grow"><h4>${esc(t('plan.previous'))}</h4></div></button>` : ''}
    </div>`);
  },
  planSchedule:() => scheduleSheet(),
  saveSchedule:() => {
    const s = {}; document.querySelectorAll('#sheetIn select[data-d]').forEach(x => {if (x.value) s[x.dataset.d] = x.value});
    if (!Object.keys(s).length) {toast(t('plan.pickDay')); return}
    const plan = activePlan(); plan.schedule = s; upsert('plan', plan); closeSheet(); rerender(); toast(t('plan.saved'));
  },
  planRegenerate:async () => {
    if (regenerationsLeft() <= 0) {closeSheet(); openPaywall('regenerate'); return}
    if (!(await ask(t('plan.regenerate'), t('plan.regenerateConfirm'), t('common.continue')))) return;
    noteRegeneration(); startOnboarding({redo:true});
  },
  newBlock:async () => {
    if (!can('newBlock')) {closeSheet(); openPaywall('newBlock'); return}
    const plan = activePlan();
    if (!(await ask(t('plan.newBlock'), t('plan.newBlockConfirm'), t('common.continue')))) return;
    const nb = nextBlock(plan); setActivePlan(nb); tab = null; go('plan'); toast(t('plan.newBlockDone', {n:nb.block}));
  },
  planHistory:() => {
    const list = state.plans.filter(p => !p.del).slice().reverse();
    openSheet(sheetHead(esc(t('plan.previous'))) + list.map(p => `<div class="log"><div class="ic">${p.block || 1}</div><div class="grow"><b>${esc(t('goal.' + p.answers?.goal))}</b> <span class="muted small">• ${dShort(p.createdAt)}</span><div class="muted tiny">${p.workouts.length} ${esc(t('plan.sessionsWeek'))}${p.id === state.profile.activePlanId ? ' • ' + esc(t('plan.active')) : ''}</div></div>${p.id === state.profile.activePlanId ? '' : `<button type="button" class="btn ghost sm" data-act="planActivate" data-arg="${p.id}">${esc(t('plan.activate'))}</button>`}</div>`).join(''));
  },
  planActivate:id => {const p = state.plans.find(x => x.id === id); if (p) {setActivePlan({...p}); closeSheet(); tab = null; rerender(); toast(t('plan.saved'))}},
  createPlan:() => startOnboarding({redo:!!state.plans.length}),
});

registerView('plan', {render});
export const currentWeekLabel = plan => planWeek(plan);
