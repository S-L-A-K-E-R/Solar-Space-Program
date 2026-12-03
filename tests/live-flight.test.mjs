import test from 'node:test';
import assert from 'node:assert/strict';
import {P} from '../src/physics.mjs';
import {G} from '../src/game.mjs';
import {O} from '../src/operations.mjs';
import {LiveClock,liveSnapshot,simulateLiveWindow} from '../src/live-flight.mjs';

const epoch=1796295600;
function expedition(){
 const game=G.fresh('creative');game.time=epoch;return game;
}
function advance(game,seconds){
 const request=O.request(game,seconds);
 const results=request.fleet.map(v=>({id:v.id,plan:P.predict(v.state,v.design,v.nodes,seconds)}));
 return O.commit(game,{results},game.time+seconds).game;
}
function node(kind,offset,duration,throttle=0){
 return {kind,start:epoch+offset,duration,throttle,pitch:90,yaw:0,ref:'Earth',frame:'prograde'};
}

test('live snapshots and resuming mid-burn preserve fuel, stage boundaries and the shared fleet clock',()=>{
 const game=expedition();
 const craft=G.launch(game,{...G.defaultDesign,boosterTanks:2,boosterEngines:2},true);
 const wing=G.launch(game,G.trainingDesign,true);
 craft.nodes=[node('burn',2,14,.2),node('stage',18,1),node('burn',22,7,.4)];
 wing.nodes=[node('gear',5,1)];
 const original=structuredClone(game),packet=simulateLiveWindow(game,240);
 for(const offset of [2,5.25,8.5,16,18,18.375,19,24.5,65.125,240]){
  const mid=liveSnapshot(game,packet,epoch+offset),expected=advance(game,offset);
  assert.equal(mid.time,epoch+offset);
  for(const [i,v] of mid.fleet.entries()){
   const reference=expected.fleet[i];
   assert.equal(v.state.t,mid.time);assert.equal(v.state.stage,reference.state.stage);
   assert.equal(v.state.gear,reference.state.gear);assert.deepEqual(v.nodes,reference.nodes);
   assert.ok(Math.abs(v.state.fuel-reference.state.fuel)<1e-4);
   assert.ok(P.len(P.sub(v.state.p,reference.state.p))<1);
  }
  if(offset<240){
   const resumed=simulateLiveWindow(mid,240-offset).game;
   assert.equal(resumed.fleet[0].state.stage,1);assert.equal(resumed.fleet[0].nodes.length,0);
   assert.ok(Math.abs(resumed.fleet[0].state.fuel-packet.game.fleet[0].state.fuel)<1e-4);
  }
 }
 assert.deepEqual(game,original);
});

test('10,000× coast windows preserve a low Earth orbit over a day',()=>{
 const game=expedition(),f=G.launch(game,G.defaultDesign,true);
 const reference=P.predict(f.state,G.vesselSpecs(game,f),[],P.DAY);
 let g=game,segments=0;
 while(g.time<epoch+P.DAY){
  g=simulateLiveWindow(g,Math.min(10000,epoch+P.DAY-g.time)).game;
  assert.ok(++segments<30);
 }
 const state=g.fleet[0].state,o=P.orbit(state,'Earth');
 assert.equal(state.t,epoch+P.DAY);assert.equal(state.fuel,f.state.fuel);
 assert.ok(Math.abs(o.altitude-250000)<500);
 assert.ok(P.len(P.sub(state.p,reference.points.at(-1).p))<120);
 assert.ok(P.len(P.sub(state.v,reference.points.at(-1).v))<.2);
});

