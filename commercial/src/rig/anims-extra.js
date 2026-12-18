/* ActivePath v4 — animações adicionais (mesmo motor vetorial da v3).
   Convenções: ângulos absolutos em graus (0 = cima, 90 = frente/direita, 180 = baixo, -90 = trás);
   kN/kF = alvo do tornozelo (IK); hN/hF = alvo da mão (IK); rN = mão relativa ao ombro [frente, cima]. */
import {D,L,G,AY,dir,add,floor,mat,bench,standHip,plank} from './rig.js';
import './anims-base.js';

const fl = [...floor];
const barScene = (x1, x2, y, post) => [
  {t:'r', x:post, y:y - 4, w:12, h:G - y + 4, rx:3, c:'tower'},
  {t:'r', x:x1, y:y - 2.5, w:x2 - x1, h:5, rx:2.5, c:'bench'},
];

// Afundo atrás (com halteres e sem peso)
(() => {
  const ax = 176;
  const up = {hip:standHip(ax, 0, 1), torso:2, head:0, kN:[ax, AY], kF:[ax - 4, AY - 1], fF:90};
  const mid = {hip:[ax - 18, 128], torso:3, head:0, kN:[ax, AY], kF:[ax - 52, AY - 16], fF:120};
  const low = {hip:[ax - 34, 152], torso:4, head:0, kN:[ax, AY], kF:[ax - 92, AY - 2], fF:150};
  const mk = (arms, props) => ({view:'side', bend:{aN:1, lN:-1, lF:-1}, fo:[-3, -1], scene:fl, props,
    hl:{thighN:1, glute:1},
    keys:[
      {p:{...up, ...arms}, hold:400, hl:'De pé • tronco direito', move:700, ml:'Passo atrás'},
      {p:{...mid, ...arms}, hold:0, move:600, ml:'Descer com controlo'},
      {p:{...low, ...arms}, hold:350, hl:'Joelho de trás perto do chão', move:1200, ml:'Empurrar com a perna da frente'},
    ]});
  D.revlunge = mk({aN:[182, 181]}, [{k:'db', s:['F'], layer:'mid'}, {k:'db', s:['N']}]);
  D.lunge = mk({rN:[8, -34]}, []);
})();

// Press de ombros com halteres (de pé)
(() => {
  const ax = 168, hip = standHip(ax, 0, 1);
  const base = {view:'side', bend:{aN:1, lN:-1}, fo:[-4, -1], scene:fl,
    props:[{k:'db', s:['F'], layer:'mid'}, {k:'db', s:['N']}], hl:{delt:1, armN:1}};
  const s0 = {hip, torso:0, head:0, rN:[10, 2], kN:[ax, AY], kF:[ax - 4, AY - 1]};
  const s1 = {...s0, rN:[4, 55]};
  D.ohp = {...base, keys:[
    {p:s0, hold:400, hl:'Halteres à altura dos ombros', move:1000, ml:'Empurrar para cima'},
    {p:s1, hold:350, hl:'Braços estendidos • sem arquear', move:1300, ml:'Descer com controlo'},
  ]};
})();

// Curl de bíceps com halteres
(() => {
  const ax = 168, hip = standHip(ax, 0, 1);
  const s0 = {hip, torso:0, head:0, aN:[178, 178], kN:[ax, AY], kF:[ax - 4, AY - 1]};
  const s1 = {...s0, aN:[174, 32]};
  D.curl = {view:'side', bend:{aN:1, lN:-1}, fo:[-4, -1], scene:fl,
    props:[{k:'db', s:['F'], layer:'mid'}, {k:'db', s:['N']}], hl:{armN:1},
    keys:[
      {p:s0, hold:350, hl:'Braços estendidos • cotovelos junto ao corpo', move:1000, ml:'Fletir os cotovelos'},
      {p:s1, hold:350, hl:'Contrair os bíceps', move:1500, ml:'Descer devagar'},
    ]};
})();

// Extensão de tríceps acima da cabeça
(() => {
  const ax = 168, hip = standHip(ax, 0, 1);
  const s0 = {hip, torso:0, head:0, aN:[-4, -4], kN:[ax, AY], kF:[ax - 4, AY - 1]};
  const s1 = {...s0, aN:[-6, -168]};
  D.triext = {view:'side', bend:{aN:1, lN:-1}, fo:[-4, -1], scene:fl, props:[{k:'db', s:['N']}], hl:{armN:1},
    keys:[
      {p:s0, hold:350, hl:'Braços acima da cabeça', move:1400, ml:'Baixar o halter atrás da cabeça'},
      {p:s1, hold:300, hl:'Cotovelos a apontar para cima', move:1000, ml:'Estender os braços'},
    ]};
})();

