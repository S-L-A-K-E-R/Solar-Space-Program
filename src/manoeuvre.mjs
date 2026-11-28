import {P} from './physics.mjs';
function manoeuvre(P){
 const axes=[
 {key:'prograde',sign:1,label:'Prograde',color:'#d6ec64',symbol:'+'},
 {key:'prograde',sign:-1,label:'Retrograde',color:'#d6ec64',symbol:'−'},
 {key:'radial',sign:1,label:'Radial out',color:'#65deec',symbol:'+'},
 {key:'radial',sign:-1,label:'Radial in',color:'#65deec',symbol:'−'},
 {key:'normal',sign:1,label:'Normal',color:'#e589f4',symbol:'+'},
 {key:'normal',sign:-1,label:'Anti-normal',color:'#e589f4',symbol:'−'}
 ];
 const keys=['radial','prograde','normal'];
 function capability(s,d,n){const stage=P.stageSpec(d,s),ve=stage.isp*P.G0,available=Math.max(0,s.fuel),m=stage.dry+available,flow=stage.thrust/ve;const fuel=Math.min(available,Math.max(0,flow*n.duration));return {ve,m,flow,fuel,available,max:ve*Math.log(m/(m-fuel)),totalMax:flow>0?ve*Math.log(m/stage.dry):0,fullBurn:flow>0?available/flow:0}}
 function magnitude(s,d,n){const c=capability(s,d,n),fuel=Math.min(c.fuel,c.flow*n.duration*P.clamp(n.throttle,0,1));return -c.ve*Math.log1p(-fuel/c.m)}
 function components(s,d,n){const b=P.orbitalBasis(s,n.ref),v=P.mul(P.direction(s,n),magnitude(s,d,n));return Object.fromEntries(keys.map(k=>[k,P.dot(v,b[k])]))}
 // Increase throttle first, then duration. A gesture retains its original duration as a floor.
 function apply(s,d,n,values,minDuration=n.duration){const c=capability(s,d,n),raw=Math.hypot(...keys.map(k=>values[k])),mag=Math.min(raw,c.totalMax),scale=raw?mag/raw:0,v=Object.fromEntries(keys.map(k=>[k,values[k]*scale]));const fuel=Math.min(c.available,c.m*-Math.expm1(-mag/c.ve)),required=c.flow>0?fuel/c.flow:0,duration=Math.max(minDuration,required),throttle=c.flow*duration>0?P.clamp(fuel/(c.flow*duration),0,1):0;return {...n,duration,frame:'orbital',pitch:mag>1e-8?Math.atan2(v.prograde,v.radial)*180/Math.PI:n.pitch,yaw:mag>1e-8?Math.atan2(v.normal,Math.hypot(v.radial,v.prograde))*180/Math.PI:n.yaw,throttle}}
 // Edit a signed component directly, with no zero crossing or original-duration barrier.
 // Preserve the other axes when possible; at the physical fuel boundary, give the dragged
 // axis priority and reduce the others only as needed to fit the available vector magnitude.
 function adjust(s,d,n,values,key,delta,baseline){
  const c=capability(s,d,n),requested={...values,[key]:values[key]+delta},raw=Math.hypot(...keys.map(k=>requested[k]));
  const v={...requested,[key]:P.clamp(requested[key],-c.totalMax,c.totalMax)};
  const others=keys.filter(k=>k!==key),otherMag=Math.hypot(...others.map(k=>v[k])),room=Math.sqrt(Math.max(0,(c.totalMax-Math.abs(v[key]))*(c.totalMax+Math.abs(v[key]))));
  if(otherMag>room)for(const k of others)v[k]*=room/otherMag;
  const mag=Math.min(c.totalMax,Math.hypot(...keys.map(k=>v[k]))),fuel=Math.min(c.available,c.m*-Math.expm1(-mag/c.ve)),required=c.flow>0?fuel/c.flow:0;
  // Keep the original throttle while shortening; near zero use a positive minimum duration
  // and reduce throttle to zero. In the increasing direction, use throttle before duration.
  const floor=Math.min(1,baseline.duration),preferred=baseline.throttle>0?Math.min(baseline.duration,required/baseline.throttle):baseline.duration;
  const node=apply(s,d,n,v,Math.max(floor,preferred));
  return {node,values:v,limited:raw>=c.totalMax-1e-7};
 }
 // Keep the selected start and later manoeuvre order. Delay only overlapping successors.
 // The snapshot is fixed for the gesture, so reversing a drag can restore original times.
 function following(nodes,selected){return nodes.filter(n=>n!==selected&&n.start>=selected.start).sort((a,b)=>a.start-b.start).map(n=>({node:n,start:n.start}))}
 function schedule(selected,snapshot){let end=selected.start+selected.duration;return snapshot.map(({node,start})=>{const next=Math.max(start,end);end=next+node.duration;return {node,start:next,delay:next-start}})}
 // Sustained drag behaves like a rate control after a small dead zone.
 function holdPixels(offset,seconds,fine=false){const magnitude=Math.min(160,Math.max(0,Math.abs(offset)-10)*1.2);return Math.sign(offset)*magnitude*Math.max(0,Math.min(.1,seconds))*(fine?.1:1)}
 // Project the actual orbital axes; when edge-on, separate overlapping handles into usable screen-space directions.
 function handles(s,n,frame,point){const basis=P.orbitalBasis(s,n.ref),center=frame.point(point);if(!center)return [];const candidates=axes.map((a,i)=>{const q=frame.point(P.add(point,P.mul(basis[a.key],a.sign*center[2]*.04))),x=q?q[0]-center[0]:0,y=q?q[1]-center[1]:0;return {...a,angle:Math.hypot(x,y)>1e-5?Math.atan2(y,x):i*Math.PI/3,weak:Math.hypot(x,y)<2}});const out=[];for(const a of candidates){let angle=a.angle;for(let k=0;k<12&&out.some(h=>Math.abs(Math.atan2(Math.sin(angle-h.angle),Math.cos(angle-h.angle)))<.40);k++)angle+=Math.PI/6;const u=[Math.cos(angle),Math.sin(angle)],r=a.weak?78:60;out.push({...a,angle,u,x:center[0]+u[0]*r,y:center[1]+u[1]*r})}return out}
 return {axes,capability,magnitude,components,apply,adjust,handles,following,schedule,holdPixels};
}
export const A=manoeuvre(P);
