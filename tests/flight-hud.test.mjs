import test from 'node:test';
import assert from 'node:assert/strict';
import {P} from '../src/physics.mjs';
import {flightPath} from '../src/flight-ball.mjs';

test('prograde track uses the local horizon and excludes motion of the reference body', () => {
  const t = P.epoch, body = 'Earth';
  const position = P.position(body,t), velocity = P.velocity(body,t);
  const local = (radius, speed) => flightPath({t,p:P.add(position,radius),v:P.add(velocity,speed)},body);
  const equator = [7e6,0,0];
  function check(radius, speed, expectedHeading, expectedPitch) {
    const {heading, pitch} = local(radius,speed);
    for (const [actual, expected] of [[heading,expectedHeading],[pitch,expectedPitch]]) {
      if (expected === null) assert.equal(actual,null);
      else assert.ok(actual !== null && Math.abs(actual - expected) < 1e-8);
    }
  }
  check(equator,[0,100,0],90,0);
  check(equator,[0,-100,0],270,0);
  check(equator,[100,0,100],0,45);
  check(equator,[-100,0,0],null,-90);
  check(equator,[0,0,0],null,null);
  check([0,0,7e6],[100,0,0],null,0);
});
