(function(){
"use strict";
const $=i=>document.getElementById(i),S=Seance,KEY="chinois-v1",esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
let D=null,F=null,st,tab="home",theme=null,open=null,W=null,wid=0,wait=new Map(),frOK=false,zhOK=false,busy=false,env=null,lock=null;
function load(){try{st=Object.assign(S.blank(),JSON.parse(localStorage.getItem(KEY)||"{}"));}catch(e){st=S.blank();}st.opt=Object.assign(S.blank().opt,st.opt);}
function save(){try{localStorage.setItem(KEY,JSON.stringify(st));}catch(e){}}
const pct=x=>Math.round(x*100),mb=n=>Math.round(n/1e6);
/* ---------- Téléchargement unique ---------- */
const files=()=>[...F.models.enc,...F.models.dec,...F.models.joi,...F.models.fr].concat(F.audio,F.wasm);
async function missing(){const c=await caches.open("chinois-gros"),r=[];for(const f of files())if(!(await c.match(f.u)))r.push(f);return r;}
async function download(list,on){const c=await caches.open("chinois-gros"),tot=list.reduce((a,f)=>a+f.n,0);let got=0;
  for(const f of list){for(let k=0;;k++){const b0=got;try{const r=await fetch(f.u,{cache:"no-store"});if(!r.ok)throw new Error(r.status);const rd=r.body.getReader(),a=[];let n=0;for(;;){const x=await rd.read();if(x.done)break;a.push(x.value);n+=x.value.length;got+=x.value.length;on(got/tot,tot);}
      if(n!==f.n)throw new Error("taille");await c.put(f.u,new Response(new Blob(a),{headers:{"Content-Type":f.u.endsWith(".wasm")?"application/wasm":"application/octet-stream","Content-Length":String(n)}}));break;}catch(e){got=b0;if(k>=3)throw e;await sleep(1200*(k+1));}}}
  const ok=new Set(files().map(f=>new URL(f.u,location.href).href));for(const k of await c.keys())if(!ok.has(k.url))c.delete(k);
  try{navigator.storage&&navigator.storage.persist&&navigator.storage.persist();}catch(e){}}
/* ---------- Moteur ---------- */
function ask(m){return new Promise((res,rej)=>{const id=++wid;wait.set(id,[res,rej]);m.id=id;W.postMessage(m,m.pcm&&m.t!=="ref"?[m.pcm.buffer]:[]);});}
function boot(){if(W)return;W=new Worker("worker.js");W.onmessage=e=>{const w=wait.get(e.data.id);wait.delete(e.data.id);if(w)e.data.err?w[1](new Error(e.data.err)):w[0](e.data.r);};
  W.onerror=e=>{for(const w of wait.values())w[1](new Error("moteur : "+(e.message||"")));wait.clear();};}
const um=k=>F.models[k].map(f=>f.u);
async function engine(on){boot();if(!zhOK){on(.1);await ask({t:"zh",files:{enc:um("enc"),dec:um("dec"),joi:um("joi")}});zhOK=true;}on(.3);
  if(!frOK&&localStorage.getItem("chinois-fr")!=="non"){ // si l'iPhone a manqué de mémoire au chargement, on ne recommence pas en boucle
    const n=+(localStorage.getItem("chinois-fr")||0);if(n>=2){localStorage.setItem("chinois-fr","non");}
    else{localStorage.setItem("chinois-fr",String(n+1));try{await ask({t:"fr",files:{fr:um("fr")}});frOK=true;localStorage.setItem("chinois-fr","0");}catch(e){localStorage.setItem("chinois-fr","0");console.error(e);}}}
  on(1);}
let audioOK=false;async function voices(){if(audioOK)return;const c=await caches.open("chinois-gros"),r=(await c.match(F.audio[0].u))||await fetch(F.audio[0].u);Son.load(D.clips,await r.arrayBuffer());audioOK=true;}
/* ---------- Dessins de tons ---------- */
const SH={1:[.12,.12,.12],2:[.8,.52,.1],3:[.5,.95,.62],4:[.05,.42,.95],0:[.55,.6,.65]};
function curve(v,w,h){const n=v.length,p=v.map((y,i)=>[w*(.12+.76*i/(n-1)),h*(.1+.8*y)]);let d="M"+p[0].map(x=>x.toFixed(1)).join(" ");for(let i=1;i<n;i++){const a=p[i-1],b=p[i],m=(a[0]+b[0])/2;d+=` C${m.toFixed(1)} ${a[1].toFixed(1)} ${m.toFixed(1)} ${b[1].toFixed(1)} ${b[0].toFixed(1)} ${b[1].toFixed(1)}`;}return d;}
const COL={1:"#1B49D6",2:"#0E8A5F",3:"#9A5B00",4:"#D2342A",0:"#7C89AC"};
function arc(v,w,h){const X=[.12,.5,.88].map(x=>x*w),Y=v.map(y=>h*(.1+.8*y));return`M${X[0]} ${Y[0]} Q${X[1]} ${2*Y[1]-(Y[0]+Y[2])/2} ${X[2]} ${Y[2]}`;}
function glyph(t,w,h,c,sw){return`<svg viewBox="0 0 ${w} ${h}" aria-hidden="true"><path d="${arc(SH[t],w,h)}" fill="none" stroke="${c}" stroke-width="${sw||5}" stroke-linecap="round"/></svg>`;}
const tone=(i,k)=>S.wanted(i,k),py=i=>i.s.map((s,k)=>`<span class="t${tone(i,k)}">${s[4]}</span>`).join(" ");
function waveHome(){const w=600,h=92,seq=[3,3,1,4,2,3,4,1,2,4];const r=S.ready(st,D);let o="";seq.forEach((t,k)=>{const on=k/seq.length<Math.max(r,.04);o+=`<path transform="translate(${k*60} 0)" d="${arc(SH[t],60,h)}" fill="none" stroke="${on?"#1B49D6":"#C3D1EC"}" stroke-width="9" stroke-linecap="round"/>`;});return`<svg class="wave" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true">${o}</svg>`;}
/* ---------- Pages ---------- */
const dot=i=>{const c=st.cards[i.id];if(!c||!c.lv)return"";if(c.lap>=2)return"w";return c.lv>=4?"c":c.lv>=2?"b":"a";};
function row(i){const o=open===i.id;return`<div class="list" style="border-radius:0;background:none"><button class="row" data-open="${i.id}" aria-expanded="${o}"><span class="dot ${dot(i)}"></span><span class="g"><b>${esc(i.fr)}</b><i>${i.s.map(s=>s[4]).join(" ")}</i></span></button>${o?detail(i):""}</div>`;}
function detail(i){return`<div class="det"><div class="py">${py(i)}</div>${i.c?`<div class="ch">${i.c.map(c=>`<button data-play="${c[3]}"><b>${i.s.slice(c[0],c[1]).map(s=>s[4]).join(" ")}</b><i>${esc(c[2])}</i></button>`).join("")}</div>`:""}
  ${i.r?`<button class="rep" data-play="${i.r.a}"><span>On te répond</span><b>${esc(i.r.fr)}</b><br>${i.r.s.join(" ")}</button>`:""}
  <div class="acts"><button class="btn" data-play="${i.a[0]}">Écouter</button><button class="btn" data-play="${i.a[1]}">Lentement</button><button class="btn p" style="grid-column:1/3" data-train="${i.id}">M'entraîner</button></div></div>`;}
const all=()=>D.themes.flatMap(t=>t.items),find=id=>all().find(i=>i.id===id);
function plan(){const m=st.opt.min,due=S.due(st,D).length,n=Math.min(S.fresh(st,D).length,Math.ceil(st.pace*m/60*(st.done<20?1.25:1)));if(m===10)return due?`${due} à revoir`:"Révision rapide";return[due?`${due} à revoir`:"",n?`${n} nouvelle${n>1?"s":""}`:""].filter(Boolean).join(", ")||"Entretien";}
const DUR=[[10,"10 min"],[30,"30 min"],[60,"1 h"],[90,"1 h 30"]];
function render(){const v=$("view");document.querySelectorAll("#tabs button").forEach(b=>b.dataset.t===tab?b.setAttribute("aria-current","page"):b.removeAttribute("aria-current"));
  if(tab==="home"){const weak=S.weak(st,D).slice(0,5),rec=all().filter(i=>st.cards[i.id]&&st.cards[i.id].lv).sort((a,b)=>(st.cards[b.id].new||0)-(st.cards[a.id].new||0)).slice(0,6);
    v.innerHTML=`<h1 style="font-size:24px">Prêt pour la Chine</h1><div class="big">${pct(S.ready(st,D))}<small>%</small></div>${waveHome()}
    <button class="go" id="go"><b>Lancer la séance</b><span>${plan()}</span></button>
    <div class="seg" role="group" aria-label="Durée">${DUR.map(d=>`<button data-min="${d[0]}" aria-pressed="${st.opt.min===d[0]}">${d[1]}</button>`).join("")}</div>
    ${weak.length?`<div class="sec"><h2>Qui résistent</h2></div><div class="list">${weak.map(row).join("")}</div>`:""}
    ${rec.length?`<div class="sec"><h2>Dernières apprises</h2></div><div class="list">${rec.filter(i=>!weak.includes(i)).map(row).join("")}</div>`:`<div class="sec"><h2>Pour commencer</h2></div><div class="list">${S.fresh(st,D).slice(0,4).map(row).join("")}</div>`}`;}
  else if(tab==="les"&&!theme){v.innerHTML=`<h1 style="font-size:40px;margin-bottom:18px">Leçons</h1><div class="list">${D.themes.map(t=>{const r=S.themeReady(st,t);return`<button class="row" data-theme="${t.id}"><span class="g"><b style="font-size:18px">${esc(t.name)}</b><span class="bar" style="display:block"><u style="width:${pct(r)}%"></u></span></span><em>${pct(r)} %</em></button>`;}).join("")}</div>
    <div class="acts"><button class="btn" data-nums style="grid-column:1/3">Entraînement aux chiffres</button></div>`;}
  else if(tab==="les"){const t=theme,sc=t.scene.every(l=>l.o||(st.cards[l.id]&&st.cards[l.id].lv));v.innerHTML=`<button class="back" data-back>Leçons</button><h1 style="font-size:40px">${esc(t.name)}</h1>
    <div class="acts" style="margin-bottom:18px"><button class="btn p" data-tstart>Travailler ce thème</button><button class="btn" data-scene>${sc?"Mise en situation":"Écouter la scène"}</button></div>
    <div class="list">${t.items.map(row).join("")}</div>`;}
  else{const T=S.today(),d7=[...Array(7)].map((_,k)=>st.days[T-k]).filter(Boolean),tn=[0,0],cp=[0,0],rc=[0,0];d7.forEach(d=>{tn[0]+=d.tn[0];tn[1]+=d.tn[1];cp[0]+=d.cp[0];cp[1]+=d.cp[1];rc[0]+=d.ok;rc[1]+=d.n;});
    const p=a=>a[1]?pct(a[0]/a[1])+" %":"–",kn=all().filter(i=>st.cards[i.id]&&st.cards[i.id].lv).length,wd=(new Date().getDay()+6)%7,cells=[...Array(35)].map((_,k)=>{const n=T-(27+wd+1)+k+1-0,d=st.days[n],m=d?d.t/6e4:0;return`<div style="${n>T?"opacity:.35":m>1?`background:${m>45?"#0B1F5C":m>20?"#1B49D6":"#8FB0F5"}`:""}" title="${m?Math.round(m)+" min":""}"></div>`;}).join("");
    const nm={1:"Plat",2:"Monte",3:"Descend bas",4:"Tombe"},ms={rappel:"Retrouver de mémoire",morceaux:"En morceaux",contraste:"En comparant",situation:"En situation",boucle:"En boucle dans la tête"},me=Object.keys(st.meth).filter(k=>st.meth[k][1]>=3).sort((a,b)=>st.meth[b][0]/st.meth[b][1]-st.meth[a][0]/st.meth[a][1]);
    v.innerHTML=`<h1 style="font-size:40px;margin-bottom:18px">Progrès</h1><div class="two"><div class="box"><b>${kn}</b><span>phrases sur ${all().length}</span></div><div class="box"><b>${p(rc)}</b><span>retrouvées, 7 jours</span></div><div class="box"><b>${p(cp)}</b><span>réponses comprises</span></div><div class="box"><b>${(Math.round(Object.values(st.days).reduce((a,d)=>a+d.t,0)/36e5*10)/10).toString().replace(".",",")} h</b><span>au total</span></div></div>
    <div class="sec"><h2>Tes tons</h2></div><div class="two">${[1,2,3,4].map(t=>`<div class="box">${glyph(t,150,44,COL[t],6)}<b>${st.tone[t][1]>4?pct(st.tone[t][0]/st.tone[t][1])+" %":"–"}</b><span>${nm[t]}</span></div>`).join("")}</div>
    <div class="sec"><h2>Régularité</h2><span>5 semaines</span></div><div class="cal">${cells}</div>
    ${me.length?`<div class="sec"><h2>Ce qui marche sur toi</h2></div><div class="list">${me.map(k=>`<div class="row"><span class="g"><b>${ms[k]}</b></span><em>${pct(st.meth[k][0]/st.meth[k][1])} %</em></div>`).join("")}</div>`:""}
    <div class="sec"><h2>Correction</h2></div><div class="seg">${["Souple","Normale","Stricte"].map((n,k)=>`<button data-strict="${k}" aria-pressed="${st.opt.strict===k}">${n}</button>`).join("")}</div>
    <div class="sec"><h2>Micro</h2></div><div class="seg">${[["iPhone","iphone"],["Voiture","auto"]].map(x=>`<button data-mic="${x[1]}" aria-pressed="${(st.opt.mic||"iphone")===x[1]}">${x[0]}</button>`).join("")}</div>
    <div class="sec"><h2>Effets sonores</h2></div><div class="seg">${[["Sans",0],["Doux",.5],["Normaux",1]].map(x=>`<button data-fx="${x[1]}" aria-pressed="${st.opt.fx===x[1]}">${x[0]}</button>`).join("")}</div>
    <div class="sec"><h2>Régler l'appli sur ma voix</h2></div><button class="btn p" style="width:100%" data-exp>Envoyer mes essais à Claude</button>`;}
}
async function playOne(c){try{await Son.init();await voices();Son.play(+c);}catch(e){prepare(()=>playOne(c));}}
document.addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;const d=b.dataset;
  if(d.t){tab=d.t;theme=null;open=null;render();scrollTo(0,0);}
  else if(b.id==="go")start(st.opt.min===10?"court":"plein");
  else if(d.min){st.opt.min=+d.min;save();render();}
  else if(d.open){open=open===d.open?null:d.open;render();if(open)playOne(find(open).a[0]);}
  else if(d.play!==undefined)playOne(d.play);
  else if(d.train)start("phrase",find(d.train));
  else if(d.theme){theme=D.themes.find(t=>t.id===d.theme);open=null;render();scrollTo(0,0);}
  else if("back"in d){theme=null;open=null;render();}
  else if("tstart"in d)start("theme",theme);
  else if("scene"in d)start("scene",theme);
  else if("nums"in d)start("chiffres");
  else if(d.strict){st.opt.strict=+d.strict;save();render();}
  else if(d.mic){st.opt.mic=d.mic;save();render();}
  else if(d.fx!==undefined&&b.closest("#view")){st.opt.fx=+d.fx;Son.fxVol=st.opt.fx;save();render();Son.init().then(()=>Son.fx("ok",2));}
  else if("exp"in d)send();
  else if(d.k&&env){if(env.over)return;if(d.k!=="moi")Journal.add({type:"bouton",bouton:d.k,attendu:last.fr||""});if(d.k==="moi"&&(!Son.last||$("car").dataset.m==="pause"))return;if(d.k==="pause"&&$("car").dataset.m==="pause")env.tap("reprends");else env.tap(d.k);}
  else if(b.id==="cq"){if(env&&!env.over)env.quit();else closeCar();}
});
/* ---------- Envoi de la séance ---------- */
// garde chaque essai : le son, la phrase attendue, le verdict
async function askLog(m){const keep=(m.t==="say"||m.t==="cmd"||m.t==="mean"||m.t==="boucle")&&m.pcm?m.pcm.slice(0):null;if(!keep)return ask(m);
  const t=Date.now(),o={type:m.t,attendu:last.fr||"",etape:last.tag||"",phrase:m.ref||null,phon:m.syl?m.syl.map(s=>s[4]).join(" "):null,officiel:m.syl?m.syl.map(s=>s[0]).join(" "):null,accepte:m.accept||null,niveau:m.level,force:+(Son.loud||0).toFixed(4),bruit:+(Son.noise||0).toFixed(4)};let r;
  try{r=await ask(m);}catch(e){Journal.add(Object.assign(o,{erreur:String(e.message||e)}),keep);throw e;}
  Object.assign(o,{ms:Date.now()-t,entendu:r.heard||"",langue:r.lang||null,ordre:r.c&&r.c.ok?r.c.id:null,ordreEcart:r.c?+r.c.gap.toFixed(2):null,compris:r.ok});
  if(r.j)Object.assign(o,{verdict:r.j.v,peuNet:!!r.j.weak,mesures:r.j.f,syllabes:r.j.syl.map((s,k)=>({ton:s.want,tonEntendu:s.best,faux:s.off,note:+s.score.toFixed(1),son:r.j.hs?r.j.hs[k].t:null}))});
  Journal.add(o,keep);return r;}
