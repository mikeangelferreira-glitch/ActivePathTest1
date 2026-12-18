import {describe, it, expect} from 'vitest';
import {progression, prescribe, readinessSignals, weeklyReview, checkinScore} from '../src/engine/adaptive.js';
import {generatePlan} from '../src/engine/planner.js';

const S = (id, d, sets, extra = {}) => ({id, d:new Date(d).toISOString(), sets, ...extra});
const item = {ex:'goblet', sets:3, reps:[8, 12], rest:75};

describe('progressão', () => {
  it('sugere carga inicial na primeira vez', () => {
    expect(progression({sessions:[]}, 'goblet', item).action).toBe('start');
  });
  it('sobe carga quando todas as séries chegam ao topo', () => {
    const st = {sessions:[S(1, '2027-01-04', {goblet:[{kg:16, reps:12, done:true}, {kg:16, reps:12, done:true}, {kg:16, reps:12, done:true}]})]};
    const r = progression(st, 'goblet', item, {now:new Date('2027-01-06')});
    expect(r.action).toBe('increase');
    expect(r.kg).toBe(18);
  });
  it('mantém e pede +1 repetição no meio do intervalo', () => {
    const st = {sessions:[S(1, '2027-01-04', {goblet:[{kg:16, reps:10, done:true}, {kg:16, reps:9, done:true}, {kg:16, reps:9, done:true}]})]};
    const r = progression(st, 'goblet', item, {now:new Date('2027-01-06')});
    expect(r.action).toBe('addrep');
    expect(r.kg).toBe(16);
  });
  it('premium reduz carga após duas sessões falhadas', () => {
    const bad = [{kg:20, reps:6, done:true}, {kg:20, reps:5, done:true}, {kg:20, reps:5, done:true}];
    const st = {sessions:[S(2, '2027-01-06', {goblet:bad}), S(1, '2027-01-04', {goblet:bad})]};
    expect(progression(st, 'goblet', item, {now:new Date('2027-01-08')}).action).toBe('hold');
    const r = progression(st, 'goblet', item, {adaptive:true, now:new Date('2027-01-08')});
    expect(r.action).toBe('decrease');
    expect(r.kg).toBe(18);
  });
  it('premium reduz carga no regresso após pausa longa', () => {
    const st = {sessions:[S(1, '2027-01-04', {goblet:[{kg:20, reps:10, done:true}]})]};
    const r = progression(st, 'goblet', item, {adaptive:true, now:new Date('2027-02-01')});
    expect(r.action).toBe('reentry');
    expect(r.kg).toBeLessThan(20);
  });
  it('peso corporal: sugere variante mais difícil', () => {
    const it2 = {ex:'wall', sets:2, reps:[8, 15]};
    const st = {sessions:[S(1, '2027-01-04', {wall:[{kg:0, reps:15, done:true}, {kg:0, reps:15, done:true}]})]};
    const r = progression(st, 'wall', it2);
    expect(r.action).toBe('harder');
    expect(r.msg.params.ex).toBe('kneepush');
  });
});

describe('prescrição adaptativa', () => {
  const plan = generatePlan({goal:'muscle', level:'intermediate', location:'gym', days:3, minutes:60}, {now:new Date(2027, 0, 4, 9)});
  it('descarga planeada na semana 5 (premium)', () => {
    const p = prescribe({sessions:[]}, plan, 'A', {adaptive:true, now:new Date(2027, 1, 2, 9)});
    expect(p.flags.cyc).toBe(5);
    expect(p.flags.deload).toBe(true);
    p.items.forEach((it, i) => expect(it.sets).toBeLessThanOrEqual(Math.max(2, plan.workouts[0].items[i].sets)));
  });
  it('versão gratuita não aplica descarga automática', () => {
    const p = prescribe({sessions:[]}, plan, 'A', {adaptive:false, now:new Date(2027, 1, 2, 9)});
    expect(p.flags.deload).toBe(false);
  });
  it('check-in fraco reduz volume dos acessórios', () => {
    const p = prescribe({sessions:[]}, plan, 'A', {adaptive:true, checkin:{sleep:1, energy:2, soreness:5}, now:new Date(2027, 0, 5, 9)});
    expect(p.flags.lowReadiness).toBe(true);
    expect(checkinScore({sleep:5, energy:5, soreness:1})).toBe(1);
  });
  it('deteta fadiga pelo esforço', () => {
    const st = {sessions:[S(3, '2027-01-08', {}, {rpe:10}), S(2, '2027-01-06', {}, {rpe:9}), S(1, '2027-01-04', {}, {rpe:9})]};
    expect(readinessSignals(st, new Date('2027-01-09')).fatigued).toBe(true);
  });
  it('revisão semanal calcula adesão', () => {
    const st = {sessions:[S(1, '2027-01-05T10:00', {goblet:[{kg:10, reps:10, done:true}]})]};
    const r = weeklyReview(st, plan, {now:new Date('2027-01-07T10:00')});
    expect(r.done).toBe(1);
    expect(r.planned).toBe(3);
    expect(r.recs.some(x => x.key === 'rec.adherenceLow')).toBe(true);
  });
});
