import test from 'node:test';import assert from 'node:assert/strict';import {P} from '../src/physics.mjs';import {A} from '../src/manoeuvre.mjs';
const t=1795799000,d={"dry":4000,"fuel":8000,"energy":100,"solar":2,"draw":0.5,"thrust":180000,"isp":330,"area":5,"range":200000000000},s=P.launch(t,d,'Earth',true),n={"start":1795799010,"duration":20,"throttle":0.5,"pitch":90,"yaw":0,"ref":"Earth","frame":"prograde"};
test('orbital components and finite burn conversion round trip',()=>{const v=A.components(s,d,n);assert.ok(v.prograde>0&&Math.abs(v.radial)<1e-6&&Math.abs(v.normal)<1e-6);const target={radial:10,normal:20,prograde:30},next=A.apply(s,d,n,target),round=A.components(s,d,next);for(const k of Object.keys(target))assert.ok(Math.abs(target[k]-round[k])<1e-8);assert.ok(P.predict(s,d,[next],100).points.at(-1).fuel<s.fuel)});
test('fuel and thrust bound; zero delta-v',()=>{const x=A.apply(s,d,n,{radial:1e9,normal:0,prograde:0});assert.ok(x.throttle<=1);assert.ok(Math.abs(A.magnitude(s,d,x)-A.capability(s,d,n).totalMax)<1e-6);assert.equal(A.apply(s,d,n,{radial:0,normal:0,prograde:0}).throttle,0)});

test('drag exceeds old duration cap, then reaches actual active-stage fuel limit',()=>{const cap=A.capability(s,d,n),target=(cap.max+cap.totalMax)/2,x=A.apply(s,d,n,{radial:0,normal:0,prograde:target});assert.ok(x.duration>n.duration);assert.ok(Math.abs(x.throttle-1)<1e-9);assert.ok(Math.abs(A.magnitude(s,d,x)-target)<1e-7);const y=A.apply(s,d,x,{radial:0,normal:0,prograde:1e9},n.duration);assert.ok(Math.abs(y.duration-cap.fullBurn)<1e-7);assert.ok(Math.abs(A.magnitude(s,d,y)-cap.totalMax)<1e-7);const z=A.apply(s,d,y,{radial:0,normal:0,prograde:1},n.duration);assert.equal(z.duration,n.duration);assert.ok(z.throttle<1);const q=P.predict(s,d,[y],Math.ceil(y.start-t+y.duration+10));assert.ok(q.points.at(-1).fuel<.01);assert.equal(q.limited,false)});
test('only overlapping successors move and can restore their original times',()=>{const a={start:10,duration:10},b={start:25,duration:10},c={start:50,duration:5},snap=A.following([c,a,b],a);a.duration=22;assert.deepEqual(A.schedule(a,snap).map(x=>x.start),[32,50]);a.duration=45;assert.deepEqual(A.schedule(a,snap).map(x=>x.start),[55,65]);a.duration=10;assert.deepEqual(A.schedule(a,snap).map(x=>x.start),[25,50])});
test('sustained drag rate has dead zone, direction and fine control',()=>{assert.equal(A.holdPixels(5,.1),0);assert.ok(A.holdPixels(60,.1)>0);assert.equal(A.holdPixels(-60,.1),-A.holdPixels(60,.1));assert.ok(Math.abs(A.holdPixels(60,.1,true)/A.holdPixels(60,.1)-.1)<1e-9)});
test('staged craft is limited to active-stage fuel, not inaccessible upper tank',()=>{const staged={...d,stages:[{dry:7000,fuel:1000,thrust:180000},{dry:4000,fuel:2000,thrust:180000}]},state={...s,stage:0,fuel:1000},c=A.capability(state,staged,n),x=A.apply(state,staged,n,{radial:0,normal:0,prograde:1e9});assert.ok(Math.abs(c.totalMax-d.isp*P.G0*Math.log(8000/7000))<1e-8);assert.ok(Math.abs(A.magnitude(state,staged,x)-c.totalMax)<1e-8)});

test('each signed axis crosses zero in either direction and reverses at fuel saturation',()=>{
 const max=A.capability(s,d,n).totalMax;
 for(const key of ['prograde','radial','normal'])for(const sign of [1,-1]){
  const start={radial:0,normal:0,prograde:0,[key]:-sign*100};
  let node=A.apply(s,d,n,start),v=A.components(s,d,node),baseline={duration:node.duration,throttle:node.throttle};
  for(let i=0;i<80;i++){const q=A.adjust(s,d,node,v,key,sign*max/30,baseline);node=q.node;v=q.values;}
  assert.ok(Math.abs(v[key]-sign*max)<1e-7,key+' '+sign+' reaches signed limit');
  assert.ok(Math.abs(A.components(s,d,node)[key]-sign*max)<1e-7);
  const q=A.adjust(s,d,node,v,key,-sign*20,baseline);
  assert.ok(Math.abs(q.values[key]-sign*(max-20))<1e-7,'immediate reversal');
  assert.ok(q.node.duration<node.duration,'duration decreases from full burn');
  assert.ok(!q.limited);
 }
});
test('a separate negative drag shortens an earlier extended burn, reaches zero and keeps going',()=>{
 const cap=A.capability(s,d,n),start=A.apply(s,d,n,{radial:0,normal:0,prograde:cap.totalMax*.8});
 const baseline={duration:start.duration,throttle:start.throttle},v=A.components(s,d,start);
 const smaller=A.adjust(s,d,start,v,'prograde',-v.prograde*.75,baseline);
 assert.ok(smaller.node.duration<start.duration);
 const zero=A.adjust(s,d,smaller.node,smaller.values,'prograde',-smaller.values.prograde,baseline);
 assert.ok(zero.node.duration>0&&zero.node.duration<=1&&zero.node.throttle<1e-9);
 const retro=A.adjust(s,d,zero.node,zero.values,'prograde',-cap.totalMax*.7,baseline);
 assert.ok(A.components(s,d,retro.node).prograde<0&&retro.node.duration>zero.node.duration);
 assert.ok(Math.abs(A.components(s,d,retro.node).prograde+cap.totalMax*.7)<1e-7);
 assert.ok(P.predict(s,d,[retro.node],Math.ceil(retro.node.start-t+retro.node.duration+10)).points.length>1);
});
test('edited axis takes priority only at fuel boundary; other components stay unchanged otherwise',()=>{
 const max=A.capability(s,d,n).totalMax,initial={radial:50,normal:25,prograde:100},node=A.apply(s,d,n,initial),baseline={duration:node.duration,throttle:node.throttle};
 const q=A.adjust(s,d,node,initial,'normal',-50,baseline);
 assert.equal(q.values.radial,50);assert.equal(q.values.prograde,100);assert.equal(q.values.normal,-25);
 const limit=A.adjust(s,d,node,initial,'normal',-max*2,baseline);
 assert.equal(limit.values.normal,-max);assert.ok(Math.abs(limit.values.radial)<1e-7&&Math.abs(limit.values.prograde)<1e-7);assert.ok(limit.limited);
 const reverse=A.adjust(s,d,limit.node,limit.values,'normal',20,baseline);
 assert.ok(Math.abs(reverse.values.normal-(-max+20))<1e-7&&!reverse.limited);
});
