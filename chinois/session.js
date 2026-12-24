// La séance : ce qui se passe à l'oreille
(function(G){
"use strict";
const DAY=864e5,today=()=>{const d=new Date();d.setHours(12,0,0,0);return Math.round(d/DAY);};
const INT=[0,1,3,7,16,35,60],METH=["rappel","morceaux","contraste","situation","boucle"];
const DEPART=Math.round(new Date(2027,9,25,12)/DAY);
class Stop extends Error{}
const S={today,INT,METH,Stop};
const rnd=a=>a[Math.random()*a.length|0],mix=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]];}return a;};
S.blank=()=>({v:1,cards:{},days:{},meth:{},num:{lv:1,ok:0,n:0},scenes:{},tone:{1:[0,0],2:[0,0],3:[0,0],4:[0,0]},gap:[],pace:12,opt:{fx:1,strict:1,min:60},done:0});
S.card=(st,id)=>st.cards[id]||(st.cards[id]={lv:0,due:0,lap:0,m:"rappel",tried:[],h:[],c:[0,0]});
// Une phrase est « sue » à mesure qu'elle tient dans le temps
S.know=c=>!c||!c.lv?0:Math.min(1,[0,.35,.55,.75,.9,1,1][c.lv]*((c.c[1]?.7+.3*c.c[0]/c.c[1]:.85)));
S.themeReady=(st,t)=>t.items.reduce((a,i)=>a+S.know(st.cards[i.id]),0)/t.items.length;
S.ready=(st,D)=>{const a=D.themes.flatMap(t=>t.items);return a.reduce((s,i)=>s+S.know(st.cards[i.id]),0)/a.length;};
S.due=(st,D)=>D.themes.flatMap(t=>t.items).filter(i=>{const c=st.cards[i.id];return c&&c.lv&&c.due<=today();}).sort((a,b)=>st.cards[a.id].lv-st.cards[b.id].lv||st.cards[a.id].due-st.cards[b.id].due);
S.order=(st,D)=>{const p=st.opt.theme,t=D.themes.slice();if(p)t.sort((a,b)=>(b.id===p)-(a.id===p));return t;};
S.fresh=(st,D)=>S.order(st,D).flatMap(t=>t.items).filter(i=>!(st.cards[i.id]&&st.cards[i.id].lv));
S.weak=(st,D)=>D.themes.flatMap(t=>t.items).filter(i=>{const c=st.cards[i.id];return c&&c.lv&&(c.lap>=2||c.lv===1&&c.lap);}).sort((a,b)=>st.cards[b.id].lap-st.cards[a.id].lap);
S.day=st=>st.days[today()]||(st.days[today()]={s:0,n:0,ok:0,t:0,tn:[0,0],cp:[0,0]});

