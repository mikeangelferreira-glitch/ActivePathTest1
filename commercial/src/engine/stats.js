/* ActivePath — estatísticas, recordes, sequências e conquistas (puro, sem DOM). */
import {EXERCISES} from '../data/exercises.js';
import {isoDate} from './planner.js';

export const localDate = x => new Date(String(x).length === 10 ? x + 'T12:00:00' : x);
export function weekStart(d) {const x = new Date(d), day = (x.getDay() + 6) % 7; x.setDate(x.getDate() - day); x.setHours(12, 0, 0, 0); return x}
export const weekKey = d => isoDate(weekStart(localDate(d)));

export const liveSessions = state => (state.sessions || []).filter(s => !s.del);
export const liveWeights = state => (state.weights || []).filter(w => !w.del);

/** 1RM estimado (Epley), só para referência de progresso. */
export const e1rm = (kg, reps) => (+kg > 0 && +reps > 0) ? +kg * (1 + Math.min(+reps, 15) / 30) : 0;

export function doneSets(s, k) {return (s.sets?.[k] || []).filter(x => x.done)}
export function sessionVolume(s) {let v = 0; Object.values(s.sets || {}).flat().forEach(x => {if (x.done) v += (+x.kg || 0) * (+x.reps || 0)}); return v}
export function sessionSetsDone(s) {return Object.values(s.sets || {}).flat().filter(x => x.done).length}

/** Sessões ordenadas da mais recente para a mais antiga. */
export function sortedSessions(state) {return liveSessions(state).slice().sort((a, b) => new Date(b.d) - new Date(a.d))}

export function bestOf(state, k) {
  const e = EXERCISES[k];
  const all = liveSessions(state).flatMap(s => doneSets(s, k).map(x => ({...x, d:s.d})));
  if (!all.length) return null;
  if (!e || !e.load) {const b = all.reduce((a, x) => +x.reps > +a.reps ? x : a); return {reps:+b.reps, kg:0, d:b.d, timed:!!e?.timed}}
  const b = all.reduce((a, x) => (+x.kg > +a.kg || (+x.kg === +a.kg && +x.reps > +a.reps)) ? x : a);
  return {kg:+b.kg, reps:+b.reps, d:b.d, e1rm:Math.max(...all.map(x => e1rm(x.kg, x.reps)))};
}

/** Recordes batidos numa sessão em relação às anteriores. */
export function prsFor(state, s) {
  const out = [];
  const before = liveSessions(state).filter(o => o.id !== s.id && new Date(o.d) < new Date(s.d));
  Object.keys(s.sets || {}).forEach(k => {
    const e = EXERCISES[k]; const done = doneSets(s, k);
    if (!done.length) return;
    const prev = before.flatMap(o => doneSets(o, k));
    if (!prev.length) return;
    if (!e || !e.load) {
      const b = Math.max(...done.map(x => +x.reps || 0)), pb = Math.max(...prev.map(x => +x.reps || 0));
      if (b > pb) out.push({k, reps:b, timed:!!e?.timed});
    } else {
      const b = Math.max(...done.map(x => +x.kg || 0)), pb = Math.max(...prev.map(x => +x.kg || 0));
      const be = Math.max(...done.map(x => e1rm(x.kg, x.reps))), pbe = Math.max(...prev.map(x => e1rm(x.kg, x.reps)));
      if (b > pb) out.push({k, kg:b});
      else if (be > pbe * 1.005) out.push({k, kg:b, e1rm:Math.round(be * 10) / 10});
    }
  });
  return out;
}

export function exSeries(state, k, metric = 'top') {
  const e = EXERCISES[k];
  return liveSessions(state).slice().sort((a, b) => new Date(a.d) - new Date(b.d)).map(s => {
    const v = doneSets(s, k); if (!v.length) return null;
    let y;
    if (!e || !e.load) y = Math.max(...v.map(x => +x.reps || 0));
    else if (metric === 'e1rm') y = Math.round(Math.max(...v.map(x => e1rm(x.kg, x.reps))) * 10) / 10;
    else if (metric === 'volume') y = v.reduce((a, x) => a + (+x.kg || 0) * (+x.reps || 0), 0);
    else y = Math.max(...v.map(x => +x.kg || 0));
    return {d:s.d, y};
  }).filter(Boolean);
}

export function allWeights(state) {
  const a = [...liveWeights(state)];
  const p = state.profile || {};
  if (+p.initialWeight > 0 && p.initialWeightDate) a.push({d:p.initialWeightDate, v:+p.initialWeight, initial:true});
  return a.filter(x => x.v > 0 && x.d).sort((x, y) => x.d.localeCompare(y.d));
}

