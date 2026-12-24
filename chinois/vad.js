// Détecte quand tu commences et finis de parler, même avec le grondement de la route :
// on n'écoute que la bande de la voix (400 à 3800 Hz), où le moteur ne pèse presque rien.
(function(G){
"use strict";
function biquad(type,f,sr,q){const w=2*Math.PI*f/sr,c=Math.cos(w),a=Math.sin(w)/(2*q),n=1+a;const b=type==="hp"?[(1+c)/2,-(1+c),(1+c)/2]:[(1-c)/2,1-c,(1-c)/2];
  let x1=0,x2=0,y1=0,y2=0;const b0=b[0]/n,b1=b[1]/n,b2=b[2]/n,a1=-2*c/n,a2=(1-a)/n;return v=>{const y=b0*v+b1*x1+b2*x2-a1*y1-a2*y2;x2=x1;x1=v;y2=y1;y1=y;return y;};}
class Vad{
  constructor(sr){this.sr=sr;this.f=[biquad("hp",400,sr,.541),biquad("hp",400,sr,1.307),biquad("lp",3800,sr,.707)];this.floor=[];this.noise=.0005;this.reset({});}
  reset(o){this.wait=o.wait||8000;this.max=o.max||8000;this.hang=o.hang||700;this.on=false;this.t=0;this.hot=0;this.quiet=0;this.voiced=0;this.loud=0;this.dur=0;this.last=[];this.since=0;}
  // renvoie "avant" (rien encore), "debut", "parle", "faux" (petit bruit), "fin", "rien"
  push(x){const F=this.f,ms=x.length/this.sr*1000;let e=0;for(let i=0;i<x.length;i++){let v=x[i];v=F[2](F[1](F[0](v)));e+=v*v;}e=Math.sqrt(e/x.length);this.e=e;this.t+=ms;
    if(!this.on){this.floor.push(e);if(this.floor.length*ms>3500)this.floor.shift();const s=this.floor.slice().sort((a,b)=>a-b);this.noise=s[Math.floor(s.length*.35)];}
    const start=Math.max(this.noise*3,.0009);this.level=Math.min(1,e/(start*4));
    if(!this.on){if(e>start){this.hot+=ms;if(this.hot>=80){this.on=true;this.loud=e;this.voiced=this.hot;this.quiet=0;this.dur=this.hot;this.last=[e];return"debut";}}else this.hot=0;return this.t>this.wait?"rien":"avant";}
    this.dur+=ms;this.loud=Math.max(this.loud,e);this.last.push(e);if(this.last.length*ms>1100)this.last.shift();
    // le bruit peut monter pendant que tu parles : le creux récent sert aussi de repère
    const low=this.last.length*ms>600?Math.min(...this.last)*1.7:0,th=Math.max(this.noise*1.9,this.loud*.1,Math.min(low,this.loud*.4));
    if(e>th){this.voiced+=ms;this.quiet=0;}else this.quiet+=ms;
    if(this.quiet>=this.hang||this.dur>this.max){const v=this.voiced;if(v<130){this.on=false;this.hot=0;this.floor.push(...this.last.slice(-8));return"faux";}this.floor.push(...this.last.slice(-Math.floor(this.quiet/ms)||-1));return"fin";}
    return"parle";}
}
G.Vad=Vad;G.biquadVoix=biquad;if(typeof module!=="undefined")module.exports={Vad,biquad};
})(typeof self!=="undefined"?self:globalThis);
