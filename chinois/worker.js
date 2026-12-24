// Écoute et jugement, hors du fil d'affichage
importScripts("lib/ort.wasm.min.js","engine.js");
ort.env.wasm.numThreads=1;ort.env.wasm.wasmPaths=new URL("lib/",self.location.href).href;ort.env.logLevel="error";
const E=self.Engine;let zh=null,fr=null;const refs=new Map();
const CMD={
repete:["répète","répétez","répète s'il te plaît","tu peux répéter","encore","encore une fois","redis","redis-le","redis-moi ça","refais","refais-la","j'ai pas entendu","j'ai mal entendu","réécoute","remets"],
lent:["plus lentement","moins vite","ralentis","doucement","trop vite","c'est trop vite","parle plus lentement","va moins vite"],
vite:["plus vite","vitesse normale","accélère","trop lent"],
suivant:["suivant","suivante","passe","on passe","la suite","phrase suivante","passe à la suite","la prochaine","on avance"],
pause:["pause","mets pause","mets en pause","attends","attends deux secondes","deux secondes","attends un peu","une minute"],
reprends:["reprends","on reprend","on y va","c'est reparti","vas-y","continue","c'est bon","on continue","tu peux reprendre"],
stop:["stop","arrête","arrête-toi","on arrête","on arrête là","termine la séance","fin de la séance","c'est fini","j'arrête"],
reponse:["donne la réponse","donne-moi la réponse","c'est quoi la réponse","la réponse","aide-moi","aide","un indice","je sais pas","je ne sais pas","je sais plus","j'ai oublié","je m'en souviens plus","aucune idée"],
facile:["trop facile","c'est facile","facile","je la connais","je la connais déjà","je connais"],
dur:["trop dur","c'est trop dur","trop difficile","c'est difficile","j'y arrive pas","je bloque"],
sens:["ça veut dire quoi","ça veut dire quoi déjà","j'ai pas compris","je comprends pas","traduis","c'est quoi"],
moi:["réécoute-moi","écoute-moi","fais-moi écouter","fais écouter ma voix","réécoute ma voix","ma voix","comment je l'ai dit","j'ai dit quoi"],
menu:["qu'est-ce que je peux dire","les commandes","quelles commandes"],
reste:["il reste combien de temps","combien de temps il reste","j'en suis où","où j'en suis"]};
const LIST=[];for(const k in CMD)for(const p of CMD[k])LIST.push([k,p]);
const flat=s=>E.norm(s).normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/œ/g,"oe");
async function big(name,parts){const c=await caches.open("chinois-gros"),bs=[];let n=0;
  for(const u of parts){let r=await c.match(u);if(!r){r=await fetch(u);if(!r.ok)throw new Error("fichier manquant "+u);}const b=new Uint8Array(await r.arrayBuffer());bs.push(b);n+=b.length;}
  if(bs.length===1)return bs[0];const o=new Uint8Array(n);let k=0;while(bs.length){const b=bs.shift();o.set(b,k);k+=b.length;}return o;}
const opt={executionProviders:["wasm"],graphOptimizationLevel:"all",enableCpuMemArena:true,enableMemPattern:false};
async function loadZh(m){const S=[];for(const k of["enc","dec","joi"])S.push(await ort.InferenceSession.create(await big(k,m[k]),opt));
  const t=await(await fetch("models/zh-tokens.txt")).text(),s=await(await fetch("models/zh-states.json")).json();
  zh=new E.Chinese(ort,S[0],S[1],S[2],t.trimEnd().split("\n").map(l=>l.split(" ")[0]),s);}
async function loadFr(m){let b=await big("fr",m.fr);const s=await ort.InferenceSession.create(b,opt);b=null;
  const t=await(await fetch("models/fr-tokens.txt")).text();
  fr=new E.French(ort,s,t.trimEnd().split("\n").map(l=>l.slice(0,l.lastIndexOf(" "))));
  await fr.logp(new Float32Array(16000));}
