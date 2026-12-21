/** Ad-Durrul Aniq, translation p. 203: manual lunar elements and global peak.
 * TD is decimal ET hours, deltaT is ET−UT in seconds. Distances must use the
 * same units as the printed table, rates per hour. No local visibility/contact.
 */
export function puncakGerhanaBulanKitab(input = {}) {
  const {x0,y0,x1,y1,L10,L11,L20,L21,Sc0,Sc1,TD,deltaT} = input;
  if (![x0,y0,x1,y1,L10,L11,L20,L21,Sc0,Sc1,TD,deltaT].every(Number.isFinite) || TD < 0 || TD > 24 || Math.abs(deltaT)>86400 || Sc0<=0) {
    throw new RangeError('Isi elemen dengan angka: TD 0–24 jam, Sc0 positif, dan ΔT antara −86400 hingga 86400 detik.');
  }
  const n2=x1*x1+y1*y1, n=Math.sqrt(n2);
  if (!Number.isFinite(n2) || n<1e-10) throw new RangeError('Gerak bayangan tidak valid untuk menentukan puncak.');
  const T=-(x0*x1+y0*y1)/n2, utHours=TD+T-deltaT/3600;
  const L1=L10+L11*T, L2=L20+L21*T, Sc=Sc0+Sc1*T;
  const m=Math.hypot(x0+x1*T,y0+y1*T);
  const magnitudeP=(L1-m)/(2*Sc), magnitudeU=(L2-m)/(2*Sc);
  if (![T,utHours,L1,L2,Sc,m,magnitudeP,magnitudeU].every(Number.isFinite) || Math.abs(T)>24 || Sc<=0 || L2<0 || L1<L2) {
    throw new RangeError('Elemen menghasilkan geometri tidak valid atau puncak lebih dari 24 jam dari TD.');
  }
  // The source leaves Mag P=0 and Mag U=0 unspecified: do not guess a type.
  let kind=null;
  if (magnitudeP<0) kind='none';
  else if (magnitudeP>0 && magnitudeU<0) kind='penumbral';
  else if (magnitudeU>0 && magnitudeU<1) kind='partial';
  else if (magnitudeU>=1) kind='total';
  const totalHundredths=Math.round(utHours*360000);
  const dayOffset=Math.floor(totalHundredths/8640000), inDay=totalHundredths-dayOffset*8640000;
  const h=Math.floor(inDay/360000), min=Math.floor(inDay%360000/6000), sec=(inDay%6000)/100;
  const time=`${String(h).padStart(2,'0')}:${String(min).padStart(2,'0')}:${sec.toFixed(2).padStart(5,'0')}`;
  return {n2,n,T,utHours,dayOffset,time,L1,L2,Sc,m,magnitudeP,magnitudeU,kind};
}