/** Semanas seguidas com pelo menos um treino (a semana atual conta se já tiver treino). */
export function weekStreak(state, now = new Date()) {
  const ks = new Set(liveSessions(state).map(s => weekKey(s.d)));
  let n = 0; const d = weekStart(now);
  if (!ks.has(isoDate(d))) d.setDate(d.getDate() - 7);
  while (ks.has(isoDate(d))) {n++; d.setDate(d.getDate() - 7)}
  return n;
}

export function weekMetrics(state, key) {
  const start = localDate(key), end = new Date(start); end.setDate(end.getDate() + 6);
  const endT = end.getTime() + 43200000, startT = start.getTime() - 43200000;
  const ws = allWeights(state).filter(x => {const d = localDate(x.d); return d >= start && d <= end});
  const ss = liveSessions(state).filter(x => {const t = new Date(x.d).getTime(); return t >= startT && t <= endT});
  let volume = 0, sets = 0; const muscles = {};
  ss.forEach(s => Object.entries(s.sets || {}).forEach(([k, arr]) => arr.forEach(x => {
    if (!x.done) return; sets++; volume += (+x.kg || 0) * (+x.reps || 0);
    (EXERCISES[k]?.mus || []).slice(0, 2).forEach(m => {muscles[m] = (muscles[m] || 0) + 1});
  })));
  const first = ws[0]?.v ?? null, last = ws.at(-1)?.v ?? null;
  return {sessions:ss.length, tabatas:ss.filter(x => x.tabata).length, sets, volume:Math.round(volume), first, last, change:ws.length >= 2 ? +(last - first).toFixed(1) : null, muscles};
}

export function allWeekKeys(state, now = new Date()) {
  const k = new Set();
  allWeights(state).forEach(x => k.add(weekKey(x.d)));
  liveSessions(state).forEach(x => k.add(weekKey(x.d)));
  k.add(weekKey(isoDate(now)));
  return [...k].sort().reverse();
}

/* ---------- conquistas ---------- */
export const ACHIEVEMENTS = [
  {id:'first', icon:'flame', test:c => c.sessions >= 1},
  {id:'s5', icon:'flame', test:c => c.sessions >= 5, goal:5, val:c => c.sessions},
  {id:'s25', icon:'flame', test:c => c.sessions >= 25, goal:25, val:c => c.sessions},
  {id:'s100', icon:'trophy', test:c => c.sessions >= 100, goal:100, val:c => c.sessions},
  {id:'w4', icon:'cal', test:c => c.streak >= 4, goal:4, val:c => c.streak},
  {id:'w12', icon:'cal', test:c => c.streak >= 12, goal:12, val:c => c.streak},
  {id:'pr1', icon:'trophy', test:c => c.prs >= 1},
  {id:'pr10', icon:'trophy', test:c => c.prs >= 10, goal:10, val:c => c.prs},
  {id:'vol10', icon:'db', test:c => c.volume >= 10000, goal:10000, val:c => c.volume},
  {id:'vol100', icon:'db', test:c => c.volume >= 100000, goal:100000, val:c => c.volume},
  {id:'tabata', icon:'timer', test:c => c.tabatas >= 1},
  {id:'early', icon:'clock', test:c => c.early >= 1},
  {id:'weigh4', icon:'scale', test:c => c.weighWeeks >= 4, goal:4, val:c => c.weighWeeks},
];

export function achievementCounters(state, now = new Date()) {
  const ss = sortedSessions(state).reverse();
  let prs = 0;
  // recordes contados sessão a sessão (cada exercício conta uma vez por sessão)
  ss.forEach((s, i) => {if (i) prs += prsFor({sessions:ss.slice(0, i + 1)}, s).length});
  return {
    sessions:ss.length,
    streak:weekStreak(state, now),
    prs,
    volume:Math.round(ss.reduce((a, s) => a + sessionVolume(s), 0)),
    tabatas:ss.filter(s => s.tabata).length,
    early:ss.filter(s => new Date(s.started || s.d).getHours() < 8).length,
    weighWeeks:new Set(liveWeights(state).map(w => weekKey(w.d))).size,
  };
}

export function computeAchievements(state, now = new Date()) {
  const c = achievementCounters(state, now);
  return ACHIEVEMENTS.map(a => ({id:a.id, icon:a.icon, unlocked:!!a.test(c), progress:a.goal ? Math.min(1, a.val(c) / a.goal) : (a.test(c) ? 1 : 0), value:a.val ? a.val(c) : null, goal:a.goal || null}));
}