test('a contact in another vessel truncates high warp for everyone and surface operations advance once',()=>{
 const game=expedition(),orbiter=G.launch(game,G.defaultDesign,true);
 const lab=G.launch(game,{...G.defaultDesign,lab:1},false);
 lab.state={...lab.state,status:'landed',body:'Earth'};lab.surfaceLab=true;
 const impact=G.launch(game,G.defaultDesign,false);
 const contract=game.contracts[0];G.accept(game,contract.id,orbiter.id);
 const packet=simulateLiveWindow(game,10000);
 assert.deepEqual(packet.contacts.map(o=>[o.id,o.status]),[[impact.id,'destroyed']]);
 assert.ok(packet.game.time>epoch&&packet.game.time<epoch+5);
 assert.ok(packet.game.fleet.every(v=>v.state.t===packet.game.time));
 assert.equal(packet.game.fleet[0].state.status,'flight');
 assert.equal(packet.game.contracts[0].state,'complete');
 assert.equal(packet.game.log.filter(l=>l.text.includes(' lost near ')).length,1);
 assert.ok(G.valid(packet.game));
 const beforeHit=liveSnapshot(game,packet,(epoch+packet.game.time)/2);
 assert.equal(beforeHit.fleet.at(-1).state.status,'flight');
 assert.ok(beforeHit.fleet.every(v=>v.state.t===beforeHit.time));
 const after=simulateLiveWindow(packet.game,10).game;
 assert.equal(after.log.filter(l=>l.text.includes(' lost near ')).length,1);
 assert.equal(after.fleet.at(-1).state.t,packet.game.time);
});

test('all vessels beyond the map display limit advance even under a small per-vessel step budget',()=>{
 const game=expedition();
 for(let i=0;i<16;i++)G.launch(game,G.trainingDesign,true);
 const packet=simulateLiveWindow(game,10000);
 assert.ok(packet.game.time>epoch&&packet.game.time<epoch+10000);
 assert.equal(packet.results.length,16);
 assert.ok(packet.game.fleet.every(v=>v.state.t===packet.game.time));
 assert.ok(G.valid(packet.game));
});

test('the clock commits only displayed time and ignores late replies after pausing or replacing a flight',async()=>{
 const game=expedition();G.launch(game,G.defaultDesign,true);
 const pending=[],commits=[],stops=[];
 const clock=new LiveClock({integrate:(base,seconds)=>new Promise(resolve=>pending.push({base,seconds,resolve})),
  cancel:()=>{},commit:g=>commits.push(g),halt:reason=>stops.push(reason)});
 const resolve=async task=>{task.resolve(simulateLiveWindow(task.base,task.seconds));await Promise.resolve()};
 clock.start(game,100);await resolve(pending.shift());
 assert.equal(pending.length,1);assert.equal(commits.length,0);
 clock.tick(500);clock.tick(750);assert.equal(clock.time,epoch+25);
 clock.stop();assert.equal(commits.length,1);assert.equal(commits[0].time,epoch+25);
 const stale=pending.shift();
 clock.start(commits[0],1000);await resolve(stale);
 assert.equal(clock.packet,undefined);assert.equal(clock.time,epoch+25);
 await resolve(pending.shift());await resolve(pending.shift());
 clock.tick(1000);clock.tick(2250);
 assert.equal(clock.time,epoch+1275);assert.equal(commits.at(-1).time,epoch+1025);
 clock.stop();assert.equal(commits.at(-1).time,epoch+1275);assert.deepEqual(stops,[]);
});

test('when the solver is slower than the selected warp, playback paces its buffered arc',async()=>{
 const game=expedition();G.launch(game,G.trainingDesign,true);
 let wall=0;
 const pending=[];
 const clock=new LiveClock({now:()=>wall,integrate:base=>new Promise(resolve=>pending.push({base,resolve})),
  cancel:()=>{},commit:()=>{},halt:assert.fail});
 clock.start(game,10000);
 const first=pending.shift();wall=1000;first.resolve(simulateLiveWindow(first.base,100));await Promise.resolve();
 assert.equal(clock.playbackRate,90);
 clock.tick(1000);clock.tick(1500);assert.equal(clock.time,epoch+45);
 const second=pending.shift();wall=1800;second.resolve(simulateLiveWindow(second.base,100));await Promise.resolve();
 assert.ok(clock.playbackRate>90&&clock.playbackRate<125);
 clock.stop();
});
