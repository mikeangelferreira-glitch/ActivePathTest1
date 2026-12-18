import {describe, it, expect} from 'vitest';
import {prsFor, weekStreak, computeAchievements, e1rm, sessionVolume, exSeries} from '../src/engine/stats.js';
const S = (id, d, sets, extra = {}) => ({id, d:new Date(d).toISOString(), sets, ...extra});
describe('estatísticas', () => {
  const st = {sessions:[
    S(1, '2027-01-04T18:00', {goblet:[{kg:16, reps:10, done:true}]}),
    S(2, '2027-01-11T07:30', {goblet:[{kg:18, reps:8, done:true}]}, {tabata:true, started:'2027-01-11T07:00:00'}),
    S(3, '2027-01-18T18:00', {goblet:[{kg:18, reps:8, done:true}, {kg:18, reps:2, done:false}]}),
  ], weights:[]};
  it('volume e 1RM', () => {
    expect(sessionVolume(st.sessions[2])).toBe(144);
    expect(Math.round(e1rm(100, 5))).toBe(117);
  });
  it('recordes', () => {
    expect(prsFor(st, st.sessions[1])).toEqual([{k:'goblet', kg:18}]);
    expect(prsFor(st, st.sessions[0])).toEqual([]);
  });
  it('sequência semanal', () => {
    expect(weekStreak(st, new Date('2027-01-20T12:00'))).toBe(3);
    expect(weekStreak(st, new Date('2027-02-10T12:00'))).toBe(0);
  });
  it('conquistas', () => {
    const a = Object.fromEntries(computeAchievements(st, new Date('2027-01-20T12:00')).map(x => [x.id, x.unlocked]));
    expect(a.first).toBe(true);
    expect(a.tabata).toBe(true);
    expect(a.pr1).toBe(true);
    expect(a.s5).toBe(false);
  });
  it('série por exercício', () => {
    expect(exSeries(st, 'goblet').map(p => p.y)).toEqual([16, 18, 18]);
  });
});
