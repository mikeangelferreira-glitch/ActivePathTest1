/* Primeira utilização: idioma, consentimentos, questionário, segurança e geração do plano. */
import {$, esc, ic, todayISO} from '../core/util.js';
import {t, setLang, getLang, LANGS} from '../i18n/index.js';
import {state, save, updatePrefs, updateProfile, setActivePlan, upsert} from '../core/store.js';
import {acts, toast, thumb, mountThumbs, openSheet} from '../core/ui.js';
import {registerView, go} from '../app.js';
import {generatePlan, estimateMinutes, HOME_EQUIPMENT, defaultWeekdays} from '../engine/planner.js';
import {EXERCISES, exText} from '../data/exercises.js';
import {CONFIG, cloudEnabled} from '../config/index.js';
import {showLegal} from './legal.js';
import {openAuth} from './account.js';
import {currentUser} from '../services/cloud.js';
import {importFile} from './profile.js';

const STEPS = ['welcome', 'consent', 'goal', 'level', 'place', 'days', 'time', 'limits', 'safety', 'about', 'plan'];
let step = 0;
let A = null; // respostas em curso
let preview = null, seed = 0, redoMode = false;

function resetAnswers() {
  A = {goal:null, level:null, location:null, equipment:[], days:3, weekdays:defaultWeekdays(3), minutes:45, limits:[], focus:'balanced', parq:[false, false, false], cleared:false};
}

const dots = () => `<div class="obdots">${STEPS.slice(2, -1).map((s, i) => `<i class="${i + 2 < step ? 'd' : i + 2 === step ? 'c' : ''}"></i>`).join('')}</div>`;
const head = (title, sub = '') => `<div class="obhead">${step > 0 ? `<button type="button" class="iconbtn" data-act="obBack" aria-label="${esc(t('common.back'))}">${ic('left')}</button>` : '<span></span>'}${step >= 2 && step < STEPS.length - 1 ? dots() : '<span></span>'}<span style="width:44px"></span></div><div class="obtitle"><h2>${title}</h2>${sub ? `<p class="muted">${sub}</p>` : ''}</div>`;
const choice = (group, val, cur, title, sub = '', icon = '') => `<button type="button" class="choice ${cur === val ? 'on' : ''}" data-act="obPick" data-arg="${group}|${val}">${icon ? `<span class="cic">${ic(icon)}</span>` : ''}<span class="grow"><b>${esc(title)}</b>${sub ? `<span>${esc(sub)}</span>` : ''}</span><span class="radio"></span></button>`;
const chip = (group, val, on, label) => `<button type="button" class="chip ${on ? 'on' : ''}" data-act="obToggle" data-arg="${group}|${val}" aria-pressed="${on}">${esc(label)}</button>`;
const nextBtn = (enabled = true, label = t('common.continue')) => `<div class="bottombar"><div class="in"><button type="button" class="btn big block" data-act="obNext" ${enabled ? '' : 'disabled'}>${esc(label)} ${ic('right', 's')}</button></div></div>`;

