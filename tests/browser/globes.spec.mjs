import {test, expect} from '@playwright/test';

async function enterOrbit(page) {
  await page.route('https://cdn.jsdelivr.net/**', route => route.abort());
  await page.goto('/');
  await page.locator('#resume').click();
  await page.locator('#baseNav [data-panel="launch"]').click();
  await page.locator('#assisted').check();
  await page.locator('#launchNow').click();await page.locator('#switchFlightMode').click();
  await expect(page.locator('#predictionStatus')).toContainText('Live prediction ready', {timeout:60000});
}

// Compare pixels on the real flight canvas with locations in the original WebP.
// A shaded placeholder, the previous body's image or a stale camera pose can all
// reach the canvas successfully. None is enough to match these surface samples.
async function photoError(page, name, zoom=1, azimuth=0, tilt=0, vesselCentered=false) {
  return page.evaluate(async ({name,zoom,azimuth,tilt,vesselCentered}) => {
    const [{P},{M},{globeRotation}] = await Promise.all([import('/src/physics.mjs'),import('/src/map-camera.mjs'),import('/src/map-globe.mjs')]);
    const body = P.byName[name];
    const archive=JSON.parse(localStorage.getItem('solar-explorers.archive.v1'));
    const game=archive.slots.find(s=>s.id===archive.active).game;
    const state=game.fleet.find(f=>f.id===game.active).state,time=state.t;
    const maps=window.photoSamples??=new Map();
    if (!maps.has(name)) {
      const image=new Image();
      image.src='/assets/flight/'+(name==='Earth'?'earth-day.webp':`globes/${name.toLowerCase()}.webp`);
      await image.decode();
      const canvas=document.createElement('canvas');canvas.width=image.width;canvas.height=image.height;
      const ctx=canvas.getContext('2d');ctx.drawImage(image,0,0);
      maps.set(name,ctx.getImageData(0,0,image.width,image.height));
    }
    const source=maps.get(name), canvas=document.querySelector('#map');
    const width=canvas.clientWidth,height=canvas.clientHeight,scale=zoom*(name==='Earth'?1.2e7:3*body.radius);
    const target=vesselCentered?P.sub(state.p,P.position(name,time)):[0,0,0];
    const frame=M.frame({target,azimuth,tilt,scale},width,height,P.len(target)+2*body.radius);
    const pixels=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height);
    const sun=P.unit(P.mul(P.position(name,time),-1)),phase=(time-P.epoch)*globeRotation(name);
    const color=parseInt(body.color.slice(1),16),placeholder=[color>>16,(color>>8)&255,color&255];
    const span=Math.min(width*.44,height*.44,frame.focal*body.radius/frame.distance*.83);
    const photo=[],plain=[];
    for (let j=-5;j<=5;j++) for (let i=-5;i<=5;i++) {
      if (i*i+j*j>25) continue;
      const x=Math.floor(width/2+span*i/5),y=Math.floor(height/2+span*j/5);
      const ray=P.unit(P.add(P.mul(frame.back,-1),P.add(P.mul(frame.right,(x+.5-width/2)/frame.focal),P.mul(frame.up,(height/2-y-.5)/frame.focal))));
      const along=-P.dot(frame.eye,ray), chord=along*along-P.dot(frame.eye,frame.eye)+body.radius**2;
      if (chord<=0) continue;
      const n=P.unit(P.add(frame.eye,P.mul(ray,along-Math.sqrt(chord))));
      const light=P.dot(n,sun),level=.09+1.08*(Math.max(0,light+.13)/1.13)**.65;
      const u=.5+(Math.atan2(n[1],n[0])-phase)/(2*Math.PI),v=.5-Math.asin(n[2])/Math.PI;
      const src=(Math.min(source.height-1,Math.floor(v*source.height))*source.width+Math.floor((u-Math.floor(u))*source.width))*4;
      const dst=(Math.floor(y*canvas.height/height)*canvas.width+Math.floor(x*canvas.width/width))*4;
      let e=0,p=0;
      for(let c=0;c<3;c++){
        e+=Math.abs(pixels.data[dst+c]-Math.min(255,source.data[src+c]*level));
        p+=Math.abs(pixels.data[dst+c]-placeholder[c]*level);
      }
      photo.push(e);plain.push(p);
    }
    const median=a=>a.sort((x,y)=>x-y)[Math.floor(a.length/2)];
    return median(photo)/Math.max(1,median(plain));
  },{name,zoom,azimuth,tilt,vesselCentered});
}

