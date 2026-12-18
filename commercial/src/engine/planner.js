/* ActivePath — gerador de planos a partir do questionário inicial.
   Puro (sem DOM): testado em tests/planner.test.js. */
import {EXERCISES, hasEquipment} from '../data/exercises.js';

export const GOALS = ['muscle', 'strength', 'fatloss', 'fitness'];
export const LEVELS = ['beginner', 'intermediate', 'advanced'];
export const LOCATIONS = ['gym', 'home', 'bodyweight'];
export const HOME_EQUIPMENT = ['db', 'kb', 'bench', 'band', 'bar'];
export const LIMITS = ['knee', 'back', 'shoulder', 'wrist'];
export const GYM_EQUIPMENT = ['db', 'kb', 'bb', 'rack', 'bench', 'cable', 'machine', 'band', 'bar'];

/* Modelos de sessão: cada entrada é um "slot" com um ou mais padrões (alternativas separadas por |). */
export const TEMPLATES = {
  fullA:  ['squat', 'hpush', 'hpull', 'hinge|glute', 'core', 'delts|calf', 'biceps'],
  fullB:  ['hinge', 'vpush|hpush', 'vpull|hpull', 'lunge', 'core', 'triceps|glute', 'reardelt|calf'],
  fullC:  ['squat|lunge', 'hpush', 'hpull|vpull', 'glute|hinge', 'core', 'delts|biceps', 'triceps'],
  upperA: ['hpush', 'hpull', 'vpush', 'vpull|hpull', 'delts', 'biceps', 'triceps'],
  upperB: ['vpush|hpush', 'vpull|hpull', 'hpush', 'hpull', 'reardelt|delts', 'triceps', 'biceps'],
  lowerA: ['squat', 'hinge', 'lunge', 'calf', 'core', 'glute'],
  lowerB: ['hinge', 'squat|lunge', 'glute', 'hamcurl|lunge', 'core', 'calf'],
  push:   ['hpush', 'vpush', 'hpush', 'delts', 'triceps', 'core'],
  pull:   ['vpull|hpull', 'hpull', 'hpull|backext', 'reardelt', 'biceps', 'core'],
  legs:   ['squat', 'hinge', 'lunge', 'glute', 'calf', 'core'],
  cond:   ['core', 'glute', 'core', 'lunge|squat'],
};

/* Substituições quando as limitações excluem todos os exercícios de um padrão. */
const SUBSTITUTE = {squat:['glute', 'hinge'], lunge:['glute', 'hinge'], hinge:['glute'], hpush:['hpush'], vpush:['hpush', 'delts'], vpull:['hpull'], hpull:['vpull'], delts:['reardelt'], triceps:['hpush']};

const SPLITS = {
  2: ['fullA', 'fullB'],
  3: ['fullA', 'fullB', 'fullC'],
  4: ['upperA', 'lowerA', 'upperB', 'lowerB'],
  5: ['upperA', 'lowerA', 'push', 'pull', 'legs'],
  6: ['push', 'pull', 'legs', 'push', 'pull', 'legs'],
};

/* Parâmetros por objetivo: séries base, repetições (compostos / isolados) e pausas. */
const GOAL = {
  strength: {sets:4, cmp:[4, 6], acc:[8, 12], restC:150, restA:75, finisher:false},
  muscle:   {sets:3, cmp:[6, 10], acc:[10, 15], restC:105, restA:60, finisher:false},
  fatloss:  {sets:3, cmp:[10, 15], acc:[12, 20], restC:60, restA:45, finisher:true},
  fitness:  {sets:3, cmp:[8, 12], acc:[12, 15], restC:75, restA:50, finisher:true},
};
const LVL = {beginner:1, intermediate:2, advanced:3};

export function equipmentFor(answers) {
  if (answers.location === 'gym') return new Set(GYM_EQUIPMENT);
  return new Set((answers.equipment || []).filter(Boolean));
}

