import {test,expect} from '@playwright/test';
import {G} from '../../src/game.mjs';

const missionTime=page=>page.locator('#date').evaluate(el=>Date.parse(el.dateTime)/1000);
const saved=page=>page.evaluate(()=>{
 const archive=JSON.parse(localStorage.getItem('solar-explorers.archive.v1'));
 return archive.slots.find(s=>s.id===archive.active).game;
});
const ready=page=>expect(page.locator('#predictionStatus')).toContainText('Live prediction ready',{timeout:30000});
const seek=(page,seconds)=>page.locator('#scrub').evaluate((el,t)=>{
 el.value=String(t);el.dispatchEvent(new Event('input',{bubbles:true}));
},seconds);
async function launch(page){
 await page.route('https://cdn.jsdelivr.net/**',route=>route.abort());
 await page.goto('/');await page.locator('#resume').click();
 await page.locator('#baseNav [data-panel="launch"]').click();
 await page.locator('#assisted').check();await page.locator('#launchNow').click();
 await expect(page.locator('#clockMode')).toHaveText('Live flight');
}

test('live flight advances past the preview horizon, pauses at the visible clock, and reloads that state',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.setViewportSize({width:390,height:844});
 await launch(page);
 await expect(page.locator('[data-rate="1"]')).toHaveAttribute('aria-pressed','true');
 await expect(page.locator('#planTransport')).toBeHidden();
 const start=(await saved(page)).time;
 await expect.poll(()=>missionTime(page)).toBeGreaterThan(start);
 await page.getByRole('button',{name:'10,000× time warp',exact:true}).click();
 await expect.poll(()=>missionTime(page),{timeout:20000}).toBeGreaterThan(start+21600);
 await page.getByRole('button',{name:'Pause live flight',exact:true}).click();
 const paused=await saved(page),time=await missionTime(page);
 expect(Math.floor(paused.time)).toBe(time);expect(paused.fleet[0].state.t).toBe(paused.time);
 await page.waitForTimeout(300);expect(await missionTime(page)).toBe(time);
 await page.reload();await expect(page.locator('#clockMode')).toHaveText('Paused');
 expect(await missionTime(page)).toBe(time);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(390);
 expect(errors).toEqual([]);
});

test('node editing freezes flight, scrubbing is reversible and live playback fires the scheduled burn once',async({page})=>{
 await launch(page);
 await page.locator('#addNode').click();await ready(page);
 await expect(page.locator('#planTransport')).toBeVisible();
 const start=await saved(page),fuel=start.fleet[0].state.fuel;
 const input=page.locator('#nodes [data-k="start"]').first();
 await input.fill('80');await input.press('Tab');await ready(page);
 await seek(page,200);await expect(page.locator('#clockMode')).toHaveText('Preview time');
 expect((await saved(page)).time).toBe(start.time);
 await page.reload();await ready(page);
 await expect(page.locator('#planTransport')).toBeVisible();
 expect((await saved(page)).time).toBe(start.time);
 await seek(page,0);await expect(page.locator('#apply')).toBeDisabled();
 await seek(page,300);
 await page.getByRole('button',{name:'Back to flight'}).click();
 const actual=await missionTime(page);expect(actual-start.time).toBeLessThan(3);
 await page.locator('[data-rate="100"]').click();
 await expect.poll(()=>missionTime(page)).toBeGreaterThan(start.time+115);
 await page.locator('#livePlay').click();
 const after=await saved(page),craft=after.fleet[0];
 expect(craft.nodes).toEqual([]);
 const used=560000*craft.design.engines*.5*20/(450*9.80665);
 expect(fuel-craft.state.fuel).toBeCloseTo(used,3);
 await page.locator('[data-drawer="plan"]').click();await ready(page);
 await seek(page,600);await page.locator('#apply').click();await ready(page);
 expect((await saved(page)).time).toBeCloseTo(after.time+600,5);
 await page.getByRole('button',{name:'Back to flight'}).click();
 await expect(page.locator('#clockMode')).toHaveText('Paused');
 await expect(page.locator('[data-rate="100"]')).toHaveAttribute('aria-pressed','true');
});

test('live time continues in a background tab and holds in the command menu',async({page})=>{
 await launch(page);await page.locator('[data-rate="1000"]').click();
 const start=await missionTime(page);
 await page.evaluate(()=>{
  Object.defineProperty(document,'hidden',{value:true,configurable:true});
  document.dispatchEvent(new Event('visibilitychange'));
 });
 // The hidden tab has no rendering ticks. Inspect the saved mission with the menu.
 await page.waitForTimeout(1600);
 await page.evaluate(()=>{
  delete document.hidden;document.dispatchEvent(new Event('visibilitychange'));
  document.getElementById('menu').click();
 });
 const suspended=(await saved(page)).time;
 expect(suspended).toBeGreaterThan(start+100);
 await page.waitForTimeout(300);
 await page.locator('#resume').click();
 await expect.poll(()=>missionTime(page)).toBeGreaterThan(suspended+100);
});

test('a pre-live flight opens in planning and a fleet contact pauses both remaining orbiters',async({page})=>{
 const game=G.fresh('creative');
 const orbiter=G.launch(game,G.defaultDesign,true);
 const wing=G.launch(game,G.trainingDesign,true);
 const probe=G.launch(game,{...G.trainingDesign,name:'Unpowered probe'},false);
 game.active=orbiter.id;game.scene='flight';
 await page.route('https://cdn.jsdelivr.net/**',route=>route.abort());
 await page.goto('/');
 await page.locator('#import').setInputFiles({
  name:'expedition.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(game))
 });
 await expect(page.locator('#planTransport')).toBeVisible();
 await ready(page);
 expect(await missionTime(page)).toBe(game.time);
 await expect(page.locator('#vessel option')).toHaveCount(3);

 await page.getByRole('button',{name:'Back to flight'}).click();
 await expect(page.locator('#notice')).toContainText('Unpowered probe lost near Earth');
 await expect(page.locator('#clockMode')).toHaveText('Paused');
 await expect(page.locator('#vessel option')).toHaveCount(2);
 const stopped=await saved(page);
 expect(stopped.fleet.find(f=>f.id===probe.id).state.status).toBe('destroyed');
 expect(stopped.fleet.every(f=>f.state.t===stopped.time)).toBe(true);

 await page.locator('#vessel').selectOption(wing.id);
 await expect(page.locator('#clockMode')).toHaveText('Paused');
 expect(await missionTime(page)).toBe(Math.floor(stopped.time));
 await page.locator('[data-rate="100"]').click();
 await page.getByRole('button',{name:'Resume live flight'}).click();
 await expect.poll(()=>missionTime(page)).toBeGreaterThan(stopped.time+20);
});
