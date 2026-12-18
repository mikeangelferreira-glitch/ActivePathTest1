/* ActivePath — progressão e plano adaptativo.
   - Versão gratuita: progressão dupla clássica (repetições → carga) com sugestões.
   - Premium (adaptive=true): autorregulação por esforço (RPE), falhas, prontidão do dia,
     regresso após pausa, semana de descarga e progressão de variantes de peso corporal.
   As mensagens são devolvidas como {key, params} e traduzidas na interface. */
import {EXERCISES} from '../data/exercises.js';
import {planWeek} from './planner.js';
import {sortedSessions, doneSets} from './stats.js';

const round = (v, step) => Math.max(0, Math.round(v / step) * step);
const DAY = 864e5;

/** Últimas N execuções de um exercício (mais recente primeiro). */
export function history(state, k, {before = null, n = 3} = {}) {
  const out = [];
  for (const s of sortedSessions(state)) {
    if (before && s.id === before) continue;
    const v = doneSets(s, k);
    if (v.length) out.push({s, sets:v, all:s.sets[k]});
    if (out.length >= n) break;
  }
  return out;
}

function loadStep(ex, kg) {
  const base = ex.load || 1;
  return kg < 10 && base >= 2 ? base / 2 : base;
}

/**
 * Sugestão de carga/repetições para um exercício.
 * @returns {{action:string, kg:number|null, target:number, last:object|null, msg:{key:string,params:object}}}
 */
export function progression(state, k, item, {adaptive = false, now = new Date(), lowReadiness = false} = {}) {
  const ex = EXERCISES[k] || {load:0};
  const [lo, hi] = item.reps;
  const H = history(state, k);
  if (!H.length) {
    return {action:'start', kg:null, target:lo, last:null,
      msg:{key:ex.timed ? 'prog.startTimed' : ex.load ? 'prog.start' : 'prog.startBw', params:{lo, hi}}};
  }
  const L = H[0];
  const sets = L.sets;
  const topKg = Math.max(...sets.map(x => +x.kg || 0));
  const allTop = sets.length >= item.sets && sets.every(x => +x.reps >= hi);
  const anyLow = sets.some(x => +x.reps < lo) || sets.length < Math.min(item.sets, (L.all || []).length);
  const rpe = +L.s.rpe || null;
  const daysSince = (now - new Date(L.s.d)) / DAY;
  const last = {d:L.s.d, sets:sets.map(x => ({kg:+x.kg || 0, reps:+x.reps || 0}))};
  const res = (action, kg, target, key, params = {}) => ({action, kg, target, last, msg:{key, params:{lo, hi, ...params}}});

  // regresso após uma pausa longa (premium): reduzir para retomar com segurança
  if (adaptive && daysSince > 14 && ex.load) {
    const f = daysSince > 28 ? 0.8 : 0.9;
    return res('reentry', round(topKg * f, loadStep(ex, topKg)), lo, 'prog.reentry', {kg:round(topKg * f, loadStep(ex, topKg)), days:Math.round(daysSince)});
  }

  if (ex.timed) {
    if (allTop) return res('addtime', 0, hi + 5, 'prog.addTime', {s:hi + 5});
    return res('hold', 0, Math.max(lo, Math.max(...sets.map(x => +x.reps || 0))), 'prog.holdTime');
  }

  if (!ex.load) { // peso corporal
    const prevTop = H[1] && H[1].sets.length >= item.sets && H[1].sets.every(x => +x.reps >= hi);
    if (allTop && ex.up && (adaptive ? prevTop || rpe && rpe <= 7 : true)) return res('harder', 0, lo, 'prog.harder', {ex:ex.up});
    if (allTop) return res('addrep', 0, hi, 'prog.bwTop');
    if (anyLow && adaptive && ex.down && H[1] && H[1].sets.some(x => +x.reps < lo)) return res('easier', 0, lo, 'prog.easier', {ex:ex.down});
    if (anyLow) return res('hold', 0, lo, 'prog.bwHold');
    return res('addrep', 0, Math.min(hi, Math.max(...sets.map(x => +x.reps || 0)) + 1), 'prog.bwAddRep');
  }

  const inc = loadStep(ex, topKg);
  if (allTop && !lowReadiness) {
    const jump = adaptive && rpe && rpe <= 6 ? 2 : 1;
    const kg = round(topKg + inc * jump, ex.load >= 2.5 ? 1.25 : 0.5);
    return res('increase', kg, lo, jump > 1 ? 'prog.increaseBig' : 'prog.increase', {kg, hi});
  }
  if (anyLow) {
    const prevLow = H[1] && +Math.max(...H[1].sets.map(x => +x.kg || 0)) === topKg && H[1].sets.some(x => +x.reps < lo);
    if (adaptive && prevLow) {
      const kg = round(topKg * 0.9, inc);
      return res('decrease', kg, lo, 'prog.decrease', {kg});
    }
    return res('hold', topKg, lo, 'prog.hold', {kg:topKg});
  }
  if (adaptive && rpe && rpe >= 9) return res('hold', topKg, Math.max(...sets.map(x => +x.reps || 0)), 'prog.holdHard', {kg:topKg});
  return res('addrep', topKg, Math.min(hi, Math.max(...sets.map(x => +x.reps || 0)) + 1), 'prog.addRep', {kg:topKg});
}

