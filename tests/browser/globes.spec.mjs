import {test, expect} from '@playwright/test';

// Track actual ImageBitmaps painted on the flight canvas, past both the network
// and worker boundaries. A fallback marker or a late sprite for another body fails.
test('the orbital map paints a photographic globe for every planet and moon', async ({page}) => {
  test.setTimeout(90000);
  await page.addInitScript(() => {
    const bodies = new WeakMap();
    window.paintedGlobes = new Set();
    class ObservedWorker extends Worker {
      constructor(url, options) {
        super(url, options);
        if (String(url).endsWith('/globe-worker.mjs')) this.addEventListener('message', ({data}) => {
          if (data.bitmap) bodies.set(data.bitmap, data.body);
        });
      }
    }
    window.Worker = ObservedWorker;
    const draw = CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage = function(image, ...args) {
      draw.call(this, image, ...args);
      if (this.canvas.id === 'map' && bodies.has(image)) window.paintedGlobes.add(bodies.get(image));
    };
  });
  await page.route('https://cdn.jsdelivr.net/**', route => route.abort());
  await page.goto('/');
  await page.locator('#resume').click();
  await page.locator('#baseNav [data-panel="launch"]').click();
  await page.locator('#assisted').check();
  await page.locator('#launchNow').click();
  await expect(page.locator('#predictionStatus')).toContainText('Live prediction ready', {timeout:60000});
  await page.waitForFunction(() => window.paintedGlobes.has('Earth'));
  expect(await page.evaluate(() => [...window.paintedGlobes])).toEqual(['Earth']);
  const list = page.locator('#reference');
  const bodies = (await list.locator('option').allTextContents()).filter(name => name !== 'Sun');
  expect(bodies).toHaveLength(17);
  for (const body of bodies) {
    await list.selectOption(body);
    await page.waitForFunction(name => window.paintedGlobes.has(name), body, {timeout:5000});
  }
  await list.selectOption('Sun');
  expect(await page.evaluate(() => window.paintedGlobes.has('Sun'))).toBe(false);
});

test('sunlight changes sides independently of the rotating lunar surface', async ({page}) => {
  await page.goto('/assets/flight/CREDITS.md');
  const result = await page.evaluate(async () => {
    const worker = new Worker('/src/globe-worker.mjs', {type:'module'});
    const size = 96, canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d', {willReadFrequently:true});
    async function render(spin, light) {
      const answer = new Promise((resolve, reject) => {
        worker.onmessage = ({data}) => data.bitmap ? resolve(data.bitmap) : reject(Error('Texture unavailable'));
        worker.onerror = reject;
      });
      worker.postMessage({body:'Moon', size, tilt:90, spin, light, key:'sample'});
      const bitmap = await answer;
      ctx.clearRect(0,0,size,size); ctx.drawImage(bitmap,0,0); bitmap.close();
      return ctx.getImageData(0,0,size,size).data;
    }
    try {
      const east = await render(0,[1,0,0]), west = await render(0,[-1,0,0]);
      const front = await render(0,[0,0,1]), turned = await render(90,[0,0,1]);
      let left = 0, right = 0, change = 0;
      for (let y=32; y<64; y++) for (let x=18; x<78; x++) {
        const i = (size*y+x)*4;
        if (x<36) left += west[i]-east[i];
        if (x>=60) right += east[i]-west[i];
        change += Math.abs(front[i]-turned[i]);
      }
      return {left, right, change, corner:front[3], center:front[(size*48+48)*4+3]};
    } finally { worker.terminate(); }
  });
  expect(result.left).toBeGreaterThan(20000);
  expect(result.right).toBeGreaterThan(20000);
  expect(result.change).toBeGreaterThan(10000);
  expect(result.corner).toBe(0);
  expect(result.center).toBe(255);
});
