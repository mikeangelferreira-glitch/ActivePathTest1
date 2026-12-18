/* Evolução: resumo, progressão por exercício, recordes, peso corporal, semanas, sessões e conquistas. */
import {$, esc, ic, todayISO} from '../core/util.js';
import {t, nf, dShort, locale} from '../i18n/index.js';
import {state, upsert, remove, activePlan} from '../core/store.js';
import {acts, openSheet, closeSheet, sheetHead, toast, ask, drawLine, drawHBars, drawWeekBars, lockBadge} from '../core/ui.js';
import {registerView} from '../app.js';
import {EXERCISES} from '../data/exercises.js';
import {sortedSessions, sessionVolume, sessionSetsDone, bestOf, exSeries, allWeights, weekMetrics, allWeekKeys, localDate, computeAchievements, weekStreak} from '../engine/stats.js';
import {can} from '../services/billing.js';
import {scheduleSync} from '../services/cloud.js';
import {healthSaveWeight} from '../services/native.js';
import {exName} from './plan.js';
import {workoutName} from './home.js';

let progEx = null, metric = 'top', wk = null, cmp = {a:null, b:null, m:'sessions'};
const planById = id => state.plans.find(p => p.id === id);
const sessionTitle = s => s.legacy ? `${t('plan.workout')} ${s.workoutId || ''}` : workoutName(planById(s.planId), s.workoutId);

