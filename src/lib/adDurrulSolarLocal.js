// Ad-Durrul Aniq pp. 148–150: four-step local peak from manual P'1/P'2.
// These coefficients are user-supplied book values for the same site/elevation.
// Peak and conditional contact estimates do not establish local visibility.
const sin=x=>Math.sin(x*Math.PI/180),cos=x=>Math.cos(x*Math.PI/180),deg=x=>x*180/Math.PI;
function clock(hours){const n=Math.round(hours*360000),dayOffset=Math.floor(n/8640000),r=n-dayOffset*8640000;return {dayOffset,time:`${String(Math.floor(r/360000)).padStart(2,'0')}:${String(Math.floor(r%360000/6000)).padStart(2,'0')}:${((r%6000)/100).toFixed(2).padStart(5,'0')}`};}
function tahapLokal(input,offset){
  const {A0,A1,B0,B1,d0,d1,W0,W1,R0,R1,S0,S1,longitude,deltaT,P1,P2}=input;
  const A=A0+A1*offset,B=B0+B1*offset,d=d0+d1*offset,W=W0+W1*offset,R=R0+R1*offset,S=S0+S1*offset;
  if (![A,B,d,W,R,S].every(Number.isFinite)||Math.abs(d)>90||R<=0||Math.abs(offset)>4) throw new RangeError('Iterasi di luar rentang geometri atau lebih dari 4 jam dari TD.');
  const H=W+longitude-.00417807*deltaT,p=P2*sin(H),q=P1*cos(d)-P2*cos(H)*sin(d),r=P1*sin(d)+P2*cos(H)*cos(d);
  const dp=.01745329*W1*P2*cos(H),dq=.01745329*(W1*p*sin(d)-r*d1);
  const u=A-p,v=B-q,a=A1-dp,b=B1-dq,n2=a*a+b*b;
  if(!Number.isFinite(n2)||n2<1e-20) throw new RangeError('Laju bayangan terlalu kecil.');
  const correction=-(u*a+v*b)/n2;
  if (!Number.isFinite(correction)) throw new RangeError('Koreksi tidak terhingga.');
  return {offset,d,H,R,S,r,u,v,a,b,n2,correction};
 }
// Printed p. 151: strict inequalities; equality is intentionally left unknown.
// A small application tolerance prevents floating-point noise deciding a boundary.
export function jenisLokalMatahariKitab(magnitude,m,sp) {
 if (![magnitude,m,sp].every(Number.isFinite) || m<0) throw new RangeError('Nilai klasifikasi lokal tidak valid.');
 const epsilon=1e-12;
 if (magnitude < -epsilon) return 'none';
 if (magnitude <= epsilon) return null;
 const difference=m-Math.abs(sp);
 if (difference > epsilon) return 'partial';
 if (difference >= -epsilon || Math.abs(sp)<=epsilon) return null;
 return sp<0?'total':'annular';
}
export function puncakLokalMatahariKitab(input={}) {
 const {A0,A1,B0,B1,d0,d1,W0,W1,R0,R1,S0,S1,Z0,Z1,TD,deltaT,latitude,longitude,P1,P2}=input;
 const numbers=[A0,A1,B0,B1,d0,d1,W0,W1,R0,R1,S0,S1,Z0,Z1,TD,deltaT,latitude,longitude,P1,P2];
 if (!numbers.every(Number.isFinite) || TD<0||TD>24||Math.abs(deltaT)>86400||latitude < -90||latitude>90||longitude < -180||longitude>180||Math.abs(P1)>1.01||P2<0||P2>1.01||R0<=0||Z0<0||Z1<0) throw new RangeError('Elemen, koordinat, P′1 atau P′2 tidak valid.');
 if ((latitude<0&&P1>0)||(latitude>0&&P1<0)||(latitude===0&&Math.abs(P1)>1e-12)) throw new RangeError('Tanda P′1 tidak sesuai lintang; di khatulistiwa P′1 harus nol.');

 let offset=0;const trace=[];
 for(let i=0;i<4;i++){const s=tahapLokal(input,offset);trace.push(s);offset+=s.correction;}
 if (Math.abs(offset)>4 || Math.abs(trace[3].correction)>.001) throw new RangeError('Iterasi belum stabil atau di luar 4 jam dari TD; hasil ditolak.');
 // Source example uses values evaluated at tm3 before the final tiny correction.
 const s=trace[3],rp=s.R-s.r*Z0,sp=s.S-s.r*Z1,m=Math.hypot(s.u,s.v);
 if(!Number.isFinite(rp)||!Number.isFinite(sp)||rp<=0||rp+sp<=1e-12) throw new RangeError('Geometri magnitudo tidak valid.');
 const magnitude=(rp-m)/(rp+sp);
 const altitude=deg(Math.asin(Math.max(-1,Math.min(1,sin(latitude)*sin(s.d)+cos(latitude)*cos(s.d)*cos(s.H)))));
 const x=sin(s.d)*cos(latitude)-cos(s.d)*sin(latitude)*cos(s.H),y=-cos(s.d)*sin(s.H);
 const azimuth=Math.abs(latitude)===90||Math.hypot(x,y)<1e-12?null:((deg(Math.atan2(y,x))%360)+360)%360;
 return {trace,tk:offset,...clock(TD+offset-deltaT/3600),altitude,azimuth,magnitude,rp,sp,m,kind:jenisLokalMatahariKitab(magnitude,m,sp)};
}

