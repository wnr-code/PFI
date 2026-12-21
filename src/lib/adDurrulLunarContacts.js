import {puncakGerhanaBulanKitab} from './adDurrulLunarPeak.js';

const rad = x => x*Math.PI/180;
const degrees = x => x*180/Math.PI;
const norm = x => ((x%360)+360)%360;
const sin = x => Math.sin(rad(x));
const cos = x => Math.cos(rad(x));
function clock(hours) {
  const hundredths=Math.round(hours*360000), dayOffset=Math.floor(hundredths/8640000), hday=hundredths-dayOffset*8640000;
  return {dayOffset,time:`${String(Math.floor(hday/360000)).padStart(2,'0')}:${String(Math.floor(hday%360000/6000)).padStart(2,'0')}:${((hday%6000)/100).toFixed(2).padStart(5,'0')}`};
}
// Translation pp. 203–205: linear elements and symmetric contact estimates.
// Returned altitude is geometric book-model altitude, not local visibility.
export function kontakGerhanaBulanKitab(input={}) {
  const {L30,L31,M0,M1,dm0,dm1,latitude,longitude,deltaT}=input;
  if (![L30,L31,M0,M1,dm0,dm1,latitude,longitude].every(Number.isFinite) || latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180 || dm0 < -90 || dm0 > 90) throw new RangeError('Isi elemen tambahan dan koordinat lokasi yang valid.');
  const peak=puncakGerhanaBulanKitab(input);
  const L3=L30+L31*peak.T;
  if (!Number.isFinite(L3) || L3<0 || L3>peak.L2) throw new RangeError('Elemen menghasilkan radius fase total tidak valid.');
  const delta=(input.x0*input.y1-input.y0*input.x1)/peak.n;
  const H=M0+M1*peak.T+longitude-0.00417807*deltaT;
  const dm=dm0+dm1*peak.T;
  function position(offset){
    const hourAngle=H+M1*offset, dec=dm+dm1*offset;
    if (!Number.isFinite(hourAngle) || !Number.isFinite(dec) || dec < -90 || dec > 90) throw new RangeError('Deklinasi kontak di luar rentang yang valid.');
    const altitude=degrees(Math.asin(Math.max(-1,Math.min(1,sin(latitude)*sin(dec)+cos(latitude)*cos(dec)*cos(hourAngle)))));
    const x=sin(dec)*cos(latitude)-cos(dec)*sin(latitude)*cos(hourAngle),y=-cos(dec)*sin(hourAngle);
    return {altitude,azimuth:Math.hypot(x,y)<1e-12?null:norm(degrees(Math.atan2(y,x)))};
  }
  function contact(offset){return {offsetHours:offset,...clock(peak.utHours+offset),...position(offset)};}
  const groups={};
  for (const [name,radius,allowed] of [
    ['penumbra',peak.L1,['penumbral','partial','total'].includes(peak.kind)],
    ['umbra',peak.L2,['partial','total'].includes(peak.kind)],
    ['total',L3,peak.kind==='total'],
  ]) {
    const discriminant=radius*radius-delta*delta;
    // At a tangency, or at source classification boundaries, do not infer a duration.
    if (!allowed || discriminant<=0) {groups[name]=null;continue;}
    const halfDuration=Math.sqrt(discriminant)/peak.n;
    if (!Number.isFinite(halfDuration) || halfDuration>24) throw new RangeError('Durasi kontak di luar batas keselamatan.');
    groups[name]={halfDuration,start:contact(-halfDuration),end:contact(halfDuration)};
  }
  return {peak,L3,delta,H,dm,midpoint:contact(0),groups};
}
