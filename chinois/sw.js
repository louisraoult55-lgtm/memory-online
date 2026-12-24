// Chinois — l'appli marche sans réseau. Changer VER à chaque mise à jour.
const VER="012ddcfa",CACHE="chinois-"+VER,GROS="chinois-gros";
const FILES=["./","index.html","app.js","session.js","audio.js","vad.js","journal.js","engine.js","worker.js","mic.js","data.json","manifest.webmanifest","fonts/bric.woff2","lib/ort.wasm.min.js","lib/ort-wasm-simd-threaded.mjs","models/zh-tokens.txt","models/zh-states.json","models/fr-tokens.txt"];
self.addEventListener("install",e=>e.waitUntil(caches.open(CACHE).then(c=>Promise.all(FILES.map(f=>c.add(new Request(f,{cache:"reload"}))))).then(()=>self.skipWaiting())));
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith("chinois-")&&n!==CACHE&&n!==GROS).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener("fetch",e=>{const r=e.request,u=new URL(r.url);if(r.method!=="GET"||u.origin!==location.origin||r.cache==="no-store")return;
  e.respondWith((async()=>{const g=await caches.open(GROS),a=await g.match(r);if(a)return a;const c=await caches.open(CACHE),b=await c.match(r,{ignoreSearch:true})||(r.mode==="navigate"?await c.match("index.html"):null);
    if(b)return b;return fetch(r);})());});
