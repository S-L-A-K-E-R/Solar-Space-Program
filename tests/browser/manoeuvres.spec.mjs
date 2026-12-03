import {test,expect} from '@playwright/test';

const ready=page=>expect(page.locator('#predictionStatus')).toContainText('Live prediction ready',{timeout:60000});
const nodeField=(page,index,key)=>page.locator('#nodes [data-i="'+index+'"][data-k="'+key+'"]');

async function addAt(page,seconds){
 await page.locator('#scrub').evaluate((el,time)=>{el.value=time;el.dispatchEvent(new Event('input'))},seconds);
 await page.locator('#addNode').click();await ready(page);
}

// Project an independently integrated incoming path using the default Earth camera.
async function targets(page,index,offsets){
 return page.evaluate(async({index,offsets})=>{
  const [{P},{G},{M},{A}]=await Promise.all([import('/src/physics.mjs'),import('/src/game.mjs'),import('/src/map-camera.mjs'),import('/src/manoeuvre.mjs')]);
  const archive=JSON.parse(localStorage.getItem('solar-explorers.archive.v1'));
  const game=archive.slots.find(s=>s.id===archive.active).game,f=game.fleet.find(f=>f.id===game.active);
  const design=G.vesselSpecs(game,f),n=f.nodes[index],prior=f.nodes.filter(x=>x.start<n.start);
  const path=P.predict(f.state,design,prior,Math.max(...offsets,n.start-f.state.t)+1);
  const box=document.querySelector('#map').getBoundingClientRect();
  const camera=M.frame({target:[0,0,0],scale:1.2e7,azimuth:0,tilt:0},box.width,box.height);
  const relative=s=>P.sub(s.p,P.position('Earth',s.t)),anchor=P.sample(path,n.start);
  const project=s=>{const [x,y]=camera.point(relative(s));return [box.left+x,box.top+y]};
  const prograde=A.handles(anchor,n,camera,relative(anchor))[0];
  return {center:project(anchor),times:offsets.map(t=>project(P.sample(path,f.state.t+t))),
   handle:[box.left+prograde.x,box.top+prograde.y],direction:prograde.u};
 },{index,offsets});
}

// Read the colored outgoing line itself, independent of labels or the moving gizmo.
async function outgoingLine(page){
 return page.locator('#map').evaluate(canvas=>{
  const pixels=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
  let hash=0;
  for(let i=0;i<pixels.length;i+=4){
   if(pixels[i]>175&&pixels[i]<195&&pixels[i+1]>140&&pixels[i+1]<160&&pixels[i+2]>243)hash=(Math.imul(hash,31)+i)|0;
  }
  return hash;
 });
}

test.beforeEach(async({page})=>{
 await page.setViewportSize({width:1500,height:950});
 await page.route('https://cdn.jsdelivr.net/**',route=>route.abort());
 await page.goto('/');await page.locator('#resume').click();
 await page.locator('#baseNav [data-panel="launch"]').click();
 await page.locator('#assisted').check();await page.locator('#launchNow').click();await page.locator('#switchFlightMode').click();await ready(page);
});

test('Auto remembers the escape and fixed horizons independently across reload',async({page})=>{
 await page.getByRole('button',{name:'Map',exact:true}).click();
 const auto=page.locator('#autoHorizon'),escape=page.locator('#escapeHorizon'),fixed=page.locator('#horizon');
 await expect(auto).toBeChecked();await expect(escape).toHaveValue('7200');
 const orbit=await page.locator('#scrub').getAttribute('max');
 await escape.selectOption('86400');await ready(page);
 await expect(page.locator('#scrub')).toHaveAttribute('max',orbit);
 await auto.uncheck();await expect(escape).toBeHidden();await fixed.selectOption('21600');await ready(page);
 await expect(page.locator('#scrub')).toHaveAttribute('max','21600');
 await page.reload();await ready(page);
 await page.getByRole('button',{name:'Map',exact:true}).click();
 await expect(auto).not.toBeChecked();await expect(fixed).toHaveValue('21600');
 await auto.check();await ready(page);await expect(escape).toHaveValue('86400');
 await expect(page.locator('#scrub')).toHaveAttribute('max',orbit);
});

test('the diamond retimes a later burn along its incoming path and the handles preview while held',async({page})=>{
 test.setTimeout(120000);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 for(const time of [300,1600,2600])await addAt(page,time);
 await page.locator('#nodes [data-select="1"]').click();
 const start=nodeField(page,1,'start'),duration=nodeField(page,1,'duration'),throttle=nodeField(page,1,'throttle');
 const path=await targets(page,1,[1900,2300,2580]);
 await page.mouse.move(...path.center);await page.mouse.down();
 const outlines=[];
 for(const [i,t] of [1900,2300,2580].entries()){
  await page.mouse.move(...path.times[i],{steps:4});
  await expect.poll(async()=>Math.abs(+await start.inputValue()-t)).toBeLessThan(12);
  await expect(page.locator('#predictionStatus')).toContainText(/live estimate/i);
  await expect(page.locator('#apply')).toBeDisabled();
  outlines.push(await outgoingLine(page));
 }
 expect(outlines[0]).not.toBe(0);expect(outlines[1]).not.toBe(outlines[0]);
 await page.mouse.up();await ready(page);
 await expect(duration).toHaveValue('20');await expect(throttle).toHaveValue('0.5');
 await expect(nodeField(page,0,'start')).toHaveValue('300');await expect(nodeField(page,2,'start')).toHaveValue('2600');
 expect(+await start.inputValue()).toBeLessThanOrEqual(2580);

 const before=await start.inputValue(),axis=await targets(page,1,[]);
 await page.mouse.move(...axis.handle);await page.mouse.down();
 await page.mouse.move(axis.handle[0]+18*axis.direction[0],axis.handle[1]+18*axis.direction[1],{steps:4});
 await expect(page.locator('#predictionStatus')).toContainText(/live estimate/i);
 await expect.poll(async()=>+await throttle.inputValue()).toBeGreaterThan(.5);
 await expect(start).toHaveValue(before);await expect(page.locator('#scrub')).toBeDisabled();
 await page.mouse.up();await ready(page);
 await expect(page.locator('#nodes [data-select]')).toHaveCount(3);
 await expect(page.locator('#scrub')).toBeEnabled();expect(errors).toEqual([]);
});