// Book pp. 151–154: iterative partial contacts and symmetric central phase.
// Values are conditional on manually entered book coefficients and ΔT.
export function kontakLokalMatahariKitab(input={}) {
 const peak=puncakLokalMatahariKitab(input),s=peak.trace[3],{TD,deltaT,latitude,Z0}=input;
 const position=(d,H)=>{
  const altitude=deg(Math.asin(Math.max(-1,Math.min(1,sin(latitude)*sin(d)+cos(latitude)*cos(d)*cos(H)))));
  const x=sin(d)*cos(latitude)-cos(d)*sin(latitude)*cos(H),y=-cos(d)*sin(H);
  return {altitude,azimuth:Math.abs(latitude)===90||Math.hypot(x,y)<1e-12?null:((deg(Math.atan2(y,x))%360+360)%360)};
 };
 const n=Math.sqrt(s.n2),cross=s.a*s.v-s.u*s.b;
 const ratio=cross/(n*peak.rp);
 if (!peak.kind || peak.kind==='none' || Math.abs(ratio)>=1-1e-12) return {peak,partial:null,central:null};
 const half=peak.rp/n*Math.sqrt(1-ratio*ratio);
 function partialContact(sign){
  let offset=peak.tk+sign*half,last,correction;
  for(let i=0;i<2;i++){
   last=tahapLokal(input,offset);
   const radius=last.R-last.r*Z0,speed=Math.sqrt(last.n2),k=(last.a*last.v-last.u*last.b)/(speed*radius);
   if(!Number.isFinite(radius)||radius<=0||!Number.isFinite(k)||Math.abs(k)>=1-1e-12) return null;
   correction=last.correction+sign*radius/speed*Math.sqrt(1-k*k);
   offset+=correction;
  }
  if(!Number.isFinite(offset)||Math.abs(offset)>4||Math.abs(correction)>.001) return null;
  return {...clock(TD+offset-deltaT/3600),offset,...position(last.d,last.H)};
 }
 const start=partialContact(-1),end=partialContact(1);
 const partial=start&&end&&start.offset<peak.tk&&end.offset>peak.tk?{start,end}:null;
 let central=null;
 // The book does not specify exact equality or a zero shadow radius.
 if (partial && (peak.kind==='total'||peak.kind==='annular')){
  const y=cross/(n*peak.sp);
  if(Math.abs(y)<1-1e-12){
   const h=Math.abs(peak.sp/n)*Math.sqrt(1-y*y);
   if(Number.isFinite(h)&&h>0&&h<half&&h<peak.tk-partial.start.offset&&h<partial.end.offset-peak.tk){
    const contact=sign=>({...clock(TD+peak.tk+sign*h-deltaT/3600),...position(s.d,s.H+sign*h*15)});
    central={start:contact(-1),end:contact(1),halfDuration:h};
   }
  }
 }
 return {peak,partial,central};
}
