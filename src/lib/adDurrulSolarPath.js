// Ad-Durrul Aniq, printed pp. 91–92: one candidate central-axis point.
// This is not a classification, local contact calculation or visibility test.
const rad=x=>x*Math.PI/180, deg=x=>x*180/Math.PI;
const sin=x=>Math.sin(rad(x)),cos=x=>Math.cos(rad(x));
const signed=x=>((x+180)%360+360)%360-180;
export function titikJalurSentralKitab(input={}) {
 const {A0,A1,B0,B1,d0,d1,W0,W1,TD,deltaT,utHours}=input;
 if (![A0,A1,B0,B1,d0,d1,W0,W1,TD,deltaT,utHours].every(Number.isFinite) || TD<0 || TD>24 || Math.abs(deltaT)>86400 || utHours < -24 || utHours > 48) throw new RangeError('Isi elemen, TD, ΔT, dan jam UT relatif tanggal TD yang valid.');
 const tm=utHours+deltaT/3600-TD;
 // Explicit guard against extrapolating the table's linear elements too far.
 if (Math.abs(tm)>4) throw new RangeError('Jam UT lebih dari 4 jam dari TD; lembar ini menolak ekstrapolasi elemen.');
 const A=A0+A1*tm,B=B0+B1*tm,d=d0+d1*tm,W=W0+W1*tm;
 if (![A,B,d,W].every(Number.isFinite) || Math.abs(d)>90) throw new RangeError('Elemen menghasilkan deklinasi atau koordinat yang tidak valid.');
 const a=6378137,b=6356752,c=0.0066944782;
 const rho=Math.sqrt(1-c*cos(d)**2),y=B/rho;
 const inside=1-A*A-y*y;
 // Do not extrapolate a point outside, or exactly tangent to, the ellipsoid.
 if (!(inside>1e-12)) throw new RangeError('Sumbu bayangan tidak memotong permukaan dalam model ini atau tepat di batas.');
 const m=Math.sqrt(inside),ds=sin(d)/rho,dc=Math.sqrt(1-c)*cos(d)/rho;
 const v=y*dc+m*ds;
 if (Math.abs(v)>1+1e-12) throw new RangeError('Geometri lintang tidak valid.');
 const phi1=deg(Math.asin(Math.max(-1,Math.min(1,v))));
 const latitude=deg(Math.atan2(a*sin(phi1),b*cos(phi1)));
 const x=-y*ds+m*dc;
 if (Math.hypot(A,x)<1e-12 || Math.abs(Math.cos(rad(latitude)))<1e-12) throw new RangeError('Bujur tidak terdefinisi pada geometri ini.');
 const theta=deg(Math.atan2(A,x)),longitude=signed(theta-W+0.004178*deltaT);
 // Printed p.92 uses t=W+longitude, even though its longitude formula
 // includes +0.004178 ΔT. Preserve that value and separately expose the
 // θ-consistent alternative; the two conventions must not be conflated.
 const horizontal=hourAngle=>{
  const altitude=deg(Math.asin(Math.max(-1,Math.min(1,sin(latitude)*sin(d)+cos(latitude)*cos(d)*cos(hourAngle)))));
  const north=sin(d)*cos(latitude)-cos(d)*sin(latitude)*cos(hourAngle),east=-cos(d)*sin(hourAngle);
  const azimuth=Math.hypot(north,east)<1e-12?null:(deg(Math.atan2(east,north))+360)%360;
  return {altitude,azimuth};
 };
 const book=horizontal(W+longitude),thetaConsistent=horizontal(theta);
 return {tm,A,B,d,W,rho,y,m,latitude,longitude,altitude:book.altitude,azimuth:book.azimuth,thetaConsistent};
}

