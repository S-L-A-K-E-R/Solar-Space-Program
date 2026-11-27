import test from 'node:test';import assert from 'node:assert/strict';import {P} from '../src/physics.mjs';import {G} from '../src/game.mjs';
function scenarios(P,G,assert){
 const t=1795799000;
 const scenario=(type,rank=0)=>{const g=G.fresh();g.time=t;g.mode='creative';let c;for(let i=0;i<50&&!c;i++)c=G.offers(rank,i,()=>i/50).find(c=>c.type===type);if(!c)throw Error('Missing contract '+type);g.contracts=[c];G.accept(g,c.id,null);const f=G.launch(g,{...G.defaultDesign,lab:1},true);return {g,c,f}};
 const orbit=(f,alt=600000,time=t)=>({...f.state,t:time,p:P.add(P.position('Earth',time),[P.byName.Earth.radius+alt,0,0]),v:P.add(P.velocity('Earth',time),[0,Math.sqrt(P.byName.Earth.mu/(P.byName.Earth.radius+alt)),0]),status:'flight'});
 const landed=(f,body,time=t)=>({...f.state,t:time,p:P.add(P.position(body,time),[P.byName[body].radius,0,0]),v:P.velocity(body,time),body,status:'landed'});
 let q=scenario('tour');assert(q.c.cargoLoaded,'tourists loaded');G.evaluate(q.g,q.f,[orbit(q.f,600000,t),orbit(q.f,600000,t+q.c.required)]);assert(q.c.phase==='return'&&q.c.state==='accepted','tour must return');G.evaluate(q.g,q.f,[landed(q.f,'Earth',t+q.c.required+1)]);assert(q.c.state==='complete','tour return');
 q=scenario('sample',2);q.f.state=landed(q.f,'Moon');G.collect(q.g,q.f);assert(q.f.samples.length===1&&q.c.phase==='return','sample collected');G.evaluate(q.g,q.f,[landed(q.f,'Earth',t+10)]);assert(q.c.state==='complete','sample return');
 q=scenario('delivery');assert(G.activeMass(q.g,q.f)===20,'cargo weight');q.g.time=t+q.c.deadline+1;G.expire(q.g);assert(q.c.state==='failed','deadline');
 q=scenario('satellite',1);q.f.state=orbit(q.f,q.c.target);G.commission(q.g,q.f);assert(q.f.relay&&q.c.state==='complete','satellite commission');
 q=scenario('surfaceResearch',2);q.f.state=landed(q.f,'Moon');q.f.surfaceLab=true;const pts=P.surfaceAdvance(q.f.state,G.vesselSpecs(q.g,q.f),t+q.c.required,true);G.evaluate(q.g,q.f,pts);assert(q.c.state==='complete','surface lab time');
 q=scenario('altitude');q.f.state=landed(q.f,'Earth');G.recover(q.g,q.f);assert(q.f.recovered,'recovery');let rejected=false;try{G.recover(q.g,q.f)}catch{rejected=true}assert(rejected,'recovery cannot duplicate');
 const old=G.fresh();delete old.log;delete old.discoveries;delete old.reputation;assert(G.valid(old),'old save accepted');assert(Array.isArray(G.migrate(old).log),'old save migrated');const locked=G.fresh();locked.money=1e7;locked.science=1000;let denied=false;try{G.unlock(locked,'moon')}catch{denied=true}assert(denied,'research prerequisite');for(const id of ['lab','surface','relay','moon','mars'])G.unlock(locked,id);assert(locked.bases.includes('Mars'),'Mars base unlock');
}
test('career mission lifecycle, surface operations, recovery and migration',()=>scenarios(P,G,(v,m)=>assert.ok(v,m)));
