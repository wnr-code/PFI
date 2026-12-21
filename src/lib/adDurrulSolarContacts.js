import {puncakGerhanaMatahariKitab} from './adDurrulSolarPeak.js';
const cos=d=>Math.cos(d*Math.PI/180);
function clock(hours) {const total=Math.round(hours*360000),dayOffset=Math.floor(total/8640000),n=total-dayOffset*8640000;return {dayOffset,time:`${String(Math.floor(n/360000)).padStart(2,'0')}:${String(Math.floor(n%360000/6000)).padStart(2,'0')}:${((n%6000)/100).toFixed(2).padStart(5,'0')}`};}
// Conditional worksheet only: the caller supplies a verified hybrid assumption.
// Source pp. 88–90 does not resolve global type classification on its own.
export function kontakGlobalMatahariKitab(input={}, hybrid) {
 if (typeof hybrid!=='boolean') throw new RangeError('Pilih secara sadar asumsi koreksi hibrid.');
 const {A0,B0,A1,B1,d0,d1,S0,TD,deltaT}=input;
 if (![d0,d1].every(Number.isFinite)) throw new RangeError('Isi d0 dan d1 dari baris yang sama.');
 const p=puncakGerhanaMatahariKitab(input),d=d0+d1*p.tm;
 if (Math.abs(d)>90) throw new RangeError('Deklinasi tidak valid.');
 const rho=Math.sqrt(1-.0066944782*cos(d)),cross=(A0*B1-B0*A1)/p.n;
 const phase=relative=>clock(TD+relative-deltaT/3600);
 const safeRatio=(a,b)=>Math.abs(b)>1e-12 && Math.abs(a/b)<1-1e-12 ? a/b : null;
 const uRatio=S0===0?null:safeRatio(cross,S0+(S0<0?-rho:rho));
 function pair(kind){
  const ratio=kind==='umbra'?uRatio:safeRatio(cross,1);
  if(ratio===null)return null;
  const duration=Math.sqrt(1-ratio*ratio)/p.n;
  if (!Number.isFinite(duration)||duration>24) return null;
  let correction=0;
  if(hybrid){
   if(kind==='umbra') correction=duration-duration*(S0+1.0025);
   else {
    const corrected=safeRatio(ratio,S0+rho);
    if(corrected===null)return null;
    correction=duration-Math.sqrt(1-corrected*corrected)/p.n;
   }
  }
  if(!Number.isFinite(correction) || duration-correction<=0) return null;
  return {halfDuration:duration,correction,start:phase(p.tm-duration+correction),end:phase(p.tm+duration-correction)};
 }
 return {umbra:pair('umbra'),central:pair('central')};
}
