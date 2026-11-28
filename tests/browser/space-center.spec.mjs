import {test,expect} from '@playwright/test';
test('space center buildings are keyboard and pointer accessible and use simulation time',async({page})=>{
 await page.goto('/');await page.locator('#resume').click();
 const map=page.locator('#baseMap');
 await expect(map.locator('.campus-building')).toHaveCount(5);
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
 await page.locator('#surfaceTime').selectOption('21600');
 await page.locator('#advanceSurface').click();
 await expect(page.locator('#surfaceStatus')).toContainText('Fleet time advanced',{timeout:60000});
 await expect(map.locator('.campus-time')).not.toHaveText(before);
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
 await expect(map.locator('.campus-building:visible')).toHaveCount(5);
 await map.locator('[data-panel="launch"]').click();
 await expect(page.locator('#launchDesign')).toBeVisible();
});
