import test from 'node:test';
import assert from 'node:assert/strict';
import {P} from '../src/physics.mjs';
import {preview,coastWindow,dragPreview,trackSection} from '../src/flight-preview.mjs';

const design={dry:4000,fuel:8000,energy:100,solar:2,draw:.5,thrust:180000,isp:330,area:5,range:2e11};
const state=P.launch(P.epoch,design,'Earth',true);
const query={state,design,nodes:[],seconds:7200,auto:true};
const radius=P.byName.Earth.radius+250000;
const period=2*Math.PI*Math.sqrt(radius**3/P.byName.Earth.mu);

test('Auto integrates one circular orbit and shares the no-burn baseline',()=>{
 const result=preview(query);
 assert.ok(Math.abs(result.seconds-period)<.01);
 assert.equal(result.plan,result.coast);
 assert.equal(result.plan.limited,false);
 const last=result.plan.points.at(-1);
 const relative=s=>P.sub(s.p,P.position('Earth',s.t));
 assert.ok(P.len(P.sub(relative(last),relative(state)))<1000);
});

test('Auto measures the coast from burnout and follows a burn into escape',()=>{
 const burn={kind:'burn',start:state.t+60,duration:20,throttle:1,pitch:90,yaw:0,ref:'Earth',frame:'prograde'};
 for(const escaping of [false,true]){
  const engine=escaping?{...design,thrust:3e6,isp:5000}:design;
  const result=preview({...query,design:engine,nodes:[burn]});
  const after=result.plan.points.find(s=>s.t===burn.start+burn.duration);
  assert.ok(after);
  assert.ok(Math.abs(result.seconds-80-coastWindow(after))<.001);
  if(escaping){assert.ok(P.orbit(after,'Earth').eccentricity>=1);assert.equal(result.seconds,7280)}
  else assert.ok(result.seconds>period+80);
 }
});

test('manual duration remains exact and can reuse a matching baseline',()=>{
 const result=preview({...query,auto:false,seconds:21600,cachedSeconds:21600});
 assert.equal(result.plan.end,state.t+21600);
 assert.equal(result.reuse,true);
 assert.equal(result.coast,null);
});

test('the chosen escape horizon starts at burnout and leaves bound orbits on Auto',()=>{
 const burn={kind:'burn',start:state.t+60,duration:20,throttle:1,pitch:90,yaw:0,ref:'Earth',frame:'prograde'};
 const engine={...design,thrust:3e6,isp:5000};
 const escaping=preview({...query,design:engine,nodes:[burn],escapeSeconds:21600});
 assert.equal(escaping.seconds,21680);
 assert.equal(escaping.plan.end,burn.start+burn.duration+21600);
 const after=P.sample(escaping.plan,burn.start+burn.duration);
 for(const seconds of [7200,21600,P.DAY,7*P.DAY,30*P.DAY]){
  assert.equal(coastWindow(after,seconds),seconds);
  assert.ok(Math.abs(coastWindow(state,seconds)-period)<.01);
 }
 const long=dragPreview({...query,design:engine,nodes:[{...burn,start:state.t}],escapeSeconds:30*P.DAY});
 assert.equal(long.end,state.t+burn.duration+30*P.DAY);
 assert.equal(long.limited,false);
 const fixed=preview({...query,auto:false,seconds:7200,escapeSeconds:21600});
 assert.equal(fixed.plan.end,state.t+7200);
});

test('the live path responds to vector changes and resolves to the finite-burn forecast',()=>{
 const burn={start:state.t,duration:20,throttle:.75,pitch:90,yaw:0,ref:'Earth',frame:'prograde'};
 const q={...query,nodes:[burn]},live=dragPreview(q),full=preview(q).plan;
 assert.equal(live.points[0].t,burn.start);
 assert.ok(live.steps<full.steps/5);
 for(const dt of [50,600,2000,5000]){
  assert.ok(P.len(P.sub(P.sample(live,state.t+dt).p,P.sample(full,state.t+dt).p))<300);
 }
 const reversed=dragPreview({...q,nodes:[{...burn,frame:'retrograde'}]});
 assert.ok(P.len(P.sub(P.sample(live,state.t+500).p,P.sample(reversed,state.t+500).p))>100000);
 const fixed=dragPreview({...q,auto:false,seconds:30*P.DAY});
 assert.ok(fixed.limited&&fixed.steps<=160&&fixed.points.length>20);
 assert.ok(fixed.points.every(s=>s.p.every(Number.isFinite)));
});

test('an incoming guide samples both allowed endpoints and stops at the available coast',()=>{
 const plan=P.predict(state,design,[],600),from=state.t+81.25,to=state.t+422.75;
 const section=trackSection(plan,from,to);
 assert.deepEqual(section[0],P.sample(plan,from));
 assert.deepEqual(section.at(-1),P.sample(plan,to));
 assert.ok(section.every((s,i)=>i===0||s.t>section[i-1].t));
 assert.deepEqual(trackSection(plan,plan.end,plan.end+200),[P.sample(plan,plan.end)]);
 assert.deepEqual(trackSection(plan,plan.end+10,plan.end+200),[]);
});
