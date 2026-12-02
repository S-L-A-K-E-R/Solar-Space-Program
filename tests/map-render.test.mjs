import test from 'node:test';
import assert from 'node:assert/strict';
import {P} from '../src/physics.mjs';
import {createMap} from '../src/map.mjs';
import {C} from '../src/celestial-map.mjs';
function renderRegression(P,createMap,assert){
 const oldDpr=Object.getOwnPropertyDescriptor(globalThis,'devicePixelRatio'),oldRO=Object.getOwnPropertyDescriptor(globalThis,'ResizeObserver');Object.defineProperty(globalThis,'devicePixelRatio',{configurable:true,value:1});Object.defineProperty(globalThis,'ResizeObserver',{configurable:true,value:class{observe(){}}});
 try{
 let paths=[],lines=[],picked=[],angles=[],vessel=[],scale;
 const finite=(...a)=>assert(a.every(Number.isFinite),'finite coordinates');
 const ctx={strokeStyle:'',setTransform(){},fillRect:finite,createRadialGradient(){return{addColorStop(){}}},measureText(t){return{width:t.length*6}},fillText(t,x,y){finite(x,y)},setLineDash(){},beginPath(){lines=[]},moveTo:finite,lineTo(x,y){finite(x,y);lines.push([x,y])},stroke(){paths.push({color:this.strokeStyle,lines:[...lines]})},arc:finite,fill(){if(this.fillStyle==='#fff'&&lines.length===3)vessel.push([...lines])},save(){},restore(){},translate:finite,rotate:finite,closePath(){}};
 const events={},canvas={clientWidth:1000,clientHeight:700,width:0,height:0,getContext:()=>ctx,addEventListener:(k,fn)=>events[k]=fn,setPointerCapture(){},getBoundingClientRect(){return{left:0,top:0}}};
 const t=1795799000,base=P.position('Earth',t),state={t,p:P.add(base,[0,0,3e7]),v:P.velocity('Earth',t),status:'flight',fuel:1,energy:1};
 const makePlan=z=>({points:[{...state,p:P.add(P.position('Earth',t),[-2e6,0,z])},{...state,t:t+60,p:P.add(P.position('Earth',t+60),[2e6,0,z])}],end:t+60,encounters:[]});
 const data={state,ref:'Earth',startTime:t,bodyHorizon:7200,showOrbits:false,showFuture:false,plan:makePlan(3e7),coast:null,nodes:[],fleet:[],otherPlans:[],active:'test'};
 const view=createMap(canvas,t=>picked.push(t),x=>angles.push(x),{scale:value=>{scale=value}});const click=()=>{events.pointerdown({clientX:500,clientY:350,button:0,pointerId:1});events.pointerup({clientX:500,clientY:350})};
 view.draw(data);assert(!paths.some(x=>x.color==='#ffb75e'&&x.lines.length),'rear line invisible');click();assert(picked.length===0,'rear line unpickable');
 paths=[];view.draw({...data,plan:makePlan(0)});assert(paths.some(x=>x.color==='#ffb75e'&&x.lines.length),'front line visible');click();assert(picked.length===1&&Math.abs(picked[0]-(t+30))<1,'front line pick correct');
 for(const angle of [89,90,91,180,269,270,271,359,360])view.tilt(angle);
 events.pointerdown({clientX:100,clientY:100,button:2,pointerId:1});events.pointermove({clientX:100,clientY:800});events.pointerup({clientX:100,clientY:800});assert(angles.some(x=>x>180),'drag crosses 180 degrees');
 // The vessel is initially behind the Earth-centered camera. Recover it without changing scale.
 view.top();view.reset('Earth');vessel=[];view.draw(data);
 assert(vessel.length===0,'vessel starts behind camera');
 const centered=()=>{const marker=vessel.at(-1);assert(marker&&Math.abs(marker[0][0]-506)<.001&&Math.abs(marker[0][1]-356)<.001,'vessel marker at screen center')};
 let before=scale;view.centerVessel();centered();assert(scale===before,'first press preserves local zoom');
 vessel=[];view.centerVessel();centered();assert(Math.abs(scale-100_000/700)<1e-6,'second press fits vessel surroundings');
 before=scale;view.centerVessel();assert(scale===before,'third press keeps close-up');
 // After zoom, pan, rotation, and a change of reference, center the preview position.
 const preview={...state,t:t+60,p:P.add(P.position('Earth',t+60),[2e7,-3e7,4e7])};
 view.draw({...data,ref:'Sun',state:preview});view.zoom(.2);view.tilt(137);
 events.pointerdown({clientX:100,clientY:100,button:0,pointerId:1});events.pointermove({clientX:160,clientY:180});events.pointerup({clientX:160,clientY:180});
 before=scale;const angleCount=angles.length;vessel=[];view.centerVessel();centered();
 assert(scale===before,'first press preserves solar zoom');assert(angles.length===angleCount,'camera rotation not reset');
 vessel=[];view.centerVessel();centered();assert(Math.abs(scale-100_000/700)<1e-6,'second press jumps from solar zoom to close-up');
 // A manual zoom starts a new two-press sequence and an already closer view never zooms out.
 view.zoom(10);before=scale;view.centerVessel();assert(scale===before,'first press after manual zoom preserves scale');
 view.centerVessel();assert(Math.abs(scale-100_000/700)<1e-6,'second press after manual zoom restores close-up');
 view.zoom(.1);before=scale;view.centerVessel();view.centerVessel();centered();assert(Math.abs(scale-before/8)<1e-6,'already close still zooms in eightfold');
 view.zoom(.001);before=scale;view.centerVessel();view.centerVessel();assert(scale===before,'minimum camera scale is respected');
 // Panning also starts a new sequence, even if the zoom level is already close.
 view.reset('Earth');view.draw(data);view.centerVessel();
 events.pointerdown({clientX:100,clientY:100,button:0,pointerId:1});events.pointermove({clientX:160,clientY:180});events.pointerup({clientX:160,clientY:180});
 before=scale;vessel=[];view.centerVessel();centered();assert(scale===before,'first press after pan preserves scale');
 view.centerVessel();assert(scale<before,'second press after pan zooms in');
 view.reset('Earth');view.draw(data);before=scale;view.centerVessel(true);centered();assert(scale<before,'explicit double-click zooms without an armed first press');
 view.clear();vessel=[];view.centerVessel();assert(vessel.length===0,'no-op after clearing map');
 }finally{for(const [k,v] of [['devicePixelRatio',oldDpr],['ResizeObserver',oldRO]]){if(v)Object.defineProperty(globalThis,k,v);else delete globalThis[k]}}
}
test('rear paths are clipped, front paths pick accurately, and vessel centering supports a two-press close-up',()=>renderRegression(P,createMap,(v,m)=>assert.ok(v,m)));
test('starfield wraps continuously at full rotation',()=>{const s={x:.2,y:.3,depth:.8},c={x:0,y:0,scale:1e7,azimuth:0,tilt:0},a=C.starPosition(s,c,800,600),b=C.starPosition(s,{...c,azimuth:2*Math.PI,tilt:2*Math.PI},800,600);assert.ok(Math.hypot(a[0]-b[0],a[1]-b[1])<1e-6)});