function render() {
  if (!A) resetAnswers();
  const v = $('#v-onboarding');
  const s = STEPS[step];
  let h = '';
  if (s === 'welcome') {
    h = `<div class="welcome"><div class="logo big"><img src="${globalThis.LOGO}" alt=""></div><h1>${esc(CONFIG.appName)}</h1><p class="slogan">Your path. Your pace. Your progress.</p>
      <p class="lead">${esc(t('ob.welcome.lead'))}</p>
      <ul class="ticks">${t('ob.welcome.points').map(x => `<li>${ic('check', 's')} ${esc(x)}</li>`).join('')}</ul>
      <div class="seg" style="max-width:260px;margin:18px auto 0">${Object.entries(LANGS).map(([k, n]) => `<button type="button" class="${getLang() === k ? 'on' : ''}" data-act="obLang" data-arg="${k}">${n}</button>`).join('')}</div>
      ${cloudEnabled() ? `<button type="button" class="btn ghost block" style="margin-top:14px" data-act="obLogin">${esc(t('ob.welcome.haveAccount'))}</button>` : ''}
      <label class="linkbtn small" style="margin-top:10px">${ic('up', 's')} ${esc(t('ob.welcome.import'))}<input hidden type="file" accept=".json,application/json" data-change="obImport"></label>
    </div>${nextBtn(true, t('ob.welcome.start'))}`;
  } else if (s === 'consent') {
    const c = state.consent;
    h = head(t('ob.consent.title'), t('ob.consent.sub')) + `<div class="stack">
      <label class="check"><input type="checkbox" data-change="obConsent" data-k="legal" ${c.terms ? 'checked' : ''}><span>${t('ob.consent.legal', {terms:`<a href="#" data-act="legal" data-arg="terms">${esc(t('legal.terms'))}</a>`, privacy:`<a href="#" data-act="legal" data-arg="privacy">${esc(t('legal.privacy'))}</a>`})}</span></label>
      <label class="check"><input type="checkbox" data-change="obConsent" data-k="age" ${c.age ? 'checked' : ''}><span>${esc(t('ob.consent.age'))}</span></label>
      <label class="check"><input type="checkbox" data-change="obConsent" data-k="health" ${c.health ? 'checked' : ''}><span><b>${esc(t('ob.consent.healthTitle'))}</b> ${esc(t('common.optional'))}<br><span class="muted small">${esc(t('ob.consent.health'))}</span></span></label>
      <label class="check"><input type="checkbox" data-change="obConsent" data-k="marketing" ${c.marketing ? 'checked' : ''}><span>${esc(t('ob.consent.marketing'))} <span class="muted">${esc(t('common.optional'))}</span></span></label>
      <div class="notice small">${esc(t('ob.consent.note'))}</div></div>${nextBtn(!!(c.terms && c.age))}`;
  } else if (s === 'goal') {
    h = head(t('ob.goal.title'), t('ob.goal.sub')) + `<div class="stack">${[['muscle', 'db'], ['strength', 'trophy'], ['fatloss', 'flame'], ['fitness', 'heart']].map(([g, i]) => choice('goal', g, A.goal, t('goal.' + g), t('goal.' + g + 'Sub'), i)).join('')}
      <div class="form" style="margin-top:6px"><label>${esc(t('ob.focus'))}</label><div class="chips">${['balanced', 'upper', 'lower', 'glutes'].map(f => `<button type="button" class="chip ${A.focus === f ? 'on' : ''}" data-act="obPick" data-arg="focus|${f}">${esc(t('focusOpt.' + f))}</button>`).join('')}</div></div></div>${nextBtn(!!A.goal)}`;
  } else if (s === 'level') {
    h = head(t('ob.level.title'), t('ob.level.sub')) + `<div class="stack">${['beginner', 'intermediate', 'advanced'].map(l => choice('level', l, A.level, t('level.' + l), t('level.' + l + 'Sub'))).join('')}</div>${nextBtn(!!A.level)}`;
  } else if (s === 'place') {
    h = head(t('ob.place.title'), t('ob.place.sub')) + `<div class="stack">${[['gym', 'db'], ['home', 'home'], ['bodyweight', 'body']].map(([l, i]) => choice('location', l, A.location, t('place.' + l), t('place.' + l + 'Sub'), i)).join('')}
      ${A.location && A.location !== 'gym' ? `<div class="card flat"><b>${esc(t('ob.place.equipment'))}</b><p class="muted small" style="margin:4px 0 10px">${esc(t('ob.place.equipmentSub'))}</p><div class="chips">${HOME_EQUIPMENT.map(k => chip('equipment', k, A.equipment.includes(k), t('eq.' + k))).join('')}</div></div>` : ''}</div>${nextBtn(!!A.location)}`;
  } else if (s === 'days') {
    const order = [1, 2, 3, 4, 5, 6, 0];
    h = head(t('ob.days.title'), t('ob.days.sub')) + `<div class="stack"><div class="numpick">${[2, 3, 4, 5, 6].map(n => `<button type="button" class="${A.days === n ? 'on' : ''}" data-act="obDays" data-arg="${n}">${n}</button>`).join('')}</div>
      <p class="muted small" style="margin:6px 0 0">${esc(t('ob.days.which', {n:A.days}))}</p>
      <div class="chips days">${order.map(d => chip('weekdays', d, A.weekdays.includes(d), t('days.short')[d])).join('')}</div>
      ${A.level === 'beginner' && A.days > 4 ? `<div class="notice small">${esc(t('ob.days.beginnerNote'))}</div>` : ''}</div>${nextBtn(A.weekdays.length === A.days)}`;
  } else if (s === 'time') {
    h = head(t('ob.time.title'), t('ob.time.sub')) + `<div class="stack"><div class="numpick wide">${[20, 30, 45, 60, 75, 90].map(n => `<button type="button" class="${A.minutes === n ? 'on' : ''}" data-act="obPick" data-arg="minutes|${n}">${n}<small>min</small></button>`).join('')}</div>
      <div class="switch"><div class="t"><b>${esc(t('ob.time.finisher'))}</b><span>${esc(t('ob.time.finisherSub'))}</span></div><label class="tg"><input type="checkbox" data-change="obFinisher" ${A.finisher ?? (A.goal === 'fatloss' || A.goal === 'fitness') ? 'checked' : ''}><span></span></label></div></div>${nextBtn(true)}`;
  } else if (s === 'limits') {
    h = head(t('ob.limits.title'), t('ob.limits.sub')) + `<div class="stack"><div class="chips">${['knee', 'back', 'shoulder', 'wrist'].map(k => chip('limits', k, A.limits.includes(k), t('limit.' + k))).join('')}</div>
      <div class="notice small">${esc(t('ob.limits.note'))}</div></div>${nextBtn(true, A.limits.length ? t('common.continue') : t('ob.limits.none'))}`;
  } else if (s === 'safety') {
    const any = A.parq.some(Boolean);
    h = head(t('ob.safety.title'), t('ob.safety.sub')) + `<div class="stack">${t('ob.safety.q').map((q, i) => `<div class="yn"><span class="grow">${esc(q)}</span><div class="seg"><button type="button" class="${!A.parq[i] ? 'on' : ''}" data-act="obParq" data-arg="${i}|0">${esc(t('common.no'))}</button><button type="button" class="${A.parq[i] ? 'on' : ''}" data-act="obParq" data-arg="${i}|1">${esc(t('common.yes'))}</button></div></div>`).join('')}
      ${any ? `<div class="dangerbox">${esc(t('ob.safety.warn'))}</div><label class="check"><input type="checkbox" data-change="obCleared" ${A.cleared ? 'checked' : ''}><span>${esc(t('ob.safety.cleared'))}</span></label>` : ''}</div>${nextBtn(!any || A.cleared)}`;
  } else if (s === 'about') {
    const p = state.profile;
    h = head(t('ob.about.title'), t('ob.about.sub')) + `<div class="stack"><div class="form">
      <label>${esc(t('profile.name'))}</label><input class="field" id="obName" value="${esc(p.name)}" autocomplete="given-name" maxlength="60">
      <div class="grid2"><div><label>${esc(t('profile.weight'))} <span class="muted">${esc(t('common.optional'))}</span></label><input class="field" id="obW" type="number" inputmode="decimal" min="30" max="300" step="0.1" value="${p.initialWeight ?? ''}"></div>
      <div><label>${esc(t('profile.height'))} <span class="muted">${esc(t('common.optional'))}</span></label><input class="field" id="obH" type="number" inputmode="numeric" min="120" max="230" value="${p.heightCm ?? ''}"></div></div>
      <div class="muted tiny">${esc(t('ob.about.privacy'))}</div></div></div>${nextBtn(true, t('ob.about.generate'))}`;
  } else if (s === 'plan') {
    h = planPreview();
  }
  v.innerHTML = h;
  mountThumbs(v);
}

