import {P} from './physics.mjs';
import {C} from './celestial-map.mjs';

const escapeWindow=7200, maxCoast=30*P.DAY;

export function coastWindow(state){
 const name=P.nearest(state.p,state.t).name,body=P.byName[name];
 const orbit=P.orbit(state,name);
 if(!Number.isFinite(orbit.apoapsis)||orbit.periapsis<=(P.atmospheres[name]?.top||0))return escapeWindow;
 if(name!=='Sun'){
  const parent=C.parent(name),distance=P.len(P.sub(P.position(name,state.t),P.position(parent,state.t)));
  const hillRadius=distance*Math.cbrt(body.mu/(3*P.byName[parent].mu));
  if(body.radius+orbit.apoapsis>=hillRadius)return escapeWindow;
 }
 const axis=body.radius+(orbit.periapsis+orbit.apoapsis)/2;
 return Math.min(maxCoast,2*Math.PI*Math.sqrt(axis**3/body.mu));
}

function visibleNodes(nodes,end){
 return nodes.filter(n=>n.start<end).map(n=>({...n,duration:Math.min(n.duration,end-n.start)}));
}

export function preview(q){
 const {state,design,nodes}=q;
 const lastBurn=Math.max(state.t,...nodes.map(n=>n.start+n.duration));
 P.validate(nodes,state.t,Math.max(state.t+q.seconds,lastBurn));
 let seconds=q.seconds,plan;
 if(q.auto){
  const prefix=nodes.length?P.predict(state,design,nodes,lastBurn-state.t):null;
  const after=prefix?.points.at(-1)??state;
  seconds=after.t-state.t+coastWindow(after);
  if(prefix&&(prefix.limited||after.status!=='flight')){
   plan=prefix;
   seconds=after.t-state.t;
  }else{
   const tail=P.predict(after,design,[],seconds-(after.t-state.t),100000-(prefix?.steps||0));
   plan=prefix?{...tail,points:prefix.points.concat(tail.points.slice(1)),steps:prefix.steps+tail.steps,
    rejected:prefix.rejected+tail.rejected,maxError:Math.max(prefix.maxError,tail.maxError)}:tail;
  }
 }else plan=P.predict(state,design,visibleNodes(nodes,state.t+seconds),seconds);
 const reuse=q.cachedSeconds===seconds;
 const coast=reuse?null:nodes.length?P.predict(state,design,[],seconds):plan;
 plan.encounters=P.encounters(plan);
 const others=(reuse?[]:q.others||[]).map(v=>{
  try{return {id:v.id,plan:P.predict(v.state,v.design,visibleNodes(v.nodes,v.state.t+seconds),seconds,40000)}}
  catch(e){return {id:v.id,error:e.message}}
 });
 return {plan,coast,others,seconds,reuse};
}
