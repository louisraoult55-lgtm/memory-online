// Tout ce qui s'entend : voix, effets, micro
(function(G){
"use strict";
let ctx=null,master,fx,rev,voice,stream=null,node=null,clips=null,pack=null,cur=null,onLevel=()=>{};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const A={get ctx(){return ctx;},vol:1,fxVol:1};
A.init=function(){
  if(ctx)return ctx.state==="running"?Promise.resolve():ctx.resume();
  try{if(navigator.audioSession)navigator.audioSession.type="playback";}catch(e){}
  ctx=new(G.AudioContext||G.webkitAudioContext)({latencyHint:"interactive"});
  const c=ctx.createDynamicsCompressor();c.threshold.value=-14;c.ratio.value=3;c.attack.value=.004;c.release.value=.2;
  master=ctx.createGain();master.gain.value=1.25;master.connect(c);c.connect(ctx.destination);
  voice=ctx.createGain();voice.connect(master);
  fx=ctx.createGain();fx.gain.value=.5;fx.connect(master);
  const n=ctx.sampleRate*1.8|0,b=ctx.createBuffer(2,n,ctx.sampleRate);for(let k=0;k<2;k++){const d=b.getChannelData(k);for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/n,3.2);}
  rev=ctx.createConvolver();rev.buffer=b;const rg=ctx.createGain();rg.gain.value=.22;rev.connect(rg);rg.connect(fx);
  return ctx.resume();
};
/* ---------- Effets : lames de bois, cordes pincées et gong, gamme pentatonique ---------- */
const PENTA=[0,2,4,7,9,12,14,16,19,21,24,26,28],hz=s=>293.66*Math.pow(2,s/12);
function tone(t,f,dur,g,type,wet){const o=ctx.createOscillator(),v=ctx.createGain();o.type=type||"sine";o.frequency.value=f;v.gain.setValueAtTime(0,t);v.gain.linearRampToValueAtTime(g,t+.004);v.gain.exponentialRampToValueAtTime(.0001,t+dur);o.connect(v);v.connect(fx);if(wet){const w=ctx.createGain();w.gain.value=wet;v.connect(w);w.connect(rev);}o.start(t);o.stop(t+dur+.05);}
function wood(t,s,g){const f=hz(s);tone(t,f,.5,g,"sine",.5);tone(t,f*3.93,.12,g*.3,"sine",.2);tone(t,f*9.2,.04,g*.1,"sine");}
function pluck(t,s,g){const f=hz(s);tone(t,f,1.3,g*.7,"triangle",.7);tone(t,f*2,.8,g*.28,"sine",.5);tone(t,f*3,.4,g*.12,"sine",.3);}
function gong(t,g){[1,1.48,2.09,2.77,3.52,4.9].forEach((r,i)=>tone(t+i*.006,98*r,3.4-i*.4,g/(1+i*.7),"sine",.8));}
const FX={
  parle:t=>{wood(t,PENTA[3],.4);wood(t+.09,PENTA[5],.5);return .16;},
  recu:t=>{tone(t,hz(24),.05,.16,"sine");return .03;},
  ok:(t,n)=>{const b=Math.min(n||0,6);[0,2,3].forEach((k,i)=>pluck(t+i*.085,PENTA[b+k],.5));if(n>=3)tone(t+.27,hz(PENTA[Math.min(12,b+6)]+12),.9,.14,"sine",.9);return .42;},
  parfait:(t,n)=>{const b=Math.min(n||0,5);[0,1,3,5,7].forEach((k,i)=>pluck(t+i*.07,PENTA[Math.min(12,b+k)],.5));[24,28,31].forEach((s,i)=>tone(t+.34+i*.05,hz(s),1.1,.09,"sine",1));return .6;},
  presque:t=>{wood(t,PENTA[2],.5);wood(t+.15,PENTA[2],.35);return .32;},
  rate:t=>{wood(t,-5,.6);wood(t+.14,-8,.45);return .32;},
  pause:t=>{pluck(t,12,.45);pluck(t+.13,7,.45);pluck(t+.26,0,.45);return .5;},
  reprise:t=>{pluck(t,0,.45);pluck(t+.11,7,.45);pluck(t+.22,12,.45);return .45;},
  partie:t=>{gong(t,.32);pluck(t+.25,7,.3);pluck(t+.4,12,.3);return .9;},
  debloque:t=>{for(let i=0;i<13;i++)pluck(t+i*.05,PENTA[i],.36);gong(t+.6,.34);return 1.5;},
  fin:t=>{[0,4,7,12,16,19,24].forEach((s,i)=>pluck(t+i*.13,s,.42));gong(t+.9,.4);return 2;}
};
A.fx=async function(k,n){if(!ctx)return;fx.gain.value=.5*A.fxVol;const d=FX[k](ctx.currentTime+.02,n);await sleep(d*1000+20);};
/* ---------- Voix ---------- */
A.load=function(index,buf){clips=index;pack=buf;};
const dec=new Map();
A.clip=async function(i){if(dec.has(i))return dec.get(i);const[o,l]=clips[i],b=await ctx.decodeAudioData(pack.slice(o,o+l));dec.set(i,b);if(dec.size>120)dec.delete(dec.keys().next().value);return b;};
A.pcm=async function(i){const b=await A.clip(i);return down(b.getChannelData(0),b.sampleRate);};
A.stop=function(){if(cur){const c=cur;cur=null;try{c.s.stop();}catch(e){}c.done(false);}};
A.play=async function(i,rate){const b=await A.clip(i);A.stop();return new Promise(res=>{const s=ctx.createBufferSource();s.buffer=b;if(rate)s.playbackRate.value=rate;voice.gain.value=A.vol;s.connect(voice);
  const c={s,done:v=>{clearTimeout(tm);if(cur===c)cur=null;res(v);}};const tm=setTimeout(()=>c.done(true),b.duration*1000/(rate||1)+900);s.onended=()=>c.done(true);cur=c;s.start();});};
A.last=null;A.playLast=async function(){if(!A.last)return false;const b=ctx.createBuffer(1,A.last.length,16000);b.getChannelData(0).set(A.last);A.stop();return new Promise(res=>{const s=ctx.createBufferSource();s.buffer=b;voice.gain.value=A.vol;s.connect(voice);const c={s,done:v=>{clearTimeout(tm);if(cur===c)cur=null;res(v);}};const tm=setTimeout(()=>c.done(true),b.duration*1000+900);s.onended=()=>c.done(true);cur=c;s.start();});};
A.dur=async i=>(await A.clip(i)).duration;
/* ---------- Micro ---------- */
function down(x,sr){ if(sr===16000)return new Float32Array(x);const r=sr/16000,n=Math.floor(x.length/r),o=new Float32Array(n),W=Math.ceil(12*r),fc=7200/sr*2;
  for(let i=0;i<n;i++){const c=i*r,a=Math.max(0,Math.ceil(c-W)),b=Math.min(x.length-1,Math.floor(c+W));let s=0,q=0;for(let k=a;k<=b;k++){const d=k-c,p=Math.PI*d*fc,w=(d===0?1:Math.sin(p)/p)*(.5+.5*Math.cos(Math.PI*d/W));s+=x[k]*w;q+=w;}o[i]=q?s/q:0;}return o;}
let sink=null,hist=[],floor=[];
A.micOn=async function(){if(stream&&stream.getAudioTracks().some(t=>t.readyState==="live"&&!t.muted))return;
  A.micOff();try{if(navigator.audioSession)navigator.audioSession.type="play-and-record";}catch(e){}
  stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false,channelCount:1}});
  // en Bluetooth, le micro de la voiture coupe la moitié des sons : on préfère celui de l'iPhone
  try{const own=/iphone|ipad|intégré|built-in|internal/i;let l=stream.getAudioTracks()[0].label;if(A.mic!=="auto"&&!own.test(l)){const d=(await navigator.mediaDevices.enumerateDevices()).find(d=>d.kind==="audioinput"&&own.test(d.label));
    if(d){const n=await navigator.mediaDevices.getUserMedia({audio:{deviceId:{exact:d.deviceId},echoCancellation:false,noiseSuppression:false,autoGainControl:false,channelCount:1}});stream.getTracks().forEach(t=>t.stop());stream=n;l=d.label;}}A.micName=l;}catch(e){}
  if(ctx.state!=="running")await ctx.resume();
  if(!A._w){await ctx.audioWorklet.addModule("mic.js");A._w=true;}
  const src=ctx.createMediaStreamSource(stream),hp=ctx.createBiquadFilter();hp.type="highpass";hp.frequency.value=70;
  node=new AudioWorkletNode(ctx,"mic",{numberOfInputs:1,numberOfOutputs:1});const z=ctx.createGain();z.gain.value=0;src.connect(hp);hp.connect(node);node.connect(z);z.connect(ctx.destination);
  node.port.onmessage=e=>{if(sink)sink(e.data);};A._n=[src,hp,node,z];};
