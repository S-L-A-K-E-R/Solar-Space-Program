import test from 'node:test';import assert from 'node:assert/strict';import {P} from '../src/physics.mjs';import {G} from '../src/game.mjs';
const t=1795799000,d=G.specs(G.defaultDesign);
test('surface contact refined within integration step',()=>{const s={...P.launch(t,d,'Earth'),p:P.add(P.position('Earth',t),[6371010,0,0]),v:P.add(P.velocity('Earth',t),[-30,465,0])},r=P.predict(s,d,[],5);assert.equal(r.points.at(-1).status,'destroyed');assert.ok(r.end-t>0&&r.end-t<1)});
test('parachute cannot deploy in vacuum',()=>assert.equal(P.chuteEnvelope(P.launch(t,d,'Moon')),false));
test('encounters returned inside prediction interval',()=>{const r=P.predict(P.launch(t,d,'Earth',true),d,[],7200);const e=P.encounters(r);assert.ok(e.some(x=>x.name==='Earth'));assert.ok(e.every(x=>x.t>=t&&x.t<=r.end&&Number.isFinite(x.altitude)))});
