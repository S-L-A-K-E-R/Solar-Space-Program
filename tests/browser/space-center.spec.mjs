import {test,expect} from '@playwright/test';
test('space center buildings are keyboard and pointer accessible and use simulation time',async({page})=>{
 // The two animation assertions each allow 60 seconds, in addition to navigation and reload.
 test.setTimeout(150000);
 await page.goto('/');await page.locator('#resume').click();
 const map=page.locator('#baseMap');
 await expect(map.locator('.campus-building')).toHaveCount(6);
 await expect(page.locator('#basePanel')).toBeHidden();
 await expect(map.locator('.facility[aria-current]')).toHaveCount(0);
 const overview=page.locator('#baseNav [data-panel="overview"]');
 await overview.click();
 await expect(page.locator('#basePanel')).toBeHidden();
 const facility=map.locator('[data-panel="launch"]');
 await facility.hover();
 await expect(facility).toBeVisible();
 await facility.focus();
 await page.keyboard.press('Enter');
 await expect(page.locator('#launchDesign')).toBeVisible();
 await overview.click();
 const before=await map.locator('.campus-time').textContent();
 await map.getByRole('button',{name:'Advance simulation time'}).click();
 const duration=page.locator('#surfaceTime');
 await expect(duration.locator('option')).toHaveText(['2 hours','6 hours','12 hours','1 day']);
 await expect(duration).toHaveValue('7200');
 await duration.selectOption('21600');
 await page.locator('#advanceSurface').click();
 await expect(page.locator('#surfaceStatus')).toContainText('Fleet time advanced',{timeout:60000});
 await expect(map.locator('.campus-time')).not.toHaveText(before);
 await expect(duration).toHaveValue('21600');
 const agencyTime=page.locator('#basePanel .metric').filter({hasText:'Agency time'}).locator('b');
 const firstTime=Date.parse((await agencyTime.textContent()).replace(' UTC','Z').replace(' ','T'));
 await page.locator('#advanceSurface').click();
 await expect(page.locator('#surfaceStatus')).toContainText('Fleet time advanced',{timeout:60000});
 await expect(duration).toHaveValue('21600');
 const secondTime=Date.parse((await agencyTime.textContent()).replace(' UTC','Z').replace(' ','T'));
 expect(secondTime-firstTime).toBe(6*60*60*1000);
 await duration.selectOption('43200');
 await overview.click();
 await map.getByRole('button',{name:'Advance simulation time'}).click();
 await expect(duration).toHaveValue('43200');
 const after=await map.locator('.campus-time').textContent();
 await page.reload();
 await expect(map.locator('.campus-time')).toHaveText(after);
});
for(const width of [390,768,1440])test('space center campus fits '+width+'px',async({page})=>{
 await page.setViewportSize({width,height:900});await page.goto('/');await page.locator('#resume').click();
 await page.locator('#baseNav [data-panel="overview"]').click();
 const map=page.locator('#baseMap');
 for(const facility of await map.locator('.facility').all())await expect(facility).toBeInViewport();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(3);
});

test('campus remains navigable when Three.js cannot load',async({page})=>{
 await page.route('https://cdn.jsdelivr.net/npm/three@0.170.0/**',route=>route.abort());
 await page.goto('/');await page.locator('#resume').click();
 const map=page.locator('#baseMap');
 await expect(map).toHaveAttribute('data-renderer','fallback');
 await page.locator('#baseNav [data-panel="overview"]').click();
 await expect(map.locator('.campus-building:visible')).toHaveCount(6);
 await map.locator('[data-panel="launch"]').click();
 await expect(page.locator('#launchDesign')).toBeVisible();
});

test('antenna has a dedicated interface and resume clears the facility selection',async({page})=>{
 await page.route('https://cdn.jsdelivr.net/npm/three@0.170.0/**',route=>route.abort());
 await page.goto('/');await page.locator('#resume').click();
 const map=page.locator('#baseMap');await expect(map).toHaveAttribute('data-antenna','locked');
 await map.locator('[data-panel="communications"]').click();
 await expect(page.getByRole('heading',{name:'Deep space antenna'})).toBeVisible();
 await expect(page.getByRole('button',{name:'Construct antenna'})).toBeDisabled();
 await page.getByRole('button',{name:'Open research lab'}).click();
 await expect(page.locator('[data-unlock="deepSignal"]')).toBeDisabled();
 await page.locator('#menu').click();await page.locator('#resume').click();
 await expect(page.locator('#basePanel')).toBeHidden();
 await expect(map.locator('.facility[aria-current]')).toHaveCount(0);
});

test('expanded campus facilities remain reachable from the overview',async({page})=>{
 await page.setViewportSize({width:1440,height:900});await page.goto('/');await page.locator('#resume').click();
 const map=page.locator('#baseMap');await expect(map).toHaveAttribute('data-renderer',/3d|fallback/,{timeout:30000});
 for(const [facility,heading] of [['contracts','Contract exchange'],['research','Research & bases'],['communications','Deep space antenna']]){
  await map.locator('[data-panel="'+facility+'"]').click();
  await expect(page.getByRole('heading',{name:heading,exact:true})).toBeVisible();
  await page.locator('#baseNav [data-panel="overview"]').click();
 }
});
