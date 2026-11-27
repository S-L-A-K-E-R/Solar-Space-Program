import test from 'node:test';
import assert from 'node:assert/strict';
import {P} from '../src/physics.mjs';
const d={"dry":4000,"fuel":8000,"energy":100,"solar":2,"draw":0.5,"thrust":180000,"isp":330,"area":5,"range":200000000000},t=1767225600,s=P.launch(t,d,'Earth',true),n={"start":1767225900,"duration":15,"throttle":0.5,"pitch":90,"yaw":0,"ref":"Earth","frame":"prograde"};
test('orbit, burn and fuel',()=>{const a=P.predict(s,d,[],5400),b=P.predict(s,d,[n],5400);assert.equal(a.points.at(-1).status,'flight');assert.ok(Math.abs(P.orbit(a.points.at(-1),'Earth').altitude-250000)<50000);assert.ok(b.points.at(-1).fuel<s.fuel);assert.equal(s.fuel,8000);assert.ok(P.len(P.sub(a.points.at(-1).p,b.points.at(-1).p))>1000);assert.equal(P.sample(b,t+300).t,t+300)});
test('overlap rejected',()=>assert.throws(()=>P.validate([n,{...n,start:n.start+1}],t,t+5400)));
test('finite planet positions',()=>{for(const b of P.bodies)assert.ok(P.position(b.name,t).every(Number.isFinite))});