let ready=null;
async function send(){try{const f=ready||await Journal.file({version:F.audio[0].u,micro:Son.micName||"",reglageMicro:st.opt.mic||"iphone",correction:st.opt.strict,appareil:navigator.userAgent});ready=null;
  if(navigator.canShare&&navigator.canShare({files:[f]})){try{await navigator.share({files:[f]});}catch(e){if(e.name==="NotAllowedError"){ready=f;sheet(`<h1>C'est prêt</h1><button class="btn p" data-exp>Partager</button><button class="btn" id="ok1" style="margin-top:8px">Fermer</button>`);$("ok1").onclick=()=>{ready=null;$("sheet").hidden=true;};return;}}}
  else{const a=document.createElement("a");a.href=URL.createObjectURL(f);a.download=f.name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),6e4);}
  $("sheet").hidden=true;}catch(e){console.error(e);sheet(`<h1>Ça n'a pas marché</h1><p class="err">${esc(e.message||e)}</p><button class="btn p" id="ok1">Fermer</button>`);$("ok1").onclick=()=>$("sheet").hidden=true;}}
/* ---------- Mode voiture ---------- */
const LB={parle:"Écoute",ecoute:"À toi",pense:"…",bon:"Réussi",presque:"Presque",rate:"À revoir",tete:"Dans ta tête",pause:"Pause"};
let last={},t0=0,bud=0;
function carUI(o){Object.assign(last,o);const l=last,c=$("car"),f=$("cf");c.dataset.m=l.mode;$("cs").textContent=l.mode==="parle"&&l.tag?l.tag:LB[l.mode]||"";$("bp").textContent=l.mode==="pause"?"Reprendre":"Pause";$("bs").textContent=l.tag==="Dans ta tête"&&l.mode!=="pause"?"OK":"Passer";
  if(l.mode==="bilan"){const s=l.sum;$("cm").hidden=$("clv").hidden=$("cb").hidden=$("ch").hidden=true;$("csum").hidden=false;$("cs").textContent="";$("cq").textContent="Fermer";env.over=true;const p=a=>a[1]?pct(a[0]/a[1])+" %":"–";
    $("csum").innerHTML=`<h1>Bien joué</h1><div>Nouvelles phrases<b>${s.neu}</b></div><div>Retrouvées<b>${s.n?s.ok+" / "+s.n:"–"}</b></div><div>Tons<b>${p(s.tn)}</b></div><div>Réponses comprises<b>${p(s.cp)}</b></div><div>Prêt pour la Chine<b>${pct(s.ready)} %</b></div><button class="exp" data-exp>Envoyer à Claude</button>`;return;}
  if("fr"in o||"item"in o||"line"in o){f.textContent=l.fr||"";const n=(l.fr||"").length;f.className="fr"+(n>38?" l":n>20?" m":"");}
  if("item"in o||"res"in o||"line"in o){const i=l.item,y=$("cy");$("cl").textContent=!i&&l.line?l.line.join(" "):"";
    if(!i)y.innerHTML="";else{const R=l.res&&l.res.syl;y.className="sy"+(i.s.length>5?" n":"");y.innerHTML=i.s.map((s,k)=>{const r=R&&R[k],t=tone(i,k);const non=R&&l.res.v==="non",g=glyph(t,62,44,!r?"#C9D3EA":r.off?"#FF9F2E":non?"#8A93A8":"#1FD18B",5);
        const bad=R&&(l.res.hs?!l.res.hs[k].same:false)||(R&&l.res.bad===k&&l.res.v!=="oui")||(non&&(!l.res.hs||l.res.f.conf>-.4));return`<div class="${r?(bad?"x":"v"):""}">${g}${s[4]}</div>`;}).join("");}}
  if("heard"in o){const h=$("ch"),t=esc(o.heard),e=o.ears;h.dataset.s=o.hs;h.innerHTML={rien:"Rien entendu",bruit:"Trop de bruit",flou:"Pas compris",autre:"Entendu autre chose : "+t,faible:"Micro faible : "+t,bruit2:"Trop de bruit : "+t,net:"Pas assez net : "+(e||[]).map(x=>x.same?esc(x.t):`<b>${esc(x.t)}</b>`).join(" ")}[o.hs]||(e?"Entendu : "+e.map(x=>x.same?esc(x.t):`<b>${esc(x.t)}</b>`).join(" "):t?"Entendu : "+t:"");}
  if("live"in o||"melo"in o||"line0"in o||"item"in o)melody(l);
  $("cv").style.width="0";}
