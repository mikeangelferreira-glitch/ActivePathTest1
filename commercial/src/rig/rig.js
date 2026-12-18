/* ActivePath — motor de animação vetorial (original, offline). Extraído da v3. */
const RD=Math.PI/180,G=214;
const L={B:54,N:6,Hr:11,U:30,F:27,T:46,S:44};
const dir=a=>[Math.sin(a*RD),-Math.cos(a*RD)];
const add=(p,v,s=1)=>[p[0]+v[0]*s,p[1]+v[1]*s];
const lerp=(a,b,t)=>a+(b-a)*t;
const ease=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
const easeS=t=>t*t*(3-2*t);
function ik(r,tg,l1,l2,bend){let dx=tg[0]-r[0],dy=tg[1]-r[1],d=Math.hypot(dx,dy)||.001;let dd=Math.min(l1+l2-.05,Math.max(Math.abs(l1-l2)+.05,d));let b=Math.atan2(dy,dx),c=(l1*l1+dd*dd-l2*l2)/(2*l1*dd);let a=Math.acos(Math.max(-1,Math.min(1,c)));let ang=b+bend*a;return[[r[0]+l1*Math.cos(ang),r[1]+l1*Math.sin(ang)],[r[0]+dd*Math.cos(b),r[1]+dd*Math.sin(b)]]}
const angOf=(a,b)=>Math.atan2(b[0]-a[0],-(b[1]-a[1]))/RD;
/* ---------- solver ---------- */
function solve(p,def){
  const J={},front=def.view==='front';
  const tor=p.torso||0;J.__tor=tor;
  if(p.sh){J.sh=p.sh.slice();J.hip=add(p.sh,dir(tor),-L.B)}else{J.hip=p.hip.slice();J.sh=add(p.hip,dir(tor),L.B)}
  J.head=add(J.sh,dir(tor+(p.head||0)),L.N+L.Hr);J.nose=tor+(p.head||0)+90;
  const up=dir(tor),fw=dir(tor+90);
  for(const s of['N','F']){
    let far=s==='F',sg=far?-1:1;
    let shR=front?add(J.sh,[1,0],sg*17):(far?add(J.sh,def.fo||[-3,-1]):J.sh);
    let hipR=front?add(J.hip,[1,0],sg*10):(far?add(J.hip,def.fo||[-3,-1]):J.hip);
    // arms
    let sc=p['as'+s]??p.asN??1,U=L.U*sc,F=L.F*sc,el,wr;
    let bend=(def.bend&&def.bend['a'+s])??(def.bend&&def.bend.aN)??1;if(front&&far&&!(def.bend&&def.bend.aF))bend=-bend;
    if(p['h'+s]||(far&&p.hN&&!p['a'+s])){let t=p['h'+s]||add(p.hN,front?[-2*(p.hN[0]-J.sh[0]),0]:(def.fo||[-3,-1]));[el,wr]=ik(shR,t,U,F,bend)}
    else if(p['r'+s]||(far&&p.rN&&!p['a'+s])){let r=p['r'+s]||p.rN;let t=add(add(shR,fw,front?sg*r[0]:r[0]),up,r[1]);[el,wr]=ik(shR,t,U,F,bend)}
    else{let a=p['a'+s]||(front&&far?p.aN.map(x=>-x):p.aN);el=add(shR,dir(a[0]),U);wr=add(el,dir(a[1]),F)}
    J['s'+s]=shR;J['e'+s]=el;J['w'+s]=wr;
    // legs
    let kb=(def.bend&&def.bend['l'+s])??(def.bend&&def.bend.lN)??-1;if(front&&far&&!(def.bend&&def.bend.lF))kb=-kb;
    let kn,an;
    if(p['k'+s]||(far&&p.kN&&!p['l'+s])){let t=p['k'+s]||add(p.kN,front?[-2*(p.kN[0]-J.hip[0]),0]:(def.fo||[-3,-1]));[kn,an]=ik(hipR,t,L.T,L.S,kb)}
    else{let a=p['l'+s]||(front&&far?p.lN.map(x=>-x):p.lN);kn=add(hipR,dir(a[0]),L.T);an=add(kn,dir(a[1]),L.S)}
    J['h'+s]=hipR;J['k'+s]=kn;J['a'+s]=an;
    let shin=angOf(kn,an);J['f'+s]=p['f'+s]??(far?p.fN:undefined)??(shin-90);
  }
  return J;
}
/* ---------- primitives ---------- */
function seg(a,b,w,c,id){return{t:'l',id,x1:a[0],y1:a[1],x2:b[0],y2:b[1],w,c}}
function partial(a,b,f){return[a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f]}
function hexPath(c,r,rot=0){let s='';for(let i=0;i<6;i++){let a=(i*60+rot)*RD;s+=(i?'L':'M')+(c[0]+r*Math.cos(a)).toFixed(1)+' '+(c[1]+r*Math.sin(a)).toFixed(1)}return s+'Z'}
function torsoPath(J,front){
  if(front){let h=J.hip,s=J.sh;return`M${s[0]-21} ${s[1]-2}Q${s[0]} ${s[1]-7} ${s[0]+21} ${s[1]-2}L${h[0]+14} ${h[1]+2}Q${h[0]} ${h[1]+5} ${h[0]-14} ${h[1]+2}Z`}
  let h=J.hip,s=J.sh,u=[s[0]-h[0],s[1]-h[1]],l=Math.hypot(...u);u=[u[0]/l,u[1]/l];let n=[-u[1],u[0]];// n = right of up = forward when facing right
  const P=(base,along,side)=>[base[0]+u[0]*along+n[0]*side,base[1]+u[1]*along+n[1]*side];
  let hb=P(h,0,-11),hf=P(h,0,10),cf=P(h,l*.72,14),sf=P(s,2,9),sb=P(s,3,-11),bb=P(h,l*.55,-12);
  const f=p=>p[0].toFixed(1)+' '+p[1].toFixed(1);
  let top=P(s,8,-1);
  return`M${f(hb)}L${f(hf)}Q${f(P(h,l*.45,13))} ${f(cf)}Q${f(P(s,-1,13))} ${f(sf)}Q${f(top)} ${f(sb)}Q${f(P(s,-l*.25,-13))} ${f(bb)}Q${f(P(h,l*.2,-12))} ${f(hb)}Z`;
}
function shoe(an,fa,id,c,front){
  if(front)return{t:'e',id,cx:an[0],cy:an[1]+4,rx:7,ry:4.5,c};
  let d=dir(fa),dn=dir(fa+90);let a=add(add(an,d,-4),dn,3),b=add(add(an,d,13),dn,4);return seg(a,b,8,c,id);
}
function render(def,p,hl,Jpre){
  const J=Jpre||solve(p,def),front=def.view==='front',out=[],H=hl||{};
  const glow=(a,b,w,key,id)=>{out.push(seg(a,b,w,H[key]?'mu':'none',id+'m'))};
  // static scenery (behind)
  (def.scene||[]).forEach((s,i)=>out.push({...s,id:'sc'+i}));
  let cx=front?J.hip[0]:(J.aN[0]+J.sh[0]+J.hip[0])/3;
  out.push({t:'e',id:'shadow',cx,cy:G+1,rx:front?36:48,ry:4,c:'shd'});
  J.__sc=p.asN!=null?1+(1-p.asN)*.45:1;
  (def.props||[]).filter(x=>x.layer==='back').forEach((x,i)=>out.push(...prop(x,J,'pb'+i)));
  const limbArm=(s,dark)=>{let k=dark?'d':'';let sh=J['s'+s],el=J['e'+s],wr=J['w'+s];
    out.push(seg(sh,el,11,'sk'+k,'ua'+s));glow(sh,el,6,'arm'+s,'ua'+s);out.push(seg(sh,partial(sh,el,.38),12.5,'sh'+k,'sl'+s));
    out.push(seg(el,wr,9,'sk'+k,'fa'+s));glow(el,wr,5,'fore'+s,'fa'+s);out.push({t:'c',id:'hd'+s,cx:wr[0],cy:wr[1],r:5,c:'sk'+k})};
  const limbLeg=(s,dark)=>{let k=dark?'d':'';let hp=J['h'+s],kn=J['k'+s],an=J['a'+s];
    out.push(seg(hp,kn,16,'sk'+k,'th'+s));glow(hp,kn,9,'thigh'+s,'th'+s);out.push(seg(hp,partial(hp,kn,.5),17.5,'pa'+k,'sp'+s));
    out.push(seg(kn,an,12,'sk'+k,'sn'+s));glow(kn,an,7,'calf'+s,'sn'+s);out.push(shoe(an,J['f'+s],'so'+s,'so'+k,front))};
  if(front){
    limbLeg('F',false);limbLeg('N',false);
    out.push({t:'p',id:'torso',d:torsoPath(J,true),c:'sh'});
    out.push(seg(J.hip,J.hip,0,'none','x0'));
    out.push({t:'p',id:'shorts',d:`M${J.hip[0]-15} ${J.hip[1]-9}L${J.hip[0]+15} ${J.hip[1]-9}L${J.hip[0]+16} ${J.hip[1]+6}L${J.hip[0]-16} ${J.hip[1]+6}Z`,c:'pa'});
    out.push(seg(J.sh,add(J.sh,[0,-8]),9,'sk','neck'));
    out.push({t:'c',id:'head',cx:J.head[0],cy:J.head[1],r:L.Hr,c:'sk'});
    glow(add(J.sh,[-12,6]),add(J.sh,[12,6]),10,'chest','tc');glow(add(J.hip,[0,-30]),add(J.hip,[0,-6]),10,'core','tk');
    limbArm('F',false);limbArm('N',false);
  }else{
    limbArm('F',true);limbLeg('F',true);
    (def.props||[]).filter(x=>x.layer==='mid').forEach((x,i)=>out.push(...prop(x,J,'pm'+i)));
    out.push(seg(J.sh,add(J.sh,dir((p.torso||0)+(p.head||0)),8),9,'sk','neck'));
    out.push({t:'p',id:'torso',d:torsoPath(J,false),c:'sh'});
    let u=dir(p.torso||0),n=dir((p.torso||0)+90);
    glow(add(add(J.hip,u,32),n,8),add(add(J.hip,u,46),n,8),8,'chest','tc');
    glow(add(add(J.hip,u,14),n,8),add(add(J.hip,u,30),n,8),7,'core','tk');
    glow(add(add(J.hip,u,18),n,-8),add(add(J.hip,u,44),n,-8),8,'back','tb');
    out.push(seg(add(J.hip,u,-1),add(J.hip,u,9),24,'pa','shorts'));
    glow(add(add(J.hip,u,-2),n,-9),add(add(J.hip,u,4),n,-9),9,'glute','tg');
    out.push({t:'c',id:'head',cx:J.head[0],cy:J.head[1],r:L.Hr,c:'sk'});
    let nd=dir(J.nose);out.push({t:'c',id:'nose',cx:J.head[0]+nd[0]*9.5,cy:J.head[1]+nd[1]*9.5,r:3,c:'sk'});
    limbLeg('N',false);
    glow(J.sN,J.sN,9,'delt','dl');
    limbArm('N',false);
  }
  (def.props||[]).filter(x=>!x.layer||x.layer==='front').forEach((x,i)=>out.push(...prop(x,J,'pf'+i)));
  return out;
}
function prop(x,J,id){
  const o=[];
  if(x.k==='db'){(x.s||['N']).forEach(s=>{let w=J['w'+s],d=add(w,dir(angOf(J['e'+s],w)),3);o.push({t:'p',id:id+s,d:hexPath(d,x.r||8.5,30),c:'eq'+(s==='F'&&!x.flat?'d':'')});o.push({t:'c',id:id+s+'i',cx:d[0],cy:d[1],r:(x.r||8.5)*.42,c:'eqi'})})}
  if(x.k==='dbf'){(x.s||['N','F']).forEach(s=>{let w=J['w'+s];let sc=x.sc?(J['__sc']||1):1;o.push({t:'p',id:id+s,d:hexPath(w,8*sc,30),c:'eq'});o.push({t:'c',id:id+s+'i',cx:w[0],cy:w[1],r:3.4*sc,c:'eqi'})})}
  if(x.k==='kb'){let m=[(J.wN[0]+J.wF[0])/2+2,(J.wN[1]+J.wF[1])/2];o.push({t:'p',id:id+'h',d:`M${m[0]-7} ${m[1]+6}Q${m[0]-7} ${m[1]-5} ${m[0]} ${m[1]-5}Q${m[0]+7} ${m[1]-5} ${m[0]+7} ${m[1]+6}`,c:'eqs'});o.push({t:'c',id:id+'b',cx:m[0],cy:m[1]+13,r:11,c:'eq'});o.push({t:'c',id:id+'g',cx:m[0]-3,cy:m[1]+9,r:3,c:'eqg'})}
  if(x.k==='handle'){let m=[(J.wN[0]+J.wF[0])/2,(J.wN[1]+J.wF[1])/2];o.push(seg([x.px,x.py],m,1.6,'cab',id+'c'));o.push(seg(add(m,[0,-7]),add(m,[0,7]),4,'eqs',id+'h'))}
  if(x.k==='bb'){let w=J.wN,r=x.r||18;o.push({t:'c',id:id+'p',cx:w[0],cy:w[1],r,c:'plate'});o.push({t:'c',id:id+'pi',cx:w[0],cy:w[1],r:r*.3,c:'eqi'})}
  if(x.k==='bbback'){let b=add(add(J.sh,dir(J.__tor+90),-6),dir(J.__tor),1);o.push({t:'c',id:id+'p',cx:b[0],cy:b[1],r:x.r||13,c:'plate'});o.push({t:'c',id:id+'pi',cx:b[0],cy:b[1],r:4,c:'eqi'})}
  if(x.k==='cable'){let w=J.wN;o.push(seg([x.px,x.py],w,1.6,'cab',id+'c'))}
  return o;
}
/* ---------- scene helpers ---------- */
const floor=[{t:'l',x1:6,y1:G+.5,x2:314,y2:G+.5,w:1.5,c:'gr'}];
const mat=(x1,x2)=>[{t:'r',x:x1,y:G-4,w:x2-x1,h:5,rx:2.5,c:'mat'}];
const wall=x=>[{t:'r',x,y:20,w:14,h:G-20,rx:2,c:'wall'}];
const bench=(x,top,w=54)=>[{t:'r',x,y:top,w,h:9,rx:3,c:'bench'},{t:'r',x:x+6,y:top+9,w:6,h:G-top-9,rx:2,c:'benchd'},{t:'r',x:x+w-12,y:top+9,w:6,h:G-top-9,rx:2,c:'benchd'}];
const tower=(x,py)=>[{t:'r',x:x,y:40,w:22,h:G-40,rx:4,c:'tower'},{t:'r',x:x+4,y:120,w:14,h:70,rx:2,c:'stack'},{t:'c',cx:x+2,cy:py,r:6,c:'pul'}];
/* standing helpers */
const AY=G-7;
function standHip(ax,lean=0,kneeDrop=0){return[ax-4-lean,AY-L.S-L.T+1.5+kneeDrop]}
function plank(shX,shY,ankY,pivotAnkle){ // straight body from ankle to shoulder
  let len=L.S+L.T+L.B,dy=ankY-shY,dx=Math.sqrt(Math.max(0,len*len-dy*dy));let ank=[shX-dx,ankY];
  let a=angOf(ank,[shX,shY]);let hip=add(ank,dir(a),L.S+L.T);return{hip,torso:a,kN:ank,kF:add(ank,[-2,-1]),ank};
}
function plankFromAnkle(ank,ang){let hip=add(ank,dir(ang),L.S+L.T);return{hip,torso:ang,kN:ank}}
export const D={};
/* ---------- timeline / interpolation ---------- */
function merge(a,b){const o={};for(const k in a)if(a[k]!=null)o[k]=a[k];for(const k in b)if(b[k]!=null)o[k]=b[k];return o}
function lerpPose(a,b,t){const o={};for(const k in a){let x=a[k],y=b[k];if(y==null){o[k]=x;continue}if(Array.isArray(x))o[k]=x.map((v,i)=>lerp(v,y[i]??v,t));else if(typeof x==='number')o[k]=lerp(x,y,t);else o[k]=x}for(const k in b)if(o[k]==null)o[k]=b[k];return o}
function prepare(def){if(def._ok)return def;let ks=def.keys;let all={};ks.forEach(k=>all=merge(all,k.p));
 // ensure each key has every param by inheriting from previous keys (cyclic)
 let full=[];let prev=ks[ks.length-1].p;ks.forEach((k,i)=>{let base=i?full[i-1]:merge(all,prev);full.push(merge(base,k.p))});
 // first key again inherits from last (for loop continuity)
 full[0]=merge(full[ks.length-1],ks[0].p);for(let i=1;i<ks.length;i++)full[i]=merge(full[i-1],ks[i].p);
 // rebuild: a key that declares angles (aN/lN) must not keep stale IK targets of the same limb and vice versa
 full=full.map((f,i)=>{let own=ks[i].p,o={...f};for(const s of['N','F']){if(own['a'+s]&&!own['h'+s]){delete o['h'+s];if(!own['r'+s])delete o['r'+s]}if((own['h'+s]||own['r'+s])&&!own['a'+s])delete o['a'+s];if(own['l'+s]&&!own['k'+s])delete o['k'+s];if(own['k'+s]&&!own['l'+s])delete o['l'+s];if(own['r'+s]&&!own['h'+s])delete o['h'+s];if(own['h'+s]&&!own['r'+s])delete o['r'+s]}return o});
 def.full=full;def.total=ks.reduce((s,k)=>s+(k.hold||0)+(k.move||0),0);def._ok=1;return def}
