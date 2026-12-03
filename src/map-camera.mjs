import {P} from './physics.mjs';
function cameraMath(P){
 const TAU=2*Math.PI,wrap=a=>((a%TAU)+TAU)%TAU;
 function basis(azimuth,tilt){const ca=Math.cos(azimuth),sa=Math.sin(azimuth),ct=Math.cos(tilt),st=Math.sin(tilt);return {right:[ca,-sa,0],up:[sa*ct,ca*ct,-st],back:[sa*st,ca*st,ct]}}
 // scale is the radius visible at the target plane on the short screen axis.
 function frame(camera,w,h,minDistance=0){
  const {right,up,back}=basis(camera.azimuth,camera.tilt);
  const nominal=camera.scale/Math.tan(Math.PI/6),blend=minDistance*.2;
  let distance=Math.max(nominal,minDistance);
  // Match both value and slope where ordinary dolly zoom meets the lens limit.
  if(blend>0&&Math.abs(nominal-minDistance)<blend){
   distance=minDistance+(nominal-minDistance+blend)**2/(4*blend);
  }
  const focal=Math.min(w,h)*.5*(distance/camera.scale);
  const eye=P.add(camera.target,P.mul(back,distance)),near=Math.max(.01,distance*1e-6),sx=w/(2*focal),sy=h/(2*focal);
  function view(p){
   const x=p[0]-eye[0],y=p[1]-eye[1],z=p[2]-eye[2];
   return [x*right[0]+y*right[1],x*up[0]+y*up[1]+z*up[2],-(x*back[0]+y*back[1]+z*back[2])];
  }
  const project=q=>q[2]>=near*(1-1e-9)?[w/2+focal*q[0]/q[2],h/2-focal*q[1]/q[2],q[2]]:null;
  const point=p=>project(view(p));
  const outcode=q=>(q[2]<near?1:0)|(q[0]<-q[2]*sx?2:0)|(q[0]>q[2]*sx?4:0)|(q[1]<-q[2]*sy?8:0)|(q[1]>q[2]*sy?16:0);
  const planes=q=>[q[2]-near,q[2]*sx+q[0],q[2]*sx-q[0],q[2]*sy+q[1],q[2]*sy-q[1]];
  function segmentView(a,b){
   const ca=outcode(a),cb=outcode(b);
   if(ca&cb)return null;
   if(!(ca|cb))return {a:project(a),b:project(b),lo:0,hi:1};
   // Only crossing segments need all five clip-plane intersections.
   const fa=planes(a),fb=planes(b);let lo=0,hi=1;
   for(let i=0;i<fa.length;i++){
    if(fa[i]<0)lo=Math.max(lo,fa[i]/(fa[i]-fb[i]));
    else if(fb[i]<0)hi=Math.min(hi,fa[i]/(fa[i]-fb[i]));
    if(lo>hi)return null;
   }
   const at=u=>project(a.map((v,i)=>v+(b[i]-v)*u)),start=at(lo),end=at(hi);
   return start&&end?{a:start,b:end,lo,hi}:null;
  }
  const segment=(a,b)=>segmentView(view(a),view(b));
  return {right,up,back,eye,near,focal,distance,view,project,point,segment,segmentView};
 }
 // Frame a bound local orbit from above the surface and behind the vessel.
 // Use the physical gravity source, not the map's selected reference body.
 function vesselCloseupOrientation(state){
  if(state.status!=='flight')return null;
  const source=P.fields(state.p,state.t).reduce((a,b)=>P.len(b.a)>P.len(a.a)?b:a);
  if(source.name==='Sun'||source.altitude<=0)return null;
  const orbit=P.orbit(state,source.name);
  if(!(orbit.eccentricity<1&&orbit.periapsis>0))return null;
  const local=orbitalFrame(state,source.name);
  if(!local)return null;
  // 45 degrees above the local horizontal, on the retrograde side.
  const back=P.unit(P.sub(local.radial,local.tangent));
  return {azimuth:wrap(Math.atan2(back[0],back[1])),tilt:Math.acos(P.clamp(back[2],-1,1)),body:source.name};
 }
 // An orthonormal local frame moves with the vessel, not with the map reference.
 function orbitalFrame(state,body){
  if(state.status!=='flight'||!P.byName[body])return null;
  const r=P.sub(state.p,P.position(body,state.t)),radial=P.unit(r);
  if(P.len(r)<=P.byName[body].radius)return null;
  const velocity=P.sub(state.v,P.velocity(body,state.t));
  const transverse=P.sub(velocity,P.mul(radial,P.dot(velocity,radial)));
  if(P.len(transverse)<1e-6)return null;
  const tangent=P.unit(transverse),normal=P.unit(P.cross(radial,tangent));
  return {radial,tangent,normal};
 }
 // Transport the user's current viewing direction through the orbital frame.
 // This keeps manual rotation offsets intact instead of resetting to 45 degrees
 // each tick. Pick the equivalent pitch branch that preserves screen handedness.
 function followOrbit(camera,previous,next){
  if(!previous||!next)return false;
  const {right,back}=basis(camera.azimuth,camera.tilt);
  const transport=v=>P.add(P.add(P.mul(next.radial,P.dot(v,previous.radial)),P.mul(next.tangent,P.dot(v,previous.tangent))),P.mul(next.normal,P.dot(v,previous.normal)));
  const aim=P.unit(transport(back)),expectedRight=transport(right);
  let azimuth=Math.atan2(aim[0],aim[1]),tilt=Math.acos(P.clamp(aim[2],-1,1));
  if(Math.hypot(aim[0],aim[1])<1e-10)azimuth=Math.atan2(-expectedRight[1],expectedRight[0]);
  if(P.dot(basis(azimuth,tilt).right,expectedRight)<0){azimuth+=Math.PI;tilt=-tilt}
  camera.azimuth=wrap(azimuth);camera.tilt=wrap(tilt);
  return true;
 }
 function rotate(camera,dx,dy){camera.azimuth=wrap(camera.azimuth+dx*.007);camera.tilt=wrap(camera.tilt+dy*.007)}
 function pan(camera,dx,dy,w,h){const {right,up}=basis(camera.azimuth,camera.tilt),m=2*camera.scale/Math.min(w,h);camera.target=P.add(camera.target,P.add(P.mul(right,-dx*m),P.mul(up,dy*m)));camera.x+=dx;camera.y+=dy}
 // Screen-linear fraction is not world-linear under perspective.
 function fraction(segment,u){const a=segment.a[2],b=segment.b[2],v=u*a/((1-u)*b+u*a);return segment.lo+(segment.hi-segment.lo)*v}
 return {basis,frame,rotate,pan,fraction,wrap,vesselCloseupOrientation,orbitalFrame,followOrbit};
}
export const M=cameraMath(P);
