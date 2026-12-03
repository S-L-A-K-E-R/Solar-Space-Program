import test from 'node:test';
import assert from 'node:assert/strict';
import {P} from '../src/physics.mjs';
import {createMap} from '../src/map.mjs';
import {C} from '../src/celestial-map.mjs';
function renderRegression(P,createMap,assert){
 const oldDpr=Object.getOwnPropertyDescriptor(globalThis,'devicePixelRatio'),oldRO=Object.getOwnPropertyDescriptor(globalThis,'ResizeObserver');Object.defineProperty(globalThis,'devicePixelRatio',{configurable:true,value:1});Object.defineProperty(globalThis,'ResizeObserver',{configurable:true,value:class{observe(){}}});
 const frames=new Map();let frameId=0;
 const oldRAF=Object.getOwnPropertyDescriptor(globalThis,'requestAnimationFrame'),oldCancel=Object.getOwnPropertyDescriptor(globalThis,'cancelAnimationFrame');
 globalThis.requestAnimationFrame=fn=>{frames.set(++frameId,fn);return frameId};
 globalThis.cancelAnimationFrame=id=>frames.delete(id);
 try{
 let paths=[],lines=[],picked=[],angles=[],vessel=[],scale,focusStage=0,now=0,paints=0;
 const finite=(...a)=>assert(a.every(Number.isFinite),'finite coordinates');
 const ctx={strokeStyle:'',setTransform(){paints++},fillRect:finite,createRadialGradient(){return{addColorStop(){}}},measureText(t){return{width:t.length*6}},fillText(t,x,y){finite(x,y)},setLineDash(){},beginPath(){lines=[]},moveTo:finite,lineTo(x,y){finite(x,y);lines.push([x,y])},stroke(){paths.push({color:this.strokeStyle,lines:[...lines]})},arc:finite,fill(){if(this.fillStyle==='#fff'&&lines.length===3)vessel.push([...lines])},save(){},restore(){},translate:finite,rotate:finite,closePath(){}};
 const events={},canvas={clientWidth:1000,clientHeight:700,width:0,height:0,getContext:()=>ctx,addEventListener:(k,fn)=>events[k]=fn,setPointerCapture(){},getBoundingClientRect(){return{left:0,top:0}}};
 const t=1795799000,base=P.position('Earth',t),state={t,p:P.add(base,[0,0,3e7]),v:P.velocity('Earth',t),status:'flight',fuel:1,energy:1};
 const makePlan=z=>({points:[{...state,p:P.add(P.position('Earth',t),[-2e6,0,z])},{...state,t:t+60,p:P.add(P.position('Earth',t+60),[2e6,0,z])}],end:t+60,encounters:[]});
 const data={state,ref:'Earth',startTime:t,bodyHorizon:7200,showOrbits:false,showFuture:false,plan:makePlan(3e7),coast:null,nodes:[],fleet:[],otherPlans:[],active:'test'};
 const view=createMap(canvas,t=>picked.push(t),x=>angles.push(x),{scale:value=>{scale=value},vesselFocus:stage=>{focusStage=stage}});const press=(closeup=false,elapsed=0)=>{now+=elapsed;view.centerVessel(closeup,now)};const click=()=>{events.pointerdown({clientX:500,clientY:350,button:0,pointerId:1});events.pointerup({clientX:500,clientY:350})};
 view.draw(data);assert(!paths.some(x=>x.color==='#ffb75e'&&x.lines.length),'rear line invisible');click();assert(picked.length===0,'rear line unpickable');
 paths=[];view.draw({...data,plan:makePlan(0)});assert(paths.some(x=>x.color==='#ffb75e'&&x.lines.length),'front line visible');click();assert(picked.length===1&&Math.abs(picked[0]-(t+30))<1,'front line pick correct');
 for(const angle of [89,90,91,180,269,270,271,359,360])view.tilt(angle);
 events.pointerdown({clientX:100,clientY:100,button:2,pointerId:1});events.pointermove({clientX:100,clientY:800});events.pointerup({clientX:100,clientY:800});assert(angles.some(x=>x>180),'drag crosses 180 degrees');
 // The vessel is initially behind the Earth-centered camera. Recover it without changing scale.
 view.top();view.reset('Earth');vessel=[];view.draw(data);
 assert(vessel.length===0,'vessel starts behind camera');
 const centered=()=>{const marker=vessel.at(-1);assert(marker&&Math.abs(marker[0][0]-506)<.001&&Math.abs(marker[0][1]-356)<.001,'vessel marker at screen center')};
 let before=scale;press();centered();assert(scale===before,'first press preserves local zoom');
 vessel=[];press(true);centered();assert(Math.abs(scale-100_000/700)<1e-6,'second press fits vessel surroundings');
 const close=scale;for(let i=0;i<4;i++)press(true,50);press(true,49);assert(scale===close&&focusStage===2,'rapid extra clicks ignored through 249ms');
 // Inspect nearby space; either drag rotates the locked camera, and zooming preserves the lock.
 view.zoom(.5);view.tilt(137);
 events.pointerdown({clientX:100,clientY:100,button:0,pointerId:1});events.pointermove({clientX:160,clientY:180});events.pointerup({clientX:160,clientY:180});
 centered();assert(focusStage===2&&angles.at(-1)!==0,'manual inspection retains the locked pivot and return camera');
 vessel=[];press(false,1);centered();assert(scale===before&&angles.at(-1)===0&&focusStage===1,'third press at 250ms restores target, zoom and rotation');
 press(true,249);assert(scale===before,'return transition also ignores rapid clicks');
 // After zoom, pan, rotation, and a change of reference, center the preview position.
 const preview={...state,t:t+60,p:P.add(P.position('Earth',t+60),[2e7,-3e7,4e7])};
 view.draw({...data,ref:'Sun',state:preview});view.zoom(.2);view.tilt(137);
 events.pointerdown({clientX:100,clientY:100,button:0,pointerId:1});events.pointermove({clientX:160,clientY:180});events.pointerup({clientX:160,clientY:180});
 before=scale;const angleCount=angles.length;vessel=[];press();centered();
 assert(scale===before,'first press preserves solar zoom');assert(angles.length===angleCount,'camera rotation not reset');
 vessel=[];press();centered();assert(Math.abs(scale-100_000/700)<1e-6,'second press jumps from solar zoom to close-up');
 press(false,450);assert(scale===before,'solar planning zoom restored');
 // A moving preview stays centered in both Earth and Sun references.
 for(const ref of ['Earth','Sun']){
  view.top();view.reset(ref);view.draw({...data,ref});if(ref==='Sun')view.zoom(.00002);press();
  const moved={...state,t:t+120,p:P.add(P.position('Earth',t+120),[4e6,-3e6,3e7])};
  vessel=[];view.draw({...data,ref,state:moved});
  const marker=vessel.at(-1);
  assert(!marker||Math.hypot(marker[0][0]-506,marker[0][1]-356)>1,'first press does not follow');
  view.draw({...data,ref,state});before=scale;press();
  const followScale=scale;vessel=[];view.draw({...data,ref,state:moved});centered();
  assert(scale===followScale&&focusStage===2,'time advance follows without changing zoom');
  view.zoom(.5);view.tilt(137);vessel=[];view.draw({...data,ref,state:moved});centered();
  const rotated=angles.at(-1);
  events.pointerdown({clientX:100,clientY:100,button:2,pointerId:1});
  events.pointermove({clientX:140,clientY:180,pointerId:1});
  events.pointerup({clientX:140,clientY:180,pointerId:1});
  vessel=[];view.draw({...data,ref,state:moved});centered();
  assert(angles.at(-1)!==rotated&&focusStage===2,'right drag rotates while following');
  vessel=[];press(false,250);assert(scale===before&&angles.at(-1)===0&&focusStage===1,'third press restores the original planning camera after movement');
  const restored=vessel.at(-1);
  assert(!restored||Math.hypot(restored[0][0]-506,restored[0][1]-356)>1,'restored view is not following');
 }
 // Selecting a planet, even the current reference, releases the lock.
 view.top();view.reset('Earth');view.draw(data);press();press();
 view.reset('Earth');view.draw(data);assert(focusStage===0,'reset to current planet releases tracking');
 press();press();view.draw({...data,ref:'Mars'});assert(focusStage===0,'changing reference releases tracking');
 press();press();view.draw({...data,ref:'Mars',active:'another'});assert(focusStage===0,'switching vessels releases tracking');
 // A real Earth orbit uses the local trailing view even in the Sun reference.
 const radius=P.byName.Earth.radius+250000;
 const orbitState={...state,p:P.add(base,[radius,0,0]),v:P.add(P.velocity('Earth',t),[0,Math.sqrt(P.byName.Earth.mu/radius),0])};
 view.draw({...data,ref:'Sun',state:orbitState});view.tilt(137);press(false,250);press();
 assert(focusStage===2&&angles.at(-1)===90,'orbital close-up applies and reports the new tilt');
 const nextOrbit={...orbitState,t:t+1400,p:P.add(P.position('Earth',t+1400),[0,radius,0]),v:P.add(P.velocity('Earth',t+1400),[-Math.sqrt(P.byName.Earth.mu/radius),0,0])};
 view.tilt(125);const tiltCount=angles.length;vessel=[];
 view.draw({...data,ref:'Sun',state:nextOrbit});centered();
 assert(angles.length>tiltCount&&angles.at(-1)===125,'moving orbital frame preserves relative camera tilt');
 vessel=[];view.draw({...data,ref:'Sun',state:{...nextOrbit,p:[...nextOrbit.p],v:[...nextOrbit.v]}});centered();
 assert(focusStage===2,'committed state replacement retains tracking');
 press(false,250);assert(angles.at(-1)===137&&focusStage===1,'orbital close-up restores prior tilt');
 view.draw({...data,ref:'Sun',state:preview});
 // Outside the close-up, manual zoom starts a new sequence.
 view.zoom(10);before=scale;press(false,450);assert(scale===before,'first press after manual zoom preserves scale');
 press();assert(Math.abs(scale-100_000/700)<1e-6,'second press after manual zoom restores close-up');
 press(false,450);view.reset('Earth');view.draw(data);view.zoom(.002);before=scale;press(false,450);press();centered();assert(Math.abs(scale-before/8)<1e-6,'already close still zooms in eightfold');
 press(false,450);view.zoom(.001);before=scale;press(false,450);press();assert(scale===before,'minimum camera scale is respected');
 // Panning also starts a new sequence, even if the zoom level is already close.
 view.reset('Earth');view.draw(data);press();
 events.pointerdown({clientX:100,clientY:100,button:0,pointerId:1});events.pointermove({clientX:160,clientY:180});events.pointerup({clientX:160,clientY:180});
 before=scale;vessel=[];press();centered();assert(scale===before,'first press after pan preserves scale');
 press();assert(scale<before,'second press after pan zooms in');
 view.top();view.reset('Earth');view.draw(data);before=scale;press(true);centered();assert(scale<before,'explicit double-click zooms without an armed first press');
 vessel=[];press(false,450);assert(scale===before&&vessel.length===0,'direct close-up restores the original offscreen view');
 const priorPaints=paints;
 events.pointerdown({clientX:0,clientY:0,button:2,pointerId:1});
 for(let x=1;x<=14;x++)events.pointermove({clientX:x,clientY:x,pointerId:1});
 events.pointerup({clientX:14,clientY:14,pointerId:1});
 assert(frames.size===1&&paints===priorPaints,'input bursts schedule one camera paint');
 const paint=frames.values().next().value;frames.clear();paint();
 assert(paints===priorPaints+1&&angles.at(-1)===6,'frame uses the entire drag, including the last movement');
 events.wheel({deltaY:-5,deltaMode:0,preventDefault(){}});
 view.clear();vessel=[];press();assert(vessel.length===0,'no-op after clearing map');assert(!frames.size,'returning to base cancels the last wheel paint');
 }finally{for(const [k,v] of [['devicePixelRatio',oldDpr],['ResizeObserver',oldRO],['requestAnimationFrame',oldRAF],['cancelAnimationFrame',oldCancel]]){if(v)Object.defineProperty(globalThis,k,v);else delete globalThis[k]}}
}
test('rear paths are clipped, front paths pick accurately, and vessel close-up restores the planning camera and debounces rapid clicks',()=>renderRegression(P,createMap,(v,m)=>assert.ok(v,m)));
test('starfield wraps continuously at full rotation',()=>{const s={x:.2,y:.3,depth:.8},c={x:0,y:0,scale:1e7,azimuth:0,tilt:0},a=C.starPosition(s,c,800,600),b=C.starPosition(s,{...c,azimuth:2*Math.PI,tilt:2*Math.PI},800,600);assert.ok(Math.hypot(a[0]-b[0],a[1]-b[1])<1e-6)});
