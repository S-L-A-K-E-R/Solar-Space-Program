import {P} from './physics.mjs';

// Keep only the last sprite and one in-flight request. The map can pan, pick
// trajectories and draw the shaded fallback independently of texture work.
export function earthGlobe(redraw) {
  let worker = null, failed = false, pending = false, lastKey = '', bitmap = null;
  let latest = null;
  function clear() {
    worker?.terminate(); worker = null;
    bitmap?.close(); bitmap = null;
    latest = null; pending = false; lastKey = ''; failed = false;
  }
  function next() {
    if (pending || failed || !latest || latest.key === lastKey) return;
    if (!worker) {
      worker = new Worker(new URL('./globe-worker.mjs', import.meta.url), {type:'module'});
      worker.onmessage = ({data}) => {
        pending = false;
        if (!data.bitmap) { fail(); return; }
        bitmap?.close();
        bitmap = data.bitmap; lastKey = data.key;
        redraw();
        next();
      };
      worker.onerror = fail;
    }
    pending = true;
    worker.postMessage(latest);
  }
  function fail() { clear(); failed = true; }
  function draw(ctx, x, y, radius, camera, frame, time) {
    if (radius < 14 || failed || typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined') return false;
    const degrees = angle => ((Math.round(angle * 180 / Math.PI) % 360) + 360) % 360;
    const sun = P.unit(P.mul(P.position('Earth',time),-1));
    const light = [frame.right,frame.up,frame.back].map(axis => Math.round(P.dot(sun,axis)*100)/100);
    const size = radius < 52 ? 96 : radius < 105 ? 208 : 448;
    const tilt = degrees(camera.tilt);
    const spin = degrees(camera.azimuth + (time - P.epoch) * P.rotation('Earth'));
    const key = [size,tilt,spin,...light].join('/');
    latest = {size,tilt,spin,light,key};
    try { next(); } catch { fail(); }
    if (!bitmap) return false;
    ctx.drawImage(bitmap,x-radius,y-radius,2*radius,2*radius);
    return true;
  }
  return {draw,clear};
}