function poseAt(def,ms){prepare(def);let t=((ms%def.total)+def.total)%def.total,ks=def.keys;for(let i=0;i<ks.length;i++){let k=ks[i];if(t<k.hold)return{p:def.full[i],label:k.hl||k.ml,i,phase:'hold'};t-=k.hold;if(t<k.move){let j=(i+1)%ks.length,e=ease(t/k.move);return{p:mixPose(def,def.full[i],def.full[j],e),label:k.ml,i,phase:'move',f:t/k.move}}t-=k.move}return{p:def.full[0],label:'',i:0}}
// When two keys use different limb modes (angles vs IK), interpolate joints in world space
function mixPose(def,a,b,t){let o=lerpPose(a,b,t);o.__a=a;o.__b=b;o.__t=t;return o}
function solveMixed(p,def){if(!p.__a)return solve(p,def);let ja=solve(p.__a,def),jb=solve(p.__b,def),j=solve(stripMix(p),def);
 for(const s of['N','F']){const armDiff=modeArm(p.__a,s)!==modeArm(p.__b,s),legDiff=modeLeg(p.__a,s)!==modeLeg(p.__b,s);
  if(armDiff){// blend elbow/wrist relative to shoulder
   for(const k of['e'+s,'w'+s]){let ra=[ja[k][0]-ja['s'+s][0],ja[k][1]-ja['s'+s][1]],rb=[jb[k][0]-jb['s'+s][0],jb[k][1]-jb['s'+s][1]];j[k]=[j['s'+s][0]+lerp(ra[0],rb[0],p.__t),j['s'+s][1]+lerp(ra[1],rb[1],p.__t)]}}
  if(legDiff){for(const k of['k'+s,'a'+s]){let ra=[ja[k][0]-ja['h'+s][0],ja[k][1]-ja['h'+s][1]],rb=[jb[k][0]-jb['h'+s][0],jb[k][1]-jb['h'+s][1]];j[k]=[j['h'+s][0]+lerp(ra[0],rb[0],p.__t),j['h'+s][1]+lerp(ra[1],rb[1],p.__t)]}j['f'+s]=lerp(ja['f'+s],jb['f'+s],p.__t)}}
 return j}
function modeArm(p,s){return p['h'+s]?'h':p['r'+s]?'r':p['a'+s]?'a':(s==='F'?modeArm(p,'N'):'a')}
function modeLeg(p,s){return p['k'+s]?'k':p['l'+s]?'l':(s==='F'?modeLeg(p,'N'):'l')}
function stripMix(p){let o={...p};delete o.__a;delete o.__b;delete o.__t;return o}
/* patch render to use mixed solver */
const _solve=solve;
function frame(def,ms){let r=poseAt(def,ms);let J=solveMixed(r.p,def);return{J,label:r.label,i:r.i,phase:r.phase,p:stripMix(r.p)}}
export const RIG={D,frame,render,solve:_solve,solveMixed,prepare,G,L,dir,add};
export {frame,render,solveMixed,prepare,G,L,dir,add,angOf,AY,floor,mat,wall,bench,tower,standHip,plank,plankFromAnkle,ease,lerp,hexPath,solve};
