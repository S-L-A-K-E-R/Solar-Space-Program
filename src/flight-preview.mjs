import {P} from './physics.mjs?v=live-flight-1';
import {C} from './celestial-map.mjs';

const maxCoast=30*P.DAY;

export function coastWindow(state,escapeSeconds=7200){
 const name=P.nearest(state.p,state.t).name,body=P.byName[name];
 const orbit=P.orbit(state,name);
 if(!Number.isFinite(orbit.apoapsis)||orbit.periapsis<=(P.atmospheres[name]?.top||0))return escapeSeconds;
 if(name!=='Sun'){
  const parent=C.parent(name),distance=P.len(P.sub(P.position(name,state.t),P.position(parent,state.t)));
  const hillRadius=distance*Math.cbrt(body.mu/(3*P.byName[parent].mu));
  if(body.radius+orbit.apoapsis>=hillRadius)return escapeSeconds;
 }
 const axis=body.radius+(orbit.periapsis+orbit.apoapsis)/2;
 return Math.min(maxCoast,2*Math.PI*Math.sqrt(axis**3/body.mu));
}

function visibleNodes(nodes,end){
 return nodes.filter(n=>n.start<end).map(n=>({...n,duration:Math.min(n.duration,end-n.start)}));
}

function plannedFlight(q,budget,options){
 const {state,design,nodes}=q;
 if(!q.auto){
  const plan=P.predict(state,design,visibleNodes(nodes,state.t+q.seconds),q.seconds,budget,options);
  return {plan,seconds:q.seconds};
 }
 const lastBurn=Math.max(state.t,...nodes.map(n=>n.start+n.duration));
 const prefix=nodes.length?P.predict(state,design,nodes,lastBurn-state.t,budget,options):null;
 const after=prefix?.points.at(-1)??state;
 if(prefix&&(prefix.limited||after.status!=='flight'))return {plan:prefix,seconds:after.t-state.t};
 const coastSeconds=coastWindow(after,q.escapeSeconds);
 const tail=P.predict(after,design,[],coastSeconds,budget-(prefix?.steps||0),options);
 const plan=prefix?{...tail,points:prefix.points.concat(tail.points.slice(1)),
  steps:prefix.steps+tail.steps,rejected:prefix.rejected+tail.rejected,maxError:Math.max(prefix.maxError,tail.maxError)}:tail;
 return {plan,seconds:after.t-state.t+coastSeconds};
}

// The live map needs a drawable arc, without scheduling a full encounter search.
export function flightMap(q){
 const {plan,seconds}=plannedFlight(q,8000,{mapTrack:true});
 const coast=q.nodes.length?P.predict(q.state,q.design,[],seconds,8000,{mapTrack:true}):plan;
 return {plan,coast,seconds};
}

// An interactive edit starts at the edited burn and uses a bounded sketch.
export function dragPreview(q){
 return plannedFlight(q,160,{interactive:true}).plan;
}

// Keep interpolated endpoints when a neighbouring burn or the horizon cuts a segment.
export function trackSection(plan,from,to){
 const start=Math.max(plan.points[0].t,from),end=Math.min(plan.end,to);
 if(end<start)return [];
 const points=[P.sample(plan,start)];
 if(end>start)points.push(...plan.points.filter(s=>s.t>start&&s.t<end),P.sample(plan,end));
 return points;
}

export function preview(q){
 const {state,design,nodes}=q;
 const lastBurn=Math.max(state.t,...nodes.map(n=>n.start+n.duration));
 P.validate(nodes,state.t,Math.max(state.t+q.seconds,lastBurn));
 const {plan,seconds}=plannedFlight(q,100000);
 const reuse=q.cachedSeconds===seconds;
 const coast=reuse?null:nodes.length?P.predict(state,design,[],seconds):plan;
 plan.encounters=P.encounters(plan);
 const others=(reuse?[]:q.others||[]).map(v=>{
  try{return {id:v.id,plan:P.predict(v.state,v.design,visibleNodes(v.nodes,v.state.t+seconds),seconds,40000)}}
  catch(e){return {id:v.id,error:e.message}}
 });
 return {plan,coast,others,seconds,reuse};
}
