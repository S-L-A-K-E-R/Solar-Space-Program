import {test, expect} from '@playwright/test';

const ready = page => expect(page.locator('#predictionStatus')).toContainText('Live prediction ready',{timeout:60000});
async function orbit(page) {
  await page.route('https://cdn.jsdelivr.net/**',route=>route.abort());
  await page.goto('/');
  await page.locator('#resume').click();
  await page.locator('#baseNav [data-panel="launch"]').click();
  await page.locator('#assisted').check();
  await page.locator('#launchNow').click();await page.locator('#switchFlightMode').click();
  await ready(page);
}
async function seek(page, seconds) {
  await page.locator('#scrub').evaluate((input,value)=>{
    input.value=String(value);input.dispatchEvent(new Event('input',{bubbles:true}));
  },seconds);
}

test('flight instruments follow the preview and the map camera stays independent of the velocity sphere', async ({page})=>{
  await page.setViewportSize({width:1440,height:900});
  await orbit(page);
  await expect(page.locator('#trackValue')).toHaveText('090° E');
  await expect(page.locator('#flightAltitude')).toHaveText('250');
  const initialFuel = await page.locator('#fuelValue').textContent();
  await page.locator('#addNode').click();
  await ready(page);
  await expect(page.locator('#planPanel')).toBeVisible();
  await expect(page.locator('#burnTicks i')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-drawer="plan"]')).toBeFocused();
  await seek(page,60);
  await expect(page.locator('#fuelValue')).not.toHaveText(initialFuel);
  await expect(page.locator('#clockMode')).toHaveText('Preview time');
  await seek(page,0);
  await expect(page.locator('#fuelValue')).toHaveText(initialFuel);
  await expect(page.locator('#apply')).toBeDisabled();
  await page.locator('#solarOverview').click();
  await expect(page.locator('#reference')).toHaveValue('Sun');
  const solarScale = await page.locator('#cameraScale').textContent();
  await page.getByRole('button',{name:'Recenter on vessel',exact:true}).click();
  await expect(page.locator('#reference')).toHaveValue('Sun');
  await expect(page.locator('#cameraScale')).toHaveText(solarScale);
  await expect(page.locator('#centerVessel')).toHaveAttribute('data-focus-stage','1');
  await page.getByRole('button',{name:'Recenter on vessel',exact:true}).click();
  await expect(page.locator('#cameraScale')).not.toHaveText(solarScale);
  await expect(page.locator('#reference')).toHaveValue('Sun');
  await expect(page.locator('#centerVessel')).toHaveAttribute('data-focus-stage','2');
  await page.locator('#zoomIn').click();
  await expect(page.locator('#centerVessel')).toHaveAttribute('data-focus-stage','2');
  // The return action restores the pre-close-up scale even after manual inspection.
  await page.waitForTimeout(500);
  await page.locator('#centerVessel').click();
  await expect(page.locator('#cameraScale')).toHaveText(solarScale);
  await expect(page.locator('#centerVessel')).toHaveAttribute('data-focus-stage','1');
  await page.waitForTimeout(500);
  await page.locator('#zoomIn').click();
  const nearerScale = await page.locator('#cameraScale').textContent();
  await expect(page.locator('#centerVessel')).toHaveAttribute('data-focus-stage','0');
  await page.locator('#centerVessel').dblclick();
  await expect(page.locator('#centerVessel')).toHaveAttribute('data-focus-stage','2');
  await expect(page.locator('#cameraScale')).not.toHaveText(nearerScale);
  await page.waitForTimeout(500);
  await page.locator('#centerVessel').click();
  await expect(page.locator('#cameraScale')).toHaveText(nearerScale);
  await expect(page.locator('#trackValue')).toHaveText('090° E');
  await page.locator('[data-drawer="systems"]').click();
  await expect(page.locator('#resourceMetrics')).toContainText(initialFuel);
  await page.locator('[data-drawer="mission"]').click();
  await expect(page.locator('#systemsPanel')).toBeHidden();
  await expect(page.locator('#hudExpedition')).toContainText('FLEET');
  await page.locator('#back').click();
  await expect(page.locator('header #topStats')).toBeVisible();
});