function render() {
  const ss = sortedSessions(state), adv = can('advancedStats');
  const vol = ss.reduce((a, s) => a + sessionVolume(s), 0), setsN = ss.reduce((a, s) => a + sessionSetsDone(s), 0);
  const used = Object.keys(EXERCISES).filter(k => ss.some(s => (s.sets?.[k] || []).some(x => x.done)));
  const planEx = (activePlan()?.workouts || []).flatMap(w => w.items.map(i => i.ex));
  if (!progEx || !EXERCISES[progEx]) progEx = used[0] || planEx[0] || Object.keys(EXERCISES)[0];
  const e = EXERCISES[progEx], loaded = !!e?.load;
  if (!adv || !loaded) metric = 'top';
  const ws = allWeights(state), wF = ws[0], wL = ws.at(-1);
  const keys = allWeekKeys(state);
  if (!wk || !keys.includes(wk)) wk = keys[0];
  if (!cmp.a || !keys.includes(cmp.a)) cmp.a = keys[1] || keys[0];
  if (!cmp.b || !keys.includes(cmp.b)) cmp.b = keys[0];
  const wkOpts = sel => keys.map(k => `<option value="${k}" ${k === sel ? 'selected' : ''}>${esc(weekLabel(k, keys))}</option>`).join('');

  $('#v-progress').innerHTML = `<div class="top"><div><h2>${esc(t('progress.title'))}</h2><div class="sub">${esc(t('progress.sub'))}</div></div><button type="button" class="iconbtn noprint" data-act="print" aria-label="${esc(t('progress.print'))}">${ic('print')}</button></div>
  <div class="stack"><div class="grid2">
    ${stat('flame', t('stats.sessions'), ss.length, t('stats.streak', {n:weekStreak(state)}))}
    ${stat('check', t('stats.sets'), setsN)}
    ${stat('db', t('stats.totalVolume'), nf(vol, 0), 'kg·rep')}
    ${stat('scale', t('stats.weightChange'), ws.length > 1 ? (wL.v - wF.v > 0 ? '+' : '') + nf(wL.v - wF.v) + '<small style="font-size:14px"> kg</small>' : '—', ws.length > 1 ? t('progress.since', {d:dShort(wF.d + 'T12:00')}) : '')}
  </div>
  <button type="button" class="card achstrip" data-act="achievements"><span class="grow"><b>${ic('trophy', 's')} ${esc(t('ach.title'))}</b><span class="muted small">${esc(t('ach.count', {a:computeAchievements(state).filter(a => a.unlocked).length, b:computeAchievements(state).length}))}</span></span>${ic('right', 's')}</button>

  <div class="card"><div class="chead"><h3>${esc(t('progress.byExercise'))}</h3></div>
    <select class="field" data-change="progEx" aria-label="${esc(t('progress.byExercise'))}">${Object.keys(EXERCISES).sort((a, b) => (used.includes(b) - used.includes(a)) || exName(a).localeCompare(exName(b))).map(k => `<option value="${k}" ${k === progEx ? 'selected' : ''}>${esc(exName(k))}${used.includes(k) ? '' : ' — ' + esc(t('progress.noData'))}</option>`).join('')}</select>
    ${loaded ? `<div class="seg" style="margin-top:10px">${[['top', t('progress.mTop')], ['e1rm', t('progress.mE1rm')], ['volume', t('progress.mVolume')]].map(([k, l]) => `<button type="button" class="${metric === k ? 'on' : ''}" data-act="progMetric" data-arg="${k}">${esc(l)}${k !== 'top' && !adv ? ' 🔒' : ''}</button>`).join('')}</div>` : ''}
    <canvas id="exChart" class="chart"></canvas><div class="muted tiny" style="text-align:center;margin-top:4px">${esc(!loaded ? (e?.timed ? t('progress.capTimed') : t('progress.capReps')) : t('progress.cap_' + metric))}</div></div>

  <div class="card"><h3>${ic('trophy', 's')} ${esc(t('progress.prs'))}</h3>${used.length ? used.map(k => {const b = bestOf(state, k); return b ? `<div class="pr"><div class="tro">${ic('trophy', 's')}</div><div class="grow"><b>${esc(exName(k))}</b><div class="muted tiny">${dShort(b.d)}</div></div><b>${b.kg != null && EXERCISES[k].load ? nf(b.kg) + ' kg × ' + b.reps : b.reps + (EXERCISES[k].timed ? ' s' : ' reps')}</b></div>` : ''}).join('') : `<div class="empty">${esc(t('progress.prsEmpty'))}</div>`}</div>

  <div class="card"><div class="chead"><h3>${esc(t('progress.muscles'))}</h3>${adv ? '' : lockBadge()}</div>${adv ? `<p class="muted tiny" style="margin:0 0 8px">${esc(t('progress.musclesSub'))}</p><canvas id="musChart" class="chart" style="height:220px"></canvas>` : `<p class="muted small" style="margin:0 0 10px">${esc(t('progress.musclesTeaser'))}</p><button type="button" class="btn sm" data-act="paywall" data-arg="stats">${esc(t('premium.unlock'))}</button>`}</div>

  <div class="card"><h3>${esc(t('progress.bodyWeight'))}</h3><canvas id="wChart" class="chart"></canvas>
    <div class="form" style="margin-top:12px"><div class="grid2"><div><label for="bw">${esc(t('progress.weightKg'))}</label><input class="field" id="bw" inputmode="decimal" type="number" step="0.1" min="20" max="300" placeholder="${esc(t('progress.weightPh'))}"></div><div><label for="bwDate">${esc(t('common.date'))}</label><input class="field" id="bwDate" type="date" value="${todayISO()}" max="${todayISO()}"></div></div>
    <label for="bwNote">${esc(t('progress.noteOpt'))}</label><input class="field" id="bwNote" maxlength="120" placeholder="${esc(t('progress.notePh'))}"><button type="button" class="btn block" data-act="saveWeight">${ic('check', 's')} ${esc(t('progress.saveWeight'))}</button></div>
    <div style="margin-top:8px">${ws.slice().reverse().slice(0, 8).map(x => `<div class="log" style="cursor:default"><div class="ic w">${ic('scale', 's')}</div><div class="grow"><b>${nf(x.v)} kg</b><div class="muted tiny">${new Date(x.d + 'T12:00').toLocaleDateString(locale())} • ${esc(x.initial ? t('progress.initial') : t('progress.entry'))}${x.note ? ' • ' + esc(x.note) : ''}</div></div>${x.id ? `<button type="button" class="iconbtn noprint" data-act="delWeight" data-arg="${x.id}" aria-label="${esc(t('common.delete'))}">${ic('trash', 's')}</button>` : ''}</div>`).join('')}</div></div>

  <div class="card"><h3>${esc(t('progress.weekly'))}</h3><div class="form"><select class="field" data-change="wkSel" aria-label="${esc(t('progress.weekly'))}">${wkOpts(wk)}</select></div><div id="wkSum">${weekTable(keys)}</div>
    <h4 style="margin:16px 0 8px">${esc(t('progress.compare'))} ${adv ? '' : lockBadge()}</h4>
    ${adv ? `<div class="grid2 form"><div><label><span style="color:var(--blue)">■</span> ${esc(t('progress.week1'))}</label><select class="field" data-change="cmpA">${wkOpts(cmp.a)}</select></div><div><label><span style="color:var(--green)">■</span> ${esc(t('progress.week2'))}</label><select class="field" data-change="cmpB">${wkOpts(cmp.b)}</select></div></div>
    <div class="form"><label>${esc(t('progress.metric'))}</label><select class="field" data-change="cmpM">${['sessions', 'tabatas', 'sets', 'volume', 'last', 'change'].map(m => `<option value="${m}" ${cmp.m === m ? 'selected' : ''}>${esc(t('progress.m_' + m))}</option>`).join('')}</select></div>
    <canvas id="cmpChart" class="chart" style="height:180px"></canvas><div class="notice" style="margin-top:12px">${compareText()}</div>` : `<p class="muted small" style="margin:0 0 10px">${esc(t('progress.compareTeaser'))}</p><button type="button" class="btn sm" data-act="paywall" data-arg="stats">${esc(t('premium.unlock'))}</button>`}</div>

  <div class="card"><h3>${esc(t('progress.sessions'))}</h3>${ss.length ? ss.slice(0, 60).map(s => `<button type="button" class="log" data-act="sessionSheet" data-arg="${s.id}"><div class="ic">${esc(s.workoutId || '•')}</div><div class="grow"><b>${esc(sessionTitle(s))}</b> <span class="muted small">• ${new Date(s.d).toLocaleDateString(locale(), {weekday:'short', day:'numeric', month:'short'})}</span><div class="muted tiny">${esc(t('progress.sessionLine', {s:sessionSetsDone(s), v:nf(sessionVolume(s), 0)}))}${s.tabata ? ' • HIIT ✓' : ''}${s.rpe ? ' • ' + esc(t('progress.effort', {n:s.rpe})) : ''}</div></div>${ic('right', 's')}</button>`).join('') : `<div class="empty">${esc(t('progress.sessionsEmpty'))}</div>`}</div>
  <p class="muted tiny" style="text-align:center">${esc(t('progress.disclaimer'))}</p></div>`;

  const ser = exSeries(state, progEx, metric).slice(-16).map(p => ({x:dShort(p.d), y:p.y}));
  drawLine($('#exChart'), ser, '--green', loaded && metric !== 'volume' ? ' kg' : '');
  drawLine($('#wChart'), ws.slice(-16).map(x => ({x:dShort(x.d + 'T12:00'), y:x.v})), '--blue', ' kg');
  if (adv) {
    // músculos das últimas 4 semanas (séries concluídas)
    const agg = {}; keys.slice(0, 4).forEach(k => Object.entries(weekMetrics(state, k).muscles).forEach(([mu, n]) => {agg[mu] = (agg[mu] || 0) + n}));
    drawHBars($('#musChart'), Object.entries(agg).sort((a, b) => b[1] - a[1]).slice(0, 9).map(([mu, n]) => ({x:t('mus.' + mu), y:n})));
    const a = weekMetrics(state, cmp.a), b = weekMetrics(state, cmp.b);
    drawWeekBars($('#cmpChart'), a[cmp.m], b[cmp.m], t('progress.week1'), t('progress.week2'));
  }
}
const stat = (i, k, v, sub = '') => `<div class="card stat"><span class="k">${ic(i, 's')} ${esc(k)}</span><span class="v">${v}</span>${sub ? `<span class="tiny muted">${esc(sub)}</span>` : ''}</div>`;

