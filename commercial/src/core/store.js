/* ActivePath — estado local (local-first) com registos sincronizáveis.
   Cada registo sincronizável tem `u` (última alteração, ms) e `del` (apagado). As alterações ficam
   marcadas em meta.dirty até serem enviadas para a nuvem (services/sync.js). */
import {uuid, isoDate} from './util.js';

export const KEY = 'activepath.v4';
export const LEGACY_KEY = 'ruiFit';
export const COLLECTIONS = {session:'sessions', weight:'weights', plan:'plans', checkin:'checkins'};
export const SINGLETONS = {profile:'profile', prefs:'prefs'};

const listeners = new Set();
let saveHook = null;

export function defaults() {
  return {
    v:4,
    profile:{id:'me', name:'', photo:'', heightCm:null, birthYear:null, initialWeight:null, initialWeightDate:'', notes:'', activePlanId:null, onboarded:false, u:0},
    prefs:{id:'me', lang:null, theme:'auto', voice:true, beep:true, vibe:true, warmup:true, cooldown:true, stepjacks:true, reminders:{on:false, time:'18:00'}, health:{on:false}, u:0},
    plans:[], sessions:[], weights:[], checkins:[],
    consent:{terms:null, privacy:null, health:false, marketing:false, age:false, at:null},
    draft:null,
    tabataConfig:{work:20, rest:10, rounds:8, transition:60},
    entitlement:{tier:'free', source:null, until:null, demo:false},
    coach:{links:[], assignments:[]},
    meta:{deviceId:uuid(), dirty:{}, lastPull:null, lastSync:null, userId:null, createdAt:new Date().toISOString(), regenerations:[]},
  };
}

function merge(base, over) {
  const o = {...base};
  for (const k of Object.keys(over || {})) {
    if (over[k] && typeof over[k] === 'object' && !Array.isArray(over[k]) && base[k] && typeof base[k] === 'object' && !Array.isArray(base[k])) o[k] = merge(base[k], over[k]);
    else if (over[k] !== undefined) o[k] = over[k];
  }
  return o;
}

export let state = load();

export function load(storage = globalThis.localStorage) {
  let raw = null;
  try {raw = JSON.parse(storage?.getItem(KEY) || 'null')} catch {raw = null}
  return migrate(raw ? merge(defaults(), raw) : defaults());
}

export function migrate(s) {
  s.sessions = (s.sessions || []).map(x => ({...x, id:String(x.id), sets:x.sets || {}}));
  s.weights = (s.weights || []).map(x => ({...x, id:String(x.id)}));
  s.plans = s.plans || [];
  s.checkins = s.checkins || [];
  if (s.profile.activePlanId && !s.plans.some(p => p.id === s.profile.activePlanId)) s.profile.activePlanId = s.plans.at(-1)?.id || null;
  return s;
}

export function replaceState(next) {state = migrate(merge(defaults(), next)); save(); emit()}
export function setSaveHook(fn) {saveHook = fn}
export function subscribe(fn) {listeners.add(fn); return () => listeners.delete(fn)}
export function emit(reason) {listeners.forEach(fn => {try {fn(reason)} catch (e) {console.error(e)}})}

export function save() {
  try {globalThis.localStorage?.setItem(KEY, JSON.stringify(state))}
  catch (e) {emit('quota')}
  saveHook && saveHook();
}

/* ---------- registos ---------- */
const dirtyKey = (kind, id) => kind + ':' + id;
export function touch(kind, rec) {
  rec.u = Date.now();
  state.meta.dirty[dirtyKey(kind, rec.id)] = 1;
  return rec;
}
export function upsert(kind, rec) {
  if (SINGLETONS[kind]) {state[kind] = {...state[kind], ...rec, id:'me'}; touch(kind, state[kind]); save(); return state[kind]}
  const arr = state[COLLECTIONS[kind]];
  if (!rec.id) rec.id = uuid();
  const i = arr.findIndex(x => x.id === rec.id);
  if (i >= 0) arr[i] = {...arr[i], ...rec}; else arr.push(rec);
  touch(kind, i >= 0 ? arr[i] : rec);
  save();
  return i >= 0 ? arr[i] : rec;
}
/** Apagar = lápide (del:true) para propagar a remoção na sincronização. */
export function remove(kind, id) {
  const arr = state[COLLECTIONS[kind]];
  const r = arr.find(x => x.id === id);
  if (!r) return;
  Object.keys(r).forEach(k => {if (!['id', 'd', 'u'].includes(k)) delete r[k]});
  r.del = true;
  touch(kind, r);
  save();
}
export const updateProfile = patch => upsert('profile', patch);
export const updatePrefs = patch => upsert('prefs', patch);

