// Gera PNGs de pré-visualização das animações (para revisão visual). Uso: node scripts/render-anims.mjs [chave...]
import sharp from 'sharp';
import fs from 'node:fs';
import {RIG} from '../src/rig/rig.js';
import '../src/rig/anims-base.js';
import '../src/rig/anims-extra.js';
import {Player} from '../src/rig/player.js';

const CSS={sk:'#c9d3da',skd:'#8597a4',sh:'#159a6d',shd:'#0f7a56',pa:'#12344d',pad:'#0b2232',so:'#22303a',sod:'#22303a',none:'none',mu:'#ff6a3d',eq:'#2b3a45',eqd:'#1c2830',eqi:'#5c7082',eqs:'#2b3a45',eqg:'#ffffff30',gr:'#cfd9df',mat:'#b8dcef',wall:'#dbe5eb',bench:'#7d8f9c',benchd:'#5f707c',tower:'#a6b5bf',stack:'#5c7082',pul:'#3a4a55',cab:'#3a4a55',bar:'#7d8f9c',rack:'#a6b5bf',plate:'#3a4a55'};
function svgOf(def,t){
  const f=RIG.frame(def,t);const prims=RIG.render(def,f.p,null,f.J);
  const vb=Player.frameBox(def,18);
  let out=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" width="480" height="360"><rect x="-2000" y="-2000" width="4000" height="4000" fill="#f2f5f8"/>`;
  for(const p of prims){const c=CSS[p.c]??'#f0f';
    if(p.t==='l')out+=`<line x1="${p.x1}" y1="${p.y1}" x2="${p.x2}" y2="${p.y2}" stroke="${c}" stroke-width="${p.w}" stroke-linecap="round"/>`;
    else if(p.t==='c')out+=`<circle cx="${p.cx}" cy="${p.cy}" r="${p.r}" fill="${c}"/>`;
    else if(p.t==='e')out+=`<ellipse cx="${p.cx}" cy="${p.cy}" rx="${p.rx}" ry="${p.ry}" fill="${p.c==='shd'?'#0f243314':c}"/>`;
    else if(p.t==='p')out+=`<path d="${p.d}" fill="${p.c==='eqs'?'none':c}" stroke="${p.c==='eqs'?c:'none'}" stroke-width="4"/>`;
    else if(p.t==='r')out+=`<rect x="${p.x}" y="${p.y}" width="${p.w}" height="${p.h}" rx="${p.rx}" fill="${c}"/>`}
  return out+`</svg>`;
}
const keys=process.argv.slice(2).length?process.argv.slice(2):Object.keys(RIG.D);
fs.mkdirSync('/tmp/anims',{recursive:true});
for(const key of keys){
  const def=RIG.D[key];if(!def){console.log('sem',key);continue}
  RIG.prepare(def);
  // um frame no fim de cada fase "hold" (poses-chave) + um a meio de cada movimento
  const ts=[];let acc=0;for(const k of def.keys){ts.push(acc+(k.hold||0)*0.5);acc+=(k.hold||0);ts.push(acc+(k.move||0)*0.5);acc+=(k.move||0)}
  const picks=ts.length>6?ts.filter((_,i)=>i%Math.ceil(ts.length/6)===0):ts;
  const imgs=await Promise.all(picks.map(t=>sharp(Buffer.from(svgOf(def,t))).png().toBuffer()));
  const cols=Math.min(3,imgs.length),rows=Math.ceil(imgs.length/cols);
  await sharp({create:{width:480*cols,height:360*rows,channels:3,background:'#fff'}}).composite(imgs.map((b,i)=>({input:b,left:(i%cols)*480,top:Math.floor(i/cols)*360}))).png().toFile(`/tmp/anims/${key}.png`);
  console.log('ok',key,picks.length);
}
