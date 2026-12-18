/* HIIT (Tabata adaptada): temporizador autónomo e "finisher" no fim do treino de força.
   Rondas ímpares: step jacks (ou jumping jacks); rondas pares: mountain climbers lentos. */
import {$, $$, esc, ic, fmtClock} from '../core/util.js';
import {t, getLang} from '../i18n/index.js';
import {state, save} from '../core/store.js';
import {acts, openSheet, closeSheet, sheetHead, toast, ringSVG, setRing, stage} from '../core/ui.js';
import {beep, speak, vibe, wakeOn, wakeOff} from '../core/audio.js';
import {registerView, go} from '../app.js';
import {MOVES, moveText} from '../data/exercises.js';

let tab = fresh(), tabInt = null, transInt = null, animKey = null;
let fin = null;   // {cfg, onDone, sessionId} quando é o final de um treino

function fresh() {return {run:false, sec:0, round:1, work:true, end:0, prep:0, done:false, started:0}}
const cfg = () => fin?.cfg || state.tabataConfig;
const moveKey = r => r % 2 ? (state.prefs.stepjacks ? 'stepjack' : 'jacks') : 'climb';
const mv = k => moveText(k, getLang());

function render() {
  const c = cfg(), tot = c.rounds * (c.work + c.rest);
  document.body.classList.toggle('focus', !!fin);
  $('#v-hiit').innerHTML = `<div class="top"><div><h2>${esc(fin ? t('hiit.finisherTitle') : t('hiit.title'))}</h2><div class="sub">${esc(t('hiit.sub', {w:c.work, r:c.rest, n:c.rounds}))} • ${fmtClock(tot)}</div></div>${fin ? '' : `<button type="button" class="iconbtn" data-act="hiitSettings" aria-label="${esc(t('hiit.settings'))}">${ic('spark')}</button>`}</div>
  <div class="stack">
  <div class="card" id="transCard" style="display:none;text-align:center;border-left:5px solid var(--amber)"><div class="tabphase prep">${esc(t('hiit.transition'))}</div><div class="ring" style="width:150px;height:150px">${ringSVG('trRing', 150, 10)}<div class="mid"><div class="t" id="trT" style="font-size:38px">01:00</div></div></div><p class="muted small" style="margin:0 0 12px">${esc(t('hiit.transitionSub'))}</p><button type="button" class="btn block" data-act="hiitSkipTransition">${esc(t('hiit.startNow'))}</button></div>
  <div class="card" style="text-align:center"><div id="tabPhase" class="tabphase prep">${esc(t('hiit.ready'))}</div>
  <div id="tabStage" style="margin:12px 0 4px"></div>
  <h3 id="tabEx" style="margin:6px 0 2px"></h3><div class="muted small" id="tabCue"></div>
  <div class="ring" style="width:200px;height:200px;margin-top:14px">${ringSVG('tabRing', 200, 12)}<div class="mid"><div class="t" id="tabT">${fmtClock(c.work)}</div><div class="s" id="tabR"></div></div></div>
  <div class="rounds" id="tabDots">${Array.from({length:c.rounds}, () => '<i></i>').join('')}</div>
  <div class="row" style="margin-top:14px"><button type="button" class="btn big grow" id="tabBtn" data-act="hiitToggle">${ic('play', 's')} ${esc(t('hiit.start'))}</button><button type="button" class="btn ghost" data-act="hiitReset" aria-label="${esc(t('hiit.reset'))}">↺</button></div>
  <div id="tabAfter">${fin ? `<button type="button" class="linkbtn" style="margin-top:12px" data-act="hiitSkipFinisher">${esc(t('hiit.skipFinisher'))}</button>` : ''}</div></div>
  <div class="card"><h3>${esc(t('hiit.alternation'))}</h3><p class="small" style="margin:0 0 8px"><b>${esc(t('hiit.odd'))}</b> ${esc(mv(moveKey(1)).n)}.</p><p class="small" style="margin:0 0 10px"><b>${esc(t('hiit.even'))}</b> ${esc(mv('climb').n)}.</p>
  <div class="switch"><div class="t"><b>${esc(t('hiit.noJump'))}</b><span>${esc(t('hiit.noJumpSub'))}</span></div><label class="tg"><input type="checkbox" data-change="hiitStepjacks" ${state.prefs.stepjacks ? 'checked' : ''}><span></span></label></div>
  <div class="notice" style="margin-top:10px">${esc(t('hiit.tip'))}</div></div></div>`;
  animKey = null;
  if (!tab.started && !tab.run && !tab.done) tab.sec = c.work;
  setText();
  if (transInt) $('#transCard').style.display = 'block';
}