A.micOff=function(){sink=null;if(A._n){A._n.forEach(n=>{try{n.disconnect();}catch(e){}});A._n=null;}if(stream){stream.getTracks().forEach(t=>t.stop());stream=null;}try{if(navigator.audioSession)navigator.audioSession.type="playback";}catch(e){}};
A.level=f=>{onLevel=f||(()=>{});};
let cancelL=null;A.cancelListen=()=>{if(cancelL)cancelL("stop");};
// Attend une prise de parole. -> Float32Array 16 kHz, null si silence, "stop" si annulé
A.listen=function(o){o=o||{};const max=o.max||8000,wait=o.wait||8000,hang=o.hang||700,sr=ctx.sampleRate;
  return new Promise(res=>{let buf=[],pre=[],on=false,hot=0,quiet=0,voiced=0,t=0,since=0,busyP=false,skip=.12*sr,lp=0;
    const end=v=>{clearTimeout(wd);sink=null;cancelL=null;onLevel(0);res(v);};cancelL=end;const wd=setTimeout(()=>end(null),wait+max+3000);
    sink=x=>{const ms=x.length/sr*1000;if(skip>0){skip-=x.length;return;}t+=ms;
      let e=0,l=lp;const k=Math.exp(-2*Math.PI*220/sr);for(let i=0;i<x.length;i++){l=k*l+(1-k)*x[i];const h=x[i]-l;e+=h*h;}lp=l;e=Math.sqrt(e/x.length);
      if(!on){floor.push(e);if(floor.length>90)floor.shift();}
      const s=floor.slice().sort((a,b)=>a-b),nf=s.length?s[Math.floor(s.length*.3)]:.002,th=Math.max(nf*(on?1.9:2.8),on?.0022:.0035);A.noise=nf;
      onLevel(Math.min(1,e/(th*4)));
      if(!on){pre.push(x);while(pre.length*ms>420)pre.shift();if(e>th){hot++;if(hot*ms>=80){on=true;A.loud=e;buf=pre.slice();voiced=hot*ms;quiet=0;}}else hot=0;if(!on&&t>wait)end(null);}
      else{buf.push(x);A.loud=Math.max(A.loud,e);if(e>th&&e>A.loud*.07){voiced+=ms;quiet=0;}else quiet+=ms;
        since+=ms;if(o.part&&!busyP&&since>=450&&voiced>=200&&quiet<200){since=0;busyP=true;const n=buf.reduce((a,b)=>a+b.length,0),y=new Float32Array(n);let p=0;for(const b of buf){y.set(b,p);p+=b.length;}const z=down(y,sr);let m=0;for(const v of z)m=Math.max(m,Math.abs(v));const g=m>0?Math.min(.6/m,40):1;for(let i=0;i<z.length;i++)z[i]*=g;Promise.resolve(o.part(z)).catch(()=>{}).then(()=>{busyP=false;});}
        if(quiet>=hang||buf.length*ms>max){if(voiced<130){on=false;hot=0;buf=[];pre=[];return;}
          const n=buf.reduce((a,b)=>a+b.length,0),y=new Float32Array(n);let p=0;for(const b of buf){y.set(b,p);p+=b.length;}
          const z=down(y,sr);let m=0;for(const v of z)m=Math.max(m,Math.abs(v));const g=m>0?Math.min(.6/m,40):1;for(let i=0;i<z.length;i++)z[i]*=g;end(z);}}
    };});};
G.Son=A;G.sleep=sleep;
})(self);
