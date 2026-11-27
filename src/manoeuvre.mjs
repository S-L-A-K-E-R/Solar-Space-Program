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
 function capability(s,d,n){const stage=P.stageSpec(d,s),ve=stage.isp*P.G0,m=stage.dry+Math.max(0,s.fuel),flow=stage.thrust/ve;const fuel=Math.min(Math.max(0,s.fuel),Math.max(0,flow*n.duration));return {ve,m,flow,fuel,max:ve*Math.log(m/(m-fuel))}}
 function magnitude(s,d,n){const c=capability(s,d,n),fuel=Math.min(c.fuel,c.flow*n.duration*P.clamp(n.throttle,0,1));return c.ve*Math.log(c.m/(c.m-fuel))}
 function components(s,d,n){const b=P.orbitalBasis(s,n.ref),v=P.mul(P.direction(s,n),magnitude(s,d,n));return Object.fromEntries(keys.map(k=>[k,P.dot(v,b[k])]))}
 function apply(s,d,n,values){const c=capability(s,d,n),raw=Math.hypot(...keys.map(k=>values[k])),mag=Math.min(raw,c.max);const scale=raw?mag/raw:0,v=Object.fromEntries(keys.map(k=>[k,values[k]*scale]));const fuel=c.m*-Math.expm1(-mag/c.ve),throttle=c.flow*n.duration>0?P.clamp(fuel/(c.flow*n.duration),0,1):0;return {...n,frame:'orbital',pitch:mag>1e-8?Math.atan2(v.prograde,v.radial)*180/Math.PI:n.pitch,yaw:mag>1e-8?Math.atan2(v.normal,Math.hypot(v.radial,v.prograde))*180/Math.PI:n.yaw,throttle}}
 // Project the actual orbital axes; when edge-on, separate overlapping handles into usable screen-space directions.
 function handles(s,n,frame,point){const basis=P.orbitalBasis(s,n.ref),center=frame.point(point);if(!center)return [];const candidates=axes.map((a,i)=>{const q=frame.point(P.add(point,P.mul(basis[a.key],a.sign*center[2]*.04))),x=q?q[0]-center[0]:0,y=q?q[1]-center[1]:0;return {...a,angle:Math.hypot(x,y)>1e-5?Math.atan2(y,x):i*Math.PI/3,weak:Math.hypot(x,y)<2}});const out=[];for(const a of candidates){let angle=a.angle;for(let k=0;k<12&&out.some(h=>Math.abs(Math.atan2(Math.sin(angle-h.angle),Math.cos(angle-h.angle)))<.40);k++)angle+=Math.PI/6;const u=[Math.cos(angle),Math.sin(angle)],r=a.weak?78:60;out.push({...a,angle,u,x:center[0]+u[0]*r,y:center[1]+u[1]*r})}return out}
 return {axes,capability,magnitude,components,apply,handles};
}
export const A=manoeuvre(P);