test('phone cockpit keeps map gestures, drawers, camera fallback and timeline reachable', async ({page})=>{
  await page.setViewportSize({width:390,height:844});
  await orbit(page);
  expect(await page.locator('#map').boundingBox()).toEqual({x:0,y:0,width:390,height:844});
  expect(await page.evaluate(()=>document.elementFromPoint(innerWidth/2,innerHeight/2)?.id)).toBe('map');
  await page.locator('[data-drawer="layers"]').click();
  const scale = await page.locator('#cameraScale').textContent();
  await page.locator('#layersPanel [data-dismiss]').click();
  await page.locator('#zoomIn').click();
  await page.locator('[data-drawer="layers"]').click();
  await expect(page.locator('#cameraScale')).not.toHaveText(scale);
  await page.locator('#showOrbits').uncheck();
  await page.locator('#layersPanel [data-dismiss]').click();
  await page.getByRole('button',{name:'Recenter on vessel',exact:true}).click();
  await expect(page.locator('#cameraFeed')).toBeHidden();
  await page.locator('#focusShip').click();
  await expect(page.locator('#cameraFeed')).toContainText('3D camera unavailable');
  await page.locator('#closeCamera').click();
  await expect(page.locator('#cameraFeed')).toBeHidden();
  await page.locator('#play').click();
  await expect(page.locator('#clockMode')).toHaveText('Preview time');
  await page.locator('#play').click();
  await expect(page.locator('#play')).toHaveAttribute('aria-pressed','false');
  await expect(page.locator('#apply')).toBeEnabled();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(390);
});

test('vessel follow stays centered through playback, rotation, execution and a reference change', async ({page})=>{
  test.setTimeout(120000);
  // Observe the actual map marker, rather than only the focus button state.
  await page.addInitScript(()=>{
    const proto=CanvasRenderingContext2D.prototype, begin=proto.beginPath, move=proto.moveTo, line=proto.lineTo, fill=proto.fill;
    const paths=new WeakMap();
    proto.beginPath=function(...args){if(this.canvas.id==='map')paths.set(this,[]);return begin.apply(this,args)};
    proto.moveTo=function(x,y){paths.get(this)?.push([x,y]);return move.call(this,x,y)};
    proto.lineTo=function(x,y){paths.get(this)?.push([x,y]);return line.call(this,x,y)};
    proto.fill=function(...args){
      const p=paths.get(this);
      if(this.canvas.id==='map'&&this.fillStyle==='#ffffff'&&p?.length===4&&Math.abs(p[1][0]-p[0][0]-6)<.01&&Math.abs(p[1][1]-p[0][1]-14)<.01&&Math.abs(p[2][1]-p[0][1]-11)<.01&&Math.abs(p[3][0]-p[0][0]+6)<.01){
        const frames=window.vesselMarkerFrames??=[];
        frames.push({x:p[0][0],y:p[0][1]+8,w:this.canvas.clientWidth,h:this.canvas.clientHeight});
        if(frames.length>300)frames.shift();
      }
      return fill.apply(this,args);
    };
  });
  await page.setViewportSize({width:1440,height:900});
  await orbit(page);
  await page.locator('#centerVessel').dblclick();
  await expect(page.locator('#centerVessel')).toHaveAttribute('data-focus-stage','2');
  const scale=await page.locator('#cameraScale').textContent();
  const markerCentered=()=>page.evaluate(()=>{
    const frames=window.vesselMarkerFrames??[];
    return frames.length>=2&&frames.every(f=>Math.abs(f.x-f.w/2)<.1&&Math.abs(f.y-f.h/2)<.1);
  });
  await page.evaluate(()=>window.vesselMarkerFrames=[]);
  await page.locator('#warp').selectOption('1000');
  await page.locator('#play').click();
  await expect.poll(()=>page.locator('#scrub').evaluate(el=>+el.value),{timeout:15000}).toBeGreaterThan(200);
  await expect.poll(markerCentered).toBe(true);
  await page.locator('#play').click();
  await expect(page.locator('#cameraScale')).toHaveText(scale);
  await page.mouse.move(720,450);await page.mouse.down({button:'right'});await page.mouse.move(770,490,{steps:5});await page.mouse.up({button:'right'});
  await seek(page,600);
  await expect.poll(markerCentered).toBe(true);
  await page.locator('#apply').click();
  await expect(page.locator('#clockMode')).toHaveText('Current time',{timeout:60000});
  await ready(page);
  await expect(page.locator('#centerVessel')).toHaveAttribute('data-focus-stage','2');
  await expect(page.locator('#cameraScale')).toHaveText(scale);
  await expect.poll(markerCentered).toBe(true);
  await page.getByRole('button',{name:'Back to flight'}).click();
  await page.locator('[data-rate="1000"]').click();
  const liveStart=await page.locator('#date').getAttribute('datetime');
  await expect.poll(()=>page.locator('#date').evaluate(el=>Date.parse(el.dateTime))).toBeGreaterThan(Date.parse(liveStart)+200000);
  await expect.poll(markerCentered).toBe(true);
  await expect(page.locator('#centerVessel')).toHaveAttribute('data-focus-stage','2');
  await page.locator('#solarOverview').click();
  await expect(page.locator('#centerVessel')).toHaveAttribute('data-focus-stage','0');
});
