import test from 'node:test';import assert from 'node:assert/strict';import {M} from '../src/map-camera.mjs';
import {P} from '../src/physics.mjs';
const cam=()=>({target:[0,0,0],scale:100,azimuth:0,tilt:0,x:0,y:0});
test('perspective rejects rear points and segments; clips crossing and offscreen lines',()=>{const f=M.frame(cam(),800,600);assert.deepEqual(f.point([0,0,0]).slice(0,2),[400,300]);assert.equal(f.point([0,0,200]),null);assert.equal(f.segment([0,0,200],[1,0,300]),null);assert.equal(f.segment([1000,0,0],[2000,0,0]),null);const s=f.segment([0,0,0],[0,0,200]);assert.ok(s&&s.hi<1&&s.b[2]>=f.near*.99999);assert.ok(s.a.every(Number.isFinite)&&s.b.every(Number.isFinite))});
test('full pitch rotation passes both poles and wraps',()=>{const c=cam();M.rotate(c,0,Math.PI/.007);const f=M.frame(c,800,600);assert.ok(f.eye[2]<0);assert.ok(f.point([0,0,200]));assert.equal(f.point([0,0,-200]),null);M.rotate(c,0,Math.PI/.007);assert.ok(Math.abs(M.frame(c,800,600).eye[2]-Math.sqrt(3)*100)<1e-8)});
test('world pan moves eye and target together; perspective hit fraction corrected',()=>{const c=cam(),f=M.frame(c,800,600);M.pan(c,100,0,800,600);const g=M.frame(c,800,600);assert.ok(g.eye[0]<f.eye[0]);assert.ok(g.point([0,0,0])[0]>400);assert.equal(M.fraction({a:[0,0,10],b:[1,0,30],lo:0,hi:1},.5),.25)});

test('close optical zoom keeps the eye outside the globe and preserves target-plane scale across the transition',()=>{
 const minimum=200,tan=Math.tan(Math.PI/6);
 const at=nominal=>M.frame({...cam(),scale:tan*nominal},800,600,minimum);
 for(const nominal of [1,100,160,185,200,215,240,300]){
  const frame=at(nominal),edge=frame.point([tan*nominal,0,0]);
  assert.ok(frame.distance>=minimum&&frame.distance>=nominal);
  assert.ok(Math.abs(edge[0]-700)<1e-9,'same metres per pixel at the planning target');
 }
 assert.equal(at(1).distance,minimum);assert.equal(at(300).distance,300);
 for(const boundary of [160,240]){
  const left=at(boundary).distance-at(boundary-.01).distance;
  const right=at(boundary+.01).distance-at(boundary).distance;
  assert.ok(Math.abs(left-right)<1e-5,'zoom speed remains continuous');
 }
});

test('orbital vessel close-up looks outward and trails the local velocity',()=>{
 const t=P.epoch;
 for(const name of ['Earth','Mars','Moon','Jupiter']){
  const b=P.byName[name],r=b.radius+250_000;
  for(const [radial,tangent] of [[[1,0,0],[0,1,0]],[[0,0,1],[1,0,0]],[[0,-1,0],[0,0,-1]]]){
   for(const direction of [1,-1]){
    const prograde=P.mul(tangent,direction);
    const state={t,status:'flight',p:P.add(P.position(name,t),P.mul(radial,r)),v:P.add(P.velocity(name,t),P.mul(prograde,Math.sqrt(b.mu/r)))};
    const orientation=M.vesselCloseupOrientation(state);
    assert.ok(orientation,name);
    const camera={...cam(),...orientation,target:P.mul(radial,r),scale:50_000};
    const frame=M.frame(camera,800,600);
    assert.ok(Math.abs(P.dot(frame.back,radial)-Math.SQRT1_2)<1e-8);
    assert.ok(Math.abs(P.dot(frame.back,prograde)+Math.SQRT1_2)<1e-8);
    assert.ok(P.len(frame.eye)>r,'camera is farther from the planet than the vessel');
    assert.ok(frame.point(camera.target).slice(0,2).every((x,i)=>Math.abs(x-[400,300][i])<1e-8));
   }
  }
 }
});
test('close-up leaves orientation unchanged for escape, impact, landed and solar trajectories',()=>{
 const t=P.epoch,b=P.byName.Earth,r=b.radius+250_000,p=P.add(P.position('Earth',t),[r,0,0]),v=P.velocity('Earth',t),speed=Math.sqrt(b.mu/r);
 const state={t,p,status:'flight',v:P.add(v,[0,speed,0])};
 for(const s of [{...state,status:'landed'},{...state,v:P.add(v,[0,2*speed,0])},{...state,v:P.add(v,[0,speed*.2,0])},{...state,p:[P.AU*2,0,0],v:[0,Math.sqrt(P.byName.Sun.mu/(P.AU*2)),0]}]){
  assert.equal(M.vesselCloseupOrientation(s),null);
 }
});

test('orbit-follow transports the camera around the body without resetting manual rotation',()=>{
 const t=P.epoch,b=P.byName.Earth,r=b.radius+250000,speed=Math.sqrt(b.mu/r);
 const at=(theta,time)=>({status:'flight',t:time,p:P.add(P.position(b.name,time),[r*Math.cos(theta),r*Math.sin(theta),0]),v:P.add(P.velocity(b.name,time),[-speed*Math.sin(theta),speed*Math.cos(theta),0])});
 const start=at(0,t),camera={...cam(),...M.vesselCloseupOrientation(start)};
 M.rotate(camera,32,-45);
 const initial=M.orbitalFrame(start,b.name),back=M.basis(camera.azimuth,camera.tilt).back;
 const components=[P.dot(back,initial.radial),P.dot(back,initial.tangent),P.dot(back,initial.normal)];
 let previous=initial;
 for(let i=1;i<=16;i++){
  const state=at(i*Math.PI/8,t+i*300),next=M.orbitalFrame(state,b.name);
  assert.ok(M.followOrbit(camera,previous,next));
  const aim=M.basis(camera.azimuth,camera.tilt).back;
  [next.radial,next.tangent,next.normal].forEach((axis,j)=>assert.ok(Math.abs(P.dot(aim,axis)-components[j])<1e-8));
  previous=next;
 }
});
