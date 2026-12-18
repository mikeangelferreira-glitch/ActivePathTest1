/* Início: semana, próximo treino, retomar, revisão semanal, estatísticas rápidas. */
import {$, esc, ic, isoDate, todayISO, fmtClock} from '../core/util.js';
import {t, nf, dShort} from '../i18n/index.js';
import {state, activePlan} from '../core/store.js';
import {acts, thumb, mountThumbs, drawBars} from '../core/ui.js';
import {registerView, go} from '../app.js';
import {EXERCISES} from '../data/exercises.js';
import {estimateMinutes, planWeek} from '../engine/planner.js';
import {weeklyReview} from '../engine/adaptive.js';
import {sortedSessions, sessionVolume, weekStreak, weekStart, weekKey, allWeights, computeAchievements} from '../engine/stats.js';
import {can} from '../services/billing.js';
import {coachBanner} from './coach.js';

let pick = null;
const avatar = (cls = '') => `<div class="avatar ${cls}" data-act="go" data-arg="profile">${state.profile.photo ? `<img src="${state.profile.photo}" alt="">` : esc(initials(state.profile.name))}</div>`;
export const initials = n => (n || 'AP').trim().split(/\s+/).slice(0, 2).map(x => x[0]).join('').toUpperCase() || 'AP';
export const firstName = () => (state.profile.name || '').trim().split(/\s+/)[0] || '';
const sessionsOn = iso => sortedSessions(state).filter(s => isoDate(new Date(s.d)) === iso);

export function suggested(plan) {
  if (!plan) return null;
  const sch = plan.schedule || {}, dow = new Date().getDay();
  if (sch[dow] && !sessionsOn(todayISO()).length) return {w:sch[dow], when:t('home.today')};
  for (let i = 1; i <= 7; i++) {const d = (dow + i) % 7; if (sch[d]) return {w:sch[d], when:i === 1 ? t('home.tomorrow') : t('days.long')[d]}}
  const last = sortedSessions(state).find(s => s.planId === plan.id);
  const ids = plan.workouts.map(w => w.id), i = last ? ids.indexOf(last.workoutId) : -1;
  return {w:ids[(i + 1) % ids.length], when:t('home.next')};
}

export const workoutName = (plan, id) => {const w = plan?.workouts.find(x => x.id === id); return w ? t('focus.' + w.key) : id};

