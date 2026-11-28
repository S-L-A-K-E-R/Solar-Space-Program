import {P} from './physics.mjs';
function celestial(P){
 const periods={Mercury:87.969,Venus:224.701,Earth:365.256,Mars:686.98,Jupiter:4332.59,Saturn:10759.22,Uranus:30688.5,Neptune:60182,Moon:27.321661,...Object.fromEntries(Object.entries(P.satellites).map(([name,s])=>[name,s.period]))};
 const parent=name=>name==='Moon'?'Earth':P.satellites[name]?.parent||'Sun',relative=(name,t,ref)=>P.sub(P.position(name,t),P.position(ref,t));
 // Parent-relative guides and moving-frame forecasts are different layers.
 function guide(name,t,samples=256){const period=periods[name];if(!period)return [];return Array.from({length:samples+1},(_,i)=>relative(name,t+period*P.DAY*i/samples,parent(name)))}
 function future(name,ref,start,seconds,samples=128){if(name===ref||seconds<=0)return [];return Array.from({length:samples+1},(_,i)=>{const t=start+seconds*i/samples;return {t,p:relative(name,t,ref)}})}
 function createCache(){let guideKey=null,futureKey='',guides=new Map(),tracks=new Map();return {
  guides(t){const key=Math.floor(t/(7*P.DAY));if(key!==guideKey){guideKey=key;guides=new Map(Object.keys(periods).map(name=>[name,guide(name,key*7*P.DAY)]))}return guides},
  tracks(ref,start,seconds){const key=ref+'|'+start+'|'+seconds;if(key!==futureKey){futureKey=key;tracks=new Map(P.bodies.filter(b=>b.name!==ref).map(b=>[b.name,future(b.name,ref,start,seconds)]))}return tracks}
 }}
 const wrap=(x,n)=>((x%n)+n)%n;
 function starPosition(star,camera,w,h){const angle=camera.azimuth,dx=(star.x-.5)*w,dy=(star.y-.5)*h,k=star.depth,zoom=Math.log10(Math.max(500,camera.scale)/1e7)*.025*k,scale=1+P.clamp(-zoom,-.22,.22),x=(dx*Math.cos(angle)-dy*Math.sin(angle))*scale+w/2+camera.x*k*.18,y=(dx*Math.sin(angle)+dy*Math.cos(angle))*scale+h/2+camera.y*k*.18+Math.sin(camera.tilt)*h*k*.14;return [wrap(x,w),wrap(y,h)]}
 return {periods,parent,relative,guide,future,createCache,starPosition}
}
export const C=celestial(P);
