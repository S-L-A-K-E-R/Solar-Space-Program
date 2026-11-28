import {P} from './physics.mjs';
function network(P){
 // Earth is treated as a planet-wide station network, not one tracking site.
 function clear(a,b,t){const ab=P.sub(b,a),den=P.dot(ab,ab);if(den<1)return true;for(const body of P.bodies){const center=P.position(body.name,t),u=P.dot(P.sub(center,a),ab)/den;if(u<=1e-8||u>=1-1e-8)continue;const distance=P.len(P.sub(center,P.add(a,P.mul(ab,u))));if(distance<body.radius-1)return false}return true}
 function route(ship,design,fleet,t,groundMultiplier=1){
  if(ship.status==='destroyed'||ship.energy<=0||design.range<=0)return null;
  const root={id:'__active',name:'Active vessel',state:ship,range:design.range},relays=fleet.filter(v=>v.relay&&!v.recovered&&v.state.status!=='destroyed'&&v.state.energy>0&&v.range>0&&Math.abs(v.state.t-t)<1).map(v=>({...v,range:v.range}));
  const vertices=[root,...relays],seen=new Set([root.id]),queue=[[root,[]]];
  while(queue.length){const [v,path]=queue.shift();if(P.comm(v.state,{range:v.range,groundMultiplier}))return [...path,{id:'Earth',name:'Earth',p:P.position('Earth',t)}];for(const u of vertices){if(seen.has(u.id))continue;if(P.len(P.sub(v.state.p,u.state.p))<=Math.min(v.range,u.range)&&clear(v.state.p,u.state.p,t)){seen.add(u.id);queue.push([u,[...path,{id:u.id,name:u.name,p:u.state.p}]])}}}
  return null;
 }
 // One reverse breadth-first search for a committed fleet snapshot.
 function routes(fleet,t,groundMultiplier=1){
  const ready=v=>!v.recovered&&v.state.status!=='destroyed'&&v.state.energy>0&&v.range>0;
  if(fleet.some(v=>ready(v)&&Math.abs(v.state.t-t)>=1))return new Map(fleet.map(v=>[v.id,route(v.state,{range:v.range},fleet.filter(u=>u.id!==v.id),v.state.t,groundMultiplier)]));
  const vertices=fleet.filter(ready),relays=vertices.filter(v=>v.relay),direct=new Set(vertices.filter(v=>P.comm(v.state,{range:v.range,groundMultiplier})).map(v=>v.id)),earth={id:'Earth',name:'Earth',p:P.position('Earth',t)},paths=new Map(),queue=[];
  const link=(a,b)=>P.len(P.sub(a.state.p,b.state.p))<=Math.min(a.range,b.range)&&clear(a.state.p,b.state.p,t),point=v=>({id:v.id,name:v.name,p:v.state.p});
  for(const v of relays)if(direct.has(v.id)){paths.set(v.id,[earth]);queue.push(v)}
  for(let j=0;j<queue.length;j++){const v=queue[j];for(const u of relays)if(!paths.has(u.id)&&link(v,u)){paths.set(u.id,[point(v),...paths.get(v.id)]);queue.push(u)}}
  const result=new Map();for(const v of fleet){let path=null;if(ready(v)){if(direct.has(v.id))path=[earth];else if(v.relay)path=paths.get(v.id)||null;else for(const u of queue){if(link(v,u)){path=[point(u),...paths.get(u.id)];break}}}result.set(v.id,path)}return result
 }
 return {clear,route,routes}
}
export const N=network(P);