// La mélodie de la phrase, de grave à aigu : le modèle en gris, ta voix par-dessus
function path(a,n){let d="",on=false;a.forEach((v,i)=>{if(v===null){on=false;return;}d+=(on?"L":"M")+(i/(n-1)*392+4).toFixed(1)+" "+(65-v*6.6).toFixed(1);on=true;});return d;}
function trim(a){let i=0,j=a.length;while(i<j&&a[i]===null)i++;while(j>i&&a[j-1]===null)j--;return a.slice(i,j);}
function melody(l){const g=$("cg"),P=(d,c,w)=>d?`<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>`:"";let h="";
  if(l.item&&l.melo&&(l.mode==="bon"||l.mode==="presque"||l.mode==="rate"||l.mode==="pense"||l.res)){const r=l.melo.r;let i=0,j=r.length;while(i<j&&r[i]===null)i++;while(j>i&&r[j-1]===null)j--;h=P(path(r.slice(i,j),j-i),"#4A5370",9)+(u=>P(path(u,u.length),l.mode==="bon"?"#1FD18B":l.mode==="presque"||l.mode==="rate"?"#FF9F2E":"#7FA8FF",6))(trim(l.melo.u));}
  else if(l.item&&l.line0){const r=trim(l.line0);h=P(path(r,r.length),"#4A5370",9);if(l.live){const u=trim(l.live);h+=P(path(u,Math.max(r.length,u.length)),"#7FA8FF",6);}}
  else if(l.live){const u=trim(l.live);h=P(path(u,Math.max(70,u.length)),"#7FA8FF",6);}
  g.innerHTML=h;}