function command(L,extra){const own=extra&&new Set(extra.map(e=>e[1])),r=fr.best(L,extra?LIST.filter(e=>!own.has(e[1])).concat(extra):LIST);r.ok=r.gap<7&&r.margin>2.5;return r;}
const seg=(H,x)=>Object.assign({H},E.span(x,H.T));
// plusieurs essais dans le même enregistrement : on garde le meilleur
async function judgeAll(pcm,m){const T=E.takes(pcm);let best=null;const R={oui:3,syll:2,non:1},one=refs.get(m.ref).seg.length===1;
  for(const x of T.list){const j=await judge(x,m);if(!j)continue;const g=fr?fr.greedy(await fr.logp(x)):null;if(g)j.f.conf=g.conf;const v=E.verdict(j.f,m.level,one),c={j,v,x,n:R[v.v]-j.f.d};if(!best||c.n>best.n)best=c;if(v.v==="oui")break;}
  return{best,all:T.all};}
async function judge(x,q){const r=await zh.judge(x,q.syl.map(s=>({i:s[1],f:s[2]})));if(!r)return null;
  const ref=refs.get(q.ref),me=seg(r.H,x),ds=ref.seg.map(g=>zh.dist(me,g)),dur=ref.seg.map(g=>me.ms/g.ms).sort((a,b)=>Math.abs(Math.log(a))-Math.abs(Math.log(b)))[0];
  const cmp=E.compare(ref.x,x,ref.at);
  r.syl.forEach((s,k)=>{const acc=q.syl[k][3],d=cmp[k].d,m=acc.includes(s.best)?0:s.diff;s.score=s.want?.5*Math.min(d,12)+m:0;s.off=s.want>0&&s.score>4;s.r=down(cmp[k].r);s.u=down(cmp[k].u);});
  const f0={d:Math.min(...ds),loc:r.loc,gap:r.gap,dur};let hs=null;
  if(f0.d<.42){hs=await zh.hearAs(r.H,q.syl.map(s=>({i:s[1],f:s[2]})),r.syl.map(s=>s.best));hs.forEach((h,k)=>{if(h.same&&r.loc[k]>5){h.t=E.heard(r.near[k])||"…";h.same=false;}});}
  return{hs,line:cmp.line,heard:E.heard(r.heard),f:{d:f0.d,loc:r.loc,gap:r.gap,dur,same:!!hs&&hs.every(h=>h.same),tone:r.syl.every((s,k)=>!s.want||q.syl[k][3].includes(s.best))},gap:r.gap,syl:r.syl.map(s=>({want:s.want,best:s.best,off:s.off,score:s.score,r:s.r,u:s.u}))};}
