import {puncakGerhanaMatahariKitab} from './adDurrulSolarPeak.js';
const rad=x=>x*Math.PI/180, deg=x=>x*180/Math.PI;
const sin=x=>Math.sin(rad(x)),cos=x=>Math.cos(rad(x));
const signed=x=>((x+180)%360+360)%360-180;
function clock(hours){const n=Math.round(hours*360000),dayOffset=Math.floor(n/8640000),r=n-dayOffset*8640000;return {dayOffset,time:`${String(Math.floor(r/360000)).padStart(2,'0')}:${String(Math.floor(r%360000/6000)).padStart(2,'0')}:${((r%6000)/100).toFixed(2).padStart(5,'0')}`};}
// Printed pp. 84–85 and 87–88; one set of approximate global contacts.
// This does not decide whether an eclipse occurs or is locally visible.
export function penumbraGlobalKitab(input={}) {
 const {A0,A1,B0,B1,d0,d1,W0,W1,TD,deltaT}=input;
 if (![d0,d1,W0,W1].every(Number.isFinite)) throw new RangeError('Isi d0, d1, W0 dan W1 dari baris yang sama.');
 const p=puncakGerhanaMatahariKitab(input),dPeak=d0+d1*p.tm;
 if (Math.abs(dPeak)>90) throw new RangeError('Deklinasi tidak valid.');
 // Follow p.85's rho0 = sqrt(1-c cos d), as its worked examples do.
 const rho0=Math.sqrt(1-.0066944782*cos(dPeak));
 const cross=(A0*B1-B0*A1)/p.n,ratio=cross/(p.R+rho0);
 if (!Number.isFinite(ratio) || Math.abs(ratio)>=1-1e-12) throw new RangeError('Batas penumbra tidak ditentukan atau tidak berpotongan dalam rumus ini.');
 const psi=Math.asin(ratio),tp=(p.R+1)*Math.cos(psi)/p.n;
 if (!Number.isFinite(tp)||tp<=0||tp>24) throw new RangeError('Durasi penumbra di luar batas keselamatan.');
 function contact(offset){
  const A=A0+A1*offset,B=B0+B1*offset,d=d0+d1*offset,W=W0+W1*offset;
  if (![A,B,d,W].every(Number.isFinite)||Math.abs(d)>90) throw new RangeError('Geometri kontak tidak valid.');
  const a=6378137,b=6356752,rho1=Math.hypot(sin(d),(b/a)*cos(d)),y=B/rho1,m=Math.hypot(A,y);
  if(m<1e-12) throw new RangeError('Koordinat kontak tidak terdefinisi.');
  const x=A/m,y2=y/m,dPrime=Math.atan2(sin(d),(b/a)*cos(d));
  const value=y2*Math.cos(dPrime);
  if (Math.abs(value)>1+1e-12) throw new RangeError('Lintang kontak tidak valid.');
  const phi=Math.asin(Math.max(-1,Math.min(1,value))),latitude=deg(Math.atan2(a*Math.sin(phi),b*Math.cos(phi)));
  const x2=-y2*Math.sin(dPrime);
  if(Math.hypot(x,x2)<1e-12 || Math.abs(cos(latitude))<1e-12) throw new RangeError('Bujur kontak tidak terdefinisi.');
  const longitude=signed(deg(Math.atan2(x,x2))-W+.004178*deltaT);
  return {offset, ...clock(TD+offset-deltaT/3600),latitude,longitude};
 }
 return {psi:deg(psi),tp,rho0,start:contact(p.tm-tp),end:contact(p.tm+tp)};
}