function render() {
  const v = $('#v-home'), plan = activePlan(), p = state.profile;
  const hr = new Date().getHours();
  const greet = hr < 12 ? t('home.morning') : hr < 20 ? t('home.afternoon') : t('home.evening');
  const ws = weekStart(new Date());
  let days = '';
  for (let i = 0; i < 7; i++) {
    const d = new Date(ws); d.setDate(d.getDate() + i);
    const iso = isoDate(d), dow = d.getDay(), done = sessionsOn(iso).length > 0, sc = plan?.schedule?.[dow];
    days += `<div class="day ${iso === todayISO() ? 'today' : ''} ${done ? 'done' : sc ? 'sched' : ''}">${esc(t('days.short')[dow])}<b>${done ? '✓' : sc || d.getDate()}</b></div>`;
  }
  const thisWeek = sortedSessions(state).filter(s => weekKey(s.d) === isoDate(ws)).length;
  const target = plan ? Object.keys(plan.schedule).length : 3;
  const wk = plan ? planWeek(plan) : 1, weeks = plan?.weeks || 4;
  const latest = allWeights(state).at(-1);
  const d = state.draft;
  const resume = d && plan ? `<div class="card" style="border-left:5px solid var(--amber)"><div class="chead"><h3>${esc(t('home.unfinished'))}</h3><span class="pill">${ic('clock', 's')} ${fmtClock(Math.min(5940, (Date.now() - new Date(d.started)) / 1000))}</span></div><p class="muted small" style="margin:0 0 12px">${esc(workoutName(plan, d.workoutId))} • ${esc(t('home.exerciseOf', {i:(d.exIndex || 0) + 1, n:(d.order || []).length}))}</p><div class="row"><button type="button" class="btn grow" data-act="resumeWorkout">${ic('play', 's')} ${esc(t('home.resume'))}</button><button type="button" class="btn ghost" data-act="discardDraft">${esc(t('home.discard'))}</button></div></div>` : '';

  let next = '';
  if (plan) {
    const sug = suggested(plan);
    if (!pick || !plan.workouts.some(w => w.id === pick)) pick = sug.w;
    const w = plan.workouts.find(x => x.id === pick);
    next = `<div class="card next"><div class="nx"><div class="letter">${w.id}</div><div class="grow"><div class="muted small">${esc(w.id === sug.w ? sug.when + ' • ' + t('home.suggested') : t('home.chosen'))}</div><h3 style="margin:2px 0 4px">${esc(t('focus.' + w.key))}</h3><div class="pills"><span class="pill">${ic('db', 's')} ${w.items.length} ${esc(t('common.exercises'))}</span><span class="pill">${ic('clock', 's')} ~${estimateMinutes(w.items, {finisher:w.finisher, warmup:state.prefs.warmup, cooldown:state.prefs.cooldown})} min</span>${w.finisher ? '<span class="pill">HIIT</span>' : ''}</div></div></div>
      <div class="thumbs">${w.items.map(i => thumb(EXERCISES[i.ex]?.anim, EXERCISES[i.ex]?.pat)).join('')}</div>
      <div class="cta">${plan.workouts.length > 1 ? `<div class="seg scroll" style="flex:none;max-width:52%">${plan.workouts.map(x => `<button type="button" class="${x.id === w.id ? 'on' : ''}" data-act="homePick" data-arg="${x.id}">${x.id}</button>`).join('')}</div>` : ''}<button type="button" class="btn big grow" data-act="preWorkout" data-arg="${w.id}">${ic('play', 's')} ${esc(t('home.start'))}</button></div></div>`;
  } else {
    next = `<div class="card next"><h3>${esc(t('home.noPlanTitle'))}</h3><p class="muted small">${esc(t('home.noPlanSub'))}</p><button type="button" class="btn big block" data-act="createPlan">${ic('spark', 's')} ${esc(t('home.createPlan'))}</button></div>`;
  }

  // revisão semanal (Premium) ou convite
  let review = '';
  if (plan && can('weeklyReview')) {
    const r = weeklyReview(state, plan);
    review = `<div class="card"><div class="chead"><h3>${ic('spark', 's')} ${esc(t('review.title'))}</h3><span class="pill g">${r.done}/${r.planned}</span></div>
      <div class="planbar thin"><div style="width:${Math.round(r.adherence * 100)}%"></div></div>
      <ul class="recs">${r.recs.map(x => `<li>${esc(t(x.key, {...x.params, ex:x.params?.ex ? exName(x.params.ex) : ''}))}</li>`).join('') || `<li>${esc(t('rec.keepGoing'))}</li>`}</ul>
      ${r.recs.some(x => x.key === 'rec.newBlock') ? `<button type="button" class="btn sm" data-act="newBlock">${esc(t('plan.newBlock'))}</button>` : ''}</div>`;
  } else if (plan && state.sessions.length >= 1) {
    review = `<button type="button" class="card teaser" data-act="paywall" data-arg="review"><span class="cic">${ic('spark')}</span><span class="grow"><b>${esc(t('review.teaserTitle'))}</b><span class="muted small">${esc(t('review.teaserSub'))}</span></span>${ic('right', 's')}</button>`;
  }
  const ach = computeAchievements(state).filter(a => a.unlocked);

  v.innerHTML = `<div class="hero"><div class="hrow"><div class="logo"><img src="${globalThis.LOGO}" alt=""></div><div class="grow"><div class="brand">ActivePath</div><div class="slogan">Your path. Your pace. Your progress.</div></div>${avatar()}</div>
    <div class="hello"><h1>${esc(greet)}${firstName() ? ', ' + esc(firstName()) : ''}</h1><p>${plan ? esc(t('home.weekOf', {w:Math.min(wk, weeks), n:weeks})) + (plan.block > 1 ? ' • ' + esc(t('home.block', {n:plan.block})) : '') : esc(t('home.welcome'))}</p></div>
    <div class="weekbar"><div class="lbl"><span>${esc(t('home.thisWeek'))}</span><b>${esc(t('home.workoutsOf', {a:thisWeek, b:target}))}</b></div><div class="days">${days}</div>
    ${plan ? `<div class="planbar"><div style="width:${Math.min(100, (wk - 1) / weeks * 100 + (thisWeek / target) * (100 / weeks)).toFixed(0)}%"></div></div>` : ''}</div></div>
    <div class="stack">${coachBanner()}${resume}${next}${review}
    <div class="grid2"><div class="card stat" data-act="go" data-arg="progress"><span class="k">${ic('flame', 's')} ${esc(t('stats.sessions'))}</span><span class="v">${sortedSessions(state).length}</span><span class="tiny muted">${esc(t('stats.streak', {n:weekStreak(state)}))}</span></div>
    <div class="card stat" data-act="go" data-arg="progress"><span class="k">${ic('scale', 's')} ${esc(t('stats.weight'))}</span><span class="v">${latest ? nf(latest.v) + '<small style="font-size:14px"> kg</small>' : '—'}</span><span class="tiny muted">${latest ? dShort(latest.d + 'T12:00') : esc(t('stats.tapToLog'))}</span></div></div>
    ${ach.length ? `<button type="button" class="card achstrip" data-act="achievements"><span class="grow"><b>${esc(t('ach.title'))}</b><span class="muted small">${esc(t('ach.count', {a:ach.length, b:computeAchievements(state).length}))}</span></span><span class="achicons">${ach.slice(-4).map(a => `<i>${ic(a.icon, 's')}</i>`).join('')}</span></button>` : ''}
    <div class="card"><div class="chead"><h3>${esc(t('home.volume'))}</h3><button type="button" class="btn ghost sm" data-act="go" data-arg="progress">${esc(t('home.seeProgress'))}</button></div><canvas id="homeChart" class="chart" style="height:160px"></canvas></div>
    </div>`;
  mountThumbs(v);
  drawBars($('#homeChart'), sortedSessions(state).slice(0, 10).reverse().map(s => ({x:dShort(s.d), y:Math.round(sessionVolume(s))})), t('charts.volumeEmpty'));
}
const exName = k => EXERCISES[k] ? (EXERCISES[k][document.documentElement.lang.startsWith('pt') ? 'pt' : 'en'] || EXERCISES[k].pt).n : k;

acts({homePick:id => {pick = id; render()}});
registerView('home', {render});
export const resetHomePick = () => {pick = null};
