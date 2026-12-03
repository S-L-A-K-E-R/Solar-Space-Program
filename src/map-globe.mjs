import {P} from './physics.mjs';
import {paintSurface, rasterSize} from './globe-surface.mjs';

// Signed sidereal periods from JPL. The Venus texture follows the upper clouds.
const cloudDays = {Venus:-4, Jupiter:.41354, Saturn:.44401, Uranus:-.71833, Neptune:.67125};
export function globeRotation(body) {
  return Object.hasOwn(cloudDays, body) ? 2 * Math.PI / (cloudDays[body] * P.DAY) : P.rotation(body);
}

const minPreviewEdge = 144;

// Only the source image is asynchronous during navigation. Paint the visible
// part of the sphere for the current camera immediately, then refine a resting view.
export function planetaryGlobes(redraw) {
  const entries = new Map(), visible = new Set();
  let worker = null, workerFailed = false, timer = null, pending = null, revision = 0;
  let changed = false;

  function stopTimer() { if (timer !== null) clearTimeout(timer); timer = null; }
  function discard(body, entry) {
    entry.detail?.close();
    worker?.postMessage({type:'release', body});
    entries.delete(body);
  }
  function clear() {
    stopTimer(); worker?.terminate(); worker = null; workerFailed = false; pending = null;
    for (const entry of entries.values()) entry.detail?.close();
    entries.clear(); visible.clear();
  }

  function refine() {
    timer = null;
    for (const body of visible) {
      const entry = entries.get(body);
      if (!entry?.canRefine || entry.detail) continue;
      pending = entry.revision;
      worker.postMessage({type:'refine', revision:pending, pose:entry.pose, size:entry.detailSize});
      break;
    }
  }
  function scheduleDetail() {
    if (!worker || pending !== null || timer !== null) return;
    for (const body of visible) {
      const entry = entries.get(body);
      if (entry?.canRefine && !entry.detail) { timer = setTimeout(refine, 100); break; }
    }
  }
  function detailWorker() {
    if (worker || workerFailed || typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined') return worker;
    try {
      const sender = new Worker(new URL('./globe-worker.mjs', import.meta.url), {type:'module'});
      worker = sender;
      sender.onmessage = ({data:{body, revision:id, bitmap}}) => {
        const entry = entries.get(body);
        if (worker !== sender || pending !== id) { bitmap?.close(); return; }
        pending = null;
        if (visible.has(body) && entry?.revision === id) {
          if (bitmap) { entry.detail = bitmap; redraw(); }
          else entry.canRefine = false;
        } else bitmap?.close();
        scheduleDetail();
      };
      sender.onerror = () => {
        if (worker !== sender) return;
        stopTimer(); sender.terminate(); worker = null; pending = null; workerFailed = true;
      };
    } catch { workerFailed = true; }
    return worker;
  }

  async function load(body, entry, doc) {
    entry.loading = true;
    const file = body === 'Earth' ? 'earth-day.webp' : `globes/${body.toLowerCase()}.webp`;
    const url = new URL(`../assets/flight/${file}`, import.meta.url);
    let source;
    try {
      if (typeof createImageBitmap === 'function') {
        const response = await fetch(url);
        if (!response.ok) throw Error(`Unable to load ${body}`);
        source = await createImageBitmap(await response.blob());
      } else {
        source = new Image(); source.src = url.href; await source.decode();
      }
      if (entries.get(body) !== entry) return;
      const buffer = doc.createElement('canvas');
      buffer.width = Math.min(1536, source.width);
      buffer.height = Math.round(source.height * buffer.width / source.width);
      const ctx = buffer.getContext('2d', {willReadFrequently:true});
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(source, 0, 0, buffer.width, buffer.height);
      entry.texture = ctx.getImageData(0, 0, buffer.width, buffer.height);
      entry.key = null;
      if (typeof ImageBitmap !== 'undefined' && source instanceof ImageBitmap && detailWorker()) {
        worker.postMessage({type:'texture', body, bitmap:source}, [source]);
        entry.hasOriginal = true; source = null;
      }
    } catch { entry.retry = performance.now() + 30000; }
    finally {
      source?.close?.(); entry.loading = false;
      if (entry.texture && entries.get(body) === entry && visible.has(body)) redraw();
    }
  }

  function draw(ctx, body, view, frame, time, position, ratio, liveFlight=false) {
    const doc = ctx.canvas?.ownerDocument;
    if (!doc) return false;
    const name = body.name;
    visible.add(name);
    let entry = entries.get(name);
    if (!entry) {
      const buffer = doc.createElement('canvas');
      const rgb = parseInt(body.color.slice(1),16);
      entry = {buffer, ctx:buffer.getContext('2d'), previewEdge:256, color:[rgb>>16,(rgb>>8)&255,rgb&255]};
    } else entries.delete(name);
    entries.set(name, entry); // Retain recently viewed sources when changing reference.
    if (!entry.texture && !entry.loading && !(performance.now() < entry.retry)) load(name, entry, doc);
    const sun = P.unit(P.mul(position, -1));
    const light = [P.dot(sun,frame.right), P.dot(sun,frame.up), -P.dot(sun,frame.back)];
    const phase = ((time-P.epoch)*globeRotation(name)/(2*Math.PI)) % 1;
    // A real-time clock moves the terminator and longitude every frame. Reuse
    // the raster while that motion is subpixel. Geometry and camera axes stay
    // exact so a drag or zoom always paints the new view immediately.
    const diameter = 2*view.focal*ratio / Math.hypot(...view.center);
    const precision = Math.max(256, Math.ceil(diameter*4));
    const lighting = liveFlight ? light.map(v => Math.round(v*precision)) : light;
    const longitude = liveFlight ? Math.round(phase*2*Math.PI*precision) : phase;
    const key = [view.left,view.top,view.width,view.height,view.rayX,view.rayY,view.focal,...view.center,...frame.right,...frame.up,...lighting,longitude,ratio,liveFlight].join('/');
    if (key !== entry.key) {
      changed = true; entry.detail?.close(); entry.detail = null;
      entry.key = key; entry.revision = ++revision;
      entry.pose = {view, right:frame.right, up:frame.up, back:frame.back, light, phase, body:name, color:entry.color};
      // Use the apparent diameter before clipping: a narrow slice of a nearby
      // world still needs detail. Ease in extra samples over large globes only.
      const close = P.clamp((diameter-384)/384,0,1);
      const density = Math.min(ratio,1.5+.5*close);
      // On a device already at its minimum budget, preserve that frame cost.
      const extra = Math.min(entry.previewEdge*.1875,entry.previewEdge-minPreviewEdge);
      const previewLimit = Math.round(entry.previewEdge+extra*close);
      const [width,height] = rasterSize(view,density,previewLimit);
      if (!entry.image || entry.image.width !== width || entry.image.height !== height) {
        entry.buffer.width = width; entry.buffer.height = height;
        entry.image = entry.ctx.createImageData(width,height);
      }
      const start = performance.now();
      paintSurface(entry.image, entry.texture, entry.pose);
      entry.ctx.putImageData(entry.image,0,0);
      // Leave time in the frame for paths and input on slower devices. Apply
      // size changes on the next pose; small, native-size globes stay sharp.
      if (entry.texture && Math.max(width,height) === previewLimit) {
        const count = width*height, cost = (performance.now()-start)/count;
        // A cold draw or GC pause should not leave a fast machine at low detail.
        const previous = entry.costPerPixel ?? 5/count;
        entry.costPerPixel = previous*.8 + Math.min(cost,2*previous)*.2;
        const frameCost = entry.costPerPixel*count;
        if (frameCost > 6) entry.previewEdge = Math.max(minPreviewEdge,entry.previewEdge-16);
        else if (frameCost < 3.5) entry.previewEdge = Math.min(320,entry.previewEdge+16);
      }
      entry.detailSize = rasterSize(view,density,Math.round(960+240*close));
      entry.canRefine = entry.hasOriginal && (width < entry.detailSize[0] || height < entry.detailSize[1]);
    }
    ctx.drawImage(entry.detail ?? entry.buffer, view.left, view.top, view.width, view.height);
    return true;
  }

  function endFrame() {
    for (const [body,entry] of entries) {
      if (entries.size <= 5) break;
      if (!visible.has(body)) discard(body,entry);
    }
    if (changed) stopTimer();
    scheduleDetail();
  }
  return {beginFrame() { visible.clear(); changed = false; }, draw, endFrame, clear};
}