test('the orbital map paints the corresponding photograph for every planet and moon', async ({page}) => {
  test.setTimeout(90000);
  await enterOrbit(page);
  const list=page.locator('#reference');
  const names=(await list.locator('option').allTextContents()).filter(name=>name!=='Sun');
  expect(names).toHaveLength(17);
  for(const name of names){
    await list.selectOption(name);
    await expect.poll(()=>photoError(page,name),{message:name,timeout:5000}).toBeLessThan(.65);
  }
});

test('a close and a wide right-drag show the current terrain while detail rendering is stalled', async ({page}) => {
  await page.addInitScript(()=>{
    const Native=Worker;
    window.Worker=class extends Native {
      postMessage(message,...args) {
        if(message.type==='refine'){window.detailRequested=true;return;}
        super.postMessage(message,...args);
      }
    };
  });
  await enterOrbit(page);
  const box=await page.locator('#map').boundingBox(),x=Math.round(box.x+box.width*.52),y=Math.round(box.y+box.height*.46);
  let azimuth=0,tilt=0;
  for(const [name,count,dx,dy] of [['Earth',5,84,38],['Mars',0,-111,89]]){
    await page.locator('#reference').selectOption(name);
    for(let i=0;i<count;i++)await page.locator('#zoomIn').click();
    const zoom=1.35**-count;
    await expect.poll(()=>photoError(page,name,zoom,azimuth,tilt)).toBeLessThan(.65);
    await page.mouse.move(x,y);await page.mouse.down({button:'right'});
    await page.mouse.move(x+dx,y+dy,{steps:8});await page.mouse.up({button:'right'});
    azimuth+=dx*.007;tilt+=dy*.007;
    await expect.poll(()=>photoError(page,name,zoom,azimuth,tilt)).toBeLessThan(.65);
    if(name==='Earth'){
      await page.mouse.wheel(0,850);
      await expect.poll(()=>photoError(page,name,zoom*Math.exp(.85),azimuth,tilt)).toBeLessThan(.65);
    }
  }
  // Look back at Earth from the vessel-centered 250 km orbit. The planet's
  // center and the pivot of the camera are now different world positions.
  await page.locator('#reference').selectOption('Earth');
  await page.locator('#centerVessel').click();await page.locator('#centerVessel').click();
  const {aim,initial}=await page.evaluate(async()=>{
    const {P}=await import('/src/physics.mjs');
    const archive=JSON.parse(localStorage.getItem('solar-explorers.archive.v1'));
    const game=archive.slots.find(s=>s.id===archive.active).game;
    const state=game.fleet.find(f=>f.id===game.active).state;
    const outward=P.unit(P.sub(state.p,P.position('Earth',state.t)));
    const v=P.sub(state.v,P.velocity('Earth',state.t));
    const tangent=P.unit(P.sub(v,P.mul(outward,P.dot(v,outward))));
    const angles=u=>[Math.atan2(u[0],u[1]),Math.acos(u[2])];
    // Following a low-orbit vessel starts above and behind it.
    return {aim:angles(outward),initial:angles(P.unit(P.sub(outward,tangent)))};
  });
  [azimuth,tilt]=initial;
  const dx=Math.round(Math.atan2(Math.sin(aim[0]-azimuth),Math.cos(aim[0]-azimuth))/.007);
  const dy=Math.round((aim[1]-tilt)/.007);
  await page.mouse.move(x,y);await page.mouse.down({button:'right'});
  await page.mouse.move(x+dx,y+dy,{steps:10});await page.mouse.up({button:'right'});
  await expect.poll(()=>photoError(page,'Earth',50_000/1.2e7,azimuth+dx*.007,tilt+dy*.007,true)).toBeLessThan(.65);
  expect(await page.evaluate(()=>window.detailRequested)).toBe(true);
});

test('a settled close-up paints more than 960 pixels of surface detail on the flight canvas', async ({page}) => {
  await page.setViewportSize({width:1440,height:900});
  await page.addInitScript(()=>{
    const draw=CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage=function(image,...args){
      draw.call(this,image,...args);
      if(this.canvas.id==='map'&&image instanceof ImageBitmap)window.lastDetailWidth=image.width;
    };
  });
  await enterOrbit(page);
  for(let i=0;i<5;i++)await page.locator('#zoomIn').click();
  await expect.poll(()=>page.evaluate(()=>window.lastDetailWidth??0)).toBeGreaterThan(960);
  expect(await page.evaluate(()=>window.lastDetailWidth)).toBeLessThanOrEqual(1200);
});