function settings() {
  const c = state.tabataConfig;
  const f = (id, label, v, min, max) => `<label for="${id}">${esc(label)}</label><input class="field" id="${id}" type="number" inputmode="numeric" min="${min}" max="${max}" value="${v}">`;
  openSheet(sheetHead(esc(t('hiit.settings'))) + `<div class="form">${f('tw', t('hiit.work'), c.work, 10, 60)}${f('tr', t('hiit.restS'), c.rest, 5, 60)}${f('tn', t('hiit.rounds'), c.rounds, 2, 20)}${f('tt', t('hiit.transitionS'), c.transition, 10, 300)}</div><button type="button" class="btn block" data-act="hiitSave">${esc(t('common.save'))}</button>`);
}
function saveSettings() {
  const work = +$('#tw').value, rest = +$('#tr').value, rounds = +$('#tn').value, transition = +$('#tt').value;
  if (!(work >= 10 && work <= 60 && rest >= 5 && rest <= 60 && rounds >= 2 && rounds <= 20 && transition >= 10 && transition <= 300)) {toast(t('hiit.invalid')); return}
  state.tabataConfig = {work, rest, rounds, transition}; save(); closeSheet(); reset(); render(); toast(t('common.saved'));
}

/** Chamado pelo treino guiado no fim da parte de força. */
export function startFinisher(finisher, {onDone, sessionId} = {}) {
  fin = {cfg:{work:finisher.work, rest:finisher.rest, rounds:finisher.rounds, transition:state.tabataConfig.transition || 60}, onDone, sessionId};
  reset(true); go('hiit'); startTransition();
}

