import {P} from './physics.mjs';
function cameraMath(P){
 const TAU=2*Math.PI,wrap=a=>((a%TAU)+TAU)%TAU;
 function basis(azimuth,tilt){const ca=Math.cos(azimuth),sa=Math.sin(azimuth),ct=Math.cos(tilt),st=Math.sin(tilt);return {right:[ca,-sa,0],up:[sa*ct,ca*ct,-st],back:[sa*st,ca*st,ct]}}
 // scale is the radius visible at the target plane on the short screen axis.
 function frame(camera,w,h){const {right,up,back}=basis(camera.azimuth,camera.tilt),focal=Math.min(w,h)/(2*Math.tan(Math.PI/6)),distance=camera.scale/Math.tan(Math.PI/6),eye=P.add(camera.target,P.mul(back,distance)),near=Math.max(.01,distance*1e-6),sx=w/(2*focal),sy=h/(2*focal);
  const view=p=>{const q=P.sub(p,eye);return [P.dot(q,right),P.dot(q,up),-P.dot(q,back)]};
  const project=q=>q[2]>=near*(1-1e-9)?[w/2+focal*q[0]/q[2],h/2-focal*q[1]/q[2],q[2]]:null;
  const point=p=>project(view(p));
  // Liang-Barsky style clipping in camera space, before perspective divide.
  const planes=q=>[q[2]-near,q[2]*sx+q[0],q[2]*sx-q[0],q[2]*sy+q[1],q[2]*sy-q[1]];
  function segment(a,b){const x=view(a),y=view(b),fa=planes(x),fb=planes(y);let lo=0,hi=1;for(let i=0;i<fa.length;i++){if(fa[i]<0&&fb[i]<0)return null;if(fa[i]<0)lo=Math.max(lo,fa[i]/(fa[i]-fb[i]));else if(fb[i]<0)hi=Math.min(hi,fa[i]/(fa[i]-fb[i]));if(lo>hi)return null}const delta=P.sub(y,x),at=u=>P.add(x,P.mul(delta,u)),u=project(at(lo)),v=project(at(hi));return u&&v?{a:u,b:v,lo,hi}:null}
  return {right,up,back,eye,near,focal,distance,view,point,segment};
 }
 function rotate(camera,dx,dy){camera.azimuth=wrap(camera.azimuth+dx*.007);camera.tilt=wrap(camera.tilt+dy*.007)}
 function pan(camera,dx,dy,w,h){const {right,up}=basis(camera.azimuth,camera.tilt),m=2*camera.scale/Math.min(w,h);camera.target=P.add(camera.target,P.add(P.mul(right,-dx*m),P.mul(up,dy*m)));camera.x+=dx;camera.y+=dy}
 // Screen-linear fraction is not world-linear under perspective.
 function fraction(segment,u){const a=segment.a[2],b=segment.b[2],v=u*a/((1-u)*b+u*a);return segment.lo+(segment.hi-segment.lo)*v}
 return {basis,frame,rotate,pan,fraction,wrap};
}
export const M=cameraMath(P);
