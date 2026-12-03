import {test,expect} from '@playwright/test';
const KEY='solar-explorers.archive.v1';
const snapshot=page=>page.evaluate(key=>{const a=JSON.parse(localStorage.getItem(key));return a.slots.find(s=>s.id===a.active).game},KEY);
const ready=page=>expect(page.locator('#predictionStatus')).toContainText('Live prediction ready',{timeout:60000});
test.beforeEach(async({page})=>{await page.route('https://cdn.jsdelivr.net/**',route=>route.abort())});
test('full surface ascent and stage separation through flight controls',async({page})=>{
 test.setTimeout(120000);
 await page.goto('/');await page.locator('#resume').click();
 await page.locator('#baseNav [data-panel="launch"]').click();
 await expect(page.locator('#launchQuote')).toContainText('51,400');
 await page.locator('#assisted').uncheck();
 await page.locator('#launchNow').click();await page.locator('#switchFlightMode').click();await ready(page);
 const initial=await snapshot(page);
 await page.locator('#scrub').evaluate(el=>{el.value='600';el.dispatchEvent(new Event('input',{bubbles:true}))});
 await page.locator('#apply').click();await ready(page);
 const after=await snapshot(page);expect(after.time-initial.time).toBeCloseTo(600);expect(after.fleet[0].state.status).toBe('flight');expect(after.fleet[0].state.fuel).toBeLessThan(initial.fleet[0].state.fuel);
 // A separate expedition with a two-stage craft, to isolate the staging mechanic from the launch.
 await page.locator('#back').click();await expect(page.locator('#basePanel')).toBeHidden();await page.locator('#baseNav [data-panel="hangar"]').click();
 await page.locator('#legacyEditor').click();await page.locator('#boosterTanks').fill('4');await page.locator('#boosterEngines').fill('3');await page.locator('#applyStages').click();
 await page.locator('#designName').fill('Staging smoke test');await page.locator('#saveDesign').click();
 await page.locator('#baseNav [data-panel="launch"]').click();await page.locator('#launchDesign').selectOption({label:'Staging smoke test'});await page.locator('#assisted').check();await page.locator('#launchNow').click();await page.locator('#switchFlightMode').click();await ready(page);
 await page.locator('#addNode').click();await page.locator('#nodes [data-k="kind"]').first().selectOption('stage');await ready(page);
 await page.locator('#scrub').evaluate(el=>{el.value='10';el.dispatchEvent(new Event('input',{bubbles:true}))});await page.locator('#apply').click();await ready(page);
 const end=await snapshot(page);expect(end.fleet.find(f=>f.id===end.active).state.stage).toBe(1);expect(end.fleet.every(f=>f.state.t===end.time)).toBeTruthy();
});
test('archive import, checkpoint copies and stale tab protection',async({page,context})=>{
 await page.goto('/');await page.locator('#resume').click();const second=await context.newPage();await second.goto('/');await second.locator('#resume').click();
 await page.locator('#menu').click();await page.locator('#checkpoint').click();await expect(page.locator('#menuStatus')).toContainText('Checkpoint saved');
 await expect(second.locator('#save')).toHaveText('Reload required');await second.locator('#save').click();await expect(second.locator('#save')).toHaveText('Save failed');
 const raw=await page.evaluate(key=>localStorage.getItem(key),KEY);
 page.on('dialog',dialog=>dialog.accept());await page.locator('#import').setInputFiles({name:'archive.json',mimeType:'application/json',buffer:Buffer.from(raw)});
 await expect(page.locator('#menuDialog')).not.toBeVisible();
 const count=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).slots.length,KEY);expect(count).toBe(2);
 await page.locator('#menu').click();await expect(page.getByRole('button',{name:'Restore copy'}).first()).toBeEnabled();
 await second.close();
});
for(const width of [390,768,1440])test('facility layout '+width+'px',async({page})=>{
 await page.setViewportSize({width,height:900});await page.goto('/');await page.locator('#resume').click();
 for(const panel of ['contracts','hangar','operations','infrastructure','launch']){await page.locator('#baseNav [data-panel="'+panel+'"]').click();await expect(page.locator('#baseNav')).toBeVisible();const horizontal=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);expect(horizontal).toBeLessThanOrEqual(3)}
});
