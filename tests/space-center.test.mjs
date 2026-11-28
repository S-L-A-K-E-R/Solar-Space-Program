import test from 'node:test';
import assert from 'node:assert/strict';
import {P} from '../src/physics.mjs';
import {S} from '../src/surface.mjs';
import {solarLighting,formatSolarHour} from '../src/space-center.mjs';

test('solar illumination agrees with the rotating surface normal',()=>{
 for(const body of ['Earth','Moon','Mars']){
  const site=S.launchSites(body)[0], t=P.epoch+123456;
  const l=solarLighting(body,t,site);
  const expected=Math.asin(P.dot(P.surfaceUnit(body,t,site.lat,site.lon),P.unit(P.sub(P.position('Sun',t),P.position(body,t)))))*180/Math.PI;
  assert.ok(Math.abs(l.elevation-expected)<1e-9);
  assert.deepEqual(l,solarLighting(body,t,site));
  assert.ok(l.hour>=0&&l.hour<24&&l.daylight>=0&&l.daylight<=1);
 }
});
test('Earth experiences all requested phases and night lamps fade with solar elevation',()=>{
 const site=S.launchSites('Earth')[0],values=Array.from({length:289},(_,i)=>solarLighting('Earth',P.epoch+i*300,site));
 for(const phase of ['Morning','Noon','Afternoon','Evening','Getting late','Complete night','Dawn'])assert.ok(values.some(l=>l.phase===phase),phase);
 const midday=values.reduce((a,b)=>a.elevation>b.elevation?a:b),midnight=values.reduce((a,b)=>a.elevation<b.elevation?a:b);
 assert.ok(midday.daylight>.95&&midday.lamps<.05);
 assert.ok(midnight.daylight<.05&&midnight.lamps>.95);
 const opposite={...site,lat:-site.lat,lon:site.lon+180};
 assert.ok(Math.abs(solarLighting('Earth',P.epoch,site).elevation+solarLighting('Earth',P.epoch,opposite).elevation)<1);
});
test('local solar clock wraps at midnight',()=>{
 assert.equal(formatSolarHour(0),'00:00');
 assert.equal(formatSolarHour(23.999),'23:59');
 assert.equal(formatSolarHour(24),'00:00');
 assert.equal(formatSolarHour(-.5),'23:30');
});