async function wake(){try{if(navigator.wakeLock&&!lock){lock=await navigator.wakeLock.request("screen");lock.onrelease=()=>{lock=null;};}}catch(e){}}
function closeCar(){$("car").hidden=true;Son.level(null);Son.micOff();if(lock){lock.release();lock=null;}env=null;last={};theme=theme&&D.themes.find(t=>t.id===theme.id);render();}
async function start(kind,arg){if(busy)return;busy=true;try{
  await Son.init();if((await missing()).length){busy=false;return prepare(()=>start(kind,arg));}
  // une scène pas encore apprise s'écoute seulement
  if(kind==="scene"&&!arg.scene.every(l=>l.o||(st.cards[l.id]&&st.cards[l.id].lv))){await voices();const m=arg;for(const l of m.scene){if(theme!==m)break;await Son.play(l.o?l.a:find(l.id).a[0]);await sleep(450);}busy=false;return;}
  sheet(`<h1>On se prépare</h1><div class="meter"><u id="mt"></u></div>`);
  Son.mic=st.opt.mic||"iphone";Son.last=null;try{await Son.micOn();}catch(e){sheet(`<h1>Micro bloqué</h1><p>Autorise le micro pour Chinois dans les réglages de l'iPhone, puis relance.</p><button class="btn p" id="ok1">Fermer</button>`);$("ok1").onclick=()=>$("sheet").hidden=true;busy=false;return;}
  await voices();await engine(p=>{const m=$("mt");if(m)m.style.width=p*100+"%";});
  $("sheet").hidden=true;Son.fxVol=st.opt.fx;const c=$("car");c.hidden=false;$("cm").hidden=$("clv").hidden=$("cb").hidden=$("ch").hidden=false;$("ch").textContent="";$("csum").hidden=true;$("cq").textContent="Terminer";last={};wake();
  t0=Date.now();bud=(kind==="court"?10:kind==="theme"?20:kind==="plein"?st.opt.min:0)*6e4;const tick=setInterval(()=>{if(!env||env.over)return clearInterval(tick);const e=Date.now()-t0;$("cp").style.width=bud?Math.min(100,e/bud*100)+"%":"0";$("ct").textContent=bud?Math.max(0,Math.ceil((bud-e)/6e4))+" min":"";},1000);
  Son.level(v=>{$("cv").style.width=v*100+"%";});
  Journal.trim();env={D,st,Son,ask:askLog,ui:carUI,save};carUI({mode:"parle",fr:"",item:null,line:null,tag:""});busy=false;const me=env;
  try{await S.run(env,kind,arg);}catch(e){console.error(e);if(env===me){env.over=true;carUI({mode:"pause",fr:"Un souci, relance la séance",item:null});$("cb").hidden=true;$("cq").textContent="Fermer";}}
  Son.micOff();
  }catch(e){console.error(e);busy=false;sheet(`<h1>Ça n'a pas marché</h1><p class="err">${esc(e.message||e)}</p><button class="btn p" id="ok1">Fermer</button>`);$("ok1").onclick=()=>$("sheet").hidden=true;}}