// Prancha (isometria)
(() => {
  const pk = plank(232, G - 39, AY - 4);
  const base = {view:'side', bend:{aN:-1, aF:-1, lN:-1}, fo:[-3, -1], scene:[...fl, ...mat(70, 280)], hl:{core:1, delt:1}};
  const p0 = {hip:pk.hip, torso:pk.torso, head:-10, aN:[178, 88], kN:pk.kN, kF:pk.kF};
  const p1 = {...p0, hip:add(pk.hip, [0, -2]), torso:pk.torso + 1};
  D.plank = {...base, keys:[
    {p:p0, hold:1600, hl:'Corpo alinhado • abdómen firme', move:900, ml:'Respirar com calma'},
    {p:p1, hold:1600, hl:'Não deixar a bacia cair', move:900, ml:'Manter a posição'},
  ]};
})();

// Abdominal (crunch)
(() => {
  const hip = [178, G - 14];
  const base = {view:'side', bend:{aN:1, lN:-1}, fo:[3, -2], scene:[...fl, ...mat(60, 280)], hl:{core:1}};
  const s0 = {hip, torso:-90, head:0, rN:[16, -6], kN:[228, AY], kF:[232, AY - 1]};
  const s1 = {...s0, torso:-66, head:-12};
  D.crunch = {...base, keys:[
    {p:s0, hold:300, hl:'Deitado • pés apoiados', move:900, ml:'Enrolar o tronco'},
    {p:s1, hold:400, hl:'Omoplatas fora do chão', move:1200, ml:'Descer devagar'},
  ]};
})();

// Elevação de pernas deitado
(() => {
  const hip = [168, G - 14];
  const base = {view:'side', bend:{aN:1, lN:-1}, fo:[3, -2], scene:[...fl, ...mat(40, 290)], hl:{core:1}};
  const s0 = {hip, torso:-90, head:0, aN:[94, 92], lN:[80, 82], lF:[80, 82]};
  const s1 = {...s0, lN:[6, 6], lF:[6, 6]};
  D.legraise = {...base, keys:[
    {p:s0, hold:250, hl:'Pernas estendidas • lombar colada', move:1300, ml:'Elevar as pernas'},
    {p:s1, hold:300, hl:'Pernas na vertical', move:1600, ml:'Descer sem tocar no chão'},
  ]};
})();

// Hip thrust com as costas no banco
(() => {
  const top = G - 50, sh = [96, top - 8];
  const base = {view:'side', bend:{aN:1, lN:-1}, fo:[3, -2], scene:[...fl, ...bench(30, top, 70)], hl:{glute:1, thighN:1}};
  const s0 = {sh, torso:-62, head:-10, aN:[150, 118], kN:[194, AY], kF:[198, AY - 1], fN:90, fF:90};
  const s1 = {...s0, torso:-93, head:-20, aN:[140, 104]};
  D.hipthrust = {...base, props:[{k:'bb', r:15}], keys:[
    {p:s0, hold:300, hl:'Omoplatas no banco • anca em baixo', move:1000, ml:'Empurrar a anca para cima'},
    {p:s1, hold:600, hl:'Contrair os glúteos • tronco paralelo ao chão', move:1300, ml:'Descer com controlo'},
  ]};
  D.hipthrustbw = {...D.hipthrust, props:[], keys:D.hipthrust.keys.map(k => ({...k, p:{...k.p, aN:[110, 120]}}))};
})();

// Remada curvada (halteres ou barra)
(() => {
  const ax = 178, hip = [ax - 40, AY - 82];
  const s0 = {hip, torso:62, head:-16, aN:[180, 180], kN:[ax, AY], kF:[ax - 4, AY - 1]};
  const s1 = {...s0, aN:[262, 176]};
  const base = {view:'side', bend:{aN:1, lN:-1}, fo:[-4, -1], scene:fl, hl:{back:1, armN:1}};
  const keys = [
    {p:s0, hold:350, hl:'Tronco inclinado • costas direitas', move:900, ml:'Puxar os cotovelos para trás'},
    {p:s1, hold:450, hl:'Apertar as omoplatas', move:1300, ml:'Estender os braços com controlo'},
  ];
  D.bentrow = {...base, props:[{k:'db', s:['F'], layer:'mid'}, {k:'db', s:['N']}], keys};
  D.bbrow = {...base, props:[{k:'bb', r:17}], keys};
})();