const wanted=S.wanted=(i,k)=>{const p=i.s[k][0];for(let t=1;t<5;t++)if(["āēīōūǖ","áéíóúǘ","ǎěǐǒǔǚ","àèìòùǜ"][t-1].split("").some(c=>p.includes(c)))return t;return 0;};
/* env : {D,st,Son,ask(worker),ui(state),save(),say(clip)} */
S.run=async function(env,kind,arg){
  const{D,st,Son,ask,ui,save}=env,U=D.ui,day=S.day(st),t0=Date.now(),budget=(kind==="court"?10:kind==="theme"?20:st.opt.min)*60000;
  const spent=()=>Date.now()-t0-idle,left=()=>budget-spent();let idle=0,combo=0,slow=false,slowN=0,silent=0,mark=Date.now();
  const sum={neu:0,ok:0,n:0,tn:[0,0],cp:[0,0]},seen=[],by=id=>D.themes.flatMap(t=>t.items).find(i=>i.id===id);
  let live=true;env.quit=()=>{live=false;Son.stop();Son.cancelListen();};let hurry=null;env.tap=k=>{hurry=k;Son.stop();Son.cancelListen();};
  const alive=()=>{if(!live)throw new Stop();},nap=async ms=>{const e=Date.now()+ms;while(Date.now()<e&&!hurry){alive();await sleep(Math.min(120,e-Date.now()));}};
  const say=async(...k)=>{for(const c of k){alive();if(hurry)return;await Son.play(typeof c==="string"?U[c]:c);if(!hurry)await sleep(110);}alive();};
  const fx=async(k,n)=>{alive();await Son.fx(k,n);};
  const count=async()=>{const n=Date.now();day.t+=Math.min(6e4,n-mark);mark=n;save();};
  async function paused(quiet){const p0=Date.now();hurry=null;ui({mode:"pause"});if(!quiet){await fx("pause");await say("pause");}
    for(;;){alive();if(hurry){hurry=null;break;}const x=await Son.listen({wait:20000,max:3500,part:hear("fr")});alive();if(hurry)continue;if(!x||x==="stop")continue;const r=await ask({t:"cmd",pcm:x});heard(r);
      if(r.c&&r.c.ok&&["reprends","suivant","repete"].includes(r.c.id))break;if(r.c&&r.c.ok&&r.c.id==="stop"){await quit();}}
    idle+=Date.now()-p0;mark=Date.now();await fx("reprise");}
  async function quit(){await say("stopq");throw new Stop();}
  // Montre au fur et à mesure ce que l'appli comprend
  let ear=0;const hear=lang=>{const n=++ear;ui({heard:"",ears:null,hs:"live",live:null});return async z=>{const h=await ask({t:"part",pcm:z,lang});if(n!==ear||!h)return;if(h.line)ui({live:h.line});else ui({heard:h,hs:"live"});};};
  const heard=r=>{ear++;ui({heard:r.heard||"",ears:r.hs||null,hs:r.weak?"net":r.heard?(!r.hs&&r.lang==="zh"?"autre":Son.loud<Son.noise*3.5?"bruit2":Son.loud<.0012?"faible":"fin"):"flou"});},mute=()=>{ear++;ui({heard:"",hs:Son.noise>.006?"bruit":"rien"});};
  // Pose une question et attend : gère toutes les commandes. prompt(rejoue) ; judge(pcm)->résultat du moteur
  async function turn(o){if(slow&&--slowN<0)slow=false;let miss=0,unclear=0,first=true;
    for(;;){alive();
      if(!hurry)await o.prompt(!first);first=false;alive();
      let r=null,x=null;
      if(!hurry){await fx("parle");ui({mode:"ecoute"});x=await Son.listen({wait:o.wait||8000,max:o.max||7000,hang:o.hang||750,part:hear(o.lang||"fr")});alive();}
      let cmd=null;
      if(hurry){cmd=hurry;hurry=null;}
      else if(!x||x==="stop"){mute();silent++;miss++;ui({mode:"parle"});if(silent>=5){silent=0;await say("silent");await paused(true);miss=0;continue;}if(miss>=2)return{give:true,mute:true};continue;}
      else{silent=0;Son.fx("recu");ui({mode:"pense"});r=await o.judge(x);alive();heard(r);ui({mode:"parle"});if(r.c&&r.c.ok)cmd=r.c.id;}
      if(cmd){
        if(cmd==="repete")continue;
        if(cmd==="moi"){if(Son.last){await say("you");await Son.playLast();await sleep(250);if(o.model){await say("lady",o.model);}}continue;}
        if(cmd==="lent"){slow=true;slowN=4;await say("slower");continue;}
        if(cmd==="vite"){slow=false;await say("faster");continue;}
        if(cmd==="pause"){await paused();continue;}
        if(cmd==="stop")await quit();
        if(cmd==="suivant"){await say("skipped");return{skip:true};}
        if(cmd==="reponse")return{give:true};
        if(cmd==="facile"){await say("easy");return{easy:true};}
        if(cmd==="dur"){await say("hard");return{hard:true,give:true};}
        if(cmd==="sens"){if(o.sens)await say("means",o.sens);continue;}
        if(cmd==="menu"){await say("cmds");continue;}
        if(cmd==="reste"){await say("left",D.fn[Math.max(1,Math.min(100,Math.round(left()/60000)))],"minutes");continue;}
        if(cmd==="reprends")continue;
        if(o.cmd&&o.cmd[cmd])return o.cmd[cmd];
        continue;}
      const v=o.read(r);if(v==="flou"){if(++unclear<2){await say("nothear");continue;}return{give:true,mute:true};}
      return{v,r};}}
  const refs=new Set();async function ref(i){const k=i.id;if(!refs.has(k)){refs.add(k);await ask({t:"ref",key:k,pcm:await Promise.all([...new Set(i.a)].map(a=>Son.pcm(a))),syl:i.s});}return k;}
  const show=(i,o)=>ui(Object.assign({mode:"parle",fr:i.fr,item:null,res:null,tag:""},o));
  const model=(i,s)=>say(i.a[(s||slow)?1:0]);
  async function speak(i,o){o=o||{};const key=await ref(i);
    const line=await ask({t:"ref",key,pcm:null}).catch(()=>null);ui({line0:line,melo:null});
    return turn({lang:"zh",model:i.a[0],sens:i.f,wait:o.wait||9000,hang:i.s.length>4?1000:800,prompt:o.prompt,judge:async x=>{const k=x.slice(0),r=await ask({t:"say",pcm:x,syl:i.s,ref:key,level:st.opt.strict});if(!(r.c&&r.c.ok))Son.last=k;if(r.j)ui({melo:r.j.line});return r;},
      read:r=>{const j=r.j;if(!j)return"flou";if(j.v==="non")return o.recall||j.f.d<.42?"non":"flou";return j.v==="syll"?"syll":j.syl.some(s=>s.off)?"tons":"oui";}});}
  function tones(i,r){if(!r||!r.j)return;r.j.syl.forEach((s,k)=>{if(!s.want)return;const w=wanted(i,k),t=st.tone[w];t[1]++;sum.tn[1]++;day.tn[1]++;if(!s.off){t[0]++;sum.tn[0]++;day.tn[0]++;}if(t[1]>200){t[0]/=2;t[1]/=2;}});}
  async function good(i,r,talk){combo++;const all=r&&r.j&&r.j.syl.every(s=>!s.off)&&r.j.f.d<.2;ui({mode:"bon",item:i,res:r&&r.j});await fx(all?"parfait":"ok",combo);if(talk)await say(rnd(["good1","good2","good3","good4","good5"]));}
  async function toneHelp(i,r){let b=-1;r.j.syl.forEach((s,k)=>{if(s.off&&(b<0||s.score>r.j.syl[b].score))b=k;});if(b<0)return;ui({mode:"presque",item:i,res:r.j,focus:b});await say("syl"+Math.min(8,b+1),"tone"+(wanted(i,b)||4));}
  async function sylHelp(i,r){const b=r.j.bad;ui({mode:"presque",item:i,res:r.j,focus:b});await fx("presque");await say("syl"+Math.min(8,b+1),"badsyl");}
  // Répéter après le modèle : deux essais, sans jamais bloquer
  async function repeat(i,first){
    for(let n=0;n<3;n++){const q=await speak(i,{prompt:async again=>{show(i,{item:i,tag:"Répète"});await model(i,n>0||again&&slow);if(first&&!n&&!again)await say("youtry");}});
      if(q.skip||q.easy||q.hard)return q;if(q.give)return q;tones(i,q.r);
      if(q.v==="oui"){await good(i,q.r,first&&!n);return q;}
      if(q.v==="syll"){combo=0;await sylHelp(i,q.r);continue;}
      if(q.v==="tons"){await fx("presque");if(n<2){await toneHelp(i,q.r);await say("listen");continue;}return q;}
      combo=0;ui({mode:"presque",item:i,res:q.r.j});await fx("presque");if(n<2)await say(q.r.j.weak&&!(q.r.lang==="fr")?"weak":"retry");}
    return{v:"non"};}
  async function pieces(i,auto){if(!i.c)return;await say("pieces");for(const[a,b,g,zc,fc]of i.c){const sub={id:i.id+":"+a,fr:g,s:i.s.slice(a,b),f:fc,a:[zc,zc,zc]};
      const q=await speak(sub,{wait:6000,prompt:async()=>{show(sub,{item:sub,tag:"Morceau"});await say(fc,zc);}});if(q.skip)return q;if(q.v==="oui"||q.v==="tons"){combo++;ui({mode:"bon",item:sub,res:q.r.j});await fx("ok",combo);}else if(q.v){combo=0;ui({mode:"presque",item:sub,res:q.r.j});await fx("presque");await say(zc);const z=await speak(sub,{wait:6000,prompt:async()=>{}});if(z.skip)return z;const y=z.v==="oui"||z.v==="tons";ui({mode:y?"bon":"presque",item:sub,res:z.r&&z.r.j});await fx(y?"ok":"presque",0);}}
    await say("together");}
const OK=["ok","okay","ok c'est bon","c'est ok","ok suivant","c'est bon","c'est rentré","ça y est","je l'ai","je la connais","j'ai retenu"].map(x=>["ok",x]);
  // En boucle : la voix redit la phrase, tu la répètes dans ta tête, et tu dis « OK » quand elle est rentrée
  let told=0;async function inHead(i,times,short){times=times||8;const key=await ref(i);show(i,{item:i,tag:"Dans ta tête"});await say(told++<4&&!short?"loopin":"loopshort");
    for(let n=0;n<times;n++){alive();ui({mode:"parle",tag:"Dans ta tête"});if(!hurry)await say(i.a[slow||n===1?1:0]);
      let c=hurry;hurry=null;
      if(!c){ui({mode:"tete"});const x=await Son.listen({wait:(await Son.dur(i.a[0]))*1500+1300,max:3000,hang:450});alive();c=hurry;hurry=null;
        if(!c&&x&&x!=="stop"){const r=await ask({t:"boucle",pcm:x,extra:OK,syl:i.s,ref:key,level:0});if(r.c&&r.c.ok)c=r.c.id;}}
      if(!c)continue;
      if(c==="ok"||c==="suivant"||c==="reprends"||c==="facile"){silent=0;await Son.fx("recu");return true;}
      if(c==="pause"){await paused();n--;continue;}
      if(c==="stop")await quit();
      if(c==="lent"||c==="dur"){slow=true;slowN=4;}
      if(c==="vite")slow=false;
      if(c==="sens")await say("means",i.f);
      if(c==="lent"||c==="repete"||c==="sens"||c==="dur")n=Math.max(-1,n-2);}
    return false;}
  // Rappel actif : du français vers le chinois, sans modèle
  async function recall(i,o){o=o||{};const c=S.card(st,i.id);
    if(o.via==="contraste"){const oth=rnd(D.themes.find(t=>t.items.includes(i)).items.filter(k=>k!==i&&Math.abs(k.s.length-i.s.length)<4))||rnd(D.themes[0].items.filter(k=>k!==i)),fst=Math.random()<.5,A=fst?i:oth,B=fst?oth:i;
      const q=await turn({sens:i.f,prompt:async()=>{show(i,{tag:"Laquelle ?"});await say("which",i.f,"first",A.a[0],"second",B.a[0]);},
        judge:x=>ask({t:"cmd",pcm:x,extra:[["un","la première"],["un","première"],["un","la un"],["un","numéro un"],["deux","la deuxième"],["deux","deuxième"],["deux","la seconde"],["deux","la deux"],["deux","numéro deux"]]}),read:()=>"flou",cmd:{un:{v:1},deux:{v:2}}});
      if(q.v){const r=q.v===(fst?1:2);ui({mode:r?"bon":"presque",item:i});if(r){combo++;await fx("ok",combo);}else{combo=0;await fx("rate");}await say(i.a[0]);}}
    const q=await speak(i,{recall:true,wait:o.via==="boucle"?11000:9000,prompt:async()=>{show(i,{tag:o.via==="situation"?"En situation":"Comment tu dis"});
      if(o.via==="situation"){const t=D.themes.find(t=>t.items.includes(i));await say(t.if,"situation",i.f);}else await say("howsay",i.f);}});
    if(q.skip)return q;if(q.easy){grade(i,true,true);return q;}
    sum.n++;day.n++;
    if(q.v==="oui"||q.v==="tons"){sum.ok++;day.ok++;tones(i,q.r);if(q.v==="oui"){await good(i,q.r,false);await say(i.a[0]);}else{ui({mode:"presque",item:i,res:q.r.j});await fx("presque");await toneHelp(i,q.r);await say(i.a[0]);}return{ok:true,q};}
    if(q.v==="syll"){combo=0;await sylHelp(i,q.r);const z=await repeat(i),y=z.v==="oui"||z.v==="tons";return{ok:y,q};}
    combo=0;ui({mode:"rate",item:i,res:q.r&&q.r.j});if(!q.give)await fx("rate");
    await say("answeris");const z=await repeat(i);if(z.skip)return z;if(!o.learn)await inHead(i,5,true);
    return{ok:false,hard:q.hard};}
  function grade(i,ok,easy){const c=S.card(st,i.id),T=today();
    if((c.g===T||c.new===T)&&!easy){if(!ok)c.due=T+1;return;}
    if(c.lv){const m=st.meth[c.m]||(st.meth[c.m]=[0,0]);m[1]++;if(ok)m[0]++;}
    if(ok){c.lv=Math.min(6,c.lv+(easy?2:1));if(c.lap)c.lap-=.5;}else{c.lap++;c.lv=Math.max(1,c.lv-2);
      if(c.lap>=2)c.sw=true;}
    let n=INT[c.lv];const rest=DEPART-T;if(rest>0)n=Math.min(n,Math.max(2,Math.ceil(rest/2)));
    c.due=T+(ok?n:1);c.g=T;c.h.push(ok?1:0);if(c.h.length>12)c.h.shift();save();}
  // Change de méthode sur une phrase qui résiste, en prenant celle qui te réussit le mieux
  async function change(i){const c=S.card(st,i.id);if(!c.sw)return false;c.sw=false;c.tried=c.tried.concat(c.m);let o=METH.filter(m=>!c.tried.includes(m)&&(m!=="morceaux"||i.c));if(!o.length){c.tried=[c.m];o=METH.filter(m=>m!==c.m&&(m!=="morceaux"||i.c));}
    const sc=m=>{const x=st.meth[m]||[0,0];return(x[0]+1.2)/(x[1]+2)+Math.random()*.08;};c.m=o.sort((a,b)=>sc(b)-sc(a))[0];save();await say("switch");return true;}
  async function review(i){const c=S.card(st,i.id);if(await change(i)){if(c.m==="morceaux")await pieces(i);if(c.m==="boucle")await inHead(i,6);}
    const r=await recall(i,{via:c.m});if(r.skip)return r;if(!r.easy)grade(i,r.ok);if(r.hard)c.sw=true;return r;}
  // Nouvelle phrase : l'entendre, la dire, la répéter dans sa tête, puis la retrouver seul avant de passer à la suite
  async function teach(i,n){const c=S.card(st,i.id);show(i,{item:i,tag:"Nouveau"});await fx("recu");await say("means",i.f);await model(i);await nap(500);await model(i,true);await nap(500);await model(i);
    const q=await repeat(i,n<2);if(q.skip)return q;if(q.easy){c.lv=3;c.due=today()+7;save();return q;}
    if(i.c&&i.s.length>3){const p=await pieces(i);if(p&&p.skip)return p;}
    const z=await repeat(i);if(z.skip)return z;
    let ok=false;for(let k=0;k<3&&!ok;k++){await inHead(i,k?5:8,k>0);await say("check");const r=await recall(i,{learn:true});if(r.skip)break;ok=!!r.ok||!!r.easy;if(!ok&&k<2)await say("noyet");}
    c.lv=Math.max(1,c.lv);c.due=today()+1;c.new=today();seen.push(i);sum.neu++;st.done++;day.s++;save();
    return{ok};}
  // Comprendre la réponse qu'on te fait
  const pool=mix(D.themes.flatMap(t=>t.items).filter(i=>i.r)),SMALL=["oui","non"];
  async function reply(i,o){if(!i.r)return;const R=i.r,c=S.card(st,i.id),oth=[];for(const k of mix(pool)){if(oth.length>8)break;const w=k.r.k[0];if(k!==i&&!R.k.some(a=>a===w||w.includes(a)||a.includes(w)))oth.push(w);}
    const q=await turn({sens:R.f,wait:9000,prompt:async again=>{show(i,{fr:"« "+i.fr+" »",tag:"On te répond"});if(!again){await say(i.a[0]);await sleep(250);}await say(slow||again?R.as:R.a);if(!again&&!(o&&o.quiet))await say("whatmean");},
      judge:x=>ask({t:"mean",pcm:x,accept:R.k,others:oth.concat(R.k.some(a=>SMALL.includes(a))?SMALL.filter(a=>!R.k.includes(a)):[])}),read:r=>r.ok?"oui":r.sure||!r.heard?"non":"non"});
    if(q.skip)return q;const ok=q.v==="oui";c.c[1]++;sum.cp[1]++;day.cp[1]++;if(ok){c.c[0]++;sum.cp[0]++;day.cp[0]++;combo++;}else combo=0;if(c.c[1]>8){c.c[0]/=2;c.c[1]/=2;}
    ui({mode:ok?"bon":"rate",tag:"On te répond",fr:R.fr,line:R.s});await fx(ok?"ok":"presque",combo);await say(R.f);if(!ok)await say(R.as);save();return{ok};}
  const lastN=[];async function numbers(n){await fx("partie");await say("nums");for(let k=0;k<n;k++){const L=st.num.lv,top=[10,20,32,42,D.nums.length][Math.min(4,L-1)],N=rnd(D.nums.slice(0,top).filter(x=>!lastN.includes(x)));lastN.push(N);if(lastN.length>5)lastN.shift();
      const oth=mix(D.nums.slice(0,Math.max(10,top)).filter(x=>x!==N)).slice(0,9).map(x=>x.fr),acc=[N.fr,N.fr+" yuans","c'est "+N.fr];
      const q=await turn({wait:7000,prompt:async()=>{ui({mode:"parle",fr:"Combien ?",tag:"Chiffres",item:null,line:null});await Son.play(L>2&&!slow?N.p:N.a,slow?.85:1);},judge:x=>ask({t:"mean",pcm:x,accept:acc,others:oth,exact:true}),read:r=>r.ok?"oui":r.num&&r.sure?"non":"flou"});
      if(q.skip)return;if(q.mute){ui({fr:String(N.n),line:N.s});await say(N.f);continue;}const ok=q.v==="oui";st.num.n++;if(ok){st.num.ok++;combo++;st.num.run=(st.num.run||0)+1;}else{combo=0;st.num.run=Math.min(0,(st.num.run||0)-1);}
      ui({mode:ok?"bon":"rate",fr:String(N.n),tag:"Chiffres",line:N.s});await fx(ok?"ok":"presque",combo);if(!ok){await say(N.f,N.a);}await sleep(250);
      if(st.num.run>=6&&st.num.lv<5){st.num.lv++;st.num.run=0;await fx("debloque");}else if(st.num.run<=-3&&st.num.lv>1){st.num.lv--;st.num.run=0;}save();}}
  async function scene(t){await fx("partie");await say("scene",t.if);let ok=0,n=0;const miss=[];
    for(const l of t.scene){if(l.o){ui({mode:"parle",fr:l.fr,tag:"Scène",line:l.s,item:null});
        await Son.play(l.a);await nap(500);continue;}
      const i=by(l.id);n++;let helped=false;const q=await speak(i,{recall:true,wait:10000,prompt:async again=>{ui({mode:"parle",fr:again?i.fr:"À toi",tag:"Scène",item:null,line:null});if(again){helped=true;await say("youcansay",i.f);}else await say(i.f);}});
      if(q.skip)continue;if(q.v==="oui"||q.v==="tons"){ok+=helped?.5:1;combo++;tones(i,q.r);ui({mode:"bon",item:i,res:q.r.j,fr:i.fr});await fx("ok",combo);}
      else{combo=0;miss.push(i);ui({mode:"rate",item:i,fr:i.fr});await fx("presque");await say(i.a[1]);await nap(1500);}}
    const p=ok/n,old=st.scenes[t.id]||0;st.scenes[t.id]=Math.max(old,p);miss.forEach(i=>{const c=S.card(st,i.id);if(c.lv)c.due=today()+1;});
    await say("sceneend");if(p>=.8){await fx("debloque");await say("scenewin");}save();return p;}
  const ready=()=>D.themes.filter(t=>t.scene.every(l=>l.o||(st.cards[l.id]&&st.cards[l.id].lv)));
  S._t={recall,teach,reply,numbers,scene,repeat};

  let ended=false;
  try{
    await fx("reprise");
    if(kind==="phrase"){const i=arg;const c=S.card(st,i.id);if(!c.lv)await teach(i,0);else await repeat(i,true);const r=await recall(i,{});if(!r.skip)grade(i,r.ok);if(i.r)await reply(i);ended=true;}
    else if(kind==="scene"){await scene(arg);ended=true;}
    else if(kind==="chiffres"){await numbers(20);ended=true;}
    else{
      await say(kind==="court"?"helloshort":"hello");if(st.done<3&&kind!=="court")await say("cmds");
      /* 1. révision */
      let due=S.due(st,D);if(kind==="theme")due=due.filter(i=>arg.items.includes(i));
      const capR=kind==="court"?budget*.85:budget*.35;let rec=[0,0];
      if(due.length){await fx("partie");await say("review");const back=[];
        for(let k=0;(due.length||back.length)&&spent()<capR&&left()>30000;k++){const i=back.length&&(back[0][1]<=k||!due.length)?back.shift()[0]:due.shift(),r0=S.card(st,i.id).g===today();const r=await review(i);await count();
          if(r.skip)continue;if(!r0){rec[1]++;if(r.ok||r.easy)rec[0]++;if(r.ok&&i.r&&Math.random()<.6)await reply(i,{quiet:k>3});}
          if(!r.ok&&!r.easy)back.push([i,k+3]);}
        if(rec[1]>=4){const p=rec[0]/rec[1];st.pace=Math.max(4,Math.min(22,st.pace+(p>=.85?1:p<.65?-2:0)));}}
      else if(kind==="court")await say("nothing");
      /* 2. nouveau, entrelacé avec des rappels qui s'espacent */
      const fresh=()=>(kind==="theme"?arg.items.filter(i=>!(st.cards[i.id]&&st.cards[i.id].lv)):S.fresh(st,D)).filter(i=>!skipped.has(i.id)),skipped=new Set();
      let quota=kind==="court"?(due.length||rec[1]?0:3):Math.ceil(st.pace*budget/36e5*(st.done<20?1.25:1))+(kind==="theme"?4:0),q=[],k=0,nn=0,numd=kind==="court"||kind==="theme",good=0,tot=0;
      if(quota&&fresh().length){await fx("partie");await say("new");}
      const tail=kind==="court"?20000:Math.min(budget*.12,6*60000);let played=new Set();
      while(left()>tail){k++;await count();
        q.sort((a,b)=>a.at-b.at);const f=fresh()[0],frail=q.filter(e=>e.k!=="r"&&e.n<2).length;
        if(q.length&&(q[0].at<=k||!f||nn>=quota||frail>=3)){const e=q.shift();if(e.k==="r"){await reply(e.i);continue;}
          const r=await recall(e.i,{});if(r.skip)continue;tot++;if(r.ok)good++;const c=S.card(st,e.i.id);
          if(r.ok){e.n++;if(e.n===1&&e.i.r)q.push({i:e.i,k:"r",at:k+2});if(e.n<4)q.push({i:e.i,at:k+[0,3,6,12][e.n],n:e.n});}else{q.push({i:e.i,at:k+2,n:Math.max(0,e.n-1),bad:(e.bad||0)+1});if((e.bad||0)===1&&e.i.c)await pieces(e.i);}
          continue;}
        if(f&&nn<quota&&frail<3){const r=await teach(f,nn);if(r.skip||r.easy){skipped.add(f.id);continue;}nn++;q.push({i:f,at:k+(r.ok?2:1),n:r.ok?1:0});continue;}
        if(!numd&&spent()>budget*.45){numd=true;await numbers(10);continue;}
        const sc=ready().filter(t=>!played.has(t.id)&&(kind!=="theme"||t===arg)).sort((a,b)=>(st.scenes[a.id]||0)-(st.scenes[b.id]||0))[0];
        if(sc&&spent()>budget*.3){played.add(sc.id);await scene(sc);continue;}
        if(kind==="court")break;
        if(f&&nn>=quota&&tot>=6&&good/tot>.8&&nn<Math.max(12,st.pace*1.6)){quota+=3;continue;}
        const kn=D.themes.flatMap(t=>t.items).filter(i=>st.cards[i.id]&&st.cards[i.id].lv);if(!kn.length)break;
        const w=S.weak(st,D),x=Math.random();
        if(x<.45){const i=rnd(kn.filter(i=>i.r));if(i){await reply(i);continue;}}
        if(x<.6){await numbers(5);continue;}
        const i=rnd(w.length&&x<.85?w:kn);await recall(i,{via:rnd(["rappel","situation","contraste"])});}
      if(kind==="theme"&&!played.size&&arg.scene.every(l=>l.o||S.know(st.cards[l.id])))await scene(arg);
      /* 3. dernier passage sur les nouvelles */
      if(seen.length&&kind!=="court"){await fx("partie");await say("endreview");for(const i of mix(seen)){if(left()<-120000)break;await recall(i,{});await count();}}
      ended=true;}
  }catch(e){if(!(e instanceof Stop))throw e;}
  return await finish();
  async function finish(){day.t+=Math.max(0,Math.min(6e4,Date.now()-mark));save();const out=Object.assign({min:Math.round(spent()/60000),ready:S.ready(st,D)},sum);
    ui({mode:"bilan",sum:out});
    if(live||ended){live=true;hurry=null;const pc=(a,b)=>D.fn[Math.round(100*a/b)];try{await fx("fin");
      if(sum.n+sum.neu+sum.cp[1]>2){await say("bilan");if(sum.neu)await say("bnew",D.fn[Math.min(100,sum.neu)]);if(sum.n)await say("bok",D.fn[Math.min(100,sum.ok)],"bon",D.fn[Math.min(100,sum.n)]);
        if(sum.tn[1]>5)await say("btone",pc(sum.tn[0],sum.tn[1]),"percent");if(sum.cp[1]>2)await say("bcomp",pc(sum.cp[0],sum.cp[1]),"percent");await say("ready",D.fn[Math.round(100*S.ready(st,D))],"percent");}
      await say("bbye");}catch(e){}}
    return out;}
};
G.Seance=S;
})(self);