function weekLabel(k, keys) {
  const a = localDate(k), b = new Date(a); b.setDate(b.getDate() + 6);
  const n = keys.slice().sort().indexOf(k) + 1, o = {day:'2-digit', month:'2-digit'};
  return `${t('progress.weekN', {n})} • ${a.toLocaleDateString(locale(), o)} – ${b.toLocaleDateString(locale(), o)}`;
}
function delta(a, b, u = '', neutral = false) {
  if (a == null || b == null) return '<span class="muted">—</span>';
  const d = +(b - a).toFixed(1); if (!d) return '<span class="muted">0</span>';
  return `<span class="${neutral ? '' : d > 0 ? 'up' : 'down'}" style="font-weight:800">${d > 0 ? '+' : ''}${nf(d)}${u}</span>`;
}
function weekTable(keys) {
  const i = keys.indexOf(wk), m = weekMetrics(state, wk), p = keys[i + 1] ? weekMetrics(state, keys[i + 1]) : null;
  const row = (n, a, b, u = '') => `<div class="cmprow"><span>${esc(n)}</span><span>${b == null ? '—' : nf(b)}</span><span>${p ? (a == null ? '—' : nf(a)) : '—'}</span><span>${p ? delta(a, b, u, !!u) : '—'}</span></div>`;
  return `<div class="cmprow head"><span>${esc(t('progress.metric'))}</span><span>${esc(t('progress.thisW'))}</span><span>${esc(t('progress.prevW'))}</span><span>Δ</span></div>${row(t('progress.m_sessions'), p?.sessions, m.sessions)}${row(t('progress.m_tabatas'), p?.tabatas, m.tabatas)}${row(t('progress.m_sets'), p?.sets, m.sets)}${row(t('progress.m_volume'), p?.volume, m.volume)}${row(t('progress.m_last'), p?.last, m.last, ' kg')}`;
}
function compareText() {
  const a = weekMetrics(state, cmp.a), b = weekMetrics(state, cmp.b);
  const ph = (n, x, y, u = '') => {
    if (x == null || y == null) return t('progress.cmpNoData', {n});
    const d = +(y - x).toFixed(1);
    return d === 0 ? t('progress.cmpSame', {n, v:nf(y) + u}) : t(d > 0 ? 'progress.cmpMore' : 'progress.cmpLess', {n, v:nf(Math.abs(d)) + u});
  };
  return `<b>${esc(t('progress.quickRead'))}</b><ul style="margin:6px 0;padding-left:18px">${[ph(t('progress.m_sessions'), a.sessions, b.sessions), ph(t('progress.m_sets'), a.sets, b.sets), ph(t('progress.m_volume'), a.volume, b.volume, ' kg·rep'), ph(t('progress.m_last'), a.last, b.last, ' kg')].map(x => `<li>${esc(x)}</li>`).join('')}</ul>`;
}