// Supino (halteres ou barra) num banco
(() => {
  const top = G - 46, hip = [186, top - 11], sh = [hip[0] - L.B, hip[1]];
  const base = {view:'side', bend:{aN:-1, lN:-1}, fo:[3, -2], scene:[...fl, ...bench(96, top, 118)], hl:{chest:1, armN:1, delt:1}};
  const s0 = {hip, torso:-90, head:0, hN:[sh[0] + 36, sh[1] - 22], kN:[236, AY], kF:[240, AY - 1]};
  const s1 = {...s0, hN:[sh[0] + 14, sh[1] - 55]};
  const keys = [
    {p:s0, hold:350, hl:'Halteres junto ao peito', move:1000, ml:'Empurrar para cima'},
    {p:s1, hold:350, hl:'Braços estendidos', move:1500, ml:'Descer com controlo'},
  ];
  D.dbbench = {...base, props:[{k:'db', s:['F'], layer:'mid'}, {k:'db', s:['N']}], keys};
  D.bbbench = {...base, props:[{k:'bb', r:15}], keys:keys.map((k, i) => ({...k, hl:i ? 'Braços estendidos' : 'Barra junto ao peito'}))};
})();

// Elevações na barra (pull-up)
(() => {
  const bx = 188, by = 30;
  const base = {view:'side', bend:{aN:1, lN:-1, lF:-1}, fo:[-3, -1], scene:[...fl, ...barScene(140, 248, by, 248)], hl:{back:1, armN:1}};
  const hang = {sh:[bx - 6, by + 54], torso:-6, head:0, hN:[bx, by], kN:[bx - 44, by + 186], kF:[bx - 48, by + 184], fN:150, fF:150};
  const topP = {...hang, sh:[bx - 10, by + 20], torso:-10, head:-8, kN:[bx - 48, by + 152], kF:[bx - 52, by + 150]};
  D.pullup = {...base, keys:[
    {p:hang, hold:350, hl:'Suspenso • ombros ativos', move:1100, ml:'Puxar o peito em direção à barra'},
    {p:topP, hold:350, hl:'Queixo acima da barra', move:1500, ml:'Descer devagar até estender'},
  ]};
})();

// Puxada na polia alta (sentado)
(() => {
  const top = G - 52, hip = [150, top - 10];
  const scene = [...fl, ...bench(112, top, 64), {t:'r', x:232, y:22, w:20, h:G - 22, rx:4, c:'tower'}, {t:'r', x:238, y:110, w:10, h:70, rx:2, c:'stack'}, {t:'c', cx:206, cy:24, r:6, c:'pul'}, {t:'r', x:206, y:21, w:34, h:6, rx:3, c:'tower'}];
  const base = {view:'side', bend:{aN:1, lN:-1}, fo:[-3, -1], scene, hl:{back:1, armN:1}};
  const s0 = {hip, torso:-8, head:-6, hN:[204, 52], kN:[204, AY], kF:[200, AY - 1], fN:90, fF:90};
  const s1 = {...s0, torso:-14, head:-4, hN:[176, hip[1] - 46]};
  D.pulldown = {...base, props:[{k:'cable', px:206, py:24}], keys:[
    {p:s0, hold:350, hl:'Braços estendidos • tronco firme', move:1000, ml:'Puxar a barra ao peito'},
    {p:s1, hold:450, hl:'Cotovelos para baixo e para trás', move:1500, ml:'Subir com controlo'},
  ]};
})();

// Superman (extensão lombar no chão)
(() => {
  const hip = [128, G - 14];
  const base = {view:'side', bend:{aN:-1, lN:1}, fo:[3, -2], scene:[...fl, ...mat(20, 300)], hl:{back:1, glute:1}};
  const s0 = {hip, torso:90, head:0, aN:[90, 90], lN:[-90, -90], lF:[-90, -90], fN:180, fF:180};
  const s1 = {...s0, torso:80, head:-8, aN:[78, 76], lN:[-80, -78], lF:[-80, -78]};
  D.superman = {...base, keys:[
    {p:s0, hold:300, hl:'Deitado de barriga para baixo', move:1000, ml:'Elevar braços e pernas'},
    {p:s1, hold:900, hl:'Manter 1–2 s • olhar para o chão', move:1200, ml:'Descer devagar'},
  ]};
})();

// Elevação lateral (vista de frente)
(() => {
  const hip = [160, AY - L.S - L.T + 1];
  const d = {hip, torso:0, aN:[176, 178], lN:[178, 180], asN:1};
  const la = {...d, aN:[92, 86]};
  D.latraise = {view:'front', bend:{aN:-1}, scene:fl, props:[{k:'dbf', sc:1}], hl:{delt:1},
    keys:[
      {p:d, hold:300, hl:'Braços junto ao corpo', move:1200, ml:'Elevar para os lados'},
      {p:la, hold:300, hl:'Até à altura dos ombros', move:1400, ml:'Descer com controlo'},
    ]};
})();