/** Sinais de fadiga/recuperação a partir das últimas sessões. */
export function readinessSignals(state, now = new Date()) {
  const ss = sortedSessions(state);
  const recent = ss.slice(0, 3);
  const rpes = recent.map(s => +s.rpe).filter(Boolean);
  const avgRpe = rpes.length ? rpes.reduce((a, b) => a + b, 0) / rpes.length : null;
  let missed = 0, total = 0, judged = 0;
  ss.slice(0, 2).forEach(s => s.prescribed && judged++);
  ss.slice(0, 2).forEach(s => Object.entries(s.prescribed || {}).forEach(([k, p]) => {
    const done = (s.sets?.[k] || []).filter(x => x.done);
    total += p.sets || 0;
    missed += Math.max(0, (p.sets || 0) - done.filter(x => +x.reps >= (p.reps?.[0] || 0)).length);
  }));
  const missedRatio = total ? missed / total : 0;
  const daysSince = ss[0] ? (now - new Date(ss[0].d)) / DAY : null;
  return {avgRpe, missedRatio, daysSince,
    fatigued:(avgRpe != null && rpes.length >= 2 && avgRpe >= 9) || (judged >= 2 && total >= 6 && missedRatio >= 0.4),
    fresh:avgRpe != null && rpes.length >= 2 && avgRpe <= 6 && missedRatio === 0};
}

/** Pontuação do check-in diário (sono, energia, dores: 1–5). 0..1 */
export function checkinScore(c) {
  if (!c) return null;
  const v = [c.sleep, c.energy, c.soreness != null ? 6 - c.soreness : null].filter(x => x != null);
  return v.length ? (v.reduce((a, b) => a + b, 0) / v.length - 1) / 4 : null;
}

/**
 * Prescrição do treino de hoje: séries, repetições, carga sugerida e ajustes.
 */
