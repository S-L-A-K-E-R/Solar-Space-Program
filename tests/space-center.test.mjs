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

test('campus keeps launch infrastructure independent of Earth-only vegetation',async()=>{
 const {terrain}=await import('../src/space-center.mjs');
 const svg=terrain();
 assert.equal(svg,terrain());
 for(const zone of ['rollout-road','propellant-storage','utilities','parking','service-details'])assert.ok(svg.includes('data-zone="'+zone+'"'),zone);
 assert.ok(svg.includes('class="campus-trees"'));
 assert.ok(svg.includes('class="campus-rocks"'));
 const storage=svg.split('data-zone="propellant-storage"')[1].split('data-zone="utilities"')[0];
 assert.equal((storage.match(/fill="#d5dfdc"/g)||[]).length,4);
 assert.ok(!storage.includes('class="campus-trees"'));
});

import {routeAt,anchors,roads,taxiway,vehicleRoutes,onRoad,roadTiles,clearGround,onLand,bridges,plots,mountainHeight} from '../src/campus-3d.mjs';
test('3D solar direction is a unit vector in the local frame',()=>{
 for(const body of ['Earth','Moon','Mars'])for(let i=0;i<24;i++){
  const l=solarLighting(body,P.epoch+i*3600);
  assert.ok(Math.abs(Math.hypot(l.sunEast,l.sunNorth,l.sunUp)-1)<1e-8);
  assert.ok(Math.abs(l.sunUp-Math.sin(l.elevation*Math.PI/180))<1e-8);
 }
});
test('ambient routes interpolate at constant distance and wrap',()=>{
 const path=[[0,0],[10,0],[10,20],[0,20]];
 assert.deepEqual(routeAt(path,5),{x:5,z:0,heading:Math.PI/2});
 assert.deepEqual(routeAt(path,20),{x:10,z:10,heading:0});
 assert.deepEqual(routeAt(path,65),routeAt(path,5));
 assert.deepEqual(routeAt(path,-5),routeAt(path,55));
 assert.equal(Object.keys(anchors).length,6);
});

test('campus road surface joins bends and intersections without overlapping tiles',()=>{
 const segments=[[0,0,50,0],[50,0,50,50]],tiles=roadTiles(segments,22);
 assert.ok(onRoad(58,-8,segments));
 assert.ok(tiles.some(([x,z,a,b])=>x<=58&&a>=58&&z<=-8&&b>=-8));
 for(let i=0;i<tiles.length;i++)for(let j=i+1;j<tiles.length;j++){
  const [x,z,a,b]=tiles[i],[u,v,c,d]=tiles[j];
  assert.ok(Math.min(a,c)<=Math.max(x,u)||Math.min(b,d)<=Math.max(z,v));
 }
 assert.ok(onRoad(404,310));
 assert.ok(!onRoad(230,470));
 assert.ok(onRoad(618,470,[taxiway]));
});
test('ambient traffic follows the paved network and marked areas stay clear',()=>{
 for(const route of vehicleRoutes)for(let i=0;i<route.length;i++){
  const [x,z]=route[i],[a,b]=route[(i+1)%route.length];
  for(let j=0;j<=100;j++)assert.ok(onRoad(x+(a-x)*j/100,z+(b-z)*j/100),JSON.stringify([x,z,a,b,j]));
 }
 for(const [x,z] of [[404,310],[370,300],[780,90],[810,430],[-85,326],[585,325],[220,-60],[1140,164]])assert.equal(clearGround(x,z),false);
});

test('the expanded campus has dry facility plots and two bridged launch-island crossings',()=>{
 for(const [x,z,w,d] of plots)for(const dx of [0,w/2,w])for(const dz of [0,d/2,d])assert.ok(onLand(x+dx,z+dz),JSON.stringify([x+dx,z+dz]));
 assert.ok(!onLand(960,103));assert.ok(!onLand(960,235));
 for(const [x,z,a,b] of bridges){
  assert.ok(onLand(x,z));assert.ok(onLand(a,b));
  for(let j=0;j<=100;j++)assert.ok(onRoad(x+(a-x)*j/100,z+(b-z)*j/100));
 }
 for(const route of vehicleRoutes)for(let i=0;i<route.length;i++){
  const [x,z]=route[i],[a,b]=route[(i+1)%route.length];
  for(let j=0;j<=100;j++){const px=x+(a-x)*j/100,pz=z+(b-z)*j/100;assert.ok(onLand(px,pz)||onRoad(px,pz,bridges,35),JSON.stringify([px,pz]));}
 }
 assert.ok(anchors.control[0]<0&&anchors.contracts[0]<0&&anchors.pad[0]>1000&&anchors.lab[0]<1000);
});
test('mountain profiles are deterministic and decay to sea level',()=>{
 const peaks=[[0,0,100,100,400]];
 assert.equal(mountainHeight(0,0,peaks),400);
 assert.equal(mountainHeight(101,0,peaks),0);
 assert.ok(mountainHeight(50,0,peaks)>0&&mountainHeight(50,0,peaks)<400);
});

test('research camera has exact overview and focused endpoints with eased movement',async()=>{
 const {campusFocusPose,anchors}=await import('../src/campus-3d.mjs');
 const start=campusFocusPose(1.8,1600,0),end=campusFocusPose(1.8,1600,1);
 assert.deepEqual(start,{position:[0,688,1565],target:[0,25,-35]});
 assert.ok(end.target[0]>anchors.lab[0]-550);
 assert.ok(end.position[1]<start.position[1]);
 assert.deepEqual(campusFocusPose(1.8,1600,-1),start);
 assert.deepEqual(campusFocusPose(1.8,1600,2),end);
 const first=campusFocusPose(1.8,1600,.1),middle=campusFocusPose(1.8,1600,.5);
 assert.ok(first.position[0]<end.position[0]*.1);
 assert.ok(Math.abs(middle.position[0]-end.position[0]/2)<1e-8);
 for(const aspect of [.5,1,2,3])assert.ok(campusFocusPose(aspect,1600,1).position.every(Number.isFinite));
});