/* RNG determinístico (mulberry32) para escolhas reprodutíveis. */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296};
}
export function hashSeed(obj) {
  const s = JSON.stringify(obj);let h = 2166136261;
  for (let i = 0; i < s.length; i++) {h ^= s.charCodeAt(i); h = Math.imul(h, 16777619)}
  return h >>> 0;
}

export function normalizeAnswers(a = {}) {
  const days = Math.min(6, Math.max(2, Math.round(+a.days || 3)));
  const out = {
    goal: GOALS.includes(a.goal) ? a.goal : 'fitness',
    level: LEVELS.includes(a.level) ? a.level : 'beginner',
    location: LOCATIONS.includes(a.location) ? a.location : 'home',
    equipment: (a.equipment || []).filter(x => HOME_EQUIPMENT.includes(x)),
    days,
    weekdays: Array.isArray(a.weekdays) && a.weekdays.length ? [...new Set(a.weekdays.map(Number))].filter(d => d >= 0 && d <= 6).sort((x, y) => ((x + 6) % 7) - ((y + 6) % 7)) : defaultWeekdays(days),
    minutes: Math.min(90, Math.max(20, +a.minutes || 45)),
    limits: (a.limits || []).filter(x => LIMITS.includes(x)),
    finisher: a.finisher ?? null,
    focus: ['balanced', 'upper', 'lower', 'glutes'].includes(a.focus) ? a.focus : 'balanced',
  };
  if (out.weekdays.length !== days) out.weekdays = defaultWeekdays(days);
  return out;
}

export function defaultWeekdays(n) {
  return ({2:[1, 4], 3:[1, 3, 5], 4:[1, 2, 4, 5], 5:[1, 2, 3, 5, 6], 6:[1, 2, 3, 4, 5, 6]})[n] || [1, 3, 5];
}

/** Escolhe o modelo de divisão semanal. Iniciantes ficam limitados a 4 sessões de força. */
export function chooseSplit(ans) {
  let strengthDays = ans.days, condDays = 0;
  if (ans.level === 'beginner' && ans.days > 4) {condDays = ans.days - 3; strengthDays = 3}
  // sem material para puxar (barra/elástico/polia), push/pull não é equilibrado: usar superior/inferior
  const pullGear = ['bar', 'band', 'cable', 'machine', 'db', 'bb', 'kb'].some(k => equipmentFor(ans).has(k));
  if (!pullGear && strengthDays >= 5) return strengthDays === 5 ? ['upperA', 'lowerA', 'fullC', 'upperB', 'lowerB'] : ['upperA', 'lowerA', 'cond', 'upperB', 'lowerB', 'cond'];
  const keys = [...SPLITS[strengthDays]];
  for (let i = 0; i < condDays; i++) keys.splice(Math.min(keys.length, 1 + i * 2), 0, 'cond');
  return keys;
}

function repsFor(ex, g, ans) {
  const lvl = LVL[ans.level];
  if (ex.timed) return lvl === 1 ? [20, 30] : lvl === 2 ? [30, 45] : [40, 60];
  let r = ex.cmp ? [...g.cmp] : [...g.acc];
  if (ex.cmp && ans.level === 'beginner' && ans.goal === 'strength') r = [6, 8];
  if (ex.cmp && ans.level === 'beginner' && ans.goal === 'muscle') r = [8, 12];
  if (!ex.load) { // peso corporal: progressão por repetições
    r = ans.goal === 'strength' ? [5, 10] : ans.goal === 'fatloss' ? [12, 20] : [8, 15];
    if (ex.pat === 'core') r = [8, 12];
  }
  if (ex.uni && !ex.timed && !ex.load) r = [Math.max(5, r[0] - 2), Math.max(8, r[1] - 3)];
  return r;
}

function setsFor(ex, g, ans, slotIndex) {
  let s = g.sets + (ans.level === 'beginner' ? -1 : ans.level === 'advanced' ? 1 : 0);
  if (!ex.cmp) s = Math.min(s, 3);
  if (slotIndex >= 4) s = Math.min(s, 3);
  if (ex.pat === 'core' || ex.pat === 'calf') s = Math.min(s, ans.level === 'beginner' ? 2 : 3);
  return Math.max(2, Math.min(5, s));
}

