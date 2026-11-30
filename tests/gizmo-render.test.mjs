import test from 'node:test';import assert from 'node:assert/strict';import {P} from '../src/physics.mjs';import {A} from '../src/manoeuvre.mjs';import {M} from '../src/map-camera.mjs';import {createMap} from '../src/map.mjs';
function verifyGizmo(P,A,M,createMap,assert){
 const oldDpr=Object.getOwnPropertyDescriptor(globalThis,'devicePixelRatio'),oldRO=Object.getOwnPropertyDescriptor(globalThis,'ResizeObserver');Object.defineProperty(globalThis,'devicePixelRatio',{configurable:true,value:1});Object.defineProperty(globalThis,'ResizeObserver',{configurable:true,value:class{observe(){}}});
 try{let selected=0,adjusted=0,released=0,created=0,starts=0;
 const ctx={strokeStyle:'',fillStyle:'',setTransform(){},fillRect(){},createRadialGradient(){return{addColorStop(){}}},measureText(t){return{width:t.length*6}},fillText(){},setLineDash(){},beginPath(){},moveTo(){},lineTo(){},stroke(){},arc(){},fill(){},save(){},restore(){},translate(){},rotate(){},closePath(){}};
 const events={},canvas={clientWidth:1000,clientHeight:700,width:0,height:0,style:{},getContext:()=>ctx,addEventListener:(k,fn)=>events[k]=fn,setPointerCapture(){},getBoundingClientRect(){return{left:0,top:0}}};
 const t=1795799000,d={dry:4000,fuel:8000,energy:100,solar:2,draw:.5,thrust:180000,isp:330,area:5,range:2e11},s=P.launch(t,d,'Earth',true),n={start:t,duration:20,throttle:.5,pitch:90,yaw:0,ref:'Earth',frame:'prograde'},q=P.predict(s,d,[n],60),data={state:s,ref:'Earth',startTime:t,showOrbits:false,showFuture:false,plan:q,coast:null,nodes:[n],fleet:[],otherPlans:[],active:'test',selected:0,design:d};
 const frame=M.frame({target:[0,0,0],scale:1.2e7,azimuth:0,tilt:0},1000,700),point=P.sub(s.p,P.position('Earth',t)),hs=A.handles(s,n,frame,point),k=hs[0];assert(hs.length===6,'six handles');
 for(let i=0;i<hs.length;i++)for(let j=i+1;j<hs.length;j++)assert(Math.hypot(hs[i].x-hs[j].x,hs[i].y-hs[j].y)>20,'handles separated');
 const view=createMap(canvas,()=>created++,()=>{},{select:()=>selected++,begin:(i,key,sign)=>{assert(i===0&&key===k.key&&sign===k.sign,'correct axis');starts++;return true},adjust:v=>adjusted+=v,end:()=>released++});view.draw(data);
 const press=(x,y)=>events.pointerdown({clientX:x,clientY:y,button:0,pointerId:1});press(k.x,k.y);events.pointermove({clientX:k.x+20*k.u[0],clientY:k.y+20*k.u[1]});events.pointermove({clientX:k.x+30*k.u[0],clientY:k.y+30*k.u[1],shiftKey:true});events.pointerup({});assert(Math.abs(adjusted-21)<1e-6&&released===1,'drag and fine adjustment');assert(created===0,'no node creation while dragging');
 press(k.x,k.y);events.pointermove({clientX:k.x+50*k.u[0],clientY:k.y+50*k.u[1]});const first=adjusted;for(let now=0;now<=1200;now+=50)view.tick(now);assert(adjusted>first+30,'sustained hold continues without pointer movement');events.pointerup({});const stopped=adjusted;for(let now=1250;now<=1800;now+=50)view.tick(now);assert(adjusted===stopped,'release stops sustained hold');
 const center=frame.point(point);press(center[0],center[1]);events.pointerup({clientX:center[0],clientY:center[1]});assert(selected===1&&created===0,'select existing node');press(k.x,k.y);events.pointercancel();assert(starts===3&&released===3,'cancel releases handle');const cancelled=adjusted;view.tick(2500);assert(adjusted===cancelled,'cancel stops sustained hold');

 // The same screen segment is traversed on two passes. The outgoing plan turns
 // away, so only the incoming guide can give the correct later burn time.
 const at=(dt,x,y)=>({...s,t:t+dt,p:P.add(P.position('Earth',t+dt),[x,y,0])});
 const y=7e6,points=[at(0,-3e6,y),at(20,0,y),at(40,3e6,y),at(100,-3e6,y),at(120,0,y),at(140,3e6,y)];
 const incoming={points,end:t+140},outgoing={points:[...points.slice(0,-1),at(140,0,y+3e6)],end:t+140};
 const times=[];let ended=0;
 const mover=createMap(canvas,()=>created++,()=>{},{beginTime:i=>i===0,retime:time=>times.push(time),end:()=>ended++});
 mover.draw({...data,plan:outgoing,coast:incoming,incoming,nodes:[{...n,start:t+120}]});
 const origin=frame.point([0,y,0]),goal=frame.point([1.5e6,y,0]);
 press(...origin);events.pointermove({clientX:goal[0],clientY:goal[1],pointerId:2});mover.tick(10);
 assert(!times.length,'secondary pointer cannot retime');
 events.pointermove({clientX:goal[0],clientY:goal[1],pointerId:1});mover.tick(20);
 assert(times.length===1&&Math.abs(times[0]-t-130)<1e-5,'diamond stays on the current incoming pass');
 events.lostpointercapture({pointerId:1});mover.tick(30);
 assert(ended===1&&times.length===1&&!created,'lost capture ends retiming without adding a node');
 }finally{for(const [k,v] of [['devicePixelRatio',oldDpr],['ResizeObserver',oldRO]]){if(v)Object.defineProperty(globalThis,k,v);else delete globalThis[k]}}
}
test('gizmo handles, diamond retiming on overlapping passes and pointer cancellation',()=>verifyGizmo(P,A,M,createMap,(v,m)=>assert.ok(v,m)));
