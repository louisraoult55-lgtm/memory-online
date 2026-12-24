// Moteur d'écoute : sons -> caractéristiques -> modèles (français : ordres et sens ; chinois : sons et tons)
(function(G){
"use strict";
const SR=16000;
/* ---------- FFT réelle 512 ---------- */
const N=512,cosT=new Float64Array(N/2),sinT=new Float64Array(N/2),rev=new Uint16Array(N);
for(let i=0;i<N/2;i++){cosT[i]=Math.cos(2*Math.PI*i/N);sinT[i]=Math.sin(2*Math.PI*i/N);}
for(let i=0;i<N;i++){let r=0;for(let b=0;b<9;b++)if(i>>b&1)r|=1<<(8-b);rev[i]=r;}
const re=new Float64Array(N),im=new Float64Array(N);
function power(buf,out){
  for(let i=0;i<N;i++){re[rev[i]]=buf[i];im[i]=0;}
  for(let s=2;s<=N;s<<=1){const h=s>>1,st=N/s;
    for(let i=0;i<N;i+=s)for(let j=0,k=0;j<h;j++,k+=st){
      const a=i+j,b=a+h,tr=re[b]*cosT[k]+im[b]*sinT[k],ti=im[b]*cosT[k]-re[b]*sinT[k];
      re[b]=re[a]-tr;im[b]=im[a]-ti;re[a]+=tr;im[a]+=ti;}}
  for(let i=0;i<=N/2;i++)out[i]=re[i]*re[i]+im[i]*im[i];
}
function bank(points,tri){const r=[];for(let m=0;m<80;m++){const w=[];let s=-1;
  for(let k=0;k<=N/2;k++){const v=tri(m,k);if(v>0){if(s<0)s=k;w.push(v);}else if(s>=0)break;}
  r.push([Math.max(s,0),Float64Array.from(w)]);}return r;}
const slaney=(()=>{const f2m=f=>f<1000?f*3/200:15+Math.log(f/1000)/(Math.log(6.4)/27),m2f=z=>z<15?z*200/3:1000*Math.exp((Math.log(6.4)/27)*(z-15));
  const hi=f2m(8000),p=[];for(let i=0;i<82;i++)p.push(m2f(hi*i/81));
  return bank(p,(m,k)=>{const f=k*SR/N;return Math.max(0,Math.min((f-p[m])/(p[m+1]-p[m]),(p[m+2]-f)/(p[m+2]-p[m+1])))*2/(p[m+2]-p[m]);});})();
const htk=(()=>{const mel=f=>1127*Math.log(1+f/700),lo=mel(20),hi=mel(8000-400),d=(hi-lo)/81;
  return bank(null,(m,k)=>{if(k>=N/2)return 0;const z=mel(k*SR/N),l=lo+m*d,c=l+d,r=c+d;return z<=l||z>=r?0:(z<=c?(z-l)/d:(r-z)/d);});})();
const hann=new Float64Array(400),povey=new Float64Array(400);
for(let i=0;i<400;i++){const h=.5-.5*Math.cos(2*Math.PI*i/399);hann[i]=h;povey[i]=Math.pow(h,.85);}
const P=new Float64Array(N/2+1),B=new Float64Array(N);
function melRow(bk,out,o,floor,add){for(let m=0;m<80;m++){const s=bk[m][0],w=bk[m][1];let e=0;for(let k=0;k<w.length;k++)e+=w[k]*P[s+k];out[o+m]=Math.log(add?e+floor:Math.max(e,floor));}}
function featFr(x){
  const L=x.length,y=new Float64Array(L+N);y[256]=x[0];for(let i=1;i<L;i++)y[256+i]=x[i]-.97*x[i-1];
  const n=Math.floor(L/160)+1,F=new Float64Array(n*80);
  for(let t=0;t<n;t++){B.fill(0);for(let i=0;i<400;i++)B[i]=(y[t*160+56+i]||0)*hann[i];power(B,P);melRow(slaney,F,t*80,Math.pow(2,-24),true);}
  const out=new Float32Array(n*80);
  for(let m=0;m<80;m++){let s=0,q=0;for(let t=0;t<n;t++)s+=F[t*80+m];s/=n;for(let t=0;t<n;t++)q+=(F[t*80+m]-s)**2;q=Math.sqrt(q/Math.max(1,n-1))+1e-5;
    for(let t=0;t<n;t++)out[m*n+t]=(F[t*80+m]-s)/q;}
  return{data:out,n};
}
function featZh(x){ // fbank Kaldi (snip_edges=false, sans dither)
  const L=x.length,n=Math.floor((L+80)/160),out=new Float32Array(n*80),w=new Float64Array(400);
  for(let t=0;t<n;t++){const s=t*160+80-200;let mu=0;
    for(let i=0;i<400;i++){let k=s+i;if(k<0)k=-k-1;if(k>=L)k=2*L-1-k;w[i]=x[k]||0;mu+=w[i];}mu/=400;
    for(let i=0;i<400;i++)w[i]-=mu;
    B.fill(0);for(let i=399;i>0;i--)B[i]=(w[i]-.97*w[i-1])*povey[i];B[0]=.03*w[0]*povey[0];
    power(B,P);melRow(htk,out,t*80,1.1920929e-7,false);}
  return{data:out,n};
}
/* ---------- Français ---------- */
const norm=s=>s.toLowerCase().replace(/[’]/g,"'").replace(/[.,!?;:«»"-]/g," ").replace(/\s+/g," ").trim();
class French{
  constructor(ort,sess,tokens){this.ort=ort;this.s=sess;this.V=2561;this.blk=2560;
    this.tok=tokens;this.idx=new Map();
    for(let k=769;k<1024;k++){const t=tokens[k].toLowerCase();if(t[0]==="<")continue;if(!this.idx.has(t))this.idx.set(t,[]);this.idx.get(t).push(k);}
    this.graphs=new Map();}
  async logp(x){const f=featFr(x),o=this.ort;
    const r=await this.s.run({audio_signal:new o.Tensor("float32",f.data,[1,80,f.n]),length:new o.Tensor("int64",BigInt64Array.from([BigInt(f.n)]),[1])});
    const t=r.logprobs||r[Object.keys(r)[0]];return{d:t.data,T:t.dims[1]};}
  greedy(L){let p=-1,s="",sc=0,nb=0,nsc=0;for(let t=0;t<L.T;t++){let b=this.blk,v=-1e9;for(let k=0;k<this.V;k++){const q=L.d[t*this.V+k];if(q>v){v=q;b=k;}}sc+=v;if(b!==this.blk){nb++;nsc+=v;}if(b!==p&&b!==this.blk)s+=this.tok[b];p=b;}
    return{text:s.replace(/▁/g," ").trim(),score:sc,conf:nb?nsc/nb:-9,nb};}
  graph(text){ // toutes les découpes possibles de la phrase en morceaux du modèle
    let g=this.graphs.get(text);if(g)return g;
    const s="▁"+norm(text).replace(/ /g,"▁"),n=s.length,nodes=[];
    for(let i=0;i<n;i++)for(let l=1;l<=Math.min(12,n-i);l++){const ids=this.idx.get(s.substr(i,l));if(ids)for(const k of ids)nodes.push([i,i+l,k]);}
    const endAt=Array.from({length:n+1},()=>[]);nodes.forEach((q,i)=>endAt[q[1]].push(i));
    g={n,nodes,endAt,len:s.length};this.graphs.set(text,g);return g;}
  score(L,text){const g=this.graph(text),V=this.V,M=g.nodes.length;let a=new Float64Array(M).fill(-1e9),b=new Float64Array(g.n+1).fill(-1e9);b[0]=0;
    for(let t=0;t<L.T;t++){const o=t*V,na=new Float64Array(M),nb=new Float64Array(g.n+1),pb=L.d[o+this.blk];
      for(let p=0;p<=g.n;p++){let v=b[p];for(const j of g.endAt[p])if(a[j]>v)v=a[j];nb[p]=v+pb;}
      for(let i=0;i<M;i++){const q=g.nodes[i];let v=Math.max(a[i],b[q[0]]);for(const j of g.endAt[q[0]])if(g.nodes[j][2]!==q[2]&&a[j]>v)v=a[j];na[i]=v+L.d[o+q[2]];}
      a=na;b=nb;}
    let v=b[g.n];for(const j of g.endAt[g.n])if(a[j]>v)v=a[j];return v;}
  // list : [[intention, phrase], ...]  -> meilleure phrase, écart au texte libre, écart au 2e sens
  best(L,list){const g=this.greedy(L);let r=[];for(const c of list)r.push({id:c[0],text:c[1],s:this.score(L,c[1])});
    r.sort((x,y)=>y.s-x.s);const o=r.find(q=>q.id!==r[0].id);
    return{id:r[0].id,phrase:r[0].text,gap:(g.score-r[0].s)/Math.sqrt(norm(r[0].text).length),margin:o?r[0].s-o.s:99,heard:g.text};}
}
G.Engine={SR,featFr,featZh,French,norm};
if(typeof module!=="undefined")module.exports=G.Engine;
})(typeof self!=="undefined"?self:globalThis);
;(function(G){
"use strict";
const E=G.Engine;
/* ---------- Chinois : alignement forcé et comparaison des tons ---------- */
const TM={"ā":["a",1],"á":["a",2],"ǎ":["a",3],"à":["a",4],"ē":["e",1],"é":["e",2],"ě":["e",3],"è":["e",4],"ī":["i",1],"í":["i",2],"ǐ":["i",3],"ì":["i",4],"ō":["o",1],"ó":["o",2],"ǒ":["o",3],"ò":["o",4],"ū":["u",1],"ú":["u",2],"ǔ":["u",3],"ù":["u",4],"ǖ":["ü",1],"ǘ":["ü",2],"ǚ":["ü",3],"ǜ":["ü",4]};
const RT={};for(const k in TM)RT[TM[k][0]+TM[k][1]]=k;
function split(f){for(let i=0;i<f.length;i++)if(TM[f[i]])return[f.slice(0,i),TM[f[i]][0],f.slice(i+1),TM[f[i]][1]];return null;}
function putTone(f,t){let k=f.indexOf("a");if(k<0)k=f.indexOf("e");if(k<0)k=f.indexOf("o");if(k<0)for(let i=0;i<f.length;i++)if("iuü".includes(f[i]))k=i;return k<0?f:f.slice(0,k)+RT[f[k]+t]+f.slice(k+1);}
function withTone(f,t){const s=split(f);return s?s[0]+RT[s[1]+t]+s[2]:null;}
const PEN=1.2; // prix d'un son en trop avant ou après la phrase (bruit, « euh »)
class Chinese{
  constructor(ort,enc,dec,joi,tokens,states){this.ort=ort;this.e=enc;this.d=dec;this.j=joi;this.st=states;this.V=197;this.id=new Map();this.tok=[];
    tokens.forEach((t,i)=>{if(i<197){this.id.set(t,i);this.tok[i]=t;}});this.dc=new Map();}
  async encode(x){const o=this.ort,pad=new Float32Array(x.length+9600);pad.set(x,1600);
    const f=E.featZh(pad),S={};for(const[n,sh,t]of this.st){const l=sh.reduce((a,b)=>a*b,1);S[n]=t==="i"?new o.Tensor("int64",new BigInt64Array(l),sh):new o.Tensor("float32",new Float32Array(l),sh);}
    const out=[];for(let p=0;p+45<=f.n;p+=32){S.x=new o.Tensor("float32",f.data.slice(p*80,(p+45)*80),[1,45,80]);const r=await this.e.run(S);
      out.push(r.encoder_out);for(const[n]of this.st)S[n]=r["new_"+n];}
    const T=out.reduce((a,t)=>a+t.dims[1],0),d=new Float32Array(T*320);let k=0;for(const t of out){d.set(t.data,k);k+=t.data.length;}
    return{d,T};}
  async decoder(ctx){const miss=[...new Set(ctx)].filter(c=>!this.dc.has(c));
    if(miss.length){const y=new BigInt64Array(miss.length*2);miss.forEach((c,i)=>{const[a,b]=c.split(",");y[2*i]=BigInt(a);y[2*i+1]=BigInt(b);});
      const r=await this.d.run({y:new this.ort.Tensor("int64",y,[miss.length,2])});miss.forEach((c,i)=>this.dc.set(c,r.decoder_out.data.slice(i*320,(i+1)*320)));}}
  // table : contexte -> log-probas [T][V]
  async table(H,ctxs){ctxs=[...new Set(ctxs)];await this.decoder(ctxs);const T=H.T,R=new Map(),BS=Math.max(1,Math.floor(2048/T));
    for(let q=0;q<ctxs.length;q+=BS){const c=ctxs.slice(q,q+BS),n=c.length*T,e=new Float32Array(n*320),d=new Float32Array(n*320);
      c.forEach((k,i)=>{e.set(H.d,i*T*320);const v=this.dc.get(k);for(let t=0;t<T;t++)d.set(v,(i*T+t)*320);});
      const r=await this.j.run({encoder_out:new this.ort.Tensor("float32",e,[n,320]),decoder_out:new this.ort.Tensor("float32",d,[n,320])}),L=r.logit.data,V=this.V,lp=new Float32Array(n*V);
      for(let i=0;i<n;i++){let m=-1e9;for(let k=0;k<V;k++)m=Math.max(m,L[i*V+k]);let s=0;for(let k=0;k<V;k++)s+=Math.exp(L[i*V+k]-m);s=m+Math.log(s);for(let k=0;k<V;k++)lp[i*V+k]=L[i*V+k]-s;}
      c.forEach((k,i)=>R.set(k,lp.subarray(i*T*V,(i+1)*T*V)));}
    return R;}
  ctx(ids,u){return(u>1?ids[u-2]:u>0?0:0)+","+(u>0?ids[u-1]:0);}
  viterbi(H,R,ids,path,G){const T=H.T,U=ids.length,V=this.V;let a=new Float64Array(U+1).fill(-1e9);a[0]=0;const bp=path?[]:null;let fin=-1e9,ft=T-1;
    const tb=[];for(let u=0;u<=U;u++)tb.push(R.get(this.ctx(ids,u)));
    for(let t=0;t<T;t++){const n=new Float64Array(U+1).fill(-1e9),b=path?new Uint8Array(U+1):null;
      if(G&&t){const z=G.c[t-1]-PEN*G.k[t-1];if(z>a[0])a[0]=z;}
      for(let u=0;u<=U;u++){let v=a[u]+tb[u][t*V];if(u>0){const w=a[u-1]+tb[u-1][t*V+ids[u-1]];if(w>v){v=w;if(b)b[u]=1;}}n[u]=v;}
      a=n;if(path)bp.push(b);if(G){const z=a[U]+G.c[T-1]-G.c[t]-PEN*(G.k[T-1]-G.k[t]);if(z>fin){fin=z;ft=t;}}}
    if(!G){fin=a[U];ft=T-1;}
    if(!path)return fin;const at=[];let u=U;for(let t=ft;t>=0&&u>0;t--)if(bp[t][u]){at[u-1]=t;u--;}return{s:fin,at};}
  async greedy(H){let y=[],h=[0,0],s=0;const cu=[],kn=[];const at=[];for(let t=0;t<H.T;t++){const c=h.join(",");await this.decoder([c]);
      if(!this._g)this._g=new Map();const R=await this.table({d:H.d.subarray(t*320,(t+1)*320),T:1},[c]),l=R.get(c);let b=0;for(let k=1;k<this.V;k++)if(l[k]>l[b])b=k;s+=l[b];if(b){y.push(b);at.push(t);h=[h[1],b];}cu.push(s);kn.push(y.length);}
    return{c:cu,k:kn,toks:y.map(k=>this.tok[k]),s,at};}
  // syl : [{i:"n",f:"ǐ",acc:[2,3]}...]
  async judge(x,syl){const H=await this.encode(x);if(H.T<3)return null;
    const seq=[],own=[];syl.forEach((s,k)=>{if(s.i){seq.push(this.id.get(s.i));own.push([k,0]);}let v=this.id.get(s.f);if(v===undefined&&!split(s.f))for(const t of[4,1,2,3])if(v===undefined)v=this.id.get(putTone(s.f,t));seq.push(v);own.push([k,1]);});
    if(seq.some(v=>v===undefined))throw new Error("pinyin inconnu "+JSON.stringify(syl));
    const alts=[];syl.forEach((s,k)=>{const p=split(s.f);const pos=own.findIndex(o=>o[0]===k&&o[1]===1);for(let t=1;t<=4;t++){if(p&&t===p[3])continue;const w=this.id.get(p?withTone(s.f,t):putTone(s.f,t));if(w===undefined||w===seq[pos])continue;const q=seq.slice();q[pos]=w;alts.push({k,t,q});}});
    const ctxs=[];for(const q of[seq,...alts.map(a=>a.q)])for(let u=0;u<=q.length;u++)ctxs.push(this.ctx(q,u));
    const g=await this.greedy(H),R=await this.table(H,ctxs),base=this.viterbi(H,R,seq,true,g);
    const res=syl.map((s,k)=>{const p=split(s.f),sc={};sc[p?p[3]:0]=base.s;for(const a of alts)if(a.k===k)sc[a.t]=this.viterbi(H,R,a.q,false,g);
      let best=p?p[3]:0;for(const t in sc)if(sc[t]>sc[best])best=+t;return{want:p?p[3]:0,best,diff:p?sc[best]-sc[p[3]]:0,at:base.at[own.findIndex(o=>o[0]===k&&o[1]===1)]};});
    // justesse des sons : écart entre lecture imposée (meilleurs tons) et lecture libre
    const bt=seq.slice();syl.forEach((s,k)=>{const pos=own.findIndex(o=>o[0]===k&&o[1]===1);if(res[k].best!==res[k].want)bt[pos]=this.id.get(res[k].want?withTone(s.f,res[k].best):putTone(s.f,res[k].best));});
    const c2=[];for(let u=0;u<=bt.length;u++)c2.push(this.ctx(bt,u));const R2=await this.table(H,c2),s2=this.viterbi(H,R2,bt,true,g);
    // syllabe par syllabe : ce que le modèle préférait entendre, moins la phrase attendue
    const at=s2.at,V=this.V,loc=[],win=[];let u=0,t0=Math.max(0,at[0]-2);
    syl.forEach((s,k)=>{const f=own.findIndex(o=>o[0]===k&&o[1]===1),t1=k===syl.length-1?Math.min(H.T-1,at[f]+2):at[f];let p=0;
      for(let t=t0;t<=t1;t++){const l=R2.get(this.ctx(bt,u));if(u<bt.length&&at[u]===t){p+=l[t*V+bt[u]];u++;}else p+=l[t*V];}
      loc.push(+((g.c[t1]-(t0?g.c[t0-1]:0))-p).toFixed(2));win.push([t0,t1]);t0=t1+1;});
    const pre=at[0]>2?g.k[at[0]-3]:0,post=g.k[H.T-1]-g.k[Math.min(H.T-1,at[at.length-1]+2)];
    const o={syl:res,gap:(g.s-Math.max(s2.s,base.s))/syl.length,loc,pre,post,heard:g.toks,T:H.T,span:at[at.length-1]-at[0]+1,n:g.toks.length};
    Object.defineProperty(o,"H",{value:H});o.near=win.map(([a,b])=>g.toks.filter((_,i)=>g.at[i]>=a&&g.at[i]<=b));return o;}
  // distance entre deux enregistrements dans l'espace des sons du modèle (0 = pareil)
  dist(A,B){const D=320,N=(H,a,b)=>{const n=b-a,o=new Float32Array(n*D);for(let t=0;t<n;t++){let q=0;for(let d=0;d<D;d++)q+=H.d[(a+t)*D+d]**2;q=Math.sqrt(q)+1e-6;for(let d=0;d<D;d++)o[t*D+d]=H.d[(a+t)*D+d]/q;}return{o,n};},x=N(A.H,A.a,A.b),y=N(B.H,B.a,B.b);
    let p=new Float32Array(y.n+1).fill(1e9),pl=new Float32Array(y.n+1);p[0]=0;
    for(let i=0;i<x.n;i++){const c=new Float32Array(y.n+1).fill(1e9),cl=new Float32Array(y.n+1);for(let j=0;j<y.n;j++){let d=0;for(let k=0;k<D;k++)d+=x.o[i*D+k]*y.o[j*D+k];d=1-d;let v=p[j],l=pl[j];if(p[j+1]+.1<v){v=p[j+1]+.1;l=pl[j+1];}if(c[j]+.1<v){v=c[j]+.1;l=cl[j];}c[j+1]=v+d;cl[j+1]=l+1;}p=c;pl=cl;}
    return p[y.n]/Math.max(1,pl[y.n]);}
}
/* ---------- Mélodie de la voix ---------- */
function pitch(x){const hop=160,win=640,out=[];const y=new Float32Array(x.length);let a=0,p=0;for(let i=0;i<x.length;i++){a=x[i]-p+.97*a;p=x[i];y[i]=a;}
  let mx=0;const en=[];for(let s=0;s+win*2<x.length;s+=hop){let e=0;for(let i=0;i<win;i++)e+=y[s+i]*y[s+i];en.push(e);if(e>mx)mx=e;}
  en.forEach((e,n)=>{if(e<mx*.01){out.push(0);return;}const s=n*hop;let best=0,bl=0;const c=[];
    for(let l=36;l<=205;l++){let d=0,q=0;for(let i=0;i<win;i+=2){const v=y[s+i],w=y[s+i+l]||0;d+=v*w;q+=w*w;}c[l]=d/Math.sqrt((e/2)*q+1e-12);if(c[l]>best){best=c[l];bl=l;}}
    if(best<.55){out.push(0);return;}for(let l=36;l<bl;l++)if(c[l]>best*.93&&c[l]>=(c[l-1]||0)&&c[l]>=(c[l+1]||0)){bl=l;break;}
    out.push(16000/bl);});
  return out;}
E.Chinese=Chinese;E.pitch=pitch;E.split=split;E.withTone=withTone;
})(typeof self!=="undefined"?self:globalThis);
;(function(G){
"use strict";
const E=G.Engine;
/* ---------- Comparaison de mélodie avec la voix modèle ---------- */
function contour(x){const p=E.pitch(E.hp(x,110,.707)).map(v=>v?12*Math.log2(v/100):NaN),n=p.length;
  const e=E.voice(x).map(v=>v*v),so=e.slice().sort((a,b)=>a-b),mx=so[Math.floor(so.length*.97)]||0,th=Math.min(mx*.2,Math.max(mx*.012,(so[Math.floor(so.length*.12)]||0)*5));
  for(let i=0;i<n;i++)if(Math.max(e[i+1]||0,e[i+2]||0)<th)p[i]=NaN;
  // un petit bout isolé, coupé du reste, n'est pas de la voix
  for(let i=0;i<n;){if(p[i]!==p[i]){i++;continue;}let j=i;while(j<n&&p[j]===p[j])j++;if(j-i<5)for(let k=i;k<j;k++)p[k]=NaN;i=j;}
  for(let i=0;i<n;i++){const w=[];for(let k=-3;k<=3;k++)if(p[i+k]===p[i+k]&&p[i+k]!==undefined)w.push(p[i+k]);w.sort((a,b)=>a-b);if(p[i]===p[i]&&Math.abs(p[i]-w[w.length>>1])>4)p[i]=NaN;}
  const v=p.filter(q=>q===q).sort((a,b)=>a-b),med=v.length?v[v.length>>1]:0;return p.map(q=>q-med);}
function mel(x){const f=E.featZh(x),n=f.n,D=20,o=new Float32Array(n*D);for(let t=0;t<n;t++)for(let d=0;d<D;d++){let s=0;for(let k=0;k<4;k++)s+=f.data[t*80+d*4+k];o[t*D+d]=s/4;}
  for(let d=0;d<D;d++){let m=0;for(let t=0;t<n;t++)m+=o[t*D+d];m/=n;let q=0;for(let t=0;t<n;t++)q+=(o[t*D+d]-m)**2;q=Math.sqrt(q/n)+.1;for(let t=0;t<n;t++)o[t*D+d]=(o[t*D+d]-m)/q;}return{o,n,D};}
function dtw(a,b){const n=a.n,m=b.n,D=a.D,c=new Float32Array(n*m).fill(1e9),w=new Uint8Array(n*m);
  for(let i=0;i<n;i++)for(let j=0;j<m;j++){let d=0;for(let k=0;k<D;k++){const e=a.o[i*D+k]-b.o[j*D+k];d+=e*e;}d=Math.sqrt(d);
    if(!i&&!j){c[0]=d;continue;}let v=1e9,s=0;if(i&&j&&c[(i-1)*m+j-1]<v){v=c[(i-1)*m+j-1];s=0;}if(i&&c[(i-1)*m+j]+d*.5<v){v=c[(i-1)*m+j]+d*.5;s=1;}if(j&&c[i*m+j-1]+d*.5<v){v=c[i*m+j-1]+d*.5;s=2;}
    c[i*m+j]=v+d;w[i*m+j]=s;}
  const map=Array.from({length:n},()=>[]);let i=n-1,j=m-1;while(i>=0&&j>=0){map[i].push(j);const s=w[i*m+j];if(s===0){i--;j--;}else if(s===1)i--;else j--;}return map;}
// courbe allégée pour l'écran : un point toutes les 20 ms, lissée, null quand la voix se tait
function thin(a){const o=[];for(let i=0;i<a.length;i+=2){let s=0,w=0;for(let k=-3;k<=3;k++){const v=a[i+k];if(v===v&&v!==undefined){const g=4-Math.abs(k);s+=v*g;w+=g;}}o.push(w>=8?+Math.max(-9,Math.min(9,s/w)).toFixed(1):null);}return o;}
// ref/usr : contours ; at : instants des finales dans la référence (trames 10 ms)
function compare(ref,usr,at){const A=contour(ref),Bc=contour(usr),map=dtw(mel(ref),mel(usr)),K=at.length,out=[];
  out.line={r:thin(A),u:thin(Bc)};
  for(let k=0;k<K;k++){const e=at[k]+6,s=k?at[k-1]+4:Math.max(0,at[k]-34),r=[],u=[];
    for(let t=Math.max(0,s);t<Math.min(A.length,e);t++){if(A[t]!==A[t])continue;const q=(map[t]||[]).map(j=>Bc[j]).filter(v=>v===v&&v!==undefined);if(q.length){r.push(A[t]);u.push(q.reduce((a,b)=>a+b,0)/q.length);}}
    if(r.length<6){out.push({d:0,n:r.length,r,u});continue;}
    const f=v=>{const n=v.length,m=v.reduce((a,b)=>a+b,0)/n;let sl=0,q=0;for(let i=0;i<n;i++){const z=i/(n-1)-.5;sl+=z*v[i];q+=z*z;}return[m,sl/q];},a=f(r),b=f(u);
    out.push({n:r.length,r,u,lv:b[0]-a[0],sl:b[1]-a[1],d:Math.hypot((b[0]-a[0])*.8,(b[1]-a[1])*.5)});}
  return out;}
// zone où l'on parle vraiment, bruit de la voiture mis à part ; en trames du modèle
E.span=function(x,T){const e=[];let m=0;for(let i=0;i+160<=x.length;i+=160){let v=0,p=0;for(let k=1;k<160;k++){const d=x[i+k]-.6*x[i+k-1];v+=d*d;}e.push(v);if(v>m)m=v;}
  const s=e.slice().sort((a,b)=>a-b),th=Math.min(m*.25,Math.max(m*.02,(s[Math.floor(s.length*.12)]||0)*4));let a=0,b=e.length-1;const up=i=>e[i]>th&&(e[i+1]>th||e[i-1]>th);while(a<b&&!up(a))a++;while(b>a&&!up(b))b--;
  return{a:Math.max(0,Math.floor((a+10)/4)-1),b:Math.min(T,Math.ceil((b+10)/4)+3),ms:(b-a+1)*10};};
// Verdict : la phrase entière doit ressembler au modèle ET chaque syllabe doit être bonne
const LV=[{d:.33,w:9,g:4.5},{d:.30,w:7,g:3.8},{d:.27,w:5,g:3}];
E.verdict=function(f,level,one){const L=LV[level===undefined?1:level],d=f.d-(one?.02:0),n=f.loc.length,near=d<L.d+.06&&f.gap<L.g+2.5&&f.dur>.42&&f.dur<2.4;
  let k=0;f.loc.forEach((v,i)=>{if(v>f.loc[k])k=i;});
  if(f.conf>-.22&&d>.24)return{v:"non"};
  if(d<(n===1?L.d-.02:L.d)&&f.loc[k]<L.w&&f.gap<L.g&&f.dur>.45&&f.dur<2.2)return{v:"oui"};
  // autre voix, mais tous les sons et tons sont bons : la différence de timbre ne compte pas
  if(f.same&&f.tone&&d<.40&&f.loc[k]<2&&f.gap<1.5&&f.conf<-.3&&f.dur>.4&&f.dur<2.6)return{v:"oui"};
  return near&&n>1&&f.loc[k]>=3?{v:"syll",k}:{v:"non"};};
E.thin=thin;E.contour=contour;E.compare=compare;
})(typeof self!=="undefined"?self:globalThis);

;(function(G){
"use strict";
// Sons entendus -> phonétique à la française (mêmes règles que les phrases de l'appli)
const E=G.Engine,FIN={"a": "a", "ai": "aï", "an": "ann", "ang": "ang", "ao": "ao", "e": "eu", "ei": "eï", "en": "eunn", "eng": "eung", "er": "eur", "i": "i", "ia": "ia", "ie": "ié", "iao": "iao", "iu": "iô", "ian": "iènn", "in": "inn", "iang": "iang", "ing": "ing", "iong": "ioung", "ong": "oung", "ou": "ô", "u": "ou", "ua": "oua", "uo": "ouo", "uai": "ouaï", "ui": "oueï", "uan": "ouann", "un": "ouenn", "uang": "ouang", "ü": "u", "üe": "ué", "üan": "uènn", "ün": "unn", "o": "o"},SPE={"yi": "yi", "ya": "ya", "yan": "yènn", "yang": "yang", "yao": "yao", "ye": "yé", "yin": "yinn", "ying": "ying", "yong": "young", "you": "yô", "yu": "yu", "yuan": "yuènn", "yue": "yué", "yun": "yunn", "wu": "wou", "wa": "wa", "wo": "wo", "wai": "waï", "wei": "weï", "wan": "wann", "wang": "wang", "wen": "weunn", "a": "a", "e": "eu", "er": "eur", "o": "o", "an": "ann", "ai": "aï"};
const INI={p:"p'h",t:"t'h",k:"k'h",ch:"tch",q:"tch",sh:"ch",r:"j",c:"ts",s:"s",m:"m",f:"f",n:"n",l:"l",b:"b",d:"d",g:"g",zh:"dj",j:"dj",x:"s",h:"rh",z:"dz"};
const plain=f=>{const t=E.split(f);return t?t[0]+t[1]+t[2]:f;};
function ph(i,f){f=plain(f);const s=i+f;if(SPE[s])return SPE[s];if(!i||i==="y"||i==="w")return FIN[f]||s;
  if("jqx".includes(i)&&f[0]==="u")f="ü"+f.slice(1);if(f==="i"&&["zh","ch","sh","r","z","c","s"].includes(i))f="e";
  let F=FIN[f]||f,I=INI[i]||i;if(I==="g"&&"eéèiïuù".includes(F[0]))I="gu";if(I==="ch"&&F==="ao")F="a-o";return I+F;}
E.phon=ph;
E.heard=function(t){const o=[];let i="";for(const k of t){if(k in INI||k==="y"||k==="w"){i=k;continue;}if(/^[A-Z<#]/.test(k)){i="";continue;}o.push(ph(i,k));i="";}return o.join(" ");};
})(typeof self!=="undefined"?self:globalThis);
;(function(G){
"use strict";
// Ce que l'appli a compris, syllabe par syllabe : pour chaque syllabe attendue, quel son colle le mieux à ce qui a été dit ?
const E=G.Engine,I=["b","p","m","f","d","t","n","l","g","k","h","j","q","x","zh","ch","sh","r","z","c","s","y","w"],
F=["a","o","e","ai","ei","ao","ou","an","en","ang","eng","i","ia","ie","iao","iu","ian","in","iang","ing","u","ua","uo","uai","ui","uan","un","uang","ong"];
const VOW=/[aeiouüāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]/;
const put=(f,t)=>{let k=f.indexOf("a");if(k<0)k=f.indexOf("e");if(k<0)k=f.indexOf("o");if(k<0)for(let i=0;i<f.length;i++)if("iuü".includes(f[i]))k=i;const T={a:"āáǎà",e:"ēéěè",i:"īíǐì",o:"ōóǒò",u:"ūúǔù","ü":"ǖǘǚǜ"};return f.slice(0,k)+T[f[k]][t-1]+f.slice(k+1);};
const plain=f=>{const s=E.split(f);return s?s[0]+s[1]+s[2]:f;};
E.Chinese.prototype.hearAs=async function(H,syl,best,margin){margin=margin||2;const g=await this.greedy(H),seq=[],own=[];
  syl.forEach((s,k)=>{if(s.i){seq.push(this.id.get(s.i));own.push([k,0]);}let v;for(const t of[best[k],4,1,2,3])if(v===undefined)v=t?this.id.get(put(plain(s.f),t)):this.id.get(s.f);seq.push(v);own.push([k,1]);});
  const alts=[];own.forEach(([k,w],pos)=>{const c=w?F.filter(f=>f!==plain(syl[k].f)).map(f=>{let v,u;for(const t of[best[k]||4,4,1,2,3])if(v===undefined){v=this.id.get(put(f,t));u=f;}return[v,u];}):I.filter(i=>i!==syl[k].i).map(i=>[this.id.get(i),i]);
    for(const[v,n]of c)if(v!==undefined){const q=seq.slice();q[pos]=v;alts.push({k,w,n,q,pos});}});
  const ctx=[];for(let u=0;u<=seq.length;u++)ctx.push(this.ctx(seq,u));for(const a of alts)for(let u=a.pos;u<=Math.min(seq.length,a.pos+2);u++)ctx.push(this.ctx(a.q,u));
  const R=await this.table(H,ctx),b=this.viterbi(H,R,seq,false,g),out=syl.map(s=>({i:s.i,f:plain(s.f),gi:0,gf:0}));
  for(const a of alts){const d=this.viterbi(H,R,a.q,false,g)-b,o=out[a.k];if(a.w){if(d>margin&&d>o.gf){o.gf=d;o.f=a.n;}}else if(d>margin&&d>o.gi){o.gi=d;o.i=a.n;}}
  return out.map((o,k)=>{// on ne change qu'un des deux sons à la fois : le plus sûr
    const s=syl[k];let i=o.i,f=o.f;if(o.gi&&o.gf){if(o.gi>o.gf*1.6)f=plain(s.f);else if(o.gf>o.gi*1.6)i=s.i;}return{t:E.phon(i,f),same:i===s.i&&f===plain(s.f)};});};
})(typeof self!=="undefined"?self:globalThis);

;(function(G){
"use strict";
const E=G.Engine;
function hp(x,f,q){const w=2*Math.PI*f/16000,c=Math.cos(w),a=Math.sin(w)/(2*q),n=1+a,b0=(1+c)/2/n,b1=-(1+c)/n,a1=-2*c/n,a2=(1-a)/n,y=new Float32Array(x.length);let x1=0,x2=0,y1=0,y2=0;for(let i=0;i<x.length;i++){const v=b0*x[i]+b1*x1+b0*x2-a1*y1-a2*y2;x2=x1;x1=x[i];y2=y1;y1=v;y[i]=v;}return y;}
const lev=(x,g)=>{let m=0;for(const v of x)m=Math.max(m,Math.abs(v));if(m>0)for(let i=0;i<x.length;i++)x[i]*=g/m;return x;};
E.hp=hp;
// énergie de la voix par tranche de 10 ms, sans le grondement
E.voice=function(x){const y=hp(hp(x,400,.541),400,1.307),e=[];for(let i=0;i+160<=y.length;i+=160){let v=0;for(let k=0;k<160;k++)v+=y[i+k]*y[i+k];e.push(Math.sqrt(v/160));}return e;};
// morceaux parlés : [[début, fin], ...] en tranches de 10 ms
E.pieces=function(x,gap,hard){gap=gap||45;const e=E.voice(x),n=e.length,sm=e.map((_,i)=>{let s=0,c=0;for(let k=-2;k<=2;k++)if(e[i+k]!==undefined){s+=e[i+k];c++;}return s/c;}),so=sm.slice().sort((a,b)=>a-b),m=so[Math.floor(n*.99)]||0,fl=so[Math.floor(n*.15)]||0,th=hard?m*.3:Math.min(m*.3,Math.max(m*.07,fl*2.2)),o=[];let a=-1,z=0;
  for(let i=0;i<n;i++){if(sm[i]>th){if(a<0)a=i;z=i;}else if(a>=0&&i-z>=gap){if(z-a>=8)o.push([a,z+1]);a=-1;}}if(a>=0&&z-a>=8)o.push([a,z+1]);return o;};
E.clean=function(x){return lev(hp(hp(x,CUT,.541),CUT,1.307),.6);};
const CUT=90;
// prépare un enregistrement : grondement retiré, silences coupés. Plusieurs essais d'affilée -> plusieurs morceaux
E.takes=function(x){const y=E.clean(x),p=E.pieces(y);if(!p.length)return{all:y,list:[y]};const f=(a,b)=>lev(E.cut(y,a,b),.6),all=f(p[0][0],p[p.length-1][1]);const list=[all];if(p.length>1)list.push(...p.slice(-3).map(q=>f(q[0],q[1])));
  // bruit qui dure autour de la phrase : on resserre sur ce qui dépasse nettement
  if(p.some(q=>q[1]-q[0]>200))list.push(...E.pieces(y,30,true).sort((a,b)=>b[1]-b[0]-a[1]+a[0]).slice(0,2).map(q=>f(q[0],q[1])));
  return{all,list};};
E.cut=function(x,a,b){return x.slice(Math.max(0,(a-18)*160),Math.min(x.length,(b+18)*160));};
})(typeof self!=="undefined"?self:globalThis);