function planPreview() {
  const p = preview;
  return `<div class="obhead"><button type="button" class="iconbtn" data-act="obBack" aria-label="${esc(t('common.back'))}">${ic('left')}</button><span></span><span style="width:44px"></span></div>
  <div class="obtitle"><div class="medal small">${ic('spark', 'l')}</div><h2>${esc(t('ob.plan.title'))}</h2><p class="muted">${esc(t('ob.plan.sub', {days:p.workouts.length, weeks:p.weeks}))}</p></div>
  <div class="stack">${p.workouts.map(w => `<div class="card"><div class="row" style="margin-bottom:8px"><div class="letter sm">${w.id}</div><div class="grow"><b>${esc(t('focus.' + w.key))}</b><div class="muted small">${w.items.length} ${esc(t('common.exercises'))} • ~${estimateMinutes(w.items, {finisher:w.finisher})} min${w.finisher ? ' • HIIT' : ''}</div></div></div>
    <div class="thumbs">${w.items.slice(0, 6).map(i => thumb(EXERCISES[i.ex].anim, EXERCISES[i.ex].pat)).join('')}</div>
    <div class="muted small" style="margin-top:8px">${w.items.map(i => esc(exText(i.ex, getLang()).n)).join(' • ')}</div></div>`).join('')}
    <div class="card flat small"><b>${esc(t('ob.plan.days'))}:</b> ${Object.entries(p.schedule).sort((a, b) => ((+a[0] + 6) % 7) - ((+b[0] + 6) % 7)).map(([d, w]) => esc(t('days.short')[d]) + ' ' + w).join(' • ')}</div>
    <button type="button" class="btn ghost block" data-act="obVariant">${ic('swap', 's')} ${esc(t('ob.plan.variant'))}</button>
  </div>${nextBtn(true, t('ob.plan.start'))}`;
}