export function prescribe(state, plan, workoutId, {adaptive = false, checkin = null, now = new Date()} = {}) {
  const w = plan.workouts.find(x => x.id === workoutId) || plan.workouts[0];
  const week = planWeek(plan, now);
  const cyc = ((week - 1) % (plan.weeks || 4)) + 1;
  const sig = readinessSignals(state, now);
  const cs = checkinScore(checkin);
  const flags = {
    week, cyc,
    deload:adaptive && ((plan.deloadWeek && cyc === plan.deloadWeek) || sig.fatigued),
    deloadReason:adaptive ? (plan.deloadWeek && cyc === plan.deloadWeek ? 'planned' : sig.fatigued ? 'fatigue' : null) : null,
    lowReadiness:adaptive && cs != null && cs <= 0.35,
    boost:adaptive && sig.fresh && !(cs != null && cs <= 0.5),
    reentry:adaptive && sig.daysSince != null && sig.daysSince > 14,
  };
  const notes = [];
  if (flags.deload) notes.push({key:flags.deloadReason === 'planned' ? 'adapt.deloadPlanned' : 'adapt.deloadFatigue'});
  if (flags.lowReadiness) notes.push({key:'adapt.lowReadiness'});
  if (flags.boost && !flags.deload) notes.push({key:'adapt.boost'});
  if (flags.reentry) notes.push({key:'adapt.reentry', params:{days:Math.round(sig.daysSince)}});

  const items = w.items.map((it, i) => {
    const ex = EXERCISES[it.ex] || {};
    let sets = it.sets;
    // periodização simples (todos): iniciantes ganham 1 série nos 2 primeiros exercícios nas semanas 3–4
    if (plan.answers?.level === 'beginner' && cyc >= 3 && i < 2) sets += 1;
    if (flags.deload) sets = Math.max(2, sets - 1);
    else if (flags.lowReadiness && i >= 2) sets = Math.max(2, sets - 1);
    else if (flags.boost && i === 0) sets = Math.min(5, sets + 1);
    const prog = progression(state, it.ex, {...it, sets}, {adaptive, now, lowReadiness:flags.lowReadiness || flags.deload});
    let kg = prog.kg;
    if (flags.deload && ex.load && kg) kg = round(kg * 0.9, ex.load >= 2.5 ? 1.25 : 0.5);
    return {...it, sets, kg, prog};
  });
  return {workout:w, items, flags, notes, finisher:w.finisher};
}

/** Revisão semanal (premium). */
export function weeklyReview(state, plan, {now = new Date()} = {}) {
  const ss = sortedSessions(state);
  const weekAgo = now - 7 * DAY, twoWeeks = now - 14 * DAY;
  const thisW = ss.filter(s => new Date(s.d) >= weekAgo);
  const prevW = ss.filter(s => new Date(s.d) >= twoWeeks && new Date(s.d) < weekAgo);
  const planned = plan ? Object.keys(plan.schedule || {}).length : 3;
  const vol = arr => Math.round(arr.reduce((a, s) => a + Object.values(s.sets || {}).flat().filter(x => x.done).reduce((b, x) => b + (+x.kg || 0) * (+x.reps || 0), 0), 0));
  const recs = [];
  const adherence = planned ? Math.min(1, thisW.length / planned) : 0;
  if (adherence < 0.5) recs.push({key:'rec.adherenceLow'});
  else if (adherence >= 1) recs.push({key:'rec.adherenceGreat'});
  // estagnação: exercício com carga igual nas últimas 3 sessões e sem melhoria de repetições
  if (plan) {
    const keys = [...new Set(plan.workouts.flatMap(w => w.items.map(i => i.ex)))];
    for (const k of keys) {
      const ex = EXERCISES[k]; if (!ex?.load) continue;
      const H = history(state, k, {n:4});
      if (H.length < 4) continue;
      const tops = H.map(h => Math.max(...h.sets.map(x => (+x.kg || 0) * 100 + (+x.reps || 0))));
      if (tops.every(t => t <= tops[tops.length - 1])) {recs.push({key:'rec.plateau', params:{ex:k}}); break}
    }
    const wk = planWeek(plan, now);
    if (wk > (plan.weeks || 4)) recs.push({key:'rec.newBlock'});
  }
  const sig = readinessSignals(state, now);
  if (sig.fatigued) recs.push({key:'rec.fatigue'});
  return {done:thisW.length, planned, adherence, volume:vol(thisW), prevVolume:vol(prevW), recs};
}