export function activePlan() {
  return state.plans.find(p => p.id === state.profile.activePlanId && !p.del) || null;
}
export function setActivePlan(plan) {
  upsert('plan', plan);
  updateProfile({activePlanId:plan.id, onboarded:true});
}

/** Junta registos vindos da nuvem (last-write-wins por `u`). Devolve nº de alterações locais. */
export function mergeRemote(rows) {
  let changed = 0;
  for (const r of rows) {
    const remote = {...r.data, id:r.id, u:+r.client_updated_at, ...(r.deleted ? {del:true} : {})};
    if (SINGLETONS[r.kind]) {
      if ((state[r.kind].u || 0) < remote.u) {state[r.kind] = {...state[r.kind], ...remote, id:'me'}; changed++}
      continue;
    }
    const coll = COLLECTIONS[r.kind];
    if (!coll) continue;
    const arr = state[coll];
    const i = arr.findIndex(x => x.id === r.id);
    if (i < 0) {arr.push(remote); changed++}
    else if ((arr[i].u || 0) < remote.u) {arr[i] = remote; changed++}
  }
  if (changed) save();
  return changed;
}

/** Registos por enviar. */
export function dirtyRecords() {
  const out = [];
  for (const key of Object.keys(state.meta.dirty)) {
    const [kind, ...rest] = key.split(':'); const id = rest.join(':');
    let rec = SINGLETONS[kind] ? state[kind] : state[COLLECTIONS[kind]]?.find(x => x.id === id);
    if (!rec) {delete state.meta.dirty[key]; continue}
    out.push({kind, id, rec});
  }
  return out;
}
export function markAllDirty() {
  Object.keys(SINGLETONS).forEach(k => {if (state[k].u) state.meta.dirty[k + ':me'] = 1});
  Object.entries(COLLECTIONS).forEach(([k, c]) => state[c].forEach(r => {if (!r.u) r.u = Date.now(); state.meta.dirty[k + ':' + r.id] = 1}));
}

/* ---------- importação / exportação ---------- */
/** Converte uma cópia da v2/v3 (chave 'ruiFit') para o formato v4. */
export function fromLegacy(d) {
  const s = defaults();
  const p = d.profile || {};
  Object.assign(s.profile, {name:p.name || '', photo:p.photo || '', initialWeight:p.initialWeight ?? null, initialWeightDate:p.initialWeightDate || '', notes:p.notes || '', u:Date.now()});
  Object.assign(s.prefs, d.prefs || {}, {id:'me', u:Date.now()});
  s.tabataConfig = {...s.tabataConfig, ...(d.tabataConfig || {})};
  s.sessions = (d.sessions || []).map(x => ({...x, id:String(x.id), workoutId:x.workout, legacy:true, u:Date.now()}));
  s.weights = (d.weights || []).map(x => ({...x, id:String(x.id), u:Date.now()}));
  return s;
}
export const isLegacy = d => d && typeof d === 'object' && Array.isArray(d.sessions) && !d.v;

export function exportData() {
  const {meta, ...rest} = state;
  return {...rest, exportedAt:new Date().toISOString(), app:'ActivePath', v:4};
}

export function resetLocal() {
  const keepDevice = state.meta.deviceId;
  state = defaults();
  state.meta.deviceId = keepDevice;
  save(); emit('reset');
}

export const today = () => isoDate(new Date());
