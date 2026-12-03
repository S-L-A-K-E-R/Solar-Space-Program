import {P} from './physics.mjs';
import {G} from './game.mjs';
import {N} from './network.mjs';
import {I} from './infrastructure.mjs';
import {S} from './surface.mjs';
// Nodes occupy [start, end). A stage command already issued must never be replayed.
export function remainingNodes(nodes,start,end=Infinity){
 return nodes.filter(n=>n.start<end&&n.start+n.duration>start&&!(n.kind==='stage'&&n.start<start)).map(n=>{
  const from=Math.max(start,n.start),until=Math.min(end,n.start+n.duration);
  return {...n,start:from,duration:from===n.start&&until===n.start+n.duration?n.duration:until-from};
 });
}
function operations(P,G,N){
 const MAX_TIME=2524608000,MAX_WINDOW=7*P.DAY,live=f=>!f.recovered&&f.state.status!=='destroyed',flying=f=>live(f)&&f.state.status==='flight';
 function events(g,until=MAX_TIME){const out=[],push=e=>{if(e.t>=g.time-1e-5&&e.t<=until)out.push(e)};
 for(const f of g.fleet.filter(flying)){for(const [index,n] of f.nodes.entries()){const kind=n.kind||'burn',base={vessel:f.id,name:f.name,index,kind,ref:n.ref};push({...base,t:n.start,type:'start',title:kind+' begins'});push({...base,t:n.start+n.duration,type:'end',title:kind+' ends'})}}
 for(const h of g.infrastructure?.hubs||[])if(h.project)push({t:h.project.end,type:'construction',title:I.buildings[h.project.kind].name+' complete',name:S.byId[h.site].name,vessel:null});
 for(const c of g.contracts)if(c.state==='accepted'&&c.deadline>0)push({t:c.accepted+c.deadline,type:'deadline',title:c.title,name:c.sponsor,vessel:c.vessel||null});
 return out.sort((a,b)=>a.t-b.t||({end:0,construction:1,deadline:2,start:3}[a.type]-{end:0,construction:1,deadline:2,start:3}[b.type])||a.name.localeCompare(b.name))}
 function next(g){return events(g).find(e=>e.t>g.time+1e-5)||null}
 function overview(g){const active=g.fleet.filter(live),relays=active.filter(f=>f.relay).map(f=>({...f,range:G.specs(f.design).range})),routes=N.routes(active.map(f=>({...f,range:G.specs(f.design).range})),g.time,G.groundRangeMultiplier(g)),rows=active.map(f=>{const s=f.state,d=G.vesselSpecs(g,f),near=P.nearest(s.p,s.t),fuel=P.totalFuel(s,d),fuelRatio=d.fuel?fuel/d.fuel:0,energyRatio=d.energy?s.energy/d.energy:0,route=routes.get(f.id),alerts=[];
 const warn=(code,severity,text)=>alerts.push({code,severity,text,vessel:f.id,name:f.name});
 if(fuelRatio<=.05)warn('fuel','critical','Propellant below 5%');else if(fuelRatio<=.2)warn('fuel','warning','Propellant below 20%');
 if(energyRatio<=.05)warn('power','critical','Battery below 5%');else if(energyRatio<=.2)warn('power','warning','Battery below 20%');
 if(!route)warn('signal','warning','No current Earth link');
 if((s.heatDose||0)/P.heatLimit>=.8)warn('heat','critical','Thermal budget above 80%');
 if(flying(f)&&s.fuel<=1e-6&&f.nodes.some(n=>(n.kind||'burn')==='burn'&&n.throttle>0&&n.start>=g.time-1e-5))warn('tank','warning','Active tank empty; review upcoming burns and staging');
 if(flying(f)){try{P.validate(f.nodes,g.time,Math.max(g.time,...f.nodes.map(n=>n.start+n.duration)))}catch{warn('plan','critical','Invalid or overlapping manoeuvre plan')}}
 return {f,near,fuel,fuelRatio,energyRatio,route,alerts}});
 const alerts=rows.flatMap(r=>r.alerts);for(const c of g.contracts.filter(c=>c.state==='accepted'&&c.deadline>0)){const remaining=c.accepted+c.deadline-g.time;if(remaining<=3600)alerts.push({code:'deadline',severity:remaining<=600?'critical':'warning',text:c.title+' — deadline approaching',vessel:c.vessel||null,name:g.fleet.find(f=>f.id===c.vessel)?.name||c.sponsor})}
 return {rows,alerts,flight:active.filter(flying).length,landed:active.filter(f=>f.state.status==='landed').length,offline:rows.filter(r=>!r.route).length,relays:relays.length}}
 // Preview cap only; all live vessels still participate in execution and mission-control forecasts.
 function previewFleet(g,active,limit=12){const candidates=g.fleet.filter(f=>f.id!==active.id&&flying(f));return candidates.sort((a,b)=>Number(!!b.relay)-Number(!!a.relay)||P.len(P.sub(a.state.p,active.state.p))-P.len(P.sub(b.state.p,active.state.p))).slice(0,limit)}
 function request(g,seconds){if(!Number.isFinite(seconds)||seconds<=1e-5||g.time+seconds>MAX_TIME)throw Error('Invalid time advance.');const target=g.time+seconds;
 return {kind:'fleet',seconds,fleet:g.fleet.filter(flying).map(f=>{if(Math.abs(f.state.t-g.time)>1e-4)throw Error('Fleet clock mismatch: '+f.name);P.validate(f.nodes,g.time,Math.max(target,...f.nodes.map(n=>n.start+n.duration)));return {id:f.id,state:f.state,design:G.vesselSpecs(g,f),nodes:remainingNodes(f.nodes,g.time,target)}})}}
 function assess(g,result,target){if(!Number.isFinite(target)||target<=g.time||target>MAX_TIME)throw Error('Invalid fleet target time.');const expected=g.fleet.filter(flying),rows=result?.results;if(!Array.isArray(rows)||rows.length!==expected.length||new Set(rows.map(x=>x.id)).size!==rows.length)throw Error('Incomplete fleet prediction.');const byId=new Map(rows.map(x=>[x.id,x.plan])),outcomes=[];for(const f of expected){const plan=byId.get(f.id),s=plan?.points?.at(-1);if(!s||!Number.isFinite(s.t)||!['flight','landed','destroyed'].includes(s.status)||plan.limited||s.t>target+1e-4||s.t<g.time-1e-4||s.status==='flight'&&Math.abs(s.t-target)>1e-4)throw Error('Fleet integration incomplete for '+f.name+'; choose a shorter interval.');outcomes.push({id:f.id,name:f.name,status:s.status,t:s.t,body:s.body||null,failure:s.failure||null,fuel:P.totalFuel(s,G.vesselSpecs(g,f)),energy:s.energy})}return outcomes}
 function safeWindow(g,outcomes,margin=30){const losses=outcomes.filter(x=>x.status==='destroyed');if(!losses.length)return null;const first=Math.min(...losses.map(x=>x.t)),seconds=first-g.time-Math.max(1,margin);return seconds>1e-5?seconds:null}
 function infrastructureForecast(g,target){const draft={time:g.time,bases:[...g.bases],infrastructure:g.infrastructure?JSON.parse(JSON.stringify(g.infrastructure)):undefined};const before=I.ensure(draft).hubs.map(h=>({site:h.site,...h.stock})),done=I.advance(draft,g.time,target);return {done,stocks:draft.infrastructure.hubs.map(h=>{const old=before.find(x=>x.site===h.site);return {site:h.site,materials:h.stock.materials-old.materials,fuel:h.stock.fuel-old.fuel}})}}
 function commit(g,result,target){const outcomes=assess(g,result,target),draft=JSON.parse(JSON.stringify(g));draft.time=target;
 for(const x of result.results){const v=draft.fleet.find(v=>v.id===x.id);G.evaluate(draft,v,x.plan.points);v.state=JSON.parse(JSON.stringify(x.plan.points.at(-1)));if(v.state.status==='flight')v.state.t=target;v.nodes=v.state.status==='flight'?remainingNodes(v.nodes,target):[];if(v.state.status!=='flight'){v.relay=false;G.note(draft,v.name+(v.state.status==='destroyed'?' lost near ':' landed on ')+v.state.body+(v.state.failure?' ('+v.state.failure+')':''))}}
 for(const v of draft.fleet)if(live(v)&&v.state.status==='landed'&&v.state.t<target){const pts=P.surfaceAdvance(v.state,G.vesselSpecs(draft,v),target,v.surfaceLab);G.evaluate(draft,v,pts);v.state=pts.at(-1);v.state.t=target}
 for(const event of I.advance(draft,g.time,target))G.note(draft,'Construction complete: '+event.site+' / '+I.buildings[event.kind].name+' L'+event.level);G.expire(draft);if(!G.valid(draft))throw Error('Resulting fleet state failed validation; no changes applied.');return {game:draft,outcomes}}
 return {MAX_TIME,MAX_WINDOW,live,flying,events,next,overview,previewFleet,request,assess,safeWindow,infrastructureForecast,commit}
}
export const O=operations(P,G,N);
