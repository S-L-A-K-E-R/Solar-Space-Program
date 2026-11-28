import test from 'node:test';
import assert from 'node:assert/strict';
import {P} from '../src/physics.mjs';
import {G} from '../src/game.mjs';
import {O} from '../src/operations.mjs';
import {archive} from '../src/archive.mjs';

const KEY='solar-explorers.archive.v1';
function storage(){const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)}}
function simulate(g,seconds){const q=O.request(g,seconds);return {results:q.fleet.map(f=>({id:f.id,plan:P.predict(f.state,f.design,f.nodes,q.seconds)}))}}

test('first career mission: accept, launch, preview, execute, reward, checkpoint and reload',()=>{
 const s=storage();let id=0;const make=()=>archive(s,G,()=>1,()=>String(++id)),a=make();let g=a.boot();g.time=1795799000;
 for(const c of g.contracts.filter(c=>['orbit','altitude'].includes(c.type)))G.accept(g,c.id,null);
 const cash=g.money,f=G.launch(g,G.defaultDesign,true);assert.ok(g.money<cash);
 const before=JSON.stringify(g),result=simulate(g,60);assert.equal(JSON.stringify(g),before);
 g=O.commit(g,result,g.time+60).game;assert.equal(g.progress,2);assert.ok(g.money>=cash);assert.ok(g.science>=15);assert.equal(g.fleet[0].id,f.id);
 a.checkpoint(g);assert.deepEqual(make().boot(),g);
 const paid=g.money;g=O.commit(g,simulate(g,60),g.time+60).game;assert.equal(g.money,paid);assert.ok(G.valid(g));
});
test('invalid ids, excessive fleet and duplicate active contracts cannot corrupt a save',()=>{
 const g=G.fresh('creative'),f=G.launch(g,G.defaultDesign,true);g.fleet.push({...f});assert.equal(G.valid(g),false);g.fleet.pop();
 const c=g.contracts[0];G.accept(g,c.id,null);const duplicate={...c,id:'duplicate',state:'offered'};g.contracts.push(duplicate);assert.throws(()=>G.accept(g,duplicate.id,null),/identical/);
 g.contracts.pop();g.fleet=Array.from({length:200},(_,i)=>({...f,id:'f'+i}));const before=JSON.stringify(g);assert.throws(()=>G.launch(g,G.defaultDesign,true),/Fleet limit/);assert.equal(JSON.stringify(g),before);
});
test('repeated contract refresh keeps save within limits and retains active missions',()=>{
 const g=G.fresh();const active=g.contracts[0];G.accept(g,active.id,null);g.contracts.push(...Array.from({length:995},(_,i)=>({...g.contracts[1],id:'old-'+i,state:'failed',accepted:g.time})));G.refresh(g);assert.ok(g.contracts.length<=1000);assert.ok(g.contracts.includes(active));assert.ok(G.valid(g));
});
test('corrupt archive recovery is explicit and stale or failed writes preserve raw data',()=>{
 const s=storage();s.setItem(KEY,'damaged');const a=archive(s,G,()=>1,()=> 'new');a.boot();assert.ok(a.issue());assert.equal(s.getItem(KEY),'damaged');assert.throws(()=>a.recover({version:1},'Bad'));assert.equal(s.getItem(KEY),'damaged');
 const g=G.fresh();const recovered=a.recover(g,'Recovered');assert.equal(a.issue(),null);assert.deepEqual(recovered,g);
 const stale=archive(s,G);s.setItem(KEY,'bad again');stale.boot();s.setItem(KEY,'changed elsewhere');assert.throws(()=>stale.recover(g,'Stale'),/another tab/);assert.equal(s.getItem(KEY),'changed elsewhere');
});
test('fleet commit does not alias the worker prediction and polar local direction stays normalized',()=>{
 const g=G.fresh('creative'),f=G.launch(g,G.defaultDesign,true),result=simulate(g,30),next=O.commit(g,result,g.time+30).game;result.results[0].plan.points.at(-1).fuel=0;assert.ok(next.fleet[0].state.fuel>0);
 const s={...f.state,p:P.add(P.position('Earth',g.time),[0,0,P.byName.Earth.radius+250000]),v:P.velocity('Earth',g.time)};
 const n={frame:'local',ref:'Earth',pitch:90,yaw:0};assert.ok(Math.abs(P.len(P.direction(s,n))-1)<1e-8);assert.ok(Math.abs(P.len(P.direction(s,{...n,frame:'prograde'}))-1)<1e-8);
});

test('full archive round trip retains checkpoints and independent copies, rejects stale recovery',()=>{
 const s=storage();let id=0;const make=()=>archive(s,G,()=>1,()=>String(++id)),a=make();const g=a.boot();g.money=12345;a.checkpoint(g);const second=a.add(G.fresh('creative'),'Sandbox');const backup=JSON.parse(s.getItem(KEY));assert.ok(a.isArchive(backup));assert.equal(a.importArchive(backup).mode,second.mode);assert.equal(a.list().length,4);assert.equal(new Set(a.list().map(x=>x.id)).size,4);assert.equal(a.list().filter(x=>x.checkpoint).length,2);assert.equal(a.restore(a.list().find(x=>x.checkpoint).id).money,12345);
 const blocked=storage();blocked.setItem(KEY,'corrupt');const b=archive(blocked,G);b.boot();assert.ok(b.issue());assert.equal(b.importArchive(backup).mode,'creative');assert.equal(b.list().length,2);assert.equal(b.issue(),null);assert.equal(b.restore(b.list().find(x=>x.checkpoint).id).money,12345);
});
