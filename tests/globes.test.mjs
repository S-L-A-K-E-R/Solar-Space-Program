import test from 'node:test';
import assert from 'node:assert/strict';
import {P} from '../src/physics.mjs';
import {globeRotation, planetaryGlobes} from '../src/map-globe.mjs';

const camera = {azimuth:0, tilt:0};
const frame = {right:[1,0,0], up:[0,1,0], back:[0,0,1]};

test('all mapped bodies rotate with simulation time, including retrograde clouds and synchronous moons', () => {
  for (const {name} of P.bodies.filter(b => b.name !== 'Sun')) {
    assert.ok(Number.isFinite(globeRotation(name)) && globeRotation(name) !== 0, name);
    if (P.solid(name) && name !== 'Venus') assert.equal(globeRotation(name), P.rotation(name));
  }
  assert.ok(globeRotation('Venus') < 0 && globeRotation('Uranus') < 0);
  assert.ok(Math.abs(2 * Math.PI / (globeRotation('Jupiter') * 3600) - 9.925) < .01);
});

test('a shared worker coalesces visible requests, isolates missing maps and releases retired sprites', t => {
  const workers = [], drawn = [];
  class Worker {
    constructor() { this.jobs = []; workers.push(this); }
    postMessage(job) { this.jobs.push(job); }
    reply(bitmap) { this.onmessage({data:{...this.jobs.at(-1), bitmap}}); }
    terminate() { this.terminated = true; }
  }
  for (const [name, value] of Object.entries({Worker, OffscreenCanvas:class {}, requestAnimationFrame:() => 1, cancelAnimationFrame:() => {}})) {
    const old = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, {value, configurable:true});
    t.after(() => old ? Object.defineProperty(globalThis, name, old) : delete globalThis[name]);
  }
  const globes = planetaryGlobes(() => {}), ctx = {drawImage:bitmap => drawn.push(bitmap)};
  function show(names, time=P.epoch, radius=65) {
    globes.beginFrame();
    for (const body of names) globes.draw(ctx, body, 50, 50, radius, camera, frame, time, P.position(body, time), 1);
    globes.endFrame();
  }
  show(['Sun']); show(['Earth','Moon'], P.epoch, 3);
  assert.equal(workers.length, 0);
  show(['Moon','Mars','Jupiter']);
  const [worker] = workers;
  assert.deepEqual(worker.jobs.map(j => j.body), ['Moon']);
  show(['Moon','Mars','Jupiter'], P.epoch + 900); // replace queued frames during playback
  show(['Moon','Jupiter'], P.epoch + 1800); // Mars left the viewport before dispatch
  worker.reply(null); // one failed texture must leave Jupiter renderable
  assert.deepEqual(worker.jobs.map(j => j.body), ['Moon','Jupiter']);
  const jupiter = {close() { this.closed = true; }};
  worker.reply(jupiter);
  show(['Moon','Jupiter'], P.epoch + 1800);
  assert.deepEqual(drawn, [jupiter]);
  assert.equal(worker.jobs.length, 2);
  show(['Jupiter'], P.epoch + 9000);
  show(['Jupiter'], P.epoch + 1800); // scrub back to the cached orientation while the update is in flight
  const outdated = {close() { this.closed = true; }};
  worker.reply(outdated);
  assert.ok(outdated.closed && !jupiter.closed);
  show(['Earth']);
  assert.deepEqual(drawn, [jupiter, jupiter, jupiter]);
  const late = {close() { this.closed = true; }};
  globes.clear();
  worker.reply(late);
  assert.ok(jupiter.closed && late.closed && worker.terminated);
});