// Agachamento com barra às costas e peso morto com barra
(() => {
  const sq = D.squat;
  D.bbsquat = {...sq, props:[{k:'bbback'}], hl:{thighN:1, thighF:1, glute:1},
    bend:{aN:-1, lN:-1}, keys:sq.keys.map(k => ({...k, p:{...k.p, rN:[-12, -4]}}))};
  const ax = 172;
  const s0 = {hip:standHip(ax, 0, 2), torso:1, head:0, aN:[182, 180], kN:[ax, AY], kF:[ax - 4, AY - 1]};
  const s1 = {hip:[ax - 44, 158], torso:50, head:-20, aN:[180, 180], kN:[ax, AY], kF:[ax - 4, AY - 1]};
  D.bbdl = {view:'side', bend:{aN:1, lN:-1}, fo:[-4, -1], scene:fl, props:[{k:'bb', r:24}], hl:{thighN:1, glute:1, back:1},
    keys:[
      {p:s1, hold:450, hl:'Barra junto às canelas • costas neutras', move:1500, ml:'Empurrar o chão e subir'},
      {p:s0, hold:400, hl:'De pé • glúteos contraídos', move:1500, ml:'Descer com a barra junto às pernas'},
    ]};
})();

// Flexão pike (ombros, peso corporal)
(() => {
  const hand = [214, AY + 3], ank = [118, AY];
  const base = {view:'side', bend:{aN:-1, aF:-1, lN:-1}, fo:[-3, -1], scene:fl, hl:{delt:1, armN:1}};
  const s0 = {hip:[160, 118], torso:122, head:-30, hN:hand, hF:add(hand, [-3, -1]), kN:ank, kF:add(ank, [-2, -1])};
  const s1 = {...s0, hip:[170, 132], torso:140, head:-34};
  D.pike = {...base, keys:[
    {p:s0, hold:300, hl:'Anca alta • corpo em V invertido', move:1200, ml:'Baixar a cabeça entre as mãos'},
    {p:s1, hold:250, hl:'Cotovelos a apontar para trás', move:1000, ml:'Empurrar o chão'},
  ]};
})();

// Agachamento búlgaro (pé de trás no banco)
(() => {
  const top = G - 46, ax = 196;
  const base = {view:'side', bend:{aN:1, lN:-1, lF:-1}, fo:[-3, -1], scene:[...fl, ...bench(40, top, 60)], hl:{thighN:1, glute:1},
    props:[{k:'db', s:['F'], layer:'mid'}, {k:'db', s:['N']}]};
  const s0 = {hip:[ax - 30, 120], torso:4, head:0, aN:[182, 181], kN:[ax, AY], kF:[96, top - 4], fF:160};
  const s1 = {...s0, hip:[ax - 40, 150], torso:8};
  D.splitsquat = {...base, keys:[
    {p:s0, hold:350, hl:'Pé de trás apoiado no banco', move:1300, ml:'Descer na vertical'},
    {p:s1, hold:300, hl:'Coxa da frente quase paralela', move:1100, ml:'Subir pela perna da frente'},
  ]};
})();

// Subida ao banco (step-up)
(() => {
  const top = G - 44;
  const base = {view:'side', bend:{aN:1, lN:-1, lF:-1}, fo:[-3, -1], scene:[...fl, ...bench(160, top, 80)], hl:{thighN:1, glute:1},
    props:[{k:'db', s:['F'], layer:'mid'}, {k:'db', s:['N']}]};
  const s0 = {hip:[150, 112], torso:8, head:0, aN:[182, 181], kN:[184, top - 7], kF:[136, AY], fN:90, fF:90};
  const s1 = {hip:[186, 76], torso:2, head:0, aN:[182, 181], kN:[184, top - 7], kF:[180, top - 9], fN:90, fF:90};
  D.stepup = {...base, keys:[
    {p:s0, hold:300, hl:'Pé inteiro em cima do banco', move:1200, ml:'Subir empurrando pelo calcanhar'},
    {p:s1, hold:300, hl:'Em cima • anca estendida', move:1300, ml:'Descer com controlo'},
  ]};
})();



// Variantes que reutilizam movimentos existentes com outro material
D.bbrdl = {...D.rdl, props:[{k:'bb', r:18}]};
D.calfbw = {...D.calf, props:[]};
D.slbridge = {...D.bridge, keys:D.bridge.keys.map(k => ({...k, p:{...k.p, lF:[40, 60], kF:null}}))};
export default D;
