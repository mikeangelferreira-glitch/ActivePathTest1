import {describe, it, expect} from 'vitest';
import {generatePlan, estimateMinutes, normalizeAnswers, nextBlock, GOALS, LEVELS, LOCATIONS, planWeek} from '../src/engine/planner.js';
import {EXERCISES, hasEquipment} from '../src/data/exercises.js';
import {equipmentFor} from '../src/engine/planner.js';

const combos = [];
for (const goal of GOALS) for (const level of LEVELS) for (const location of LOCATIONS) for (const days of [2, 3, 4, 5, 6])
  combos.push({goal, level, location, days, minutes:[30, 45, 60, 75][days % 4], equipment:location === 'home' ? ['db', 'bench'] : []});

describe('gerador de planos', () => {
  it('gera planos válidos para todas as combinações', () => {
    for (const a of combos) {
      const p = generatePlan(a, {now:new Date('2027-01-04T10:00:00')});
      expect(p.workouts.length).toBe(a.days);
      expect(Object.keys(p.schedule).length).toBe(a.days);
      const equip = equipmentFor(normalizeAnswers(a));
      for (const w of p.workouts) {
        expect(w.items.length).toBeGreaterThanOrEqual(3);
        const ids = w.items.map(i => i.ex);
        expect(new Set(ids).size).toBe(ids.length); // sem repetidos na sessão
        for (const it of w.items) {
          expect(EXERCISES[it.ex]).toBeTruthy();
          expect(hasEquipment(EXERCISES[it.ex], equip)).toBe(true);
          expect(it.sets).toBeGreaterThanOrEqual(2);
          expect(it.sets).toBeLessThanOrEqual(5);
          expect(it.reps[0]).toBeLessThanOrEqual(it.reps[1]);
        }
        // respeita a duração pedida (margem para o mínimo de 3 exercícios)
        expect(estimateMinutes(w.items, {finisher:w.finisher})).toBeLessThanOrEqual(Math.max(a.minutes + 8, 32));
      }
    }
  });
  it('só peso corporal não usa material', () => {
    const p = generatePlan({goal:'muscle', level:'intermediate', location:'bodyweight', days:3, minutes:45});
    p.workouts.flatMap(w => w.items).forEach(it => expect(EXERCISES[it.ex].eq.length).toBe(0));
  });
  it('evita articulações limitadas quando há alternativas', () => {
    const p = generatePlan({goal:'muscle', level:'intermediate', location:'gym', days:4, minutes:60, limits:['knee']});
    const its = p.workouts.flatMap(w => w.items);
    const risky = its.filter(it => EXERCISES[it.ex].stress.includes('knee'));
    expect(risky.length).toBe(0);
  });
  it('iniciante com 5+ dias recebe sessões de condicionamento', () => {
    const p = generatePlan({goal:'fitness', level:'beginner', location:'home', days:5, minutes:40, equipment:['db']});
    expect(p.workouts.filter(w => w.key === 'cond').length).toBe(2);
  });
  it('é determinístico e o novo bloco muda acessórios', () => {
    const a = {goal:'muscle', level:'intermediate', location:'gym', days:3, minutes:60};
    const p1 = generatePlan(a, {now:new Date(2027, 0, 4)}), p2 = generatePlan(a, {now:new Date(2027, 0, 4)});
    expect(p1.workouts).toEqual(p2.workouts);
    const n = nextBlock(p1, {now:new Date(2027, 1, 8)});
    expect(n.block).toBe(2);
    expect(JSON.stringify(n.workouts)).not.toBe(JSON.stringify(p1.workouts));
  });
  it('calcula a semana do plano', () => {
    const p = generatePlan({days:3}, {now:new Date(2027, 0, 4, 10)});
    expect(planWeek(p, new Date(2027, 0, 4, 20))).toBe(1);
    expect(planWeek(p, new Date(2027, 0, 11, 9))).toBe(2);
  });
});
