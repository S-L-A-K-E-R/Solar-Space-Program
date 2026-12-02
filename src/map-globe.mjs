import {P} from './physics.mjs';

// Signed sidereal periods from JPL. The Venus texture follows the upper clouds.
// Solid terrain uses the same geographic frame as launch sites and landings.
const cloudDays = {Venus:-4, Jupiter:.41354, Saturn:.44401, Uranus:-.71833, Neptune:.67125};
const degrees = radians => (Math.round(radians * 180 / Math.PI) % 360 + 360) % 360;

export function globeRotation(body) {
  return Object.hasOwn(cloudDays, body) ? 2 * Math.PI / (cloudDays[body] * P.DAY) : P.rotation(body);
}

export function planetaryGlobes(redraw) {
  const sprites = new Map(), queue = new Map(), visible = new Map(), retryAfter = new Map();
  let worker = null, pending = null, frameId = null, unavailable = false;

  function clear() {
    worker?.terminate();
    worker = null;
    pending = null;
    if (frameId !== null) cancelAnimationFrame(frameId);
    frameId = null;
    for (const {bitmap} of sprites.values()) bitmap.close();
    sprites.clear(); queue.clear(); visible.clear(); retryAfter.clear();
    unavailable = false;
  }

  function failed() { clear(); unavailable = true; }

  function receive({data}, sender) {
    if (worker !== sender || !pending || data.key !== pending.key || data.body !== pending.body) {
      data.bitmap?.close();
      return;
    }
    pending = null;
    if (!data.bitmap) {
      retryAfter.set(data.body, performance.now() + 30000);
      queue.delete(data.body);
    } else if (visible.has(data.body) && sprites.get(data.body)?.key !== visible.get(data.body)) {
      sprites.get(data.body)?.bitmap.close();
      sprites.delete(data.body);
      sprites.set(data.body, data);
      if (frameId === null) frameId = requestAnimationFrame(() => { frameId = null; redraw(); });
    } else {
      data.bitmap.close();
    }
    dispatch();
  }

  function dispatch() {
    if (pending || unavailable || !queue.size) return;
    try {
      if (!worker) {
        const sender = new Worker(new URL('./globe-worker.mjs', import.meta.url), {type:'module'});
        worker = sender;
        sender.onmessage = event => receive(event, sender);
        sender.onerror = () => { if (worker === sender) failed(); };
      }
      pending = queue.values().next().value;
      queue.delete(pending.body);
      worker.postMessage(pending);
    } catch { failed(); }
  }

  function draw(ctx, body, x, y, radius, camera, frame, time, position, pixelRatio) {
    if (radius < 14 || body === 'Sun' || unavailable || typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined') return false;
    const sun = P.unit(P.mul(position, -1));
    const light = [frame.right, frame.up, frame.back].map(axis => Math.round(P.dot(sun, axis) * 100) / 100);
    const pixels = radius * Math.min(pixelRatio, 1.5);
    const size = pixels < 52 ? 96 : pixels < 105 ? 208 : pixels < 260 ? 448 : 640;
    const tilt = degrees(camera.tilt), spin = degrees(camera.azimuth + (time - P.epoch) * globeRotation(body));
    const key = [size, tilt, spin, ...light].join('/');
    visible.set(body, key);
    const sprite = sprites.get(body);
    if (sprite?.key === key || (pending?.body === body && pending.key === key) || performance.now() < (retryAfter.get(body) ?? 0)) {
      queue.delete(body);
    } else {
      // Updating an existing Map entry preserves its place when several visible worlds rotate.
      queue.set(body, {body, size, tilt, spin, light, key});
    }
    if (!sprite) return false;
    ctx.drawImage(sprite.bitmap, x - radius, y - radius, 2 * radius, 2 * radius);
    return true;
  }

  function endFrame() {
    for (const body of queue.keys()) if (!visible.has(body)) queue.delete(body);
    for (const [body, {bitmap}] of sprites) {
      if (sprites.size <= 6) break;
      if (!visible.has(body)) { bitmap.close(); sprites.delete(body); }
    }
    dispatch();
  }
  return {beginFrame:() => visible.clear(), draw, endFrame, clear};
}
