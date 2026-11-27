import {P} from './physics.mjs';
function network(P){
 // Earth is treated as a planet-wide station network, not one tracking site.
 function clear(a,b,t){const ab=P.sub(b,a),den=P.dot(ab,ab);if(den<1)return true;for(const body of P.bodies){const center=P.position(body.name,t),u=P.dot(P.sub(center,a),ab)/den;if(u<=1e-8||u>=1-1e-8)continue;const distance=P.len(P.sub(center,P.add(a,P.mul(ab,u))));if(distance<body.radius-1)return false}return true}
 function route(ship,design,fleet,t){
  if(ship.status==='destroyed'||ship.energy<=0||design.range<=0)return null;
  const root={id:'__active',name:'Active vessel',state:ship,range:design.range},relays=fleet.filter(v=>v.relay&&!v.recovered&&v.state.status!=='destroyed'&&v.state.energy>0&&v.range>0&&Math.abs(v.state.t-t)<1).map(v=>({...v,range:v.range}));
  const vertices=[root,...relays],seen=new Set([root.id]),queue=[[root,[]]];
  while(queue.length){const [v,path]=queue.shift();if(P.comm(v.state,{range:v.range}))return [...path,{id:'Earth',name:'Earth',p:P.position('Earth',t)}];for(const u of vertices){if(seen.has(u.id))continue;if(P.len(P.sub(v.state.p,u.state.p))<=Math.min(v.range,u.range)&&clear(v.state.p,u.state.p,t)){seen.add(u.id);queue.push([u,[...path,{id:u.id,name:u.name,p:u.state.p}]])}}}
  return null;
 }
 return {clear,route}
}
export const N=network(P);