/* ---------- peso ---------- */
function saveWeight() {
  const v = +String($('#bw').value).replace(',', '.'), d = $('#bwDate').value, note = $('#bwNote').value.trim();
  if (!(v >= 20 && v <= 300) || !d) {toast(t('progress.weightInvalid')); return}
  upsert('weight', {d, v, note, sessionId:null});
  scheduleSync(); healthSaveWeight(v, d);
  render(); toast(t('progress.weightSaved'));
}
async function delWeight(id) {
  if (!await ask(t('progress.delWeightTitle'), t('common.irreversible'), t('common.delete'), true)) return;
  remove('weight', id); scheduleSync(); render();
}

/* ---------- sessão ---------- */
export function sessionSheet(id) {
  const s = state.sessions.find(x => x.id === id && !x.del); if (!s) return;
  const ord = (s.order || Object.keys(s.sets || {})).filter(k => s.sets?.[k]);
  const dur = s.started && s.completedAt ? Math.round((new Date(s.completedAt) - new Date(s.started)) / 60000) : null;
  openSheet(sheetHead(esc(sessionTitle(s)), esc(new Date(s.d).toLocaleString(locale(), {dateStyle:'full', timeStyle:'short'}))) + `
    <div class="pills" style="margin-bottom:12px"><span class="pill g">${esc(t('progress.setsN', {n:sessionSetsDone(s)}))}</span><span class="pill">${nf(sessionVolume(s), 0)} kg·rep</span>${dur != null && dur < 300 ? `<span class="pill">${ic('clock', 's')} ${dur} min</span>` : ''}${s.tabata ? '<span class="pill">HIIT ✓</span>' : ''}${s.cooldown ? `<span class="pill">${esc(t('train.cooldown'))} ✓</span>` : ''}${s.rpe ? `<span class="pill">${esc(t('progress.effort', {n:s.rpe}))}</span>` : ''}</div>
    ${ord.map(k => {const e = EXERCISES[k]; return `<div class="card flat" style="margin-bottom:8px;padding:12px"><b>${esc(e ? exName(k) : k)}</b><div class="muted small" style="margin-top:4px">${s.sets[k].map((x, i) => `${i + 1}: ${e?.load && +x.kg ? nf(x.kg) + ' kg × ' : ''}${x.reps || 0}${e?.timed ? ' s' : ''}${x.done ? ' ✓' : ' (' + esc(t('progress.notDone')) + ')'}`).join(' • ')}</div></div>`}).join('')}
    ${s.note ? `<div class="tipbox" style="margin-bottom:12px"><b>${esc(t('progress.notes'))}:</b> ${esc(s.note)}</div>` : ''}
    <button type="button" class="btn dangerghost block" data-act="delSession" data-arg="${s.id}">${ic('trash', 's')} ${esc(t('progress.delSession'))}</button>`);
}
async function delSession(id) {
  closeSheet();
  if (!await ask(t('progress.delSessionTitle'), t('progress.delSessionMsg'), t('common.delete'), true)) return;
  remove('session', id); scheduleSync(); render(); toast(t('progress.sessionDeleted'));
}