function startTransition() {
  clearInterval(transInt);
  const total = cfg().transition || 60, end = Date.now() + total * 1000; let last = -1;
  wakeOn();
  transInt = setInterval(() => {
    const left = (end - Date.now()) / 1000, n = Math.max(0, Math.ceil(left));
    const tc = $('#transCard'); if (tc) tc.style.display = 'block';
    setRing('trRing', left / total);
    if (n === last) return; last = n;
    const el = $('#trT'); if (el) el.textContent = fmtClock(n);
    if (n === 5) speak(t('voice.hiitIn5'));
    if (n <= 3 && n > 0) beep(700, .08);
    if (n <= 0) skipTransition();
  }, 250);
}
function skipTransition() {
  clearInterval(transInt); transInt = null;
  const tc = $('#transCard'); if (tc) tc.style.display = 'none';
  reset(true); toggle();
}
function reset(keep) {
  clearInterval(tabInt); tabInt = null;
  tab = fresh(); tab.sec = cfg().work;
  if (!keep) animKey = null;
  setText();
  const b = $('#tabBtn'); if (b) b.innerHTML = ic('play', 's') + ' ' + esc(t('hiit.start'));
}
function toggle() {
  if (tab.done) reset();
  tab.run = !tab.run;
  const b = $('#tabBtn');
  if (tab.run) {
    wakeOn();
    if (!tab.started) {tab.started = 1; tab.prep = 1; tab.sec = 5; speak(t('voice.getReady'))}
    tab.end = Date.now() + tab.sec * 1000;
    if (!tabInt) tabInt = setInterval(tick, 200);
    if (b) b.innerHTML = ic('pause', 's') + ' ' + esc(t('hiit.pause'));
  } else {
    tab.sec = Math.max(1, Math.ceil((tab.end - Date.now()) / 1000));
    if (b) b.innerHTML = ic('play', 's') + ' ' + esc(t('hiit.resume'));
  }
  setText();
}
function tick() {
  if (!tab.run) return;
  const c = cfg(); let n = Math.ceil((tab.end - Date.now()) / 1000), g = 0;
  while (n <= 0 && g++ < 400) {
    if (tab.prep) {tab.prep = 0; tab.work = true; tab.end += c.work * 1000; beep(1046, .25); speak(mv(moveKey(tab.round)).n)}
    else if (tab.work) {tab.work = false; tab.end += c.rest * 1000; beep(520, .25); speak(t('voice.pause'))}
    else {tab.round++; if (tab.round > c.rounds) {complete(); return} tab.work = true; tab.end += c.work * 1000; beep(1046, .25); speak(mv(moveKey(tab.round)).n)}
    n = Math.ceil((tab.end - Date.now()) / 1000);
  }
  if (n <= 3 && n > 0 && n !== tab.sec) beep(740, .07);
  if (n !== tab.sec || g) {tab.sec = n; setText()} else setTabRing();
}
function setTabRing() {
  const c = cfg(), tot = tab.prep ? 5 : tab.work ? c.work : c.rest;
  const left = tab.run ? (tab.end - Date.now()) / 1000 : tab.sec;
  setRing('tabRing', left / tot, tab.prep ? 'var(--amber)' : tab.work ? 'var(--green)' : 'var(--blue)');
}
function setText() {
  const c = cfg(), el = $('#tabT'); if (!el) return;
  el.textContent = fmtClock(tab.sec);
  const ph = $('#tabPhase'), mk = tab.work || tab.prep ? moveKey(tab.round) : moveKey(tab.round + 1);
  ph.className = 'tabphase ' + (tab.done ? '' : tab.prep || !tab.started ? 'prep' : tab.work ? '' : 'rest');
  ph.textContent = tab.done ? t('hiit.done') : !tab.started ? t('hiit.ready') : tab.prep ? t('hiit.getReady') : tab.work ? t('hiit.work') : t('hiit.restNext');
  $('#tabR').textContent = t('hiit.roundOf', {i:Math.min(tab.round, c.rounds), n:c.rounds});
  $('#tabEx').textContent = mv(mk).n; $('#tabCue').textContent = mv(mk).cue;
  $$('#tabDots i').forEach((d, i) => {d.className = i + 1 < tab.round || tab.done ? 'd' : i + 1 === tab.round && tab.started ? 'c' : ''});
  if (animKey !== mk) {animKey = mk; const h = $('#tabStage'); if (h) {const st = stage(MOVES[mk]?.anim || mk); h.innerHTML = st.html; st.mount()}}
  setTabRing();
}
function complete() {
  clearInterval(tabInt); tabInt = null;
  tab.run = false; tab.done = true; tab.started = 0; tab.sec = 0; setText();
  const b = $('#tabBtn'); if (b) b.innerHTML = '↺ ' + esc(t('hiit.repeat'));
  vibe([220, 100, 220]); beep(1046, .4, .25);
  speak(fin ? t('voice.hiitDoneGreat') : t('voice.hiitDone'));
  if (fin) {
    const a = $('#tabAfter');
    if (a) a.innerHTML = `<button type="button" class="btn block big" style="margin-top:12px" data-act="hiitContinue">${esc(state.prefs.cooldown ? t('hiit.toCooldown') : t('hiit.finishSession'))}</button>`;
  } else wakeOff();
}
function endFinisher(done) {
  const f = fin; fin = null;
  clearInterval(tabInt); clearInterval(transInt); tabInt = transInt = null; tab = fresh();
  f?.onDone?.(done);
}

acts({
  hiitSettings:settings, hiitSave:saveSettings, hiitToggle:toggle, hiitReset:() => reset(),
  hiitSkipTransition:skipTransition,
  hiitStepjacks:v => {state.prefs.stepjacks = v; save(); animKey = null; render()},
  hiitContinue:() => endFinisher(true),
  hiitSkipFinisher:() => endFinisher(false),
});

registerView('hiit', {
  render,
  running:() => tab.run || !!transInt,
  leave() {
    // durante o finisher a navegação está escondida; no modo autónomo, sair pausa o temporizador
    if (!fin && tab.run) toggle();
  },
});
document.addEventListener('visibilitychange', () => {if (document.visibilityState === 'visible' && tabInt) tick()});
