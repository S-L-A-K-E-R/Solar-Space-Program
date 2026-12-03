import {P} from './physics.mjs';
import {C} from './celestial-map.mjs';
import {M} from './map-camera.mjs';
import {A} from './manoeuvre.mjs';
import {planetaryGlobes} from './map-globe.mjs?v=live-flight-1';
import {globeFootprint} from './globe-surface.mjs';
// Prefer the current pass when two revolutions or projected branches overlap.
function pickTime(segments,p,radius=Infinity,previous=null){
 let bestDistance=radius,best=null;
 const candidates=[];
 for(const seg of segments){
  const {a,b}=seg,dx=b[0]-a[0],dy=b[1]-a[1];
  const u=P.clamp(((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(dx*dx+dy*dy||1),0,1);
  const distance=Math.hypot(p[0]-a[0]-dx*u,p[1]-a[1]-dy*u);
  if(distance>bestDistance+(previous===null?0:1))continue;
  const time=seg.t0+(seg.t1-seg.t0)*M.fraction(seg,u);
  if(distance<bestDistance){bestDistance=distance;best=time}
  if(previous!==null)candidates.push({distance,time});
 }
 if(previous!==null&&best!==null){
  for(const {distance,time} of candidates){
   if(distance<=bestDistance+1&&Math.abs(time-previous)<Math.abs(best-previous))best=time;
  }
 }
 return best;
}

// The close-up is at most 50 km in radius and at least 8x closer than the starting view.
const VESSEL_CLOSEUP_SCALE=50_000,MIN_CAMERA_SCALE=500,VESSEL_ZOOM_FACTOR=8,VESSEL_FOCUS_COOLDOWN=250;

// The map uses floating-origin coordinates, independent of the physics model.
export function createMap(canvas,onNode,onTilt=()=>{},controls={}){
 const ctx=canvas.getContext('2d'),camera={scale:1e7,x:0,y:0,ref:'',azimuth:0,tilt:0,target:[0,0,0]};let data=null,hit=[],down=null,drag=false,rotating=false,markers=[],handles=[],handleDrag=null,timeDrag=null,timeSegments=[],pointerId=null,pressOrigin=null;let pathRef=null,pathCache=new WeakMap(),backdrop=null;const celestial=C.createCache();
 let vesselFocus=0,planningCamera=null,focusLockedUntil=0,follow=null;
 function setVesselFocus(stage){if(vesselFocus===stage)return;vesselFocus=stage;controls.vesselFocus?.(stage)}
 function resetVesselFocus(){planningCamera=null;follow=null;focusLockedUntil=0;setVesselFocus(0)}
 function manualCameraMove(){if(!planningCamera)setVesselFocus(0)}
 let requestedFrame=null;
 function requestDraw(){
  if(!data||requestedFrame!==null)return;
  requestedFrame=requestAnimationFrame(()=>{requestedFrame=null;if(data)draw(data)});
 }
 function cancelDraw(){if(requestedFrame!==null)cancelAnimationFrame(requestedFrame);requestedFrame=null}
 const globes=planetaryGlobes(requestDraw);
 const stars=Array.from({length:430},(_,i)=>({x:Math.abs((Math.sin(i*127.1)*43758.5453)%1),y:Math.abs((Math.sin(i*311.7)*12345.678)%1),r:.45+(i%5)*.23,depth:.25+(i%4)*.25}));
 function reset(ref){resetVesselFocus();camera.ref=ref;camera.scale=ref==='Sun'?P.AU*4:ref==='Earth'?1.2e7:P.byName[ref].radius*3;camera.x=0;camera.y=0;camera.target=[0,0,0]}
 function draw(d){
 cancelDraw();
 if(data?.active!==d.active)resetVesselFocus();
 data=d;if(camera.ref!==d.ref)reset(d.ref);
 const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
 const ratio=Math.min(devicePixelRatio||1,2);
 if(canvas.width!==Math.round(w*ratio)||canvas.height!==Math.round(h*ratio)){
  canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
 }
 ctx.setTransform(ratio,0,0,ratio,0,0);
 const t=d.state.t,originBody=P.position(d.ref,t);
 // Follow the displayed simulation state (preview or committed), not the
 // initial position. Transport the orbital viewing direction when time moves
 // so the planet stays beneath the ship while manual camera offsets survive.
 if(follow){
  camera.target=P.sub(d.state.p,originBody);
  if(follow.body&&(follow.time!==t||follow.position.some((v,i)=>v!==d.state.p[i])||follow.velocity.some((v,i)=>v!==d.state.v[i]))){
   const local=M.orbitalFrame(d.state,follow.body);
   if(M.followOrbit(camera,follow.local,local))onTilt(Math.round(camera.tilt*180/Math.PI)%360);
   follow.local=local;
  }
  follow.time=t;follow.position=[...d.state.p];follow.velocity=[...d.state.v];
 }
 const bodies=P.bodies.map(b=>{const position=P.position(b.name,t);return {b,position,center:P.sub(position,originBody)}});
 // At a planetary pivot, finish zooming with the lens so the eye cannot pass
 // through the near surface. Keep target-plane scale identical for path picking.
 let minDistance=0;
 for(const {b,center} of bodies){
  const offset=P.len(P.sub(camera.target,center));
  const proximity=P.clamp(2.5-offset/b.radius,0,1);
  const weight=proximity*proximity*(3-2*proximity);
  minDistance=Math.max(minDistance,(offset+2*b.radius)*weight);
 }
 const frame=M.frame(camera,w,h,minDistance),rel=(p,t)=>P.sub(p,P.position(d.ref,t)),screen=p=>frame.point(p),inside=q=>q&&q[0]>=0&&q[0]<=w&&q[1]>=0&&q[1]<=h;
 const start=d.startTime??t,horizon=d.bodyHorizon??7200,occupied=[];
 function label(txt,x,y,color){ctx.font='600 13px "Barlow Flight", sans-serif';const width=ctx.measureText(txt).width+5;for(const [dx,dy] of [[8,-9],[8,15],[-width-8,-9],[-width-8,15],[8,-22]]){const rect=[x+dx,y+dy-11,width,15];if(rect[0]<3||rect[1]<3||rect[0]+width>w-3||rect[1]+15>h-3)continue;if(occupied.some(q=>rect[0]<q[0]+q[2]&&rect[0]+rect[2]>q[0]&&rect[1]<q[1]+q[3]&&rect[1]+15>q[1]))continue;occupied.push(rect);ctx.fillStyle='#061019da';ctx.fillRect(rect[0]-2,rect[1]-1,width+2,15);ctx.fillStyle=color;ctx.fillText(txt,x+dx,y+dy);return true}return false}
 function poly(points,color,dash=[],width=1){if(points.length<2)return;ctx.strokeStyle=color;ctx.lineWidth=width;ctx.setLineDash(dash);ctx.beginPath();let last=null,previous=frame.view(points[0]);for(let i=1;i<points.length;i++){const next=frame.view(points[i]),seg=frame.segmentView(previous,next);previous=next;if(!seg){last=null;continue}const {a,b}=seg;if(!last||Math.hypot(a[0]-last[0],a[1]-last[1])>.01)ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);last=b}ctx.stroke();ctx.setLineDash([])}
 if(pathRef!==d.ref){pathRef=d.ref;pathCache=new WeakMap()}
 const cameraKey=[w,h,camera.scale,frame.distance,camera.azimuth,camera.tilt,...camera.target].join('|');
 // A plan's samples are immutable. Reuse its floating-origin vertices across camera
 // moves and its clipped screen segments across time-slider and overlay updates.
 function geometry(points){
  let entry=pathCache.get(points);
  if(!entry){entry={world:points.map(s=>rel(s.p,s.t))};pathCache.set(points,entry)}
  if(entry.cameraKey===cameraKey)return entry;
  entry.cameraKey=cameraKey;entry.groups=null;entry.segments=[];
  let previous=frame.view(entry.world[0]);
  for(let i=1;i<points.length;i++){
   const next=frame.view(entry.world[i]);
   const seg=frame.segmentView(previous,next);
   if(seg)entry.segments.push({...seg,index:i,t0:points[i-1].t,t1:points[i].t});
   previous=next;
  }
  return entry;
 }
 function strokeTrajectory(entry,starts,colors,dash=[]){
  const key=starts.join('|');
  if(entry.groups?.key!==key){
   const groups=[];let node=0,group,last;
   for(const seg of entry.segments){
    while(node<starts.length&&starts[node]<=seg.t0+1e-5)node++;
    if(!group||group.node!==node){
     group={node,path:typeof Path2D==='function'?new Path2D():null,segments:[]};groups.push(group);last=null;
    }
    const move=!last||last.index+1!==seg.index||last.hi!==1||seg.lo!==0;
    if(group.path){
     if(move)group.path.moveTo(seg.a[0],seg.a[1]);
     group.path.lineTo(seg.b[0],seg.b[1]);
    }else group.segments.push({seg,move});
    last=seg;
   }
   entry.groups={key,groups};
  }
  ctx.lineWidth=1.5;ctx.setLineDash(dash);
  for(const group of entry.groups.groups){
   ctx.strokeStyle=colors[Math.max(0,group.node-1)%colors.length];
   if(group.path)ctx.stroke(group.path);
   else{
    ctx.beginPath();
    for(const {seg,move} of group.segments){if(move)ctx.moveTo(seg.a[0],seg.a[1]);ctx.lineTo(seg.b[0],seg.b[1])}
    ctx.stroke();
   }
  }
  ctx.setLineDash([]);
 }
 // The sky and celestial tracks depend only on the camera and clock during a drag.
 const editing=d.movingTime||d.live;
 const skyKey=editing?[cameraKey,camera.x,camera.y,ratio,d.ref,t,start,horizon,d.showOrbits,d.showFuture].join('|'):null;
 let futureLabels=[];
 if(editing&&backdrop?.key===skyKey){
  ctx.drawImage(backdrop.canvas,0,0,w,h);futureLabels=backdrop.labels;
 }else{
  ctx.fillStyle='#080e19';ctx.fillRect(0,0,w,h);
  // Camera-responsive starfield, without decorative distance rings.
  const glow=ctx.createRadialGradient(w*.55,h*.42,0,w*.55,h*.42,Math.max(w,h)*.8);glow.addColorStop(0,'#101e29');glow.addColorStop(.48,'#0a111b');glow.addColorStop(1,'#03070d');ctx.fillStyle=glow;ctx.fillRect(0,0,w,h);
  for(const star of stars){const [x,y]=C.starPosition(star,camera,w,h);ctx.fillStyle=star.depth>.7?'#e1e9edb8':'#a2bbcc70';ctx.fillRect(x,y,star.r,star.r)}
  if(d.showOrbits!==false){for(const [name,points] of celestial.guides(t)){if(name===d.ref)continue;const b=P.byName[name],center=P.sub(P.position(C.parent(name),t),originBody);const c=screen(center);if(c&&P.len(points[0])*frame.focal/c[2]<4)continue;poly(points.map(p=>P.add(center,p)),b.color+'80',[],1.2)}}
  if(d.showFuture!==false){for(const [name,points] of celestial.tracks(d.ref,start,horizon)){const b=P.byName[name],parent=C.parent(name);if((name==='Moon'||P.satellites[name])&&d.ref!==name&&d.ref!==parent&&P.len(C.relative(name,t,parent))*frame.focal/frame.distance<5)continue;const current=screen(rel(P.position(name,t),t));let span=0,visible=false;for(let i=1;i<points.length;i++){const seg=frame.segment(points[i-1].p,points[i].p);if(!seg)continue;visible=true;span+=Math.hypot(seg.a[0]-seg.b[0],seg.a[1]-seg.b[1]);if(span>=3)break}if(!visible||span<3)continue;poly(points.map(s=>s.p),b.color+'e0',[6,4],1.6);
   let last=current;for(const fraction of [.25,.5,.75,1]){const when=start+horizon*fraction;if(when<=t+1)continue;const xy=screen(C.relative(name,when,d.ref));if(!inside(xy)||(last&&Math.hypot(xy[0]-last[0],xy[1]-last[1])<14))continue;last=xy;ctx.beginPath();ctx.arc(xy[0],xy[1],fraction===1?4:2.3,0,Math.PI*2);ctx.strokeStyle=b.color;ctx.lineWidth=1.25;ctx.stroke();if(fraction===1)futureLabels.push([name+' +'+(horizon>=P.DAY?(horizon/P.DAY).toFixed(horizon%P.DAY?1:0)+'d':(horizon/3600).toFixed(0)+'h'),xy[0],xy[1],b.color])}
  }}
  if(editing&&canvas.ownerDocument){
   const buffer=backdrop?.canvas||canvas.ownerDocument.createElement('canvas');
   if(buffer.width!==canvas.width||buffer.height!==canvas.height){buffer.width=canvas.width;buffer.height=canvas.height}
   buffer.getContext('2d').drawImage(canvas,0,0);backdrop={canvas:buffer,key:skyKey,labels:futureLabels};
  }else backdrop=null;
 }
 // Paint map discs beneath flight paths so a projected ground track or
 // far-side burn remains readable and pickable on the illuminated surface.
 const bodyLabels=[],centers=[];
 for(const body of bodies)body.view=frame.view(body.center);
 bodies.sort((a,b)=>b.view[2]-a.view[2]);
 globes.beginFrame();
 for(const {b,view,position} of bodies){
  const q=frame.project(view),r=Math.max(3,Math.min(Math.max(w,h)*4,b.radius*frame.focal/Math.max(frame.near,view[2])));
  const footprint=r>=14&&b.name!=='Sun'?globeFootprint(view,b.radius,frame.focal,w,h):null;
  if(r>=14&&b.name!=='Sun'&&!footprint)continue;
  if(!footprint&&(!q||q[0]+r<0||q[0]-r>w||q[1]+r<0||q[1]-r>h))continue;
  if(q&&r<9&&(b.name==='Moon'||P.satellites[b.name])&&b.name!==d.ref){
   const parent=screen(rel(P.position(C.parent(b.name),t),t));
   if(parent&&Math.hypot(q[0]-parent[0],q[1]-parent[1])<9)continue;
  }
  const textured=footprint&&globes.draw(ctx,b,footprint,frame,t,position,ratio,d.liveFlight);
  if(!q)continue; // A near limb can be on screen with its center behind the eye.
  const [x,y]=q;
  if(!textured){
   if(r>12){
    const halo=ctx.createRadialGradient(x,y,r*.99,x,y,r*1.065);
    halo.addColorStop(0,b.color+'72');halo.addColorStop(.28,b.color+'26');halo.addColorStop(1,b.color+'00');
    ctx.fillStyle=halo;ctx.beginPath();ctx.arc(x,y,r*1.065,0,Math.PI*2);ctx.fill();
   }
   const shade=ctx.createRadialGradient(x-r*.32,y-r*.38,0,x,y,r);
   shade.addColorStop(0,b.color);shade.addColorStop(.72,b.color+'ca');shade.addColorStop(1,b.name==='Sun'?'#ffaf5e':'#101e2b');
   ctx.fillStyle=shade;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
   ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.strokeStyle=b.color+(r>12?'9a':'d4');ctx.lineWidth=1;ctx.stroke();
  }
  const overlap=centers.some(c=>Math.hypot(c.x-x,c.y-y)<Math.max(8,c.r+3));
  if(!overlap||b.name===d.ref){
   let lx=x+r,ly=y;
   if(r>30){
    if(footprint){
     // Anchor the callout on the actual tangent, even for an off-axis sphere.
     const toward=P.unit(P.mul(view,-1)),direction=[.75,.67,0];
     const tangent=P.unit(P.sub(direction,P.mul(toward,P.dot(direction,toward))));
     const cosine=b.radius/P.len(view);
     const normal=P.add(P.mul(toward,cosine),P.mul(tangent,Math.sqrt(1-cosine*cosine)));
     const edge=frame.project(P.add(view,P.mul(normal,b.radius)));
     if(!inside(edge))continue;
     [lx,ly]=edge;
    }else{lx=x+r*.75;ly=y-r*.67}
   }
   if(r>30){ctx.strokeStyle=b.color+'b0';ctx.beginPath();ctx.moveTo(lx,ly);ctx.lineTo(lx+8,ly-8);ctx.lineTo(lx+23,ly-8);ctx.stroke()}
   bodyLabels.push([b.name.toUpperCase(),lx+(r>30?17:0),ly,b.color]);
   centers.push({x,y,r:Math.min(r,22)});
  }
 }
 globes.endFrame();
 for(const v of d.otherPlans||[])if(v.plan)strokeTrajectory(geometry(v.plan.points),[],['#8294b37a'],[4,5]);
 const colors=['#ffb75e','#bd9aff','#83d6ff','#f6e487','#f297b6'];
 const starts=d.nodes.map(n=>n.start).sort((a,b)=>a-b);
 if(d.coast&&(d.coast!==d.plan||d.stale))strokeTrajectory(geometry(d.coast.points),[],[d.stale&&!d.live?'#62e5db55':'#62e5db']);
 hit=[];timeSegments=[];
 if(d.incoming?.points.length>1){
  const incoming=geometry(d.incoming.points);
  timeSegments=incoming.segments;
  if(d.hasPrevious&&(d.movingTime||d.live))strokeTrajectory(incoming,[],['#62e5db'],[4,4]);
 }
 if(d.live){
  if(d.live.prefix.length>1)strokeTrajectory(geometry(d.live.prefix),starts,colors);
  strokeTrajectory(geometry(d.live.path.points),starts,colors,[5,3]);
 }else if(d.plan){
  const entry=geometry(d.plan.points);
  if(d.stale)strokeTrajectory(entry,[],['#ffb75e55'],[5,5]);
  else{
   strokeTrajectory(entry,starts,colors);
   hit=entry.segments;
  }
 }
 for(const item of bodyLabels)label(...item);
 const predictions=d.fleetTracks??new Map((d.otherPlans||[]).map(q=>[q.id,q.plan]));for(const f of d.fleet){if(f.id===d.active||f.recovered||f.state.status==='destroyed')continue;const prediction=predictions.get(f.id),s=prediction?P.sample(prediction,t):f.state;if(s.status==='destroyed')continue;if(s.status==='flight'&&Math.abs(s.t-t)>1e-4)continue;const landed=s.status==='landed',loc=landed?P.coordinates(s.body,s.p,s.t):null,p=landed?P.add(P.position(s.body,t),P.mul(P.surfaceUnit(s.body,t,loc.lat,loc.lon),P.len(P.sub(s.p,P.position(s.body,s.t))))):s.p;const q=screen(rel(p,t));if(!inside(q))continue;const [x,y]=q;ctx.fillStyle='#8197a9';ctx.fillRect(x-2,y-2,4,4);label(f.name,x,y,'#8197a9')}
 const nodeState=(n,i)=>{
  if(d.liveFlight&&n.start+n.duration<=t)return null;
  if(d.live?.node===n)return d.live.state;
  if(!d.plan||d.stale&&i!==d.selected||n.start<d.plan.points[0].t||n.start>d.plan.end)return null;
  return P.sample(d.plan,n.start);
 };
 markers=[];handles=[];
 for(const [i,n] of d.nodes.entries()){
  const s=nodeState(n,i);if(!s)continue;
  const q=screen(rel(s.p,s.t));if(!inside(q))continue;
  const [x,y]=q;markers.push({i,x,y});
  ctx.save();ctx.translate(x,y);ctx.rotate(Math.PI/4);ctx.fillStyle=i===d.selected?'#ffffff':'#ffb75e';ctx.fillRect(-5,-5,10,10);ctx.restore();
  if(i!==d.selected)label('M'+(i+1),x,y,'#ffb75e');
 }
 if(d.plan&&!d.stale&&d.plan.points.at(-1).status==='destroyed'){const s=d.plan.points.at(-1),q=screen(rel(s.p,s.t));if(inside(q)){const [x,y]=q;ctx.strokeStyle='#ff7474';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x-6,y-6);ctx.lineTo(x+6,y+6);ctx.moveTo(x-6,y+6);ctx.lineTo(x+6,y-6);ctx.stroke();label(s.failure==='thermal'?'THERMAL LOSS':'IMPACT',x,y,'#ff7474')}}
 if(d.plan&&!d.stale)for(const e of d.plan.encounters||[]){if(!d.showDistant&&e.distance>camera.scale*1.5)continue;const q=screen(rel(e.p,e.t));if(!inside(q))continue;const [ex,ey]=q;ctx.strokeStyle='#9fe2f5';ctx.beginPath();ctx.arc(ex,ey,5,0,Math.PI*2);ctx.stroke();ctx.fillStyle='#9fe2f5';ctx.font='10px monospace';label(e.name+' CA',ex,ey,'#9fe2f5')}
 if(d.route)poly([rel(d.state.p,t),...d.route.map(v=>rel(v.p,t))],'#82e79d',[3,5],1.2);
 if(d.landingTarget){const site=d.landingTarget,b=P.byName[site.body],center=rel(P.position(site.body,t),t),u=P.surfaceUnit(site.body,t,site.lat,site.lon),point=P.add(center,P.mul(u,b.radius)),q=screen(point);if(inside(q)&&P.dot(P.sub(frame.eye,point),u)>0&&b.radius*frame.focal/q[2]>8){const [x,y]=q;ctx.strokeStyle='#ffdb88';ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(x,y,7,0,Math.PI*2);ctx.moveTo(x-11,y);ctx.lineTo(x+11,y);ctx.moveTo(x,y-11);ctx.lineTo(x,y+11);ctx.stroke();label(site.name,x,y,'#ffdb88')}}
 const vessel=screen(rel(d.state.p,t));if(inside(vessel)){const [x,y]=vessel;ctx.fillStyle='#fff';ctx.beginPath();ctx.moveTo(x,y-8);ctx.lineTo(x+6,y+6);ctx.lineTo(x,y+3);ctx.lineTo(x-6,y+6);ctx.closePath();ctx.fill();ctx.font='12px monospace';label(d.fleet.find(f=>f.id===d.active)?.name||'VESSEL',x,y,'#ffffff');
 const fields=(d.fields?[...d.fields]:P.fields(d.state.p,t)).sort((a,b)=>P.len(b.a)-P.len(a.a)),max=P.len(fields[0].a)||1;for(const f of fields.slice(0,4)){const mag=P.len(f.a),u=P.unit(f.a),l=15+45*Math.sqrt(mag/max);if(mag/max<.0001)continue;const dx=P.dot(u,frame.right)*l,dy=-P.dot(u,frame.up)*l;ctx.strokeStyle=P.byName[f.name].color;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+dx,y+dy);ctx.stroke();ctx.beginPath();ctx.moveTo(x+dx,y+dy);ctx.lineTo(x+dx*.77-dy*.13,y+dy*.77+dx*.13);ctx.lineTo(x+dx*.77+dy*.13,y+dy*.77-dx*.13);ctx.closePath();ctx.fillStyle=ctx.strokeStyle;ctx.fill()}}for(const args of futureLabels)label(...args);
 // Selected manoeuvre is an overlay, anchored at its predicted world position.
 const selected=d.nodes[d.selected],s=selected&&nodeState(selected,d.selected);if(s&&(!selected.kind||selected.kind==='burn')){const point=rel(s.p,s.t),q=screen(point);if(inside(q)){const [x,y]=q;handles=A.handles(s,selected,frame,point).map(k=>({...k,i:d.selected}));
  ctx.beginPath();ctx.moveTo(x,y-7);ctx.lineTo(x+7,y);ctx.lineTo(x,y+7);ctx.lineTo(x-7,y);ctx.closePath();
  ctx.fillStyle='#fff';ctx.fill();ctx.strokeStyle='#10202c';ctx.lineWidth=1.5;ctx.stroke();
  ctx.strokeStyle='#9fbac6';ctx.lineWidth=1.4;ctx.beginPath();ctx.arc(x,y,13,0,Math.PI*2);ctx.stroke();for(const k of handles){ctx.strokeStyle=k.color;ctx.lineWidth=1.8;ctx.beginPath();ctx.moveTo(x+k.u[0]*15,y+k.u[1]*15);ctx.lineTo(k.x-k.u[0]*10,k.y-k.u[1]*10);ctx.stroke();ctx.beginPath();ctx.arc(k.x,k.y,10,0,Math.PI*2);ctx.fillStyle='#10202c';ctx.fill();ctx.stroke();ctx.fillStyle=k.color;ctx.font='bold 14px monospace';ctx.fillText(k.symbol,k.x-4.2,k.y+4.7)}const dv=d.design?A.magnitude(s,d.design,selected):0;ctx.font='bold 11px monospace';ctx.fillStyle='#e3eff8';ctx.fillText('M'+(d.selected+1)+' · Δv '+dv.toFixed(1)+' m/s',Math.max(5,Math.min(w-150,x+16)),Math.max(15,y-17));}}
 controls.scale?.(2*camera.scale/Math.min(w,h));
 }
 const mouse=e=>{const r=canvas.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top]};
 const nearestHandle=p=>handles.find(k=>Math.hypot(k.x-p[0],k.y-p[1])<=14);
 const overMarker=(k,p)=>Math.hypot(k.x-p[0],k.y-p[1])<=12;
 const nearestMarker=p=>markers.find(k=>k.i===data?.selected&&overMarker(k,p))||markers.find(k=>overMarker(k,p));
 const movable=m=>m&&m.i===data?.selected&&(!data.nodes[m.i].kind||data.nodes[m.i].kind==='burn');
 function queueTime(p){
  if(!timeDrag.moved&&Math.hypot(p[0]-timeDrag.origin[0],p[1]-timeDrag.origin[1])<=3)return;
  timeDrag.moved=true;timeDrag.pending=p;
 }
 function moveTime(){
  if(!timeDrag?.pending||!timeSegments.length)return;
  const t=pickTime(timeSegments,timeDrag.pending,Infinity,timeDrag.time);
  timeDrag.pending=null;
  if(t!==null&&t!==timeDrag.time){timeDrag.time=t;controls.retime(t)}
 }
 // Keep the first two presses responsive; debounce only the large zoom transitions.
 function centerVessel(closeup=false,now=performance.now()){
  if(!data||handleDrag||timeDrag||now<focusLockedUntil)return;
  if(planningCamera){
   Object.assign(camera,planningCamera);
   planningCamera=null;follow=null;
   focusLockedUntil=now+VESSEL_FOCUS_COOLDOWN;
   setVesselFocus(1);
   onTilt(Math.round(camera.tilt*180/Math.PI)%360);
   draw(data);
   return;
  }
  const entering=closeup||vesselFocus===1;
  // Save the exact view immediately before forcing a close-up, including its world target.
  if(entering)planningCamera={...camera,target:[...camera.target]};
  camera.target=P.sub(data.state.p,P.position(data.ref,data.state.t));
  camera.x=0;camera.y=0;
  if(entering){
   camera.scale=Math.max(MIN_CAMERA_SCALE,Math.min(VESSEL_CLOSEUP_SCALE,camera.scale/VESSEL_ZOOM_FACTOR));
   const orientation=M.vesselCloseupOrientation(data.state);
   if(orientation){
    camera.azimuth=orientation.azimuth;camera.tilt=orientation.tilt;
    onTilt(Math.round(camera.tilt*180/Math.PI)%360);
   }
   const state=data.state,body=orientation?.body;
   follow={body,local:body?M.orbitalFrame(state,body):null,time:state.t,position:[...state.p],velocity:[...state.v]};
   focusLockedUntil=now+VESSEL_FOCUS_COOLDOWN;
   setVesselFocus(2);
  }else setVesselFocus(1);
  draw(data);
 }
 function zoom(factor,defer=false){
  if(handleDrag||timeDrag)return;
  manualCameraMove();
  const scale=P.clamp(camera.scale*factor,MIN_CAMERA_SCALE,P.AU*80);
  if(camera.scale===scale)return;
  camera.scale=scale;
  if(defer)requestDraw();else if(data)draw(data);
 }
 canvas.addEventListener('wheel',e=>{
  e.preventDefault();
  const delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?canvas.clientHeight:1);
  zoom(Math.exp(P.clamp(delta,-1000,1000)*.001),true);
 },{passive:false});
 canvas.addEventListener('pointerdown',e=>{if(pointerId!==null||e.isPrimary===false||e.button!==0&&e.button!==2)return;if(requestedFrame!==null&&data)draw(data);pointerId=e.pointerId;pressOrigin=[e.clientX,e.clientY];const p=mouse(e),k=e.button===0?nearestHandle(p):null;if(k&&controls.begin?.(k.i,k.key,k.sign)){down=null;handleDrag={...k,last:p,origin:p,offset:0,fine:!!e.shiftKey,changedAt:null,lastTick:null};canvas.style&&(canvas.style.cursor='grabbing');canvas.setPointerCapture(e.pointerId);return}
  const marker=nearestMarker(p);
  if(e.button===0&&!e.shiftKey&&movable(marker)&&controls.beginTime?.(marker.i)){
   down=null;timeDrag={origin:p,time:data.nodes[marker.i].start,moved:false,pending:null};
   if(canvas.style)canvas.style.cursor='grabbing';canvas.setPointerCapture(e.pointerId);return;
  }
  down=[e.clientX,e.clientY];drag=false;rotating=e.button===2||e.shiftKey;canvas.setPointerCapture(e.pointerId)});
 canvas.addEventListener('pointermove',e=>{
  if(pointerId!==null&&e.pointerId!==undefined&&e.pointerId!==pointerId)return;
  if(down){
   const dx=e.clientX-down[0],dy=e.clientY-down[1];
   if(!dx&&!dy)return;
   if(Math.hypot(e.clientX-pressOrigin[0],e.clientY-pressOrigin[1])>3)drag=true;
   // A locked pivot cannot be panned away. Either drag orbits it instead.
   if(rotating||planningCamera){
    M.rotate(camera,dx,dy);
    onTilt(Math.round(camera.tilt*180/Math.PI)%360);
   }else{
    const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
    manualCameraMove();M.pan(camera,dx,dy,w,h);
   }
   down=[e.clientX,e.clientY];requestDraw();return;
  }
  const p=mouse(e);
  if(timeDrag){queueTime(p);return}
  if(handleDrag){
   const k=handleDrag,dx=p[0]-k.last[0],dy=p[1]-k.last[1];k.last=p;
   k.offset=(p[0]-k.origin[0])*k.u[0]+(p[1]-k.origin[1])*k.u[1];
   k.fine=!!e.shiftKey;k.changedAt=null;k.lastTick=null;
   controls.adjust?.((dx*k.u[0]+dy*k.u[1])*(k.fine?.1:1));return;
  }
  const k=nearestHandle(p),marker=nearestMarker(p);
  if(canvas.style)canvas.style.cursor=k||movable(marker)?'grab':marker?'pointer':'crosshair';
  canvas.title=k?k.label+' · drag and hold to adjust Δv · Shift for fine control':movable(marker)?'Drag the diamond along the incoming trajectory to move this burn':'';
 });
 function finishHandle(){if(!handleDrag&&!timeDrag)return false;handleDrag=null;timeDrag=null;if(canvas.style)canvas.style.cursor='grab';controls.end?.();return true}
 canvas.addEventListener('pointerup',e=>{if(e.pointerId!==undefined&&e.pointerId!==pointerId)return;pointerId=null;if(timeDrag){if(Number.isFinite(e.clientX)&&Number.isFinite(e.clientY))queueTime(mouse(e));moveTime()}if(finishHandle()){down=null;return}if(!down)return;if(!drag&&!rotating){if(requestedFrame!==null&&data)draw(data);const p=mouse(e),marker=nearestMarker(p);if(marker&&controls.select){controls.select(marker.i);down=null;return}const segments=data.liveFlight?hit.filter(seg=>seg.t1>data.state.t):hit;const time=pickTime(segments,p,17);if(time!==null)onNode(time)}down=null});
 function cancelPointer(e){if(e?.pointerId!==undefined&&e.pointerId!==pointerId)return;pointerId=null;finishHandle();down=null}canvas.addEventListener('pointercancel',cancelPointer);canvas.addEventListener('lostpointercapture',cancelPointer);new ResizeObserver(()=>{if(data)draw(data)}).observe(canvas);canvas.addEventListener('contextmenu',e=>e.preventDefault());return {draw,reset,zoom,centerVessel,update(changes){if(data)draw({...data,...changes})},clear(){cancelDraw();resetVesselFocus();data=null;backdrop=null;globes.clear();hit=[];markers=[];handles=[];timeSegments=[];pathCache=new WeakMap()},cancelGesture(){const id=pointerId;pointerId=null;finishHandle();down=null;if(id!==null&&canvas.hasPointerCapture?.(id))canvas.releasePointerCapture(id)},tick(t){if(timeDrag){moveTime();return}const k=handleDrag;if(!k)return;if(k.changedAt===null){k.changedAt=t;k.lastTick=t;return}if(t-k.changedAt<180){k.lastTick=t;return}if(t-k.lastTick<45)return;const dt=Math.min(.1,(t-k.lastTick)/1000);k.lastTick=t;const pixels=A.holdPixels(k.offset,dt,k.fine);if(pixels)controls.adjust?.(pixels)},overview(){reset('Sun');camera.scale=P.AU*34;if(data)draw({...data,ref:'Sun'})},tilt(deg){camera.tilt=M.wrap(deg*Math.PI/180);if(data)draw(data)},top(){camera.tilt=0;camera.azimuth=0;onTilt(0);if(data)draw(data)}};
}