/* ---------- conquistas ---------- */
export function achievementsSheet() {
  const list = computeAchievements(state);
  openSheet(sheetHead(esc(t('ach.title')), esc(t('ach.count', {a:list.filter(a => a.unlocked).length, b:list.length}))) + `<div class="achgrid">${list.map(a => `<div class="ach ${a.unlocked ? 'on' : ''}"><div class="aic">${ic(a.icon)}</div><b>${esc(t('ach.' + a.id + '.n'))}</b><span class="muted tiny">${esc(t('ach.' + a.id + '.d'))}</span>${!a.unlocked && a.goal ? `<div class="planbar thin"><div style="width:${Math.round(a.progress * 100)}%"></div></div><span class="tiny muted">${nf(a.value, 0)} / ${nf(a.goal, 0)}</span>` : ''}</div>`).join('')}</div>`);
}

acts({
  progEx:v => {progEx = v; render()},
  progMetric:m => {if (m !== 'top' && !can('advancedStats')) {import('./account.js').then(x => x.openPaywall('stats')); return} metric = m; render()},
  wkSel:v => {wk = v; $('#wkSum').innerHTML = weekTable(allWeekKeys(state))},
  cmpA:v => {cmp.a = v; render()}, cmpB:v => {cmp.b = v; render()}, cmpM:v => {cmp.m = v; render()},
  saveWeight, delWeight:id => delWeight(id),
  sessionSheet:id => sessionSheet(id), delSession:id => delSession(id),
  achievements:achievementsSheet,
  print:() => window.print(),
});

registerView('progress', {render});
export {render as renderProgress};
