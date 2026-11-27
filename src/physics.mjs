// Pure deterministic SI-unit flight engine; independent of rendering.
function engine(){
 const AU=149597870700,DAY=86400,G0=9.80665,R=Math.PI/180,epoch=946728000;
 const add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),mul=(a,s)=>a.map(x=>x*s),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),len=a=>Math.hypot(...a),unit=a=>mul(a,1/(len(a)||1)),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),copy=s=>({...s,p:[...s.p],v:[...s.v]});
 // JPL Table 1: a,e,I,L,perihelion,node and rates per century.
 const rows=[
 ['Mercury',2439700,2.2032e13,'#aaa39d',[.38709927,.20563593,7.00497902,252.25032350,77.45779628,48.33076593],[.00000037,.00001906,-.00594749,149472.67411175,.16047689,-.12534081]],
 ['Venus',6051800,3.24859e14,'#e1b779',[.72333566,.00677672,3.39467605,181.97909950,131.60246718,76.67984255],[.00000390,-.00004107,-.00078890,58517.81538729,.00268329,-.27769418]],
 ['Earth',6371000,3.986004418e14,'#59aaf7',[1.00000261,.01671123,-.00001531,100.46457166,102.93768193,0],[.00000562,-.00004392,-.01294668,35999.37244981,.32327364,0]],
 ['Mars',3389500,4.282837e13,'#ed765b',[1.52371034,.09339410,1.84969142,-4.55343205,-23.94362959,49.55953891],[.00001847,.00007882,-.00813131,19140.30268499,.44441088,-.29257343]],
 ['Jupiter',69911000,1.26686534e17,'#d5b09a',[5.202887,.04838624,1.30439695,34.39644051,14.72847983,100.47390909],[-.00011607,-.00013253,-.00183714,3034.74612775,.21252668,.20469106]],
 ['Saturn',58232000,3.7931187e16,'#ead19b',[9.53667594,.05386179,2.48599187,49.95424423,92.59887831,113.63998708],[-.00125060,-.00050991,.00193609,1222.49362201,-.41897216,-.28867794]],
 ['Uranus',25362000,5.793939e15,'#9fdfdc',[19.18916464,.04725744,.77263783,313.23810451,170.95427630,74.01692503],[-.00196176,-.00004397,-.00242939,428.48202785,.40805281,.04240589]],
 ['Neptune',24622000,6.836529e15,'#657bfa',[30.06992276,.00859048,1.77004347,-55.12002969,44.96476227,131.78422574],[.00026291,.00005105,.00035372,218.46515325,-.32241464,-.00508664]]];
 rows[5][4][5]=113.66242448;
 const bodies=[{name:'Sun',radius:695700000,mu:1.32712440018e20,color:'#ffcc69'},...rows.map(([name,radius,mu,color])=>({name,radius,mu,color})),{name:'Moon',radius:1737400,mu:4.9048695e12,color:'#cbd5df'}],byName=Object.fromEntries(bodies.map(b=>[b.name,b]));
 function lunar(t){const a=(218.316+13.176396*(t-epoch)/DAY)*R;return [384400000*Math.cos(a),384400000*Math.sin(a)*Math.cos(5.145*R),384400000*Math.sin(a)*Math.sin(5.145*R)]}
 function position(name,t){
  if(name==='Sun')return [0,0,0];if(name==='Moon')return add(position('Earth',t),lunar(t));
  const row=rows.find(x=>x[0]===name),T=(t-epoch)/(36525*DAY),[a,e,i,L,p,o]=row[4].map((x,k)=>x+T*row[5][k]),M=((L-p)%360)*R,w=(p-o)*R,O=o*R,I=i*R;
  let E=M;for(let n=0;n<8;n++)E-=(E-e*Math.sin(E)-M)/(1-e*Math.cos(E));
  const x=a*AU*(Math.cos(E)-e),y=a*AU*Math.sqrt(1-e*e)*Math.sin(E),u=x*Math.cos(w)-y*Math.sin(w),v=x*Math.sin(w)+y*Math.cos(w),out=[u*Math.cos(O)-v*Math.cos(I)*Math.sin(O),u*Math.sin(O)+v*Math.cos(I)*Math.cos(O),v*Math.sin(I)];
  return name==='Earth'?sub(out,mul(lunar(t),.0121506)):out;
 }
 const velocity=(name,t)=>mul(sub(position(name,t+2),position(name,t-2)),.25);
 function fields(p,t){return bodies.map(b=>{const d=sub(position(b.name,t),p),distance=len(d),r=Math.max(distance,b.radius*.5);return {name:b.name,a:mul(d,b.mu/r**3),distance,altitude:distance-b.radius}})}
 const gravity=(p,t)=>fields(p,t).reduce((a,b)=>add(a,b.a),[0,0,0]),nearest=(p,t)=>fields(p,t).reduce((a,b)=>b.altitude<a.altitude?b:a);
 function orbit(s,name){const b=byName[name],r=sub(s.p,position(name,s.t)),v=sub(s.v,velocity(name,s.t)),h=cross(r,v),e=len(sub(mul(cross(v,h),1/b.mu),unit(r))),q=dot(h,h)/b.mu;return {altitude:len(r)-b.radius,speed:len(v),periapsis:q/(1+e)-b.radius,apoapsis:e<1?q/(1-e)-b.radius:Infinity,eccentricity:e}}
 function launch(t,d,name='Earth',assisted=false){const b=byName[name],a=(t-epoch)*2*Math.PI/(name==='Earth'?86164:27.321661*DAY),u=[Math.cos(a),Math.sin(a),0],tang=[-u[1],u[0],0],r=b.radius+(assisted?250000:15);return {t,p:add(position(name,t),mul(u,r)),v:add(velocity(name,t),mul(tang,assisted?Math.sqrt(b.mu/r):name==='Earth'?465:4.6)),fuel:d.stages?.[0].fuel??d.fuel,stage:0,energy:d.energy,status:'flight',gear:false,chute:false}}
 function direction(s,n){const r=unit(sub(s.p,position(n.ref,s.t))),v=sub(s.v,velocity(n.ref,s.t));let tangent=unit(sub(v,mul(r,dot(v,r))));if(len(tangent)<.1)tangent=unit(cross([0,0,1],r));if(n.frame==='prograde')return unit(v);if(n.frame==='retrograde')return mul(unit(v),-1);if(n.frame==='inertial')return [Math.cos(n.pitch*R)*Math.cos(n.yaw*R),Math.cos(n.pitch*R)*Math.sin(n.yaw*R),Math.sin(n.pitch*R)];return unit(add(mul(add(mul(r,Math.cos(n.pitch*R)),mul(tangent,Math.sin(n.pitch*R))),Math.cos(n.yaw*R)),mul(unit(cross(r,tangent)),Math.sin(n.yaw*R))))}
 function validate(nodes,start,end){const a=nodes.map(n=>({...n})).sort((a,b)=>a.start-b.start);for(let i=0;i<a.length;i++){const n=a[i];if(![n.start,n.duration,n.throttle,n.pitch,n.yaw].every(Number.isFinite)||n.start<start-1e-5||n.duration<=0||n.start+n.duration>end+1e-5||n.throttle<0||n.throttle>1||!byName[n.ref]||!['local','prograde','retrograde','inertial'].includes(n.frame)||!['burn','gear','chute','stage'].includes(n.kind||'burn')||(i&&a[i-1].start+a[i-1].duration>n.start+1e-6))throw Error('Invalid or overlapping manoeuvre. Check time and duration.')}return a}
 function blocked(s,target){const ray=unit(target),dist=len(target);return bodies.some(b=>{const to=sub(position(b.name,s.t),s.p),along=dot(to,ray);return along>0&&along<dist-b.radius&&len(sub(to,mul(ray,along)))<b.radius})}
 function power(s,d){const solar=mul(s.p,-1),dist=len(solar),eclipse=blocked(s,solar);return {eclipse,net:(eclipse?0:d.solar*(AU/Math.max(dist,1e8))**2)-d.draw}}
 function comm(s,d){const earth=sub(position('Earth',s.t),s.p);return s.energy>0&&len(earth)<=d.range&&!blocked(s,earth)}
 function stageSpec(d,s){return {...d,...(d.stages?.[s.stage||0]||{})}}
 function totalFuel(s,d){return s.fuel+(d.stages?.slice((s.stage||0)+1).reduce((a,x)=>a+x.fuel,0)||0)}
 function stageEvent(s,d,n){if(n?.kind!=='stage'||!d.stages||(s.stage||0)>=d.stages.length-1||s.lastStageEvent===n.start)return s;const stage=(s.stage||0)+1;return {...s,stage,fuel:d.stages[stage].fuel,lastStageEvent:n.start}}
 function acceleration(s,d,n,thrust){let a=gravity(s.p,s.t);if(thrust>0)a=add(a,mul(direction(s,n),thrust/(d.dry+Math.max(0,s.fuel))));for(const [name,rho,H,top,omega] of [['Earth',1.225,8500,110000,7.292115e-5],['Mars',.020,11100,100000,7.088e-5]]){const r=sub(s.p,position(name,s.t)),alt=len(r)-byName[name].radius;if(alt>top)continue;const v=sub(sub(s.v,velocity(name,s.t)),cross([0,0,omega],r));a=add(a,mul(v,-.5*rho*Math.exp(-Math.max(0,alt)/H)*d.area*(s.chute?25:1)*len(v)/(d.dry+Math.max(0,s.fuel))))}return a}
 function step(s,d,n,dt){const out=copy(s);if(n?.kind==='gear'&&d.hasGear!==false)out.gear=true;if(n?.kind==='chute'&&d.hasChute!==false)out.chute=true;
 const flow=n&&(!n.kind||n.kind==='burn')?d.thrust*n.throttle/(d.isp*G0):0,used=Math.min(out.fuel,flow*dt),thrust=used/dt*d.isp*G0,at=(p,v,f)=>({...out,p,v,t:out.t+dt*f,fuel:out.fuel-used*f});
 const k1=acceleration(out,d,n,thrust),s2=at(add(out.p,mul(out.v,dt/2)),add(out.v,mul(k1,dt/2)),.5),k2=acceleration(s2,d,n,thrust),s3=at(add(out.p,mul(s2.v,dt/2)),add(out.v,mul(k2,dt/2)),.5),k3=acceleration(s3,d,n,thrust),s4=at(add(out.p,mul(s3.v,dt)),add(out.v,mul(k3,dt)),1),k4=acceleration(s4,d,n,thrust),sum=(a,b,c,e)=>mul(add(add(a,mul(b,2)),add(mul(c,2),e)),dt/6);
 out.p=add(out.p,sum(out.v,s2.v,s3.v,s4.v));out.v=add(out.v,sum(k1,k2,k3,k4));out.t+=dt;out.fuel-=used;out.energy=clamp(out.energy+power(s,d).net*dt/3600,0,d.energy);
 const hit=nearest(out.p,out.t);if(hit.altitude<=0){const b=byName[hit.name],center=position(hit.name,out.t),r=mul(unit(sub(out.p,center)),b.radius),omega=hit.name==='Earth'?7.292115e-5:hit.name==='Mars'?7.088e-5:0;out.impactSpeed=len(sub(out.v,add(velocity(hit.name,out.t),cross([0,0,omega],r))));out.status=out.gear&&out.impactSpeed<=12&&!['Sun','Jupiter','Saturn','Uranus','Neptune'].includes(hit.name)?'landed':'destroyed';out.body=hit.name;out.p=add(center,r)}return out}
 // Adaptive RK4, splitting at burn boundaries and fuel exhaustion.
 function predict(initial,d,nodes,seconds,maxSteps=100000){const end=initial.t+seconds,ns=validate(nodes,initial.t,end),points=[copy(initial)];let s=points[0],i=0,count=0,next=s.t+Math.max(2,seconds/1400);
 while(s.t<end-1e-5&&s.status==='flight'&&count<maxSteps){while(i<ns.length&&ns[i].start+ns[i].duration<=s.t+1e-5)i++;const n=ns[i],active=n&&n.start<=s.t+1e-5?n:null;const staged=stageEvent(s,d,active);if(staged!==s){s=staged;points.push(s)}const activeDesign=stageSpec(d,s),bound=n?(active?n.start+n.duration:n.start):end,near=nearest(s.p,s.t),b=byName[near.name],speed=len(sub(s.v,velocity(b.name,s.t))),maxDt=near.altitude<150000?1:active?3:Math.min(1800,.035*Math.sqrt(near.distance**3/b.mu));
 let dt=Math.min(maxDt,Math.max(.05,.15*Math.max(near.altitude,1)/Math.max(speed,1)),end-s.t,bound-s.t,next-s.t);if(active&&(!active.kind||active.kind==='burn')&&active.throttle>0&&s.fuel>1e-5)dt=Math.min(dt,s.fuel/(activeDesign.thrust*active.throttle/(activeDesign.isp*G0)));if(dt<=1e-5){if(s.fuel>0&&s.fuel<1e-5)s={...s,fuel:0};if(next<=s.t+1e-5)next=s.t+Math.max(2,seconds/1400);else break;continue} s=step(s,activeDesign,active,dt);count++;if(s.t>=next-1e-5||Math.abs(s.t-bound)<1e-5||s.status!=='flight'||s.t>=end-1e-5){points.push(s);if(s.t>=next-1e-5)next=s.t+Math.max(2,seconds/1400)}}
 if(points.at(-1).t!==s.t)points.push(s);return {points,steps:count,limited:s.t<end-1e-5&&s.status==='flight',end:s.t}}
 function sample(plan,t){const a=plan.points;if(t<=a[0].t)return copy(a[0]);if(t>=a.at(-1).t)return copy(a.at(-1));let lo=0,hi=a.length-1;while(hi-lo>1){const m=(lo+hi)>>1;if(a[m].t<=t)lo=m;else hi=m}const x=a[lo],y=a[hi],f=(t-x.t)/(y.t-x.t);return {...x,t,p:add(x.p,mul(sub(y.p,x.p),f)),v:add(x.v,mul(sub(y.v,x.v),f)),fuel:(x.stage||0)===(y.stage||0)?x.fuel+(y.fuel-x.fuel)*f:x.fuel,energy:x.energy+(y.energy-x.energy)*f}}
 return {AU,DAY,G0,epoch,bodies,byName,add,sub,mul,dot,len,unit,cross,clamp,position,velocity,fields,gravity,nearest,orbit,launch,validate,power,comm,predict,sample,stageSpec,totalFuel};
}
export const P=engine();