// Printed p. 92: geometric central-axis duration, width and magnitude.
// Formulas use linear elements at the chosen time; they do not classify an eclipse.
export function ukuranJalurSentralKitab(input={}) {
 const {R0,R1,S0,S1,Z0,Z1,A1,B1,d1,W1}=input;
 if (![R0,R1,S0,S1,Z0,Z1].every(Number.isFinite) || R0<=0 || Z0<0 || Z1<0) throw new RangeError('Isi R, S, Z0 dan Z1 yang valid dari baris tabel yang sama.');
 const point=titikJalurSentralKitab(input);
 const {tm,A,B,d,rho,y,m}=point,c=0.0066944782;
 const R=R0+R1*tm,S=S0+S1*tm;
 const rho2=Math.sqrt(1-c*sin(d)**2),ds2=c*sin(d)*cos(d)/(rho*rho2),dc2=Math.sqrt(1-c)/(rho*rho2);
 const zeta=rho2*(m*dc2-y*ds2),mu=W1*Math.PI/180;
 const xi=(-B*sin(d)+zeta*cos(d))*mu,eta=(W1*A*sin(d)-d1*zeta)*Math.PI/180;
 const L1=R-zeta*Z0,L2=S-zeta*Z1,ns=A1-xi,nc=B1-eta,n=Math.hypot(ns,nc);
 if (![R,S,zeta,xi,eta,L1,L2,n].every(Number.isFinite) || R<=0 || L1<=0 || L1+L2<=0 || n<1e-10 || Math.abs(L2)<1e-12) throw new RangeError('Geometri lebar atau magnitudo tidak valid atau tepat pada batas.');
 const k=Math.hypot(m,(A*ns+B*nc)/n);
 if (!Number.isFinite(k) || k<1e-10) throw new RangeError('Lebar tidak terdefinisi pada geometri ini.');
 const durationHours=2*Math.abs(L2)/n,widthKm=12756*Math.abs(L2)/k,magnitude=(L1-L2)/(L1+L2);
 if (![durationHours,widthKm,magnitude].every(Number.isFinite) || durationHours>24 || widthKm>12756 || magnitude<0) throw new RangeError('Ukuran jalur di luar batas keselamatan lembar ini.');
 return {point,R,S,rho2,zeta,L1,L2,n,k,durationHours,widthKm,magnitude};
}

// Printed pp. 92–94: boundary points for a single selected instant.
// A missing intersection is reported as null, never clamped to the horizon.
// north/south retain the source branch names, not a guarantee of latitude order.
export function batasJalurSentralKitab(input={}) {
 const size=ukuranJalurSentralKitab(input),{point,L1,L2}=size;
 const {A,B,d,W,rho}=point,{A1,B1,W1,Z0,Z1,deltaT}=input;
 const c=0.0066944782,a=6378137,b=6356752,ds=sin(d)/rho,dc=Math.sqrt(1-c)*cos(d)/rho,mu=W1*Math.PI/180;
 const ap=-B1+mu*A*sin(d);
 function boundaries(radius,z,central) {
   const bp=A1+mu*B*sin(d)+mu*radius*z*cos(d);
   if (Math.hypot(ap,bp)<1e-12) return {north:null,south:null};
   const q=Math.atan2(ap,bp),xi=A-radius*Math.sin(q);
   // Source's penumbral η is not divided by rho; central η is.
   const deviation=central?Math.abs(radius)*Math.cos(q):radius*Math.cos(q);
   const points=[central?(B+deviation)/rho:B+deviation,central?(B-deviation)/rho:B-deviation];
   const locate=eta=>{
     const disc=1-xi*xi-eta*eta;
     if (!(disc>1e-12)) return null;
     const zeta=-eta*ds+Math.sqrt(disc)*dc,v=eta*dc+Math.sqrt(disc)*ds;
     if (Math.abs(v)>1+1e-12 || Math.hypot(xi,zeta)<1e-12) return null;
     const phi1=deg(Math.asin(Math.max(-1,Math.min(1,v))));
     const latitude=deg(Math.atan2(a*sin(phi1),b*cos(phi1)));
     if (Math.abs(cos(latitude))<1e-12) return null;
     const longitude=signed(deg(Math.atan2(xi,zeta))-W+0.004178*deltaT);
     return {latitude,longitude};
   };
   return {north:locate(points[0]),south:locate(points[1])};
 }
 return {central:boundaries(L2,Z1,true),penumbra:boundaries(L1,Z0,false)};
}