document.addEventListener("visibilitychange",()=>{if(document.hidden){if(env&&!env.over)env.tap("pause");}else if(env&&!env.over){wake();Son.init().then(()=>Son.micOn()).catch(()=>{});}});
function sheet(h){$("sheetin").innerHTML=h;$("sheet").hidden=false;}
async function prepare(then){const m=await missing(),n=m.reduce((a,f)=>a+f.n,0);if(!n)return then&&then();
  if(/iPhone|iPad/.test(navigator.userAgent)&&!navigator.standalone&&!prepare.go){sheet(`<h1>D'abord, sur ton écran d'accueil</h1><p>Touche Partager en bas de Safari, puis « Sur l'écran d'accueil ». Ouvre ensuite Chinois depuis son icône.</p><button class="btn" id="any">Continuer dans Safari</button>`);$("any").onclick=()=>{prepare.go=true;prepare(then);};return;}
  sheet(`<h1>Tout mettre dans ton iPhone</h1><p>${mb(n)} Mo, une seule fois. Prends le wifi. Après, ça marche sans réseau.</p><button class="btn p" id="dl">Télécharger</button><button class="btn" id="no" style="margin-top:8px">Plus tard</button>`);
  $("no").onclick=()=>$("sheet").hidden=true;$("dl").onclick=async()=>{let wl=null;try{wl=await navigator.wakeLock.request("screen");}catch(e){}
    sheet(`<h1 id="dp">0 %</h1><div class="meter"><u id="mt"></u></div><p>Garde l'appli ouverte.</p>`);
    try{await download(await missing(),p=>{$("mt").style.width=p*100+"%";$("dp").textContent=pct(p)+" %";});$("sheet").hidden=true;if(wl)wl.release();render();if(then)then();}
    catch(e){sheet(`<h1>Coupé en route</h1><p>Ce qui est déjà téléchargé est gardé.</p><button class="btn p" id="dl2">Reprendre</button>`);$("dl2").onclick=()=>prepare(then);}};}
(async()=>{load();if("serviceWorker"in navigator)navigator.serviceWorker.register("sw.js").catch(()=>{});
  D=await(await fetch("data.json")).json();F=D.files;Son.fxVol=st.opt.fx;render();if((await missing()).length)prepare();window._app={D,st,S,ask,engine};})();
})();