const restFor = (ex, g) => ex.timed || ex.pat === 'core' ? 45 : ex.cmp ? (ex.load ? g.restC : Math.min(g.restC, 75)) : g.restA;

/** Tempo estimado (min) de um bloco de exercícios. */
export function estimateMinutes(items, {warmup = true, finisher = null, cooldown = true} = {}) {
  let t = 0;
  for (const it of items) {
    const work = it.timed ? (it.reps[1]) : 40;
    t += it.sets * work * (it.uni ? 2 : 1) + (it.sets - 1) * it.rest + 60;
  }
  if (warmup) t += 240;
  if (finisher) t += finisher.rounds * (finisher.work + finisher.rest) + 60;
  if (cooldown) t += 285;
  return Math.round(t / 60);
}

function candidates(pattern, ctx) {
  const {equip, ans, used, usedPlan} = ctx;
  const maxLvl = LVL[ans.level];
  let list = Object.entries(EXERCISES).filter(([id, e]) => e.pat === pattern && hasEquipment(e, equip) && !used.has(id));
  if (!list.length) return [];
  // limitações: evitar exercícios que solicitam a articulação (se não houver nenhum seguro, devolve vazio
  // quando strict; o chamador tenta padrões alternativos antes de aceitar um exercício com cautela)
  if (ans.limits.length) {
    const safe = list.filter(([, e]) => !(e.stress || []).some(s => ans.limits.includes(s)));
    if (safe.length) list = safe;
    else if (ctx.strict) return [];
  }
  // nível: preferir exercícios ≤ nível; relaxar se não houver
  let byLvl = list.filter(([, e]) => e.lvl <= maxLvl);
  if (!byLvl.length) byLvl = list.filter(([, e]) => e.lvl <= maxLvl + 1);
  if (!byLvl.length) return [];
  const score = ([id, e]) => {
    let s = 0;
    if (e.cmp) s += 2;
    if (ans.goal === 'strength' && e.load >= 2.5) s += 2;
    if (ans.location === 'gym' && (e.eq.includes('bb') || e.eq.includes('machine') || e.eq.includes('cable'))) s += ans.level === 'beginner' ? 0.5 : 1;
    if (ans.location === 'gym' && ans.level === 'beginner' && e.eq.includes('machine')) s += 1;
    if (ans.location !== 'gym' && e.load > 0) s += 1.5; // em casa, preferir progressão com carga quando há material
    if (!e.load && e.pat !== 'core' && ans.location !== 'bodyweight' && ans.goal !== 'fitness') s -= 1.5; // com material, carga externa progride melhor
    if (e.anim) s += 1; // com demonstração animada
    if (e.lvl === maxLvl) s += 0.5;
    if (usedPlan.get(id)) s -= 2.5 * usedPlan.get(id); // variedade entre sessões
    return s + ctx.rand() * 0.9;
  };
  return byLvl.map(x => [x[0], score(x)]).sort((a, b) => b[1] - a[1]).map(x => x[0]);
}

