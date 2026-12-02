import test from 'node:test';
import assert from 'node:assert/strict';
import {P} from '../src/physics.mjs';
import {globeRotation, planetaryGlobes} from '../src/map-globe.mjs';

import {M} from '../src/map-camera.mjs';
import {globeFootprint, paintSurface} from '../src/globe-surface.mjs';

test('all mapped bodies rotate with simulation time, including retrograde clouds and synchronous moons', () => {
  for (const {name} of P.bodies.filter(b => b.name !== 'Sun')) {
    assert.ok(Number.isFinite(globeRotation(name)) && globeRotation(name) !== 0, name);
    if (P.solid(name) && name !== 'Venus') assert.equal(globeRotation(name), P.rotation(name));
  }
  assert.ok(globeRotation('Venus') < 0 && globeRotation('Uranus') < 0);
  assert.ok(Math.abs(2 * Math.PI / (globeRotation('Jupiter') * 3600) - 9.925) < .01);
});

const pixels = (width,height) => ({width,height,data:new Uint8ClampedArray(width*height*4)});
const texture = pixels(128,64);
for (let y=0;y<64;y++) for (let x=0;x<128;x++) {
  texture.data.set([30+50*Math.floor(x/32),30+45*Math.floor(y/16),80,255], (y*128+x)*4);
}

test('near and off-axis terrain lands on its projected geographic coordinate through camera rotation and time', () => {
  const width=800, height=600, radius=P.byName.Moon.radius;
  for (const [azimuth,tilt,time] of [[.25,1.08,P.epoch],[2.66,4.2,P.epoch+3*P.DAY],[6.281,.46,P.epoch+19*P.DAY]]) {
    const camera={target:[0,0,0],scale:radius*1.1,azimuth,tilt};
    const frame=M.frame(camera,width,height), center=P.mul(frame.right,.4*radius);
    const normal=P.unit(P.add(frame.back,P.add(P.mul(frame.right,-.15),P.mul(frame.up,.23))));
    const site=P.add(center,P.mul(normal,radius)), [x,y]=frame.point(site);
    const view=globeFootprint(frame.view(center),radius,frame.focal,width,height);
    assert.ok(x>view.left && x<view.left+view.width && y>view.top && y<view.top+view.height);
    // Aim a single pixel at the exact projected location of the surface marker.
    const sample={...view,width:1,height:1,rayX:(x-width/2-.5)/frame.focal,rayY:(height/2-y+.5)/frame.focal};
    const light=[P.dot(normal,frame.right),P.dot(normal,frame.up),-P.dot(normal,frame.back)];
    const pose={...frame,body:'Moon',color:[100,100,100],phase:(time-P.epoch)*globeRotation('Moon')/(2*Math.PI),view:sample,light};
    const image=pixels(1,1);paintSurface(image,texture,pose);
    const location=P.coordinates('Moon',P.add(P.position('Moon',time),P.mul(normal,radius)),time);
    const tx=Math.floor((location.lon+180)/360*texture.width), ty=Math.floor((90-location.lat)/180*texture.height);
    const expected=texture.data.slice((ty*texture.width+tx)*4,(ty*texture.width+tx)*4+3);
    for (let c=0;c<3;c++) assert.ok(Math.abs(image.data[c]-expected[c]*1.17)<1);
    assert.equal(image.data[3],255);
    paintSurface(image,texture,{...pose,light:light.map(v=>-v)});
    for (let c=0;c<3;c++) assert.ok(Math.abs(image.data[c]-expected[c]*.09)<1);
  }
});

test('a visible limb survives the center crossing the eye plane; rear and offscreen spheres are culled', () => {
  const view=globeFootprint([1.05,0,-.05],1,350,600,400);
  assert.ok(view);
  const image=pixels(60,40);
  paintSurface(image,null,{...M.basis(0,0),view,light:[0,0,-1],phase:0,body:'Moon',color:[100,100,100]});
  assert.equal(image.data[(20*60+59)*4+3],255);
  assert.equal(image.data[(20*60+0)*4+3],0);
  assert.equal(globeFootprint([0,0,-2],1,350,600,400),null);
  assert.equal(globeFootprint([4,0,2],1,350,600,400),null);
});

test('each pose paints immediately and only its matching refinement can replace it', async t => {
  const workers=[],drawn=[];let redraws=0;
  class Bitmap { constructor(){this.width=128;this.height=64} close(){this.closed=true} }
  class Worker {
    constructor(){this.jobs=[];workers.push(this)}
    postMessage(job){this.jobs.push(job)}
    finish(job,bitmap){this.onmessage({data:{body:job.pose.body,revision:job.revision,bitmap}})}
    terminate(){this.terminated=true}
  }
  const globals={Worker,OffscreenCanvas:class {},ImageBitmap:Bitmap,createImageBitmap:async()=>new Bitmap(),
    fetch:async url=>({ok:!url.pathname.endsWith('/mars.webp'),blob:async()=>({})})};
  for(const [name,value] of Object.entries(globals)){
    const old=Object.getOwnPropertyDescriptor(globalThis,name);
    Object.defineProperty(globalThis,name,{value,configurable:true});
    t.after(()=>old?Object.defineProperty(globalThis,name,old):delete globalThis[name]);
  }
  t.mock.timers.enable({apis:['setTimeout']});
  const doc={createElement(){const buffer={};buffer.getContext=()=>({drawImage(){},getImageData:()=>texture,
    createImageData:pixels,putImageData(image){buffer.image=image}});return buffer}};
  const ctx={canvas:{ownerDocument:doc},drawImage:image=>drawn.push(image)};
  const view=globeFootprint([0,0,2.1],1,330,400,300);
  const globes=planetaryGlobes(()=>redraws++);
  const show=(name,tilt)=>{
    globes.beginFrame();globes.draw(ctx,P.byName[name],view,M.basis(.4,tilt),P.epoch,P.position(name,P.epoch),1);globes.endFrame();
  };
  show('Mars',0);show('Moon',0);await new Promise(setImmediate);show('Moon',0);
  assert.equal(workers.length,1);
  const [worker]=workers;t.mock.timers.tick(100);
  const old=worker.jobs.at(-1);assert.equal(old.type,'refine');
  const before=drawn.at(-1).image.data.slice();show('Moon',1.2);
  assert.notDeepEqual(drawn.at(-1).image.data,before);
  const outdated=new Bitmap(),count=redraws;worker.finish(old,outdated);
  assert.ok(outdated.closed);assert.equal(redraws,count);
  t.mock.timers.tick(100);
  const current=worker.jobs.at(-1),detail=new Bitmap();worker.finish(current,detail);
  show('Moon',1.2);assert.equal(drawn.at(-1),detail);
  show('Moon',1.25);assert.ok(detail.closed);
  t.mock.timers.tick(100);const last=worker.jobs.at(-1);globes.clear();
  const late=new Bitmap();worker.finish(last,late);assert.ok(worker.terminated&&late.closed);
});
