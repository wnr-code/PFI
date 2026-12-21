import test from 'node:test';
import assert from 'node:assert/strict';
import {Observer,Equator,Horizon} from 'astronomy-engine';
import {prayers,isoDay,SITES} from '../src/lib/astro.js';

// Independently evaluate the solar centre without refraction at the returned
// instants. This is an internal geometry check using the same ephemeris, not an
// official prayer timetable or an independent astronomical observation.
function solarAltitude(site,time){
 const observer=new Observer(site.lat,site.lon,site.elev);
 const equ=Equator('Sun',time,observer,true,true);
 return Horizon(time,observer,equ.ra,equ.dec).altitude;
}
const sites=[SITES[0],SITES[6],{lat:51.5,lon:-.1,elev:0,offset:0},{lat:-33.9,lon:151.2,elev:20,offset:10}];
for(const date of ['2026-03-20','2026-06-21','2026-12-21']) test(`prayer altitude crossings and one-shadow geometry ${date}`,()=>{
 for(const site of sites){
  const times=Object.fromEntries(prayers(date,site).map(([id,,time])=>[id,time]));
  for(const [name,target,direction] of [['Subuh',-20,1],['Isya',-18,-1]]){
   const instant=times[name];
   if(!instant){assert.equal(site.lat,51.5);assert.equal(date,'2026-06-21');continue;}
   assert.ok(instant instanceof Date,`${site.lat} ${name}`);
   assert.equal(isoDay(instant,site),date);
   assert.ok(Math.abs(solarAltitude(site,instant)-target)<.002,`${site.lat} ${name}`);
   const before=solarAltitude(site,new Date(+instant-60000)),after=solarAltitude(site,new Date(+instant+60000));
   assert.ok(direction*(after-before)>0,`${site.lat} ${name} crossing direction`);
  }
  const noon=times.Zuhur,asr=times.Asar;assert.ok(noon instanceof Date && asr instanceof Date);
  assert.equal(isoDay(noon,site),date);assert.equal(isoDay(asr,site),date);
  assert.ok(asr>noon);
  const altNoon=solarAltitude(site,noon),altAsr=solarAltitude(site,asr);
  const shadow=alt=>1/Math.tan(alt*Math.PI/180);
  assert.ok(altNoon>0&&altAsr>0);
  assert.ok(Math.abs(shadow(altAsr)-shadow(altNoon)-1)<.0001,`${site.lat}: noon=${altNoon}, asr=${altAsr}`);
 }
});