function persistAbout() {
  const name = $('#obName')?.value.trim() ?? state.profile.name;
  const w = +String($('#obW')?.value || '').replace(',', '.');
  const hgt = +($('#obH')?.value || 0);
  updateProfile({name, heightCm:hgt >= 120 && hgt <= 230 ? hgt : null,
    ...(w >= 30 && w <= 300 ? {initialWeight:w, initialWeightDate:todayISO()} : {})});
}

acts({
  obLang:l => {setLang(l); updatePrefs({lang:l}); render(); document.dispatchEvent(new Event('langchange'))},
  obLogin:() => openAuth('login'),
  obImport:(v, el) => importFile(el),
  legal:(k, el, e) => {e.preventDefault(); showLegal(k)},
  obBack:() => {if (step > 0) {step--; render(); scrollTo(0, 0)}},
  obPick:arg => {
    const [g, v] = arg.split('|');
    A[g] = g === 'minutes' ? +v : v;
    if (g === 'location' && v === 'bodyweight') A.equipment = A.equipment.filter(x => ['bar', 'band', 'bench'].includes(x));
    if (g === 'location' && v === 'home' && !A.equipment.length) A.equipment = ['db'];
    render();
  },
  obToggle:arg => {
    const [g, raw] = arg.split('|'); const v = g === 'weekdays' ? +raw : raw;
    const arr = A[g]; const i = arr.indexOf(v);
    if (i >= 0) arr.splice(i, 1);
    else {
      if (g === 'weekdays' && arr.length >= A.days) {toast(t('ob.days.max', {n:A.days})); return}
      arr.push(v);
    }
    render();
  },
  obDays:n => {A.days = +n; A.weekdays = defaultWeekdays(A.days); render()},
  obFinisher:v => {A.finisher = v},
  obParq:arg => {const [i, v] = arg.split('|'); A.parq[+i] = v === '1'; render()},
  obCleared:v => {A.cleared = v; render()},
  obConsent:(v, el) => {
    const k = el.dataset.k, c = state.consent;
    if (k === 'legal') {c.terms = v ? CONFIG.legal.termsVersion : null; c.privacy = v ? CONFIG.legal.privacyVersion : null}
    else c[k] = v;
    c.at = new Date().toISOString(); save(); render();
  },
  obVariant:() => {seed++; preview = generatePlan(A, {seed:Date.now() + seed}); render()},
  obNext:() => {
    const s = STEPS[step];
    if (s === 'about') {persistAbout(); preview = generatePlan(A)}
    if (s === 'safety') updateProfile({parq:{answers:A.parq, cleared:A.cleared, at:new Date().toISOString()}});
    if (s === 'plan') return finish();
    step = Math.min(STEPS.length - 1, step + 1);
    // quem já aceitou os termos (ex.: importação) salta essa etapa
    render(); scrollTo(0, 0);
  },
});

function finish() {
  const plan = {...preview, startDate:todayISO()};
  setActivePlan(plan);
  if (state.profile.initialWeight && !state.weights.some(w => w.initial)) upsert('weight', {d:state.profile.initialWeightDate || todayISO(), v:state.profile.initialWeight, note:'', initial:true});
  const wasRedo = redoMode;
  step = 0; A = null; preview = null; redoMode = false;
  go('home');
  toast(t('ob.plan.ready'));
  if (cloudEnabled() && !wasRedo && !currentUser()) setTimeout(() => openAuth('signup', {afterOnboarding:true}), 600);
}

export function startOnboarding({redo = false} = {}) {
  resetAnswers();
  redoMode = redo;
  if (redo && activeAnswers()) Object.assign(A, activeAnswers(), {parq:[false, false, false], cleared:false});
  step = redo ? 2 : 0;
  go('onboarding');
}
const activeAnswers = () => state.plans.find(p => p.id === state.profile.activePlanId)?.answers;

registerView('onboarding', {render});
export {render as renderOnboarding};
