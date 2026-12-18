/* Reprodutor SVG das animações. */
import {RIG} from './rig.js';
const Player=(()=>{
 const NS='http://www.w3.org/2000/svg';const live=new Set();let raf=0,last=0;
 function build(svg,prims){const map={};svg.textContent='';prims.forEach(pr=>{let tag={l:'line',c:'circle',e:'ellipse',p:'path',r:'rect'}[pr.t];let el=document.createElementNS(NS,tag);svg.appendChild(el);map[pr.id]=el});return map}
 function apply(map,prims){prims.forEach(pr=>{let el=map[pr.id];if(!el)return;el.setAttribute('class','c-'+pr.c);
   if(pr.t==='l'){el.setAttribute('x1',pr.x1.toFixed(1));el.setAttribute('y1',pr.y1.toFixed(1));el.setAttribute('x2',pr.x2.toFixed(1));el.setAttribute('y2',pr.y2.toFixed(1));el.setAttribute('stroke-width',pr.w)}
   else if(pr.t==='c'){el.setAttribute('cx',pr.cx.toFixed(1));el.setAttribute('cy',pr.cy.toFixed(1));el.setAttribute('r',pr.r)}
   else if(pr.t==='e'){el.setAttribute('cx',pr.cx.toFixed(1));el.setAttribute('cy',pr.cy.toFixed(1));el.setAttribute('rx',pr.rx);el.setAttribute('ry',pr.ry)}
   else if(pr.t==='p'){el.setAttribute('d',pr.d)}
   else if(pr.t==='r'){for(const k of['x','y','w','h','rx'])el.setAttribute(k==='w'?'width':k==='h'?'height':k,pr[k])}})}
 function create(host,key,opt={}){const def=RIG.D[key]||RIG.D.dead;RIG.prepare(def);
   const svg=document.createElementNS(NS,'svg');svg.setAttribute('viewBox',opt.viewBox||'0 0 320 230');svg.setAttribute('class','fig');svg.setAttribute('role','img');svg.setAttribute('aria-label',opt.label||'Animação do exercício');
   if(!opt.viewBox)svg.setAttribute('viewBox',frameBox(def,opt.pad));
   host.appendChild(svg);
   const pl={host,svg,def,key,t:0,speed:1,run:!opt.paused,map:null,showHl:!!opt.muscles,onLabel:opt.onLabel,lastLabel:'',visible:true,still:opt.still};
   draw(pl);
   if('IntersectionObserver'in window){pl.io=new IntersectionObserver(e=>{pl.visible=e[0].isIntersecting;if(pl.visible)kick()});pl.io.observe(host)}
   live.add(pl);kick();return pl}
 function frameBox(def,pad=18){let ck="_vb"+pad;if(def[ck])return def[ck];let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;for(let i=0;i<40;i++){let f=RIG.frame(def,def.total*i/40);for(const k in f.J){let v=f.J[k];if(Array.isArray(v)&&v.length===2){x0=Math.min(x0,v[0]);x1=Math.max(x1,v[0]);y0=Math.min(y0,v[1]);y1=Math.max(y1,v[1])}}}
  (def.scene||[]).forEach(s=>{if(s.t==='r'&&s.c!=='mat'){x0=Math.min(x0,s.x);x1=Math.max(x1,s.x+s.w);y0=Math.min(y0,s.y)}});
  y0-=18;y1=RIG.G+8;x0-=pad;x1+=pad;y0-=pad*.9;let w=x1-x0,h=y1-y0,ar=4/3;if(w/h<ar){let nw=h*ar;x0-=(nw-w)/2;w=nw}else{let nh=w/ar;y0-=(nh-h);h=nh}
  def[ck]=[x0,y0,w,h].map(v=>v.toFixed(1)).join(' ');return def[ck]}
 function draw(pl){let f=RIG.frame(pl.def,pl.t);let prims=RIG.render(pl.def,f.p,pl.showHl?pl.def.hl:null,f.J);if(!pl.map||pl.n!==prims.length){pl.map=build(pl.svg,prims);pl.n=prims.length}apply(pl.map,prims);
   if(pl.onLabel&&f.label!==pl.lastLabel){pl.lastLabel=f.label;pl.onLabel(f.label,f)}
   if(pl.onProgress)pl.onProgress(pl.t%pl.def.total/pl.def.total)}
 function tick(now){raf=0;let dt=last?Math.min(100,now-last):16;last=now;let any=false;
   live.forEach(pl=>{if(!pl.host.isConnected){pl.io&&pl.io.disconnect();live.delete(pl);return}if(pl.run&&pl.visible&&!document.hidden&&!reduce()){pl.t+=dt/pl.speed;draw(pl);any=true}});
   if(any)raf=requestAnimationFrame(tick);else last=0}
 function kick(){if(!raf)raf=requestAnimationFrame(tick)}
 const reduce=()=>window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches&&!window.__forceMotion;
 return{create,frameBox,kick,draw,toggle(pl,v){pl.run=v??!pl.run;if(pl.run)kick();return pl.run},restart(pl){pl.t=0;pl.run=true;draw(pl);kick()},speed(pl,s){pl.speed=s},muscles(pl,v){pl.showHl=v;draw(pl)},seek(pl,ms){pl.t=ms;draw(pl)},stopAll(){live.forEach(pl=>pl.run=false)}};
})();
export {Player};