function buildWorkout(tKey, idx, ctx) {
  const {ans, g} = ctx;
  const slots = [...TEMPLATES[tKey]];
  // foco do utilizador: reforçar membros inferiores/superiores/glúteos
  if (ans.focus === 'glutes' && !slots.includes('glute')) slots.splice(3, 0, 'glute');
  if (ans.focus === 'lower' && /^(full|upper|push|pull)/.test(tKey)) slots.splice(4, 0, 'lunge|squat');
  if (ans.focus === 'upper' && /^(full|lower|legs)/.test(tKey)) slots.splice(4, 0, 'hpush|hpull');
  const used = new Set(), items = [];
  const finisher = tKey === 'cond' || (ans.finisher ?? g.finisher) ? {type:'tabata', work:20, rest:ans.level === 'beginner' ? 20 : 10, rounds:ans.level === 'advanced' ? 8 : 6} : null;
  for (let i = 0; i < slots.length; i++) {
    const pats = slots[i].split('|');
    let pick = null;
    // 1) padrões do slot sem solicitar articulações limitadas; 2) substitutos seguros; 3) com cautela
    const subs = pats.flatMap(p => SUBSTITUTE[p] || []);
    for (const p of [...pats, ...subs]) {const c = candidates(p, {...ctx, used, strict:true}); if (c.length) {pick = c[0]; break}}
    if (!pick && i < 3) for (const p of pats) {const c = candidates(p, {...ctx, used}); if (c.length) {pick = c[0]; break}}
    if (!pick) continue;
    const ex = EXERCISES[pick];
    const it = {ex:pick, sets:setsFor(ex, g, ans, i), reps:repsFor(ex, g, ans), rest:restFor(ex, g)};
    if (ex.timed) it.timed = 1;
    if (ex.uni) it.uni = 1;
    if ((ex.stress || []).some(x => ans.limits.includes(x))) it.caution = 1;
    // respeitar a duração: mínimo 3 exercícios
    const trial = [...items, it];
    if (items.length >= 3 && estimateMinutes(trial, {finisher}) > ans.minutes) break;
    items.push(it); used.add(pick);
    ctx.usedPlan.set(pick, (ctx.usedPlan.get(pick) || 0) + 1);
  }
  // se ainda ultrapassa o tempo, retirar séries aos acessórios
  let guard = 0;
  while (estimateMinutes(items, {finisher}) > ans.minutes + 3 && guard++ < 20) {
    const acc = [...items].reverse().find(x => x.sets > 2);
    if (!acc) break;
    acc.sets--;
  }
  return {id:String.fromCharCode(65 + idx), key:tKey, items, finisher};
}

/** Gera um plano completo. `seed` permite gerar variações (renovar plano). */
export function generatePlan(rawAnswers, {seed, now = new Date(), block = 1} = {}) {
  const ans = normalizeAnswers(rawAnswers);
  const g = GOAL[ans.goal];
  const equip = equipmentFor(ans);
  const rand = rng(seed ?? hashSeed({...ans, block}));
  const ctx = {ans, g, equip, rand, usedPlan:new Map()};
  const keys = chooseSplit(ans);
  // Sessões repetidas (ex.: push/pull/legs ×2) recebem variantes diferentes graças à penalização de repetição
  const workouts = keys.map((k, i) => buildWorkout(k, i, ctx));
  const schedule = {};
  ans.weekdays.forEach((d, i) => {schedule[d] = workouts[i % workouts.length].id});
  const deload = ans.level !== 'beginner';
  return {
    id:'plan-' + now.getTime().toString(36),
    v:1,
    createdAt:now.toISOString(),
    startDate:isoDate(now),
    block,
    weeks:deload ? 5 : 4,
    deloadWeek:deload ? 5 : null,
    answers:ans,
    split:keys.includes('push') ? 'ppl' : keys.some(k => k.startsWith('upper')) ? 'ul' : 'full',
    workouts,
    schedule,
    source:'generated',
  };
}

/** Novo bloco: mantém as respostas, roda acessórios e ajusta repetições. */
export function nextBlock(plan, {now = new Date()} = {}) {
  const block = (plan.block || 1) + 1;
  return {...generatePlan(plan.answers, {seed:hashSeed({...plan.answers, block}), now, block}), prevId:plan.id};
}

export function isoDate(d) {
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

/** Semana atual dentro do bloco (1..weeks), a partir da data de início. */
export function planWeek(plan, today = new Date()) {
  if (!plan?.startDate) return 1;
  const s = new Date(plan.startDate + 'T12:00:00'), t = new Date(isoDate(today) + 'T12:00:00');
  const d = Math.round((t - s) / 864e5);
  return Math.max(1, Math.floor(d / 7) + 1);
}
