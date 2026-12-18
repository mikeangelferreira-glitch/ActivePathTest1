const C='activepath-v3.0';
const S=['./index.html','./manifest.webmanifest','./activepath-original-v9-192.png','./activepath-original-v9-512.png','./activepath-original-v9-maskable-192.png','./activepath-original-v9-maskable-512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>Promise.all(S.map(u=>c.add(u).catch(()=>{}))))));
self.addEventListener('message',e=>{if(e.data==='SKIP_WAITING')self.skipWaiting()});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  const r=e.request;
  if(r.method!=='GET')return;
  const u=new URL(r.url);
  if(u.origin!==location.origin)return;
  const isDoc=r.mode==='navigate'||u.pathname.endsWith('/index.html')||u.pathname.endsWith('/');
  if(isDoc){
    e.respondWith(fetch(u.pathname.endsWith('/')?u.href+'index.html':u.href,{cache:'no-cache'}).then(x=>{
      if(x&&x.ok){const cp=x.clone();caches.open(C).then(c=>c.put('./index.html',cp))}
      return x;
    }).catch(()=>caches.match('./index.html')));
    return;
  }
  e.respondWith(caches.match(r).then(h=>h||fetch(r).then(x=>{
    if(x&&x.ok&&x.type==='basic'){const cp=x.clone();caches.open(C).then(c=>c.put(r,cp))}
    return x;
  }).catch(()=>Response.error())));
});