function down(a){if(!a||a.length<4)return null;const n=a.length,o=[];for(let i=0;i<5;i++){const c=i*(n-1)/4,w=Math.max(1.5,n/7);let q=0,z=0;for(let k=0;k<n;k++){const g=Math.exp(-.5*((k-c)/w)**2);q+=g*a[k];z+=g;}o.push(+(q/z).toFixed(2));}return o;}
const H={
  async zh(m){await loadZh(m.files);return true;},
  async fr(m){await loadFr(m.files);return true;},
  async ref(m){if(refs.has(m.key))return refs.get(m.key).line;const r=await zh.judge(m.pcm[0],m.syl.map(s=>({i:s[1],f:s[2]}))),S=[seg(r.H,m.pcm[0])];for(const p of m.pcm.slice(1))S.push(seg(await zh.encode(p),p));
    refs.set(m.key,{x:m.pcm[0],at:r.syl.map(s=>s.at*4-10),seg:S,line:E.thin(E.contour(m.pcm[0]))});if(refs.size>60)refs.delete(refs.keys().next().value);return refs.get(m.key).line;},
  async say(m){const{best,all}=await judgeAll(m.pcm,m),j=best&&best.j;let c=null,frt="";if(fr){const L=await fr.logp(E.clean(m.pcm));c=command(L);frt=fr.greedy(L).text.replace(/^je+J?(?=\s|$)/i,"je");}
    if(j){const v=best.v;j.v=v.v;j.bad=v.k;if(c&&c.ok&&v.v==="oui"&&c.gap>1.5)c.ok=false;if(v.k!==undefined&&v.v==="syll")j.syl[v.k].off=true;
      // refusé alors que chaque son a l'air bon : on montre la syllabe la moins nette
      if(v.v!=="oui"&&j.f.same){let k=v.k||0;if(v.k===undefined)j.f.loc.forEach((x,i)=>{if(x>j.f.loc[k])k=i;});j.hs[k].same=false;j.weak=true;j.bad=k;}}
    const isFr=(c&&c.ok)||(j&&j.v==="non"&&j.f.conf>-.4&&frt.length>1);return{j,c,heard:isFr?(c&&c.ok?c.phrase:frt):j?j.heard:frt,hs:isFr?null:j&&j.hs,weak:!isFr&&!!(j&&j.weak),lang:isFr?"fr":"zh"};},
  async part(m){if(m.lang==="fr"){if(!fr)return"";return fr.greedy(await fr.logp(E.clean(m.pcm))).text;}return{line:E.thin(E.contour(E.takes(m.pcm).all))};},
  // pendant la répétition dans la tête : « OK », un ordre, ou la phrase dite tout haut
  async boucle(m){const T=E.takes(m.pcm),c=fr?command(await fr.logp(E.clean(m.pcm)),m.extra):null,j=await judgeAll(m.pcm,m),b=j.best,near=b&&(b.v.v!=="non"||b.j.f.d<.33),dur=T.all.length/16000-.36;
    if(c&&c.ok&&!(near&&b.j.f.d<.3&&c.gap>.8))return{c,heard:c.phrase,lang:"fr"};
    if(near)return{c:null,heard:b.j.heard,lang:"zh"};
    return dur>.12&&dur<1.15?{c:{id:"ok",ok:true,phrase:"ok",gap:0},heard:"ok",lang:"fr"}:{c:null,heard:"",lang:"fr"};},
  async cmd(m){if(!fr)return{c:null};const c=command(await fr.logp(E.clean(m.pcm)),m.extra);return{c,heard:c.ok?c.phrase:c.heard,lang:"fr"};},
  // deux écoutes, avec et sans filtre : la première qui reconnaît la bonne réponse gagne
  async mean(m){const a=await H.mean1(m);if(a.ok||a.c||!fr)return a;const b=await H.mean1(Object.assign({},m,{brut:true}));return b.ok||b.c?b:a;},
  async mean1(m){if(!fr)return{ok:null};const L=await fr.logp(m.brut?m.pcm:E.clean(m.pcm)),g=fr.greedy(L),h=" "+flat(g.text)+" ";
    const hit=m.exact?null:m.accept.find(k=>h.includes(" "+flat(k)+" ")||(k.length>5&&h.includes(flat(k))));
    if(hit)return{ok:true,heard:g.text};
    // « un » tout seul ressort souvent en « en », « hein », « 1 »
    if(m.accept[0]==="un"&&/^ (un|en|hein|1|ein|one|an|in|ain|and) $/.test(h))return{ok:true,heard:"un"};
    const l=m.accept.map(k=>["=",k]).concat(m.others.map(k=>["#"+k,k])),r=fr.best(L,LIST.concat(l));
    if(r.id==="=")return{ok:r.gap<(m.exact?7:3.5)&&r.margin>1,sure:true,heard:g.text};
    if(r.id[0]!=="#"&&r.gap<7&&r.margin>1)return{c:Object.assign(r,{ok:true}),heard:r.phrase};
    return{ok:false,num:r.id[0]==="#"?r.phrase:null,heard:g.text,sure:r.gap<6};}
};
let chain=Promise.resolve();
onmessage=e=>{const m=e.data;chain=chain.then(()=>H[m.t](m)).then(r=>postMessage({id:m.id,r}),x=>postMessage({id:m.id,err:String(x&&x.message||x)}));};
