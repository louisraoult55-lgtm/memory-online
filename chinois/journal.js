// Journal de séance : ce que tu as dit, ce que l'appli a compris. Reste dans l'iPhone tant que tu ne l'envoies pas.
(function(G){
"use strict";
const MAX=350;let db=null;
const open=()=>db?Promise.resolve(db):new Promise((ok,no)=>{const r=indexedDB.open("chinois-journal",1);r.onupgradeneeded=()=>r.result.createObjectStore("e",{autoIncrement:true});r.onsuccess=()=>{db=r.result;ok(db);};r.onerror=()=>no(r.error);});
const run=(mode,f)=>open().then(d=>new Promise((ok,no)=>{const t=d.transaction("e",mode),q=f(t.objectStore("e"));t.oncomplete=()=>ok(q&&q.result);t.onerror=()=>no(t.error);}));
const J={};
J.add=function(o,pcm){try{const e=Object.assign({t:Date.now()},o);if(pcm){const s=new Int16Array(pcm.length);for(let i=0;i<s.length;i++)s[i]=Math.max(-1,Math.min(1,pcm[i]))*32767;e.son=s.buffer;}return run("readwrite",s=>s.add(e)).catch(()=>{});}catch(x){return Promise.resolve();}};
J.trim=async function(){try{const k=await run("readonly",s=>s.getAllKeys());if(k.length>MAX){const lim=k[k.length-MAX];await run("readwrite",s=>s.delete(IDBKeyRange.upperBound(lim,true)));}}catch(x){}};
J.count=()=>run("readonly",s=>s.count()).catch(()=>0);
/* zip sans compression */
const T=new Uint32Array(256).map((_,n)=>{for(let k=0;k<8;k++)n=n&1?0xEDB88320^(n>>>1):n>>>1;return n;});
const crc=b=>{let c=-1;for(let i=0;i<b.length;i++)c=T[(c^b[i])&255]^(c>>>8);return(c^-1)>>>0;};
function zip(files){const out=[],dir=[];let off=0;const te=new TextEncoder();
  for(const[n,b]of files){const nm=te.encode(n),c=crc(b),h=new DataView(new ArrayBuffer(30));h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(12,33,true);h.setUint32(14,c,true);h.setUint32(18,b.length,true);h.setUint32(22,b.length,true);h.setUint16(26,nm.length,true);
    const d=new DataView(new ArrayBuffer(46));d.setUint32(0,0x02014b50,true);d.setUint16(4,20,true);d.setUint16(6,20,true);d.setUint16(14,33,true);d.setUint32(16,c,true);d.setUint32(20,b.length,true);d.setUint32(24,b.length,true);d.setUint16(28,nm.length,true);d.setUint32(42,off,true);
    out.push(h.buffer,nm,b);dir.push(d.buffer,nm);off+=30+nm.length+b.length;}
  const ds=dir.reduce((a,x)=>a+x.byteLength,0),e=new DataView(new ArrayBuffer(22));e.setUint32(0,0x06054b50,true);e.setUint16(8,files.length,true);e.setUint16(10,files.length,true);e.setUint32(12,ds,true);e.setUint32(16,off,true);
  return new Blob([...out,...dir,e.buffer],{type:"application/zip"});}
function wav(buf){const h=new DataView(new ArrayBuffer(44)),n=buf.byteLength,w=(o,s)=>{for(let i=0;i<4;i++)h.setUint8(o+i,s.charCodeAt(i));};w(0,"RIFF");h.setUint32(4,36+n,true);w(8,"WAVE");w(12,"fmt ");h.setUint32(16,16,true);h.setUint16(20,1,true);h.setUint16(22,1,true);h.setUint32(24,16000,true);h.setUint32(28,32000,true);h.setUint16(32,2,true);h.setUint16(34,16,true);w(36,"data");h.setUint32(40,n,true);const o=new Uint8Array(44+n);o.set(new Uint8Array(h.buffer));o.set(new Uint8Array(buf),44);return o;}
J.file=async function(info){const all=(await run("readonly",s=>s.getAll())).slice(-MAX),files=[];all.forEach((e,i)=>{if(e.son){const n="son-"+String(i+1).padStart(3,"0")+".wav";files.push([n,wav(e.son)]);e.fichier=n;delete e.son;}});
  files.unshift(["journal.json",new TextEncoder().encode(JSON.stringify({info,essais:all},null,1))]);const d=new Date(),p=x=>String(x).padStart(2,"0");
  return new File([zip(files)],`seance-chinois-${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}-${p(d.getHours())}h${p(d.getMinutes())}.zip`,{type:"application/zip"});};
G.Journal=J;
})(self);
