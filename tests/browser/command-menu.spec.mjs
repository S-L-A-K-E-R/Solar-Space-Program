import {test,expect} from '@playwright/test';
for(const width of [390,1440])test('command menu startup and resume '+width,async({page})=>{
 await page.setViewportSize({width,height:900});await page.route('https://cdn.jsdelivr.net/**',route=>route.abort());
 await page.goto('/');const menu=page.locator('#menuDialog');await expect(menu).toBeVisible();
 await expect(page.locator('#resume')).toBeFocused();await expect(page.locator('#slotName')).not.toBeEmpty();
 await page.locator('#resume').click();await expect(menu).not.toBeVisible();
 await page.locator('#baseNav [data-panel="overview"]').click();
 await expect(page.locator('#baseNav [data-panel="overview"]')).toHaveAttribute('aria-current','location');
 await page.locator('#menu').click();await expect(menu).toBeVisible();
 await page.keyboard.press('Escape');await expect(menu).not.toBeVisible();
 await page.reload();await expect(menu).not.toBeVisible();
});
test('reduced motion disables command animation',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});await page.goto('/');
 await expect(page.locator('#menuDialog')).toBeVisible();
 expect(await page.locator('#menuDialog').evaluate(el=>getComputedStyle(el).animationName)).toBe('none');
 await page.locator('#resume').click();await expect(page.locator('#menuDialog')).not.toBeVisible();
});
