/* Animações base (v3): exercícios, aquecimento, tabata e alongamentos. */
import {D,L,G,AY,dir,add,angOf,floor,mat,wall,bench,tower,standHip,plank,plankFromAnkle} from './rig.js';
// 1 Goblet squat
(()=>{let ax=168,s0={hip:standHip(ax,0,1),torso:2,head:-2,rN:[14,-20],kN:[ax,AY],kF:[ax-4,AY-1]};
 let s1={hip:[ax-44,AY-58],torso:32,head:-22,rN:[15,-20],kN:[ax,AY],kF:[ax-4,AY-1]};
 const base={view:'side',bend:{aN:1,lN:-1},fo:[-4,-1],scene:[...floor],props:[{k:'kb',layer:'front'}],hl:{thighN:1,thighF:1,glute:1}};
 D.goblet={...base,keys:[{p:s0,hold:500,hl:'Posição inicial • de pé',move:1700,ml:'Descer • anca para trás e para baixo'},{p:s1,hold:350,hl:'Fundo • peito elevado',move:1200,ml:'Subir • empurrar pelos calcanhares'}]};
 D.gobletpause={...base,keys:[{p:s0,hold:500,hl:'Posição inicial • de pé',move:1700,ml:'Descer com controlo'},{p:s1,hold:1100,hl:'Pausa de 1 s em baixo',move:1200,ml:'Subir • empurrar pelos calcanhares'}]};
 D.squat={...base,props:[],keys:[{p:{...s0,rN:[30,-8]},hold:400,hl:'De pé',move:1300,ml:'Descer'},{p:{...s1,rN:[42,-2]},hold:250,hl:'Fundo',move:1100,ml:'Subir'}]};
})();
// 2 RDL
(()=>{let ax=172,s0={hip:standHip(ax,0,2),torso:1,head:0,aN:[182,180],kN:[ax,AY],kF:[ax-4,AY-1]};
 let s1={hip:[ax-46,AY-86],torso:74,head:-14,aN:[180,180],kN:[ax,AY],kF:[ax-4,AY-1]};
 const base={view:'side',fo:[-4,-1],scene:[...floor],props:[{k:'db',s:['F'],layer:'mid'},{k:'db',s:['N']}],hl:{thighN:1,glute:1,back:1}};
 D.rdl={...base,keys:[{p:s0,hold:500,hl:'Posição inicial • de pé, joelhos soltos',move:1800,ml:'Descer • anca para trás, costas neutras'},{p:s1,hold:350,hl:'Alongamento posterior • parar aqui',move:1300,ml:'Subir • levar a anca à frente'}]};
 D.rdltempo={...base,keys:[{p:s0,hold:500,hl:'Posição inicial • de pé',move:3000,ml:'Descer em 3 segundos'},{p:s1,hold:350,hl:'Alongamento posterior',move:1300,ml:'Subir com controlo'}]};
 D.hinge={...base,props:[],keys:[{p:{...s0,rN:[8,-34]},hold:300,hl:'De pé, mãos na anca',move:1500,ml:'Anca para trás'},{p:{...s1,rN:[8,-34]},hold:200,hl:'Alongar',move:1200,ml:'Voltar'}]};
})();
// 3 Calf raise
(()=>{let toe=176,calf=(rise)=>{let fa=90+rise*46;let an=add([toe,AY+4],dir(fa),-13);an=[an[0],an[1]];let hp=[toe-21,an[1]-L.S-L.T+1];return{hip:hp,torso:0,head:0,aN:[182,181],kN:an,kF:add(an,[-4,-1]),fN:fa,fF:fa}};
 D.calf={view:'side',fo:[-4,-1],scene:[...floor],props:[{k:'db',s:['F'],layer:'mid'},{k:'db',s:['N']}],hl:{calfN:1,calfF:1},keys:[{p:calf(0),hold:500,hl:'Posição inicial • pés apoiados',move:900,ml:'Subir • elevar os calcanhares'},{p:calf(1),hold:700,hl:'Pausa no topo',move:1300,ml:'Descer devagar'}]};
})();
// 4 One-arm DB row (apoio num banco)
(()=>{let bx=206,top=150;const base={view:'side',bend:{aN:1,aF:-1,lN:-1,lF:-1},fo:[-3,-1],scene:[...floor,...bench(bx,top,60)]};
 let hip=[136,128],tor=70;
 let s0={hip,torso:tor,head:-8,hN:[196,172],hF:[222,top-4],kN:[112,AY],kF:[172,AY]};
 let s1={hip,torso:tor,head:-8,hN:[158,128],hF:[222,top-4],kN:[112,AY],kF:[172,AY]};
 D.dbrow={...base,props:[{k:'db',s:['N']}],hl:{back:1,armN:1},keys:[{p:s0,hold:450,hl:'Braço estendido • ombro longe da orelha',move:1000,ml:'Puxar • cotovelo para trás, junto ao corpo'},{p:s1,hold:450,hl:'Contração • costas',move:1400,ml:'Regressar com controlo'}]};
})();
// 5 Floor press
(()=>{let hip=[184,G-14],sh=[hip[0]-L.B,hip[1]];const base={view:'side',bend:{aN:-1,lN:-1},fo:[3,-2],scene:[...floor,...mat(60,270)],props:[{k:'db',s:['F'],layer:'mid'},{k:'db',s:['N']}],hl:{chest:1,armN:1,delt:1}};
 let s0={hip,torso:-90,head:0,hN:[sh[0]+30,sh[1]-28],kN:[226,AY],kF:[230,AY-1]};
 let s1={hip,torso:-90,head:0,hN:[sh[0]+6,sh[1]-58],kN:[226,AY],kF:[230,AY-1]};
 D.floor={...base,keys:[{p:s0,hold:400,hl:'Cotovelos tocam suavemente no chão',move:1000,ml:'Empurrar • halteres acima do peito'},{p:s1,hold:400,hl:'Braços estendidos',move:1600,ml:'Descer com controlo'}]};
})();
// 6 Dead bug
(()=>{let hip=[182,G-14];const base={view:'side',bend:{lN:-1},fo:[3,-2],scene:[...floor,...mat(60,270)],hl:{core:1}};
 let t={hip,torso:-90,head:0,aN:[2,2],aF:[-2,-2],lN:[2,88],lF:[-2,88]};
 let a={...t,aN:[-78,-78],lF:[64,82]};let b={...t,aF:[-80,-80],lN:[64,82]};
 D.dead={...base,keys:[{p:t,hold:400,hl:'Mesa • lombar colada ao chão',move:1500,ml:'Estender braço e perna opostos'},{p:a,hold:300,hl:'Extensão controlada',move:1300,ml:'Regressar'},{p:t,hold:300,hl:'Mesa',move:1500,ml:'Alternar o lado'},{p:b,hold:300,hl:'Extensão controlada',move:1300,ml:'Regressar'}]};
})();
// 7 Cable row (pé, polia baixa)
(()=>{let ax=150;const base={view:'side',bend:{aN:1,lN:-1},fo:[-3,-1],scene:[...floor,...tower(282,196)]};
 let hip=standHip(ax,4,5);let s0={hip,torso:9,head:-6,hN:[222,148],kN:[ax,AY],kF:[ax-14,AY]};
 let s1={hip,torso:5,head:-4,hN:[180,138],kN:[ax,AY],kF:[ax-14,AY]};
 D.cable={...base,props:[{k:'handle',px:282,py:196}],hl:{back:1,armN:1},keys:[{p:s0,hold:400,hl:'Braços estendidos • tronco firme',move:1000,ml:'Puxar a pega à cintura'},{p:s1,hold:500,hl:'Pega junto à cintura',move:1400,ml:'Estender com controlo'}]};
})();
// 8 Wall push-up
(()=>{let wx=246,ank=[110,AY];const base={view:'side',bend:{aN:-1,lN:-1},fo:[-3,-1],scene:[...floor,...wall(wx)]};
 const pose=ang=>{let b=plankFromAnkle(ank,ang);return{hip:b.hip,torso:ang,head:-4,hN:[wx-3,96],kN:ank,kF:add(ank,[-3,-1]),fN:90,fF:90}};
 D.wall={...base,hl:{chest:1,armN:1},keys:[{p:pose(28),hold:400,hl:'Braços estendidos • corpo em linha',move:1500,ml:'Aproximar o peito da parede'},{p:pose(45),hold:300,hl:'Junto à parede',move:1100,ml:'Empurrar para voltar'}]};
})();
// 9 Glute bridge
(()=>{let sh=[108,G-14],ank=[218,AY];const base={view:'side',bend:{lN:-1},fo:[3,-2],scene:[...floor,...mat(50,262)],hl:{glute:1,thighN:1}};
 let s0={sh,torso:-90,head:0,aN:[92,90],kN:ank,kF:add(ank,[3,-1]),fN:90,fF:90};let s1={...s0,torso:-122,aN:[96,92]};
 D.bridge={...base,keys:[{p:s0,hold:400,hl:'Anca em baixo • pés apoiados',move:1100,ml:'Elevar a anca'},{p:s1,hold:700,hl:'Contrair os glúteos no topo',move:1400,ml:'Descer devagar'}]};
})();
// 10 Front + lateral raise (vista de frente)
(()=>{let hip=[160,AY-L.S-L.T+1];const base={view:'front',bend:{aN:-1},scene:[...floor],props:[{k:'dbf',sc:1}],hl:{delt:1,armN:1,armF:1}};
 let d={hip,torso:0,aN:[176,178],lN:[178,180],asN:1};let fr={...d,asN:.2};let la={...d,aN:[88,84]};
 D.raise={...base,keys:[{p:d,hold:300,hl:'Braços junto ao corpo',move:1100,ml:'Elevação frontal • à frente'},{p:fr,hold:300,hl:'Frontal • até aos ombros',move:1200,ml:'Descer'},{p:d,hold:300,hl:'Braços junto ao corpo',move:1100,ml:'Elevação lateral • para os lados'},{p:la,hold:300,hl:'Lateral • até aos ombros',move:1200,ml:'Descer'}]};
 D.circles={...base,props:[],keys:[{p:{...d,aN:[86,86]},hold:0,move:500,ml:'Círculos pequenos'},{p:{...d,aN:[76,76]},hold:0,move:500,ml:'Círculos pequenos'},{p:{...d,aN:[94,94]},hold:0,move:500,ml:'Círculos pequenos'}]};
})();
// 11 Shoulder taps & 12 push-ups & mountain climbers (prancha)
(()=>{const base={view:'side',bend:{aN:-1,aF:-1,lN:-1},fo:[-3,-1],scene:[...floor]};
 let pk=plank(206,G-64,AY-6);let hand=[208,AY+3];
 let p0={hip:pk.hip,torso:pk.torso,head:-12,hN:hand,hF:add(hand,[-3,-1]),kN:pk.kN,kF:pk.kF};
 let tap={...p0,hN:add(add(pk.hip,dir(pk.torso),L.B-4),[6,8])};
 D.tap={...base,hl:{core:1,delt:1},keys:[{p:p0,hold:300,hl:'Prancha alta • bacia estável',move:800,ml:'Tocar no ombro oposto'},{p:tap,hold:300,hl:'Toque • sem rodar a bacia',move:800,ml:'Mão de volta ao chão'},{p:p0,hold:300,hl:'Prancha',move:800,ml:'Trocar de mão'},{p:{...p0,hF:tap.hN},hold:300,hl:'Toque com a outra mão',move:800,ml:'Mão de volta ao chão'}]};
 let lo=plank(214,G-26,AY-6);let p1={...p0,hip:lo.hip,torso:lo.torso,kN:lo.kN,kF:lo.kF};
 // keep feet fixed: recompute low from same ankle
 let ank=pk.ank,lowA=angOf(ank,[216,G-27]);let lw=plankFromAnkle(ank,lowA);p1={...p0,hip:lw.hip,torso:lowA,head:-10};
 D.push={...base,bend:{aN:-1,aF:-1,lN:-1},hl:{chest:1,armN:1,core:1},keys:[{p:p0,hold:300,hl:'Prancha • corpo alinhado',move:1300,ml:'Descer o peito'},{p:p1,hold:200,hl:'Em baixo',move:1000,ml:'Empurrar o chão'}]};
 let kneeIn={...p0,hip:add(p0.hip,[2,-6]),kN:[pk.hip[0]+26,AY-14],fN:150};
 let kneeIn2={...p0,hip:add(p0.hip,[2,-6]),kF:[pk.hip[0]+24,AY-15],fF:150};
 D.climb={...base,hl:{core:1,thighN:1},keys:[{p:p0,hold:150,hl:'Prancha alta',move:700,ml:'Joelho ao peito'},{p:kneeIn,hold:150,hl:'Joelho à frente',move:700,ml:'Voltar o pé atrás'},{p:p0,hold:150,hl:'Prancha alta',move:700,ml:'Outro joelho'},{p:kneeIn2,hold:150,hl:'Joelho à frente',move:700,ml:'Voltar o pé atrás'}]};
})();
// 13 Jumping jacks e step jacks (frente)
(()=>{let hip=[160,AY-L.S-L.T+1];const base={view:'front',bend:{aN:-1,lN:1},scene:[...floor],hl:{thighN:1,thighF:1,delt:1}};
 let c={hip,torso:0,aN:[174,176],lN:[178,180]};let o={hip:[160,hip[1]-14],torso:0,aN:[26,16],lN:[164,166]};let land={...o,hip};
 D.jacks={...base,keys:[{p:c,hold:80,hl:'Pés juntos',move:330,ml:'Saltar e abrir'},{p:o,hold:0,move:160,ml:'Abrir'},{p:land,hold:80,hl:'Braços acima da cabeça',move:330,ml:'Saltar e fechar'}]};
 let sR={hip,torso:0,aN:[26,16],lN:[160,162],lF:[-178,-180]};let sL={hip,torso:0,aN:[26,16],lN:[178,180],lF:[-160,-162]};
 D.stepjack={...base,keys:[{p:c,hold:150,hl:'Pés juntos',move:600,ml:'Passo para o lado e braços acima'},{p:sR,hold:150,hl:'Sem salto',move:600,ml:'Voltar ao centro'},{p:c,hold:150,hl:'Pés juntos',move:600,ml:'Passo para o outro lado'},{p:sL,hold:150,hl:'Sem salto',move:600,ml:'Voltar ao centro'}]};
})();
// 14 Marcha no lugar
(()=>{let ax=160,hip=standHip(ax,0,0);const base={view:'side',bend:{aN:1,lN:-1},fo:[-3,-1],scene:[...floor],hl:{thighN:1,thighF:1}};
 let a={hip,torso:2,head:0,aN:[150,100],aF:[200,170],lN:[100,180],kF:[ax-3,AY]};let b={hip,torso:2,head:0,aF:[150,100],aN:[200,170],lF:[100,180],kN:[ax,AY]};
 let mid={hip,torso:2,head:0,aN:[178,160],aF:[178,160],kN:[ax,AY],kF:[ax-3,AY]};
 D.march={...base,keys:[{p:mid,hold:0,move:380,ml:'Elevar o joelho'},{p:a,hold:100,hl:'Joelho à altura da anca',move:380,ml:'Pousar'},{p:mid,hold:0,move:380,ml:'Outro joelho'},{p:b,hold:100,hl:'Joelho à altura da anca',move:380,ml:'Pousar'}]};
})();
// 15 Alongamentos (retorno à calma)
(()=>{let ax=166,hip=standHip(ax,0,0);const fl=[...floor];
 // quadricípite: segurar o pé atrás
 let q0={hip,torso:0,head:0,aN:[180,178],aF:[110,90],kF:[ax-3,AY],kN:[ax,AY]};let q1={...q0,lN:[176,8],hN:null,aN:null,rN:[-14,-48],fN:-60};
 D.quad={view:'side',bend:{aN:1,lN:-1},fo:[-3,-1],scene:fl,hl:{thighN:1},keys:[{p:q0,hold:300,hl:'Apoiar a mão livre se necessário',move:1200,ml:'Levar o calcanhar à nádega'},{p:{...q0,kN:null,lN:[184,-14],aN:[206,172],fN:-100},hold:3000,hl:'Manter • joelhos juntos',move:1200,ml:'Soltar devagar'}]};
 // isquiotibiais: calcanhar à frente e inclinar
 let h0={hip:[148,AY-L.S-L.T+4],torso:0,head:0,rN:[8,-30],kN:[196,AY-1],fN:60,kF:[146,AY]};let h1={...h0,hip:[140,AY-L.S-L.T+12],torso:42,head:-10,rN:[10,-34]};
 D.hams={view:'side',bend:{aN:1,lN:-1,lF:-1},fo:[-3,-1],scene:fl,hl:{thighN:1},keys:[{p:h0,hold:400,hl:'Calcanhar à frente, ponta do pé para cima',move:1500,ml:'Inclinar o tronco com costas direitas'},{p:h1,hold:3000,hl:'Manter • sentir a parte de trás da coxa',move:1300,ml:'Voltar'}]};
 // peito: mãos atrás das costas, abrir
 let c0={hip,torso:0,head:0,aN:[190,170],kN:[ax,AY],kF:[ax-3,AY]};let c1={...c0,torso:-6,head:-10,aN:[218,206]};
 D.chest={view:'side',bend:{aN:1,lN:-1},fo:[-3,-1],scene:fl,hl:{chest:1,delt:1},keys:[{p:c0,hold:300,hl:'Mãos juntas atrás das costas',move:1500,ml:'Abrir o peito e afastar as mãos'},{p:c1,hold:3000,hl:'Manter • respirar fundo',move:1300,ml:'Relaxar'}]};
 // postura da criança
 let k0={hip:[132,AY-30],torso:20,head:0,aN:[60,70],kN:[118,AY+1],kF:[115,AY],lN:null,fN:-90,fF:-90};
 let kneel=(hy,ht,arm)=>({hip:[132,hy],torso:ht,head:10,aN:arm,aF:arm,lN:[96,-90],lF:[94,-90],fN:-90,fF:-90});
 D.child={view:'side',bend:{aN:1},fo:[-3,-1],scene:[...fl,...mat(40,270)],hl:{back:1},keys:[{p:kneel(G-52,10,[30,40]),hold:300,hl:'De joelhos',move:1600,ml:'Sentar nos calcanhares e esticar os braços'},{p:kneel(G-30,80,[88,90]),hold:3500,hl:'Manter • respirar devagar',move:1500,ml:'Voltar'}]};
 // respiração
 let b0={hip,torso:0,head:0,aN:[178,178],kN:[ax,AY],kF:[ax-3,AY]};let b1={...b0,aN:[10,4],torso:-2,head:-6};
 D.breath={view:'side',bend:{aN:1,lN:-1},fo:[-3,-1],scene:fl,hl:{},keys:[{p:b0,hold:500,hl:'Expirar',move:3000,ml:'Inspirar • braços acima'},{p:b1,hold:600,hl:'Pausa curta',move:3500,ml:'Expirar • braços em baixo'}]};
})();
export default D;
