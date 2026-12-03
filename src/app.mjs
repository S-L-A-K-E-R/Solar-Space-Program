import {P} from './physics.mjs';
import {LiveClock} from './live-flight.mjs';
import {G} from './game.mjs';
import {S} from './surface.mjs';
import {mountSpaceCenter,updateSpaceCenter} from './space-center.mjs';
import {mountEngineering} from './engineering-ui.mjs';
import {archive} from './archive.mjs';
import {configured,connect} from './cloud.mjs';
import {createMap} from './map.mjs?v=live-flight-1';
import {mountFlightHud, elapsedTime} from './flight-hud.mjs?v=live-flight-1';
import {A} from './manoeuvre.mjs';
import {dragPreview,trackSection} from './flight-preview.mjs?v=live-flight-1';
import {N} from './network.mjs';
import {O,remainingNodes} from './operations.mjs?v=live-flight-1';
import {I} from './infrastructure.mjs';
import {renderInfrastructure} from './infrastructure-ui.mjs';
import {renderOperations} from './operations-ui.mjs';
const $=id=>document.getElementById(id),esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),fmt=(n,d=0)=>Number.isFinite(n)?n.toLocaleString('en-US',{maximumFractionDigits:d}):'∞',metric=(k,v)=>'<div class="metric"><span>'+esc(k)+'</span><b>'+esc(v)+'</b></div>',options=(a,sel)=>a.map(x=>'<option '+(x===sel?'selected':'')+'>'+esc(x)+'</option>').join('');
const vault=archive({getItem:k=>localStorage.getItem(k),setItem:(k,v)=>localStorage.setItem(k,v)},G);
let game=vault.boot(),panel='overview',designIndex=0,draft={...game.designs[0]},plan=null,coast=null,otherPlans=[],cursor=0,playing=false,busy=false,dirty=true,request=0,shipView=null,viewToken=0,lastFrame=0,previewTimer=null,previewRevision=0,previewCache=null,selectedNode=null,gizmoDrag=null,incoming=null,liveEdit=null,lastGizmoChange=null;
let planning=false,liveRate=1,livePath=null,liveMapPending=false,lastMapRequest=-Infinity,lastLiveSave=0;
let backgroundTimer=null,pageSuspended=false;
const hud=mountFlightHud(draw,enterPlanning);
const current=()=>game.fleet.find(f=>f.id===game.active),autoHorizon=()=>$('autoHorizon').checked,duration=()=>autoHorizon()?(previewCache?.seconds||+$('escapeHorizon').value):+$('horizon').value,show=(id,on)=>$(id).classList.toggle('hidden',!on),message=(detail,brief,caution)=>hud.report(detail,brief,caution),save=(snapshot=game)=>{try{vault.save(snapshot);$('save').title='Saved locally';if($('save').classList.contains('danger'))$('save').textContent='Save';$('save').classList.remove('danger');return true}catch(e){$('save').title=e.message;$('save').classList.add('danger');$('save').textContent='Save failed';$('menuStatus').textContent=e.message;return false}},top=()=>{$('topStats').innerHTML=['<span>MODE<b>'+esc(game.mode.toUpperCase())+'</b></span>','<span>CREDITS<b>'+ (game.mode==='creative'?'∞':fmt(game.money))+'</b></span>','<span>RESEARCH<b>'+fmt(game.science)+'</b></span>','<span>FLEET<b>'+game.fleet.length+'</b></span>'].join('');$('offerCount').textContent=game.contracts.filter(c=>c.state==='offered').length+' available'};
function workerChannel(reuse=false){
 let worker=null,pending=null;
 function dispose(){worker?.terminate();worker=null}
 function cancel(){dispose();pending?.(Error('cancelled'))}
 function run(q){
  if(pending)cancel();
  return new Promise((resolve,reject)=>{
   worker??=new Worker(new URL('./worker.mjs?v=live-flight-1',import.meta.url),{type:'module'});
   const id=++request;
   const finish=(error,data)=>{
    if(pending!==finish)return;
    if(!reuse||error)dispose();
    pending=null;error?reject(error):resolve(data);
   };
   pending=finish;
   worker.onmessage=({data})=>{if(data.id===id)finish(data.error?Error(data.error):null,data)};
   worker.onerror=e=>finish(Error(e.message||'Worker failed'));
   worker.onmessageerror=()=>finish(Error('Worker response could not be decoded.'));
   try{worker.postMessage({...q,id})}catch(e){finish(e)}
  });
 }
 return {run,cancel};
}
const forecastWorker=workerChannel(true),incomingWorker=workerChannel(),work=forecastWorker.run;
const liveWorker=workerChannel(true);
const clock=new LiveClock({
 integrate:(base,seconds)=>liveWorker.run({kind:'live',game:base,seconds}),
 cancel:liveWorker.cancel,
 commit:next=>{const changed=next.money!==game.money||next.science!==game.science;game=next;if(changed)top()},
 halt:(reason,contacts)=>{
  game.settings.livePaused=true;
  const detail=reason||contacts.map(o=>o.name+' '+(o.status==='landed'?'landed on ':'lost near ')+o.body+(o.failure==='thermal'?' (thermal failure)':'')).join(' · ');
  if(contacts.some(o=>o.id===game.active)){
   enterBase();selectPanel('fleet');$('surfaceStatus').textContent=detail;
  }else{
   if(contacts.length)renderVesselOptions();
   syncTransport();save();message(detail,'Flight paused · '+detail,true);draw();
  }
 }
});
function syncTransport(){
 const paused=game.settings.livePaused===true;
 hud.setTransport(planning,paused,liveRate);
 if(game.scene==='flight'&&!planning&&!paused&&!pageSuspended&&!$('menuDialog').open)clock.start(game,liveRate);
 scheduleBackgroundTick();
}
function clearLivePath(){livePath=null;liveMapPending=false;lastMapRequest=-Infinity}
async function refreshLivePath(now){
 if(pageSuspended||planning||liveMapPending||game.scene!=='flight'||document.hidden||$('menuDialog').open||now-lastMapRequest<1500)return;
 const time=clock.running?clock.time:game.time;
 if(livePath&&time<(livePath.plan.points[0].t+livePath.plan.end)/2)return;
 const f=current(),revision=previewRevision,track=clock.packet?.tracks.get(f.id);
 const state=track?P.sample(track,time):f.state;
 liveMapPending=true;lastMapRequest=now;
 try{
  const path=await work({kind:'flightMap',state,design:G.vesselSpecs(game,f),nodes:remainingNodes(f.nodes,state.t),
   seconds:duration(),auto:autoHorizon(),escapeSeconds:+$('escapeHorizon').value});
  if(revision===previewRevision){livePath=path;if(!document.hidden)draw()}
 }catch(error){
  if(revision===previewRevision)message('Orbit projection unavailable: '+error.message,undefined,true);
 }finally{if(revision===previewRevision)liveMapPending=false}
}
function enterPlanning(){
 if(planning||busy||game.scene!=='flight')return;
 clock.stop();planning=true;game.settings.flightPlanning=true;cancelPreview();clearLivePath();previewCache=null;
 cursor=0;dirty=true;syncTransport();renderNodes();save();calculate();
}
function returnToLive(){
 if(!planning||busy)return;
 map.cancelGesture();gizmoDrag=null;selectedNode=null;lastGizmoChange=null;
 cancelPreview();clearEdit();clearLivePath();previewCache=null;
 planning=false;game.settings.flightPlanning=false;playing=false;hud.setPlaying(false);cursor=0;dirty=true;plan=coast=null;otherPlans=[];
 if(hud.panel()==='plan')hud.showPanel(null);
 syncTransport();message('Scheduled manoeuvres run on the mission clock.');draw();save();refreshLivePath(performance.now());
}
function cancelPreview(){clearTimeout(previewTimer);previewTimer=null;previewRevision++;forecastWorker.cancel()}
function clearEdit(){incomingWorker.cancel();incoming=null;liveEdit=null}
function showHorizonMode(){show('escapeWindowLabel',autoHorizon());show('fixedWindowLabel',!autoHorizon())}
function storeHorizons(){
 Object.assign(game.settings,{autoHorizon:autoHorizon(),escapeHorizon:+$('escapeHorizon').value,fixedHorizon:+$('horizon').value});
}
function restoreHorizons(){
 const settings=game.settings,el=$('horizon');
 $('autoHorizon').checked=settings.autoHorizon!==false;
 $('escapeHorizon').value=String(settings.escapeHorizon);
 if(!$('escapeHorizon').value)$('escapeHorizon').value='7200';
 for(const option of [...el.options])if(option.dataset.extended)option.remove();
 const fixed=settings.fixedHorizon;
 if(Number.isFinite(fixed)&&fixed>2592000)addExtendedHorizon(fixed);
 el.value=String(fixed);if(!el.value)el.value='7200';
 showHorizonMode();
}
function addExtendedHorizon(seconds){
 const option=new Option('Extended · '+fmt(seconds/3600,1)+' h',String(seconds));
 option.dataset.extended='true';$('horizon').add(option);
}
function enterBase(){if(busy)return;clock.stop();clearLivePath();planning=false;game.settings.flightPlanning=false;panel='overview';ops.preview=null;ops.status='';map.cancelGesture();gizmoDrag=null;selectedNode=null;cancelPreview();clearEdit();previewCache=null;playing=false;plan=coast=null;otherPlans=[];map.clear();disposeView();game.scene='base';hud.scene(false);show('base',true);show('flight',false);renderBase();save()}
function action(fn){if(busy)return;try{fn();top();save()}catch(e){alert(e.message)}}
let contractFilter='open',engineeringUI=null,atlasBody='Moon',surfaceTime=7200;
const ops={query:'',filter:'all',window:3600,status:'',preview:null};
const infra={site:'earth-equator',vessel:'',amount:1000,status:''};
const facilityIdentity={contracts:['CX / 01','SPONSOR EXCHANGE','▤'],research:['RD / 02','SCIENCE & DEVELOPMENT','⌬'],launch:['LC / 03','LAUNCH SEQUENCE','▲'],fleet:['SO / 04','GROUND OPERATIONS','◉'],journal:['AR / 05','AGENCY ARCHIVE','▥'],atlas:['PA / 06','PLANETARY SURVEY','◎'],guide:['TR / 07','FLIGHT TRAINING','◇'],legacyHangar:['VA / 08','VEHICLE ENGINEERING','▧'],communications:['DS / 09','DEEP SPACE NETWORK','⌁']};
function renderBase(){$('base').dataset.facility=panel;for(const b of $('baseNav').querySelectorAll('[data-panel]')){if(b.dataset.panel===panel||(panel==='legacyHangar'&&b.dataset.panel==='hangar'))b.setAttribute('aria-current','location');else b.removeAttribute('aria-current')}top();$('base').classList.toggle('campus-overview',panel==='overview');$('baseTitle').textContent=game.base+' Space Center';updateSpaceCenter($('baseMap'),game,panel);$('base').classList.toggle('engineering-open',panel==='hangar');$('base').classList.toggle('operations-open',panel==='operations');$('base').classList.toggle('infrastructure-open',panel==='infrastructure');if(panel==='infrastructure'){renderInfra();return}if(panel==='operations'){renderOps();return}if(panel==='hangar'){if(!engineeringUI)engineeringUI=mountEngineering($('engineeringHost'),{game,onSave:b=>{if(game.designs.length>=200)throw Error('Blueprint limit reached.');game.designs.push(b);if(!save()){game.designs.pop();throw Error('Save failed; blueprint not added.')}top()},onLegacy:()=>{designIndex=game.designs.findIndex(b=>!b.parts);draft={...(game.designs[designIndex]||G.defaultDesign)};selectPanel('legacyHangar')}});return}if(panel==='overview')return;const el=$('basePanel');el.setAttribute('aria-label',panel==='research'?'Research laboratory':'Facility information');let h='';const identity=facilityIdentity[panel];if(identity)h='<div class="facility-header"><div class="facility-emblem" aria-hidden="true">'+identity[2]+'</div><div><div class="eyebrow">'+identity[0]+'</div><strong>'+identity[1]+'</strong></div><button data-guide="overview" aria-label="Return to space center" title="Return to space center">×</button></div>';
 if(panel==='guide'){h+='<h2>First flight / quick start</h2><p>Learn the flight planner in orbit, then try the full surface ascent.</p><div class="card"><strong>1 · Choose a mission</strong><p>Accept First light and Atmospheric frontier from the contract office. They attach to your next launch.</p><button data-guide="contracts">Open contracts</button></div><div class="card"><strong>2 · Prepare Pioneer Mk I</strong><p>At Launch, select the starter blueprint and enable Assisted insertion for a first practice flight. It puts you into a 250 km orbit. Turn it off for a real ascent.</p><button data-guide="launch">Open launch complex</button></div><div class="card"><strong>3 · Preview, then execute</strong><p>Flight starts at 1×. Pause or choose a warp speed to watch the mission unfold. Choose Plan flight to hold mission time, scrub the forecast, and Execute to cursor or return to live flight.</p></div><div class="card"><strong>4 · Practise a manoeuvre</strong><p>Click the orange path or Add manoeuvre. Select a burn and drag its handles; hold Shift for fine control. Use right-drag to orbit the camera and scroll to zoom. Numeric changes apply when you leave the field.</p></div><div class="card"><strong>5 · Keep a backup</strong><p>Menu offers named expeditions, checkpoints and JSON export. Use Creative to experiment without spending career credits.</p></div>'}
 if(panel==='contracts'){h+='<h2>Contract exchange</h2><p>Choose sponsors and track your objectives.</p>'+(game.fleet.length===0?'<button data-guide="guide" class="primary">Start here · first flight guide</button>':'')+'<div class="tabbar">'+['open','active','archive'].map(k=>'<button data-filter="'+k+'" class="'+(contractFilter===k?'primary':'')+'">'+k+'</button>').join('')+'</div><button id="refresh">Refresh offers</button>';const list=game.contracts.filter(c=>contractFilter==='open'?c.state==='offered':contractFilter==='active'?c.state==='accepted':['complete','failed'].includes(c.state)).slice().reverse();if(!list.length)h+='<p>No contracts in this category.</p>';for(const c of list){const sponsor=G.factions[c.sponsor],target=c.type==='satellite'?fmt(c.target*.8/1000)+'–'+fmt(c.target*1.2/1000)+' km':c.target?fmt(c.target/1000)+' km':(c.body||'Earth')+' surface';h+='<div class="card"><div class="tag">'+esc(c.sponsor)+' / '+esc(c.state.toUpperCase())+'</div><strong>'+esc(c.title)+'</strong>'+(sponsor?'<div class="sponsor"><span class="portrait">'+esc(sponsor.contact.split(' ').map(s=>s[0]).join('').slice(0,2))+'</span><span>'+esc(sponsor.contact)+'<small>'+esc(sponsor.role)+'</small></span></div><p class="quote">“'+esc(sponsor.line)+'”</p>':'')+'<p>'+esc(c.description)+'</p>'+metric('Target',target)+metric('Reward',fmt(c.reward)+' CR / '+c.science+' RP')+(c.payload?metric('Payload',c.payload+' · '+fmt(c.mass)+' kg'):'')+(c.deadline?metric(c.state==='accepted'?'Time remaining':'Deadline',fmt(Math.max(0,c.state==='accepted'?c.accepted+c.deadline-game.time:c.deadline)/60)+' min'):'')+(c.required?metric('Progress',fmt(Math.min(c.dwell,c.required)/60,1)+' / '+fmt(c.required/60)+' min'):'')+(c.state==='accepted'?metric('Objective',c.phase||'In progress'):'')+(c.state==='offered'?'<button data-accept="'+esc(c.id)+'" '+(game.contracts.some(x=>x.state==='accepted'&&x.sponsor===c.sponsor&&x.title===c.title)?'disabled title="Identical contract already active"':'')+'>Accept contract</button>':c.state==='accepted'?'<label>Assigned vessel<select data-assign="'+esc(c.id)+'" '+(c.cargoLoaded||c.dwell>0||c.phase==='return'?'disabled':'')+'><option value="">Next launch</option>'+game.fleet.filter(v=>!v.recovered&&v.state.status!=='destroyed'&&(!c.payload||v.state.status==='landed'||v.id===c.vessel)).map(v=>'<option value="'+esc(v.id)+'" '+(c.vessel===v.id?'selected':'')+'>'+esc(v.name)+'</option>').join('')+'</select></label><button data-cancel="'+esc(c.id)+'">Abandon contract</button>':'')+'</div>'}}
 if(panel==='legacyHangar'){h+='<h2>Assembly hangar</h2><p>Configure modules and save a reusable blueprint. Symmetry adds matched module counts in radial, X, Z or dual-axis groups. The preview highlights the selected guide.</p><label>Blueprint<select id="designSelect">'+game.designs.map((b,i)=>b.parts?'':'<option value="'+i+'" '+(i===designIndex?'selected':'')+'>'+esc(b.name)+'</option>').join('')+'</select></label><div class="field"><input id="designName" type="text" maxlength="48" value="'+esc(draft.name)+'"></div><div class="field">Mirror axis<select id="mirrorAxis">'+options(['radial','X','Z','both'],draft.mirrorAxis||'radial')+'</select></div><div class="field">Symmetry<select id="symmetry">'+[1,2,3,4,6,8].map(n=>'<option '+(n===draft.symmetry?'selected':'')+'>'+n+'</option>').join('')+'</select></div>';for(const [k,label] of Object.entries({tanks:'Fuel tanks',engines:'Engines',panels:'Solar arrays',antenna:'Antenna',gear:'Landing gear',chute:'Parachute',lab:'Laboratory'})){h+='<div class="field"><span>'+label+'</span><div><button data-part="'+k+'" data-delta="-1">−</button> '+draft[k]+' <button data-part="'+k+'" data-delta="1">+</button></div></div>'}const d=G.specs(draft);h+='<div class="card"><strong>Stage configuration</strong><p>Assign tanks and engines to a detachable lower stage; the remaining parts stay on the upper stage.</p><div class="field">Booster tanks <input id="boosterTanks" type="number" min="0" max="'+(draft.tanks-1)+'" value="'+(draft.boosterTanks||0)+'"></div><div class="field">Booster engines <input id="boosterEngines" type="number" min="0" max="'+(draft.engines-1)+'" value="'+(draft.boosterEngines||0)+'"></div><button id="applyStages">Apply stage split</button>'+(d.stages?d.stages.map((s,i)=>metric('Stage '+(i+1),fmt(s.fuel/1000)+' t / '+fmt(s.thrust/1000)+' kN')).join(''):'<p>Single-stage vessel</p>')+'</div>';h+='<div class="card">'+metric('Wet mass',fmt((d.dry+d.fuel)/1000,1)+' t')+metric('Delta-v',fmt(d.isp*P.G0*Math.log((d.dry+d.fuel)/d.dry))+' m/s')+metric('Thrust / weight',fmt(d.thrust/((d.dry+d.fuel)*P.G0),2))+metric('Construction',fmt(d.cost)+' CR')+'</div><button id="saveDesign" class="primary">Save as blueprint</button><div id="assemblyView" style="height:170px;margin-top:12px;background:#0b1521"></div>'}
 if(panel==='fleet'){h+='<h2>Surface & vessel operations</h2><p>Manage spacecraft, recovery and surface labs.</p><button data-infra-panel="1">Open infrastructure network</button><button data-open-operations="1">Open fleet command center</button><div class="card">'+metric('Agency time',new Date(game.time*1000).toISOString().slice(0,16).replace('T',' ')+' UTC')+'<label>Advance time<select id="surfaceTime"><option value="7200">2 hours</option><option value="21600">6 hours</option><option value="43200">12 hours</option><option value="86400">1 day</option></select></label><button id="advanceSurface">Advance fleet &amp; surface labs</button><div id="surfaceStatus" role="status"></div></div>';for(const f of game.fleet){const status=f.recovered?'RECOVERED':f.state.status.toUpperCase();h+='<div class="card"><div class="tag">'+esc(status)+'</div><strong>'+esc(f.name)+'</strong>'+metric('Fuel',fmt(P.totalFuel(f.state,G.vesselSpecs(game,f)))+' kg')+metric('Nearest body',P.nearest(f.state.p,f.state.t).name)+metric('Battery',fmt(f.state.energy,1)+' kWh')+metric('Cargo / samples',fmt(G.activeMass(game,f))+' kg / '+(f.samples||[]).length)+metric('Construction freight',fmt(f.freight||0)+' kg')+metric('Relay',f.relay?'Commissioned':'Inactive')+G.assigned(game,f).map(c=>'<div class="objective">'+esc(c.title)+' · '+esc(c.phase||'In progress')+'</div>').join('');if(!f.recovered&&f.state.status==='flight')h+='<button data-fly="'+esc(f.id)+'">Open flight map</button><button data-commission="'+esc(f.id)+'">Commission / check relay contract</button>';if(!f.recovered&&f.state.status==='landed')h+=surfaceCard(f)+'<button data-survey="'+esc(f.id)+'" '+(!f.design.lab||f.state.energy<5?'disabled':'')+'>Survey local region · 5 kWh</button><button data-collect="'+esc(f.id)+'" '+(!f.design.lab?'disabled':'')+'>Collect surface sample</button><button data-lab="'+esc(f.id)+'" '+(!f.design.lab?'disabled':'')+'>'+(f.surfaceLab?'Stop surface research':'Start surface research')+'</button><button data-relaunch="'+esc(f.id)+'">Resume surface flight</button><button data-recover="'+esc(f.id)+'" '+(!game.bases.includes(f.state.body)?'disabled':'')+'>Recover spacecraft</button>';h+='</div>'}}
 if(panel==='research'){h+='<h2>Research & bases</h2><p>Unlock new capabilities with credits and research points.</p><div class="research-tech-grid">';for(const t of G.tech){const unlocked=game.unlocks.includes(t.id),ready=game.mode==='creative'||t.requires.every(x=>game.unlocks.includes(x));h+='<div class="card tech '+(unlocked?'unlocked':'')+'"><div class="tag">'+(unlocked?'AVAILABLE':ready?'READY TO RESEARCH':'LOCKED')+'</div><strong>'+esc(t.name)+'</strong>'+metric('Cost',fmt(t.cash)+' CR / '+t.science+' RP')+(t.requires.length?'<p>Requires: '+t.requires.map(x=>esc(G.tech.find(y=>y.id===x)?.name||x)).join(', ')+'</p>':'')+'<button data-unlock="'+t.id+'" '+(unlocked||!ready?'disabled':'')+'>'+(unlocked?'Unlocked':'Research')+'</button></div>'}h+='</div><div class="field">Active base<select id="baseSelect">'+options(game.bases,game.base)+'</select></div><h3>Discoveries</h3>'+((game.discoveries||[]).map(d=>'<div class="objective">'+esc(d.description)+'</div>').join('')||'<p>No discoveries recorded.</p>')}
 if(panel==='communications'){const t=G.tech.find(x=>x.id==='deepSignal'),active=G.groundRangeMultiplier(game)>1,ready=game.mode==='creative'||t.requires.every(x=>game.unlocks.includes(x)),affordable=game.mode==='creative'||game.money>=t.cash&&game.science>=t.science;h+='<h2>Deep space antenna</h2><p>Earth-based high-gain tracking dish. Improve direct Earth links and the ground leg of relay chains.</p><div class="signal-display" aria-hidden="true"><i></i><i></i><i></i><span>◉</span></div><div class="card">'+metric('Station status',active?'Operational':'Construction pending')+metric('Earth link range',active?'2× nominal':'1× nominal')+metric('Active relay spacecraft',game.fleet.filter(f=>f.relay&&!f.recovered&&f.state.status!=='destroyed'&&f.state.energy>0).length)+'<p>Spacecraft-to-spacecraft links, power and line-of-sight requirements are unchanged.</p></div><div class="card">'+metric('Construction',fmt(t.cash)+' CR / '+t.science+' RP')+'<p>Requires Communications research.</p><button data-unlock="deepSignal" '+(active||!ready||!affordable?'disabled':'')+'>'+(active?'Station operational':'Construct antenna')+'</button>'+(!ready?'<button data-guide="research">Open research lab</button>':'')+(!active&&ready&&!affordable?'<p>Insufficient credits or research points.</p>':'')+'</div><button data-guide="operations">Open mission control</button>'}
 if(panel==='journal'){h+='<h2>Agency journal</h2><p>Milestones and sponsor reputation.</p><div class="card">'+metric('Completed contracts',game.progress)+Object.entries(game.reputation||{}).map(([k,v])=>metric(k,v)).join('')+'</div>';for(const l of game.log||[])h+='<div class="card"><div class="tag">'+new Date(l.t*1000).toISOString().slice(0,16).replace('T',' ')+'</div><p>'+esc(l.text)+'</p></div>'}
 if(panel==='atlas'){const b=P.byName[atlasBody],env=S.environment(atlasBody),sites=S.forBody(atlasBody);h+='<h2>Planetary atlas</h2><p>Survey destinations and named geographic targets. Coordinates use the simulation’s rotating spherical model.</p><label>Body<select id="atlasBody">'+options(P.bodies.filter(b=>P.solid(b.name)).map(b=>b.name),atlasBody)+'</select></label>'+atlasMap(atlasBody,sites)+metric('Surface',env.kind)+metric('Radius',fmt(b.radius/1000,1)+' km')+metric('Surface gravity',fmt(b.mu/b.radius**2,3)+' m/s²')+metric('Rotation',fmt(Math.abs(2*Math.PI/P.rotation(atlasBody)/3600),1)+' h')+'<h3>Reference sites</h3>'+sites.map((s,i)=>'<div class="card"><strong>'+(i+1)+' · '+esc(s.name)+'</strong>'+metric('Coordinates',coord(s))+metric('Region',s.biome)+(I.get(game,s.id)?'<div class="tag cyan">SUPPLY DEPOT ESTABLISHED</div><button data-infra-site="'+s.id+'">Manage depot</button>':'<button data-infra-site="'+s.id+'">Inspect frontier</button>')+(s.launch?'<small>Game launch facility if base unlocked</small>':'<small>Landing target / survey site</small>')+'</div>').join('');}
 if(panel==='launch'){h+='<h2>Launch preparation</h2><p>Choose your spacecraft, then plan a surface ascent or use the clearly marked orbit insertion assist.</p><label>Blueprint<select id="launchDesign">'+game.designs.map((b,i)=>'<option value="'+i+'">'+esc(b.name)+'</option>').join('')+'</select></label><label>Launch site<select id="launchSite">'+S.launchSites(game.base).map(s=>'<option value="'+s.id+'">'+esc(s.name)+' · '+coord(s)+(I.get(game,s.id)?' · depot':'')+'</option>').join('')+'</select></label><div class="card"><label><input type="checkbox" id="assisted" '+(game.settings.assisted?'checked':'')+'> Assisted insertion (250 km orbit)</label><p>Off by default. This bypasses the actual ascent. Pathfinder trainer is an inexpensive orbital-practice design, not a validated surface launcher.</p></div><button id="addTrainer" '+(game.designs.some(b=>b.name===G.trainingDesign.name)||game.designs.length>=200?'disabled':'')+'>Add low-cost trainer blueprint</button><div id="launchQuote" class="card" role="status"></div><button id="launchNow" class="primary">▲ Prepare flight</button><p>Unassigned accepted contracts and their payloads will attach to the next vessel. Payload weight affects flight performance. New launches still include their original propellant supply; depot stocks are used for local refuelling.</p>'}
 el.innerHTML=h;if(panel==='fleet')$('surfaceTime').value=String(surfaceTime);if(panel==='launch')renderLaunchQuote();
 if(panel==='legacyHangar'){const token=++viewToken;import('./ship-view.mjs').then(m=>{if(panel!=='legacyHangar'||token!==viewToken)return;return m.createShipView($('assemblyView'),draft,{assembly:true,axis:draft.mirrorAxis||'radial'})}).then(v=>{if(!v)return;if(token!==viewToken||panel!=='legacyHangar')v.dispose();else shipView=v}).catch(()=>{if($('assemblyView'))$('assemblyView').textContent='3D view unavailable on this device.'})}
}
function renderLaunchQuote(){const b=game.designs[+$('launchDesign').value];if(!b)return;const d=G.specs(b),payload=game.contracts.filter(c=>c.state==='accepted'&&!c.vessel&&c.payload).reduce((sum,c)=>sum+(c.mass||0),0),available=game.mode==='creative'||game.money>=d.cost,locked=game.mode==='career'&&((b.lab&&!game.unlocks.includes('lab'))||(b.antenna>1&&!game.unlocks.includes('relay')));$('launchQuote').innerHTML=metric('Launch cost',fmt(d.cost)+' CR')+metric('Credits after launch',game.mode==='creative'?'Unlimited':fmt(game.money-d.cost)+' CR')+metric('Assigned payload',fmt(payload)+' kg')+metric('Local thrust / weight',fmt(d.thrust/((d.dry+d.fuel+payload)*P.byName[game.base].mu/P.byName[game.base].radius**2),2))+(locked?'<p class="danger">Research required.</p>':!available?'<p class="danger">Insufficient credits. Choose a cheaper blueprint.</p>':'');$('launchNow').disabled=!available||locked||game.fleet.length>=200}
function disposeView(){engineeringUI?.dispose();engineeringUI=null;viewToken++;shipView?.dispose();shipView=null;show('shipView',false);$('shipView').replaceChildren();hud.setCamera(false)}
function selectPanel(p){disposeView();const changed=p!==panel;if(changed){ops.preview=null;ops.status=''}const wasResearch=panel==='research';panel=p;renderBase();if(changed&&p==='research')$('basePanel').querySelector('button[data-guide="overview"]')?.focus({preventScroll:true});else if(changed&&wasResearch&&p==='overview')$('baseMap').querySelector('.facility.lab')?.focus({preventScroll:true});if(changed&&!matchMedia('(prefers-reduced-motion: reduce)').matches){const host=$({overview:'baseMap',hangar:'engineeringHost',operations:'operationsHost',infrastructure:'infrastructureHost'}[p]||'basePanel');host.getAnimations().filter(a=>a.id==='facility-transition').forEach(a=>a.cancel());const animation=host.animate([{opacity:.65,transform:'translateY(6px)'},{opacity:1,transform:'translateY(0)'}],{duration:260,easing:'cubic-bezier(.45,0,.2,1)'});animation.id='facility-transition'}}
mountSpaceCenter($('baseMap'));
document.querySelectorAll('[data-panel]').forEach(b=>b.onclick=()=>{if(!busy)selectPanel(b.dataset.panel)});
$('basePanel').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;action(()=>{const a=b.dataset;if(a.guide){selectPanel(a.guide)}else if(a.infraSite){infra.site=a.infraSite;infra.vessel='';infra.status='';selectPanel('infrastructure')}else if(a.infraPanel){selectPanel('infrastructure')}else if(a.openOperations){selectPanel('operations')}else if(a.filter){contractFilter=a.filter;renderBase()}else if(a.accept){G.accept(game,a.accept,null);contractFilter='active';renderBase()}else if(a.cancel){const c=game.contracts.find(x=>x.id===a.cancel);if(confirm('Abandon '+c.title+'?'))G.fail(game,c,'Abandoned');renderBase()}else if(a.survey){const f=game.fleet.find(x=>x.id===a.survey);S.survey(P,G,game,f);renderBase()}else if(a.collect){G.collect(game,game.fleet.find(x=>x.id===a.collect));renderBase()}else if(a.lab){const f=game.fleet.find(x=>x.id===a.lab);if(f.recovered||f.state.status!=='landed'||!f.design.lab)throw Error('Landed lab required');if(game.mode==='career'&&!game.unlocks.includes('surface'))throw Error('Research surface operations first.');f.surfaceLab=!f.surfaceLab;G.note(game,f.name+(f.surfaceLab?' began':' stopped')+' surface research');renderBase()}else if(a.commission){G.commission(game,game.fleet.find(x=>x.id===a.commission));renderBase()}else if(a.recover){if(confirm('Recover this spacecraft permanently?'))G.recover(game,game.fleet.find(x=>x.id===a.recover));renderBase()}else if(b.id==='advanceSurface'){advanceSurface()}else if(a.fly){game.active=a.fly;enterFlight()}else if(a.relaunch){const f=game.fleet.find(x=>x.id===a.relaunch);if(f.recovered||f.state.status!=='landed'||f.state.fuel<=0)throw Error('Vessel cannot launch without active-stage propellant.');f.state=P.relaunch(f.state);f.surfaceLab=false;f.nodes=[];game.active=f.id;enterFlight()}else if(a.unlock){G.unlock(game,a.unlock);renderBase()}else if(a.part){if(a.part==='antenna'&&Number(a.delta)>0&&draft.antenna>=1&&game.mode==='career'&&!game.unlocks.includes('relay'))throw Error('Unlock communications research first.');if(a.part==='lab'&&game.mode==='career'&&!game.unlocks.includes('lab'))throw Error('Unlock laboratory modules first.');draft.name=$('designName').value;const k=a.part,min=['engines','tanks'].includes(k)?1:0,step=['engines','panels','tanks'].includes(k)?(draft.mirrorAxis==='both'?4:['X','Z'].includes(draft.mirrorAxis)?2:draft.symmetry):1;draft[k]=P.clamp(draft[k]+Number(a.delta)*step,min,8);if((draft.boosterTanks||0)>=draft.tanks||(draft.boosterEngines||0)>=draft.engines){draft.boosterTanks=0;draft.boosterEngines=0}disposeView();renderBase()}else if(b.id==='applyStages'){const bt=+$('boosterTanks').value,be=+$('boosterEngines').value;if(!Number.isInteger(bt)||!Number.isInteger(be)||bt<0||be<0||bt>=draft.tanks||be>=draft.engines||(!bt!==!be))throw Error('Use zero for both or reserve at least one tank and engine for each stage.');draft.name=$('designName').value;draft.boosterTanks=bt;draft.boosterEngines=be;disposeView();renderBase()}else if(b.id==='refresh'){G.refresh(game);renderBase()}else if(b.id==='saveDesign'){if(game.designs.length>=200)throw Error('Blueprint limit reached.');draft.name=$('designName').value.trim().slice(0,48)||'Untitled vessel';game.designs.push({...draft});if(!save()){game.designs.pop();throw Error('Save failed; blueprint not added.');}designIndex=game.designs.length-1;disposeView();renderBase()}else if(b.id==='addTrainer'){if(game.designs.length>=200||game.designs.some(b=>b.name===G.trainingDesign.name))return;game.designs.push({...G.trainingDesign});if(!save()){game.designs.pop();throw Error('Save failed; blueprint not added.')}renderBase();$('launchDesign').value=game.designs.length-1;renderLaunchQuote()}else if(b.id==='launchNow'){const assisted=$('assisted').checked;const f=G.launch(game,game.designs[+$('launchDesign').value],assisted,$('launchSite').value||null);game.settings.assisted=assisted;if(!game.settings.assisted){f.nodes=G.starterNodes(game.time,f.design,game.base)}enterFlight()}})});
$('basePanel').addEventListener('change',e=>{const x=e.target;if(x.id==='surfaceTime'){if(!busy)surfaceTime=+x.value;return}action(()=>{if(x.id==='launchDesign'){renderLaunchQuote()}if(x.id==='designSelect'){designIndex=+x.value;draft={...game.designs[designIndex]};disposeView();renderBase()}if(x.id==='mirrorAxis'){draft.mirrorAxis=x.value;draft.name=$('designName').value;disposeView();renderBase()}if(x.id==='symmetry'){draft.symmetry=+x.value;draft.name=$('designName').value;disposeView();renderBase()}if(x.id==='atlasBody'){atlasBody=x.value;renderBase()}if(x.id==='baseSelect'){game.base=x.value;renderBase()}if(x.dataset.assign){const c=game.contracts.find(c=>c.id===x.dataset.assign);G.assign(game,c,x.value||null);renderBase()}})});
function renderInfra(){$('infrastructureHost').innerHTML=renderInfrastructure(game,infra)}
$('infrastructureHost').addEventListener('change',e=>{if(busy)return;const x=e.target;if(x.id==='infraSite'){infra.site=x.value;infra.vessel='';infra.status=''}else if(x.id==='infraVessel')infra.vessel=x.value;else if(x.id==='infraAmount'){infra.amount=+x.value;return}renderInfra()});
$('infrastructureHost').addEventListener('click',e=>{if(busy)return;const b=e.target.closest('button');if(!b)return;const d=b.dataset;if(d.infraSite){infra.site=d.infraSite;infra.vessel='';infra.status='';renderInfra();return}if(d.infraAction==='operations'){selectPanel('operations');return}if(d.infraForecast){const dt=+d.infraForecast-game.time;selectPanel('operations');forecastOps(Math.min(dt,O.MAX_WINDOW));return}if(d.infraFlight){game.active=d.infraFlight;enterFlight();return}try{const site=S.byId[infra.site],f=game.fleet.find(v=>v.id===infra.vessel);let msg;if(d.infraBuild){const p=I.build(game,site.id,d.infraBuild);msg=I.buildings[p.kind].name+' construction started.'}else if(d.infraBuy){const n=I.purchase(game,site.id,d.infraBuy,d.infraBuy==='materials'?5000:10000);msg='Purchased '+fmt(n,1)+' kg of '+d.infraBuy+'.'}else if(d.infraTransfer){const n=I.transfer(game,site.id,infra.vessel,d.infraTransfer,infra.amount,G.vesselSpecs(game,f));msg=f.name+' / '+d.infraTransfer+' '+fmt(n,1)+' kg.'}else if(d.infraAction==='found'){I.found(game,site.id,infra.vessel);msg='Outpost established at '+site.name+'.'}else return;G.note(game,msg);ops.preview=null;previewCache=null;infra.status=save()?msg:msg+' Local save failed; export a backup.';top()}catch(e){infra.status=e.message}renderInfra()});
function renderOps(){const host=$('operationsHost');host.innerHTML=renderOperations(game,ops)}
function lockOps(on){busy=on;for(const b of document.querySelectorAll('#operationsHost button,#operationsHost input,#operationsHost select,#baseNav button,#menu'))b.disabled=on}
async function forecastOps(seconds){if(busy)return;cancelPreview();ops.preview=null;if(!Number.isFinite(seconds)||seconds>O.MAX_WINDOW||seconds<=1e-5){ops.status='Choose a positive interval of at most seven days.';renderOps();return}const fingerprint=JSON.stringify(game),target=game.time+seconds;ops.status='Calculating fleet forecast…';renderOps();lockOps(true);try{const q=O.request(game,seconds),result=q.fleet.length?await work(q):{results:[]},outcomes=O.assess(game,result,target);ops.preview={fingerprint,target,result,outcomes,infrastructure:O.infrastructureForecast(game,target)};ops.status='Forecast ready. Agency time has not changed.'}catch(e){ops.status=e.message}finally{lockOps(false);renderOps()}}
function executeOps(){if(busy||!ops.preview)return;const p=ops.preview;if(p.fingerprint!==JSON.stringify(game)){ops.preview=null;ops.status='Game changed. Recalculate the forecast.';renderOps();return}const losses=p.outcomes.filter(x=>x.status==='destroyed');if(losses.length&&!confirm('Predicted spacecraft loss: '+losses.map(x=>x.name).join(', ')+'. Execute anyway?'))return;try{const result=O.commit(game,p.result,p.target);G.note(result.game,'Mission control advanced fleet to '+new Date(p.target*1000).toISOString());game=result.game;previewCache=null;ops.preview=null;ops.status=save()?'Fleet execution complete.':'Fleet advanced in memory, but saving failed. Export a backup.';top()}catch(e){ops.status=e.message}renderOps()}
$('operationsHost').addEventListener('change',e=>{if(busy)return;const x=e.target;if(x.id==='opsQuery')ops.query=x.value;if(x.id==='opsFilter')ops.filter=x.value;if(x.id==='opsWindow')ops.window=+x.value;renderOps()});
$('operationsHost').addEventListener('click',e=>{if(busy)return;const b=e.target.closest('button');if(!b)return;const d=b.dataset;if(d.opsVessel){game.active=d.opsVessel;ops.preview=null;enterFlight();return}if(d.opsTime){forecastOps(+d.opsTime-game.time);return}switch(d.opsAction){case 'surface':selectPanel('fleet');break;case 'forecast':forecastOps(ops.window);break;case 'next':{const next=O.next(game);if(next)forecastOps(next.t-game.time);break}case 'commit':executeOps();break;case 'discard':ops.preview=null;ops.status='Forecast discarded.';renderOps();break}});
const map=createMap($('map'),t=>addNode(t),angle=>{$('mapTilt').value=angle},{scale:hud.setScale,vesselFocus:stage=>{const b=$('centerVessel');b.dataset.focusStage=String(stage);b.title=['Recenter on vessel · press again to follow','Vessel centered · press again to zoom in and follow','Following vessel · drag to orbit · press to restore planning view'][stage]},select:i=>selectNode(i),begin:beginGizmo,beginTime:i=>beginGizmo(i,'time'),retime:retimeGizmo,adjust:adjustGizmo,end:endGizmo});
function renderVesselOptions(){
 const options=game.fleet.filter(O.flying).map(v=>new Option(v.name,v.id,false,v.id===game.active));
 $('vessel').replaceChildren(...options);
}
function enterFlight(keepRate=false){
 clock.stop();clearLivePath();
 // Flights saved before the live clock existed were all paused in the planner.
 game.settings.flightPlanning??=game.scene==='flight';
 planning=game.settings.flightPlanning===true;playing=false;hud.setPlaying(false);if(!keepRate)liveRate=1;
 map.cancelGesture();lastGizmoChange=null;selectedNode=null;gizmoDrag=null;cancelPreview();clearEdit();previewCache=null;restoreHorizons();
 const f=current();if(!f||f.state.status!=='flight')return;
 disposeView();game.scene='flight';hud.scene(true);top();show('base',false);show('flight',true);
 renderVesselOptions();
 const near=P.nearest(f.state.p,f.state.t);
 renderReferenceBodies(P.fields(f.state.p,f.state.t),near.name);map.reset(near.name);
 $('landingTarget').innerHTML='<option value="">No target</option>'+S.sites.map(s=>'<option value="'+s.id+'" '+(f.landingTarget===s.id?'selected':'')+'>'+esc(s.body+' / '+s.name)+'</option>').join('');
 plan=coast=null;otherPlans=[];cursor=0;dirty=true;hud.markBurns([],0,1);
 renderNodes();syncTransport();lastLiveSave=performance.now();save();
 if(near.altitude<110000)toggleView(true);
 if(planning)calculate();
 else{message('Scheduled manoeuvres run on the mission clock.');draw();refreshLivePath(performance.now())}
}
function renderNodes(){
 const f=current();if(!f)return;
 $('nodes').innerHTML=f.nodes.map((n,i)=>{
  const selected=n===selectedNode,kind=n.kind||'burn';
  const fields=[['start','Start + s',Math.max(0,n.start-f.state.t)],['duration','Duration · s',n.duration],
   ['throttle','Throttle · 0–1',n.throttle],['pitch','Pitch · °',n.pitch],['yaw','Yaw / normal · °',n.yaw]];
  const numbers=fields.map(([key,label,value])=>'<label class="field">'+label+'<input data-i="'+i+'" data-k="'+key+'" type="number" step="'+(key==='throttle'?'.05':'1')+'" value="'+value+'"></label>').join('');
  const choices=[['kind','Action',['burn','gear','chute','stage'],kind],['frame','Frame',['local','prograde','retrograde','inertial','orbital'],n.frame],['ref','Body',P.bodies.map(b=>b.name),n.ref]];
  const selects=choices.map(([key,label,values,value])=>'<label class="field">'+label+'<select data-i="'+i+'" data-k="'+key+'">'+options(values,value)+'</select></label>').join('');
  return '<div class="node '+(selected?'selected-node':'')+'"><div class="node-head"><button data-select="'+i+'" aria-pressed="'+selected+'">M'+(i+1)+' · '+esc(kind)+' <small>T+'+elapsedTime(n.start-f.state.t)+'</small></button><button data-remove="'+i+'" aria-label="Remove manoeuvre '+(i+1)+'">×</button></div><div class="node-fields"'+(selected?'':' hidden')+'>'+numbers+selects+'</div></div>';
 }).join('');
}
function selectNode(i){
 if(busy||gizmoDrag)return;
 const before=current()?.nodes[i];
 enterPlanning();
 const node=current()?.nodes.find(n=>n===before||before&&n.kind===before.kind&&n.start===Math.max(game.time,before.start))||null;
 if(selectedNode!==node){clearEdit();lastGizmoChange=null;selectedNode=node;prepareIncoming()}
 hud.showPanel('plan');renderNodes();draw();
}
function gizmoState(){
 if(gizmoDrag)return gizmoDrag;
 const f=current(),n=selectedNode;
 if(!f||!n||!f.nodes.includes(n)||n.kind&&n.kind!=='burn')return null;
 if(liveEdit?.node===n)return {f,n,s:liveEdit.state,d:G.vesselSpecs(game,f)};
 if(!plan||n.start<plan.points[0].t||n.start>plan.end)return null;
 return {f,n,s:P.sample(plan,n.start),d:G.vesselSpecs(game,f)};
}
function track(points){return {points,end:points.at(-1)?.t}}
function prepareIncoming(){
 incomingWorker.cancel();incoming=null;
 const q=gizmoState();
 if(dirty||!q||!coast)return;
 const {f,n,s,d}=q,ordered=[...f.nodes].sort((a,b)=>a.start-b.start),i=ordered.indexOf(n);
 const previous=ordered[i-1],next=ordered[i+1],from=previous?previous.start+previous.duration:f.state.t;
 const to=Math.min(next?next.start-n.duration:Infinity,Math.max(n.start,f.state.t+duration()-(autoHorizon()?0:n.duration)));
 const entry={node:n,previous:!!previous,prefix:previous?trackSection(plan,f.state.t,from):[],
  track:track(trackSection(previous?plan:coast,from,previous?n.start:to)),anchor:s,to,ready:true};
 incoming=entry;
 if(!previous||to<=n.start||s.status!=='flight')return;
 // Earlier burns already determine the path up to this node. Only its unburned
 // continuation is missing. Prepare that once, independently of other forecasts.
 entry.ready=false;
 incomingWorker.run({kind:'coast',state:s,design:d,seconds:to-n.start}).then(({plan:tail})=>{
  if(incoming!==entry)return;
  entry.track=track(entry.track.points.concat(tail.points.slice(1)));entry.ready=true;
  if(!gizmoDrag)map.update({incoming:entry.track,hasPrevious:entry.previous});
 }).catch(()=>{/* The bounded on-grab calculation can also supply this continuation. */});
}
function beginGizmo(i,key,sign){
 if(busy||gizmoDrag||current()?.nodes[i]!==selectedNode||dirty&&liveEdit?.node!==selectedNode)return false;
 const q=gizmoState();if(!q)return false;
 const timing=key==='time',budget=A.capability(q.s,q.d,q.n);
 if(timing?incoming?.node!==q.n:budget.totalMax<=0)return false;
 let rail=incoming?.track;
 if(timing&&!incoming.ready){
  // Selection and grabbing can happen in the same frame. Freeze this gesture's
  // guide, even if the longer background continuation finishes during the drag.
  try{
   const tail=dragPreview({state:incoming.anchor,design:q.d,nodes:[],auto:false,seconds:incoming.to-incoming.anchor.t});
   rail=track(rail.points.concat(tail.points.slice(1)));
  }catch{/* The measured incoming prefix is still available. */}
 }
 if(timing&&!rail.points.length)return false;
 cancelPreview();playing=false;hud.setPlaying(false);
 gizmoDrag={...q,key,sign,rail,values:A.components(q.s,q.d,q.n),
  rate:Math.max(.05,Math.min(20,Math.max(budget.max,budget.totalMax*.12)/120)),
  baseline:{duration:q.n.duration,throttle:q.n.throttle},following:A.following(q.f.nodes,q.n),
  changed:false,pending:false,limited:false};
 $('apply').disabled=true;$('play').disabled=true;$('scrub').disabled=true;
 if(timing)map.update({incoming:rail,movingTime:true});
 return true;
}
function extendHorizon(required){
 if(autoHorizon()||required<=duration())return;
 const el=$('horizon'),wanted=required+600,option=[...el.options].find(o=>+o.value>=wanted);
 if(option){el.value=option.value;return}
 const seconds=Math.ceil(wanted/3600)*3600;addExtendedHorizon(seconds);el.value=String(seconds);
}
function retimeGizmo(t){
 const g=gizmoDrag;if(g?.key!=='time'||!Number.isFinite(t))return;
 const next=g.following[0],last=next?Math.min(g.rail.end,next.start-g.n.duration):g.rail.end;
 const start=P.clamp(t,g.rail.points[0].t,last);
 if(Math.abs(start-g.n.start)<1e-5)return;
 g.n.start=start;g.s=P.sample(g.rail,start);
 g.changed=true;g.pending=true;dirty=true;
}
function adjustGizmo(pixels){
 const g=gizmoDrag;if(!g||busy||!Number.isFinite(pixels)||Math.abs(pixels)<1e-6)return;
 const {node:next,values,limited}=A.adjust(g.s,g.d,g.n,g.values,g.key,g.sign*pixels*g.rate,g.baseline);
 g.values=values;
 const changed=['duration','throttle','pitch','yaw'].some(k=>Math.abs(next[k]-g.n[k])>1e-9)||next.frame!==g.n.frame;
 if(!changed){
  if(g.limited!==limited){g.limited=limited;renderGizmoInfo()}
  return;
 }
 Object.assign(g.n,next);g.limited=limited;g.changed=true;g.pending=true;dirty=true;
}
function updateNodeField(f,node,key,value){
 const input=$('nodes').querySelector('[data-i="'+f.nodes.indexOf(node)+'"][data-k="'+key+'"]');
 if(!input)return;
 input.value=typeof value==='number'?String(+value.toFixed(6)):value;
 if(key==='start')input.closest('.node').querySelector('[data-select] small').textContent='T+'+elapsedTime(value);
}
// At most one bounded prediction and map paint per animation frame, even when
// the browser delivers many moves. Telemetry and fleet forecasts stay off this path.
function flushGizmo(){
 const g=gizmoDrag;if(!g?.pending)return;
 g.pending=false;
 if(g.key==='time')updateNodeField(g.f,g.n,'start',g.n.start-g.f.state.t);
 else{
  const oldHorizon=duration();let required=g.n.start+g.n.duration-g.f.state.t;
  for(const [i,shift] of A.schedule(g.n,g.following).entries()){
   if(g.following[i].start-g.f.state.t<=oldHorizon)required=Math.max(required,shift.start+shift.node.duration-g.f.state.t);
   if(shift.node.start===shift.start)continue;
   shift.node.start=shift.start;updateNodeField(g.f,shift.node,'start',shift.start-g.f.state.t);
  }
  extendHorizon(required);
  for(const key of ['frame','throttle','pitch','yaw','duration'])updateNodeField(g.f,g.n,key,g.n[key]);
 }
 const nodes=[g.n,...g.following.map(x=>x.node)],seconds=Math.max(0,g.f.state.t+duration()-g.s.t);
 let path,status;
 try{
  path=dragPreview({state:g.s,design:g.d,nodes,seconds,auto:autoHorizon(),escapeSeconds:+$('escapeHorizon').value});
  status=g.limited?'Live estimate · active-stage fuel limit reached':path.limited?'Partial live estimate · release for full prediction':'Live estimate · release for full prediction';
 }catch{
  path={points:[g.s]};status='Release to calculate this trajectory with the full solver.';
 }
 const first=!liveEdit;
 liveEdit={node:g.n,state:g.s,path,prefix:incoming?.prefix||[]};
 message(status);
 if(first)draw();
 else{hud.planSummary(g.f.nodes,g.f.state.t);renderGizmoInfo();map.update({live:liveEdit,incoming:g.rail,stale:true})}
}
function endGizmo(){
 const g=gizmoDrag;if(!g)return;
 flushGizmo();gizmoDrag=null;
 if(g.changed){
  lastGizmoChange={node:g.n,delayed:g.key==='time'?0:A.schedule(g.n,g.following).filter(x=>x.delay>1e-5).length,limited:g.limited};
  storeHorizons();save();
 }
 if(dirty)calculate();else draw();
}
function renderGizmoInfo(){if(hud.panel()!=='plan')return;const q=gizmoState(),el=$('gizmoInfo');if(!q){el.innerHTML='<small>Select a burn node on the map or in the list to edit its vector.</small>';return}const {s,d,n,f}=q,v=A.components(s,d,n),cap=A.capability(s,d,n),used=Math.min(cap.available,cap.flow*n.duration*n.throttle),delayed=gizmoDrag?A.schedule(n,gizmoDrag.following).filter(x=>x.delay>1e-5).length:lastGizmoChange?.node===n?lastGizmoChange.delayed:0;el.innerHTML='<div class="gizmo-title">M'+(f.nodes.indexOf(n)+1)+' · ESTIMATED Δv '+fmt(A.magnitude(s,d,n),1)+' m/s</div>'+[['prograde','Prograde / retrograde'],['radial','Radial out / in'],['normal','Normal / anti-normal']].map(([k,l])=>'<div class="gizmo-row '+k+'"><span>'+l+'</span><b>'+(v[k]>=0?'+':'')+fmt(v[k],1)+' m/s</b></div>').join('')+'<small>Burn '+fmt(n.duration,1)+' s · '+fmt(n.throttle*100,1)+'% thrust · '+esc(n.ref)+' frame</small><small>Fuel '+fmt(used,1)+' / '+fmt(cap.available,1)+' kg · stage Δv limit '+fmt(cap.totalMax,1)+' m/s</small>'+(delayed?'<small class="orange">'+delayed+' later manoeuvre(s) delayed to avoid overlap.</small>':'')+((gizmoDrag?.limited||(!gizmoDrag&&lastGizmoChange?.node===n&&lastGizmoChange.limited))?'<small class="orange">Active-stage fuel limit reached. Review remaining fuel for later burns.</small>':'')+'<small>Drag the diamond along the incoming path to move the burn. Drag and hold a colored handle to change Δv. Shift gives fine control.</small>'}
function invalidate(){lastGizmoChange=null;cancelPreview();clearEdit();dirty=true;playing=false;hud.setPlaying(false);message('Editing plan — automatic prediction pending…');draw();save();previewTimer=setTimeout(()=>calculate(),350)}
function addNode(t){if(busy||gizmoDrag)return;enterPlanning();const f=current();if(!f)return;if(f.nodes.length>=200){message('Manoeuvre limit reached (200). Remove an unused node first.');return}let start=f.state.t+Math.max(0,Math.round(t===undefined?cursor:t-f.state.t));for(const n of [...f.nodes].sort((a,b)=>a.start-b.start)){if(n.start<=start+1e-6&&n.start+n.duration>start)start=n.start+n.duration}const next=f.nodes.filter(n=>n.start>start).sort((a,b)=>a.start-b.start)[0];const available=Math.min(autoHorizon()?Infinity:f.state.t+duration()-start,next?next.start-start:Infinity);if(available<1){message('No free time at this point; choose another position or extend the horizon.');return}selectedNode={kind:'burn',start,duration:Math.min(20,available),throttle:.5,pitch:90,yaw:0,ref:$('reference').value,frame:'prograde'};f.nodes.push(selectedNode);f.nodes.sort((a,b)=>a.start-b.start);hud.showPanel('plan');renderNodes();invalidate()}
$('nodes').onclick=e=>{if(busy||gizmoDrag)return;const {remove,select}=e.target.closest('button')?.dataset||{};if(select!==undefined){selectNode(+select);return}if(remove!==undefined){const f=current();if(f.nodes[+remove]===selectedNode)selectedNode=null;f.nodes.splice(+remove,1);renderNodes();invalidate()}};function editNode(e){if(busy||gizmoDrag)return;const {i,k}=e.target.dataset;if(k===undefined)return;const f=current(),n=f.nodes[+i];if(!n)return;selectedNode=n;for(const el of $('nodes').querySelectorAll('.node')){const active=el.contains(e.target);el.classList.toggle('selected-node',active);el.querySelector('[data-select]')?.setAttribute('aria-pressed',String(active))}if(e.target.type==='number'&&(!e.target.value||!Number.isFinite(+e.target.value))){cancelPreview();dirty=true;playing=false;hud.setPlaying(false);message('Enter a valid number to resume live prediction.');draw();return}const next={...n,[k]:e.target.type==='number'?+e.target.value:e.target.value};if(k==='start')next.start+=f.state.t;if(k==='kind'&&next.kind!=='burn'){next.throttle=0;next.duration=1}try{const nodes=f.nodes.map(x=>x===n?next:x);P.validate(nodes,f.state.t,Math.max(f.state.t,...nodes.map(x=>x.start+x.duration)))}catch(err){renderNodes();message(err.message);return}Object.assign(n,next);if(k==='kind'||k==='start'){f.nodes.sort((a,b)=>a.start-b.start);renderNodes()}invalidate()}
$('nodes').onchange=e=>{if(e.target.tagName==='SELECT'||e.target.type==='number'){if(e.target.type==='number'&&(!e.target.value||!Number.isFinite(+e.target.value))){renderNodes();message('Invalid number; previous manoeuvre retained.');return}editNode(e)}};
function setBusy(b){busy=b;document.querySelector('[data-add-burn]').disabled=b;for(const id of ['back','vessel','autoHorizon','escapeHorizon','horizon','predict','addNode','apply','menu','play','fleetPaths','switchFlightMode'])$(id).disabled=b;$('nodes').querySelectorAll('input,button,select').forEach(x=>x.disabled=b);$('apply').disabled=b||dirty||!cursor}
async function calculate(){
 const f=current();
 if(!planning||busy||gizmoDrag||!f||game.scene!=='flight')return;
 if([...$('nodes').querySelectorAll('input[type=number]')].some(x=>!x.value||!Number.isFinite(+x.value))){
  message('Enter valid numbers before predicting.');return;
 }
 cancelPreview();
 const revision=previewRevision,oldCursor=cursor;
 playing=false;hud.setPlaying(false);dirty=true;
 message(liveEdit?'Refining manoeuvre prediction…':'Live prediction / calculating…');draw();
 try{
  const vessels=O.previewFleet(game,f,$('fleetPaths').checked?12:0);
  const out=await work({kind:'predict',state:f.state,design:G.vesselSpecs(game,f),nodes:f.nodes,
   seconds:duration(),auto:autoHorizon(),escapeSeconds:+$('escapeHorizon').value,cachedSeconds:previewCache?.seconds,
   others:vessels.map(v=>({id:v.id,state:v.state,design:G.vesselSpecs(game,v),nodes:v.nodes}))});
  if(revision!==previewRevision||current()!==f||game.scene!=='flight')return;
  plan=out.plan;
  if(!out.reuse)previewCache={seconds:out.seconds,coast:out.coast,others:out.others||[]};
  coast=previewCache.coast;otherPlans=previewCache.others;
  const otherCount=game.fleet.filter(v=>v.id!==f.id&&O.flying(v)).length;
  $('fleetPreviewStatus').textContent=otherPlans.filter(q=>q.plan&&!q.plan.limited).length+' / '+otherCount+' other flight paths fully predicted (execution always includes the fleet).';
  dirty=false;liveEdit=null;prepareIncoming();
  const elapsed=Math.max(0,plan.end-f.state.t),last=plan.points.at(-1);
  cursor=Math.min(oldCursor,elapsed);$('scrub').max=Math.max(.001,elapsed);hud.markBurns(f.nodes,f.state.t,elapsed||1);
  if(plan.limited)message('Prediction reached integration budget. Shorten horizon.','Partial prediction · shorten the horizon',true);
  else if(last.status==='destroyed')message('WARNING / predicted '+(last.failure==='thermal'?'thermal failure near ':'collision at ')+last.body,undefined,true);
  else message('Live prediction ready / '+fmt(elapsed/3600,2)+' h · '+fmt(plan.steps)+' integration evaluations · '+fmt(plan.rejected||0)+' refinements','Prediction ready · '+elapsedTime(elapsed));
  draw();
 }catch(e){if(revision===previewRevision){dirty=true;message(e.message,undefined,true);draw()}}
}
function coord(s){return fmt(Math.abs(s.lat),2)+'°'+(s.lat<0?'S':'N')+' / '+fmt(Math.abs(s.lon),2)+'°'+(s.lon<0?'W':'E')}
function atlasMap(body,sites){const env=S.environment(body),x=lon=>180+lon,y=lat=>90-lat,markers=sites.map((s,i)=>'<g><circle cx="'+x(s.lon)+'" cy="'+y(s.lat)+'" r="4" fill="'+(I.get(game,s.id)?'#a6e58a':'#62e5db')+'" stroke="#15212b"/><text x="'+Math.max(9,Math.min(349,x(s.lon)))+'" y="'+Math.max(12,Math.min(175,y(s.lat)-7))+'" text-anchor="middle" font-size="10" fill="#fff">'+(i+1)+'</text></g>').join(''),vessels=game.fleet.filter(f=>!f.recovered&&f.state.status==='landed'&&f.state.body===body).map(f=>{const p=P.coordinates(body,f.state.p,f.state.t);return '<rect x="'+(x(p.lon)-2)+'" y="'+(y(p.lat)-2)+'" width="4" height="4" fill="#ffb75e"><title>'+esc(f.name)+'</title></rect>'}).join('');return '<svg class="atlas-map" viewBox="0 0 360 180" role="img" aria-label="Schematic latitude longitude map"><rect width="360" height="180" fill="'+env.ground+'"/>'+Array.from({length:11},(_,i)=>'<path d="M'+(30+i*30)+' 0 V180" stroke="#d8e5eb" opacity=".22"/>').join('')+Array.from({length:5},(_,i)=>'<path d="M0 '+(30+i*30)+' H360" stroke="#d8e5eb" opacity=".22"/>').join('')+'<path d="M0 90 H360 M180 0 V180" stroke="#fff" opacity=".5" stroke-dasharray="3 3"/>'+markers+vessels+'</svg><small>Schematic coordinates, not a terrain map. Cyan = reference sites; green = established depots; amber = landed vessels.</small>'}
function surfaceCard(f){const loc=S.location(P,f.state);if(!loc)return '';return '<div class="surface-summary">'+metric('Location',coord(loc))+(loc.near?metric('Nearest site',loc.near.site.name+' · '+fmt(loc.near.distance/1000,1)+' km'):'')+metric('Environment',S.environment(loc.body).kind)+'</div>'}
function renderLandingTarget(f,s){const site=S.byId[f.landingTarget],el=$('landingInfo');if(!site){el.textContent='Select a geographic landing target. It does not change your manoeuvres.';return}const here=P.coordinates(site.body,s.p,s.t),end=!dirty&&plan?.points.at(-1),hit=end&&end.body===site.body&&end.failure!=='thermal'&&['landed','destroyed'].includes(end.status);el.innerHTML=metric('Target',site.name)+(I.get(game,site.id)?metric('Infrastructure','Supply depot · 25 km service radius'):'')+metric('Coordinates',coord(site))+metric('Subpoint separation',fmt(P.surfaceDistance(site.body,here,site)/1000,1)+' km')+(hit?metric('Predicted miss distance',fmt(P.surfaceDistance(site.body,P.coordinates(site.body,end.p,end.t),site)/1000,1)+' km')+metric('Predicted outcome',end.status):'<small>No predicted surface contact at this body.</small>')}
$('landingTarget').onchange=()=>{const f=current();if(!f)return;if(busy||gizmoDrag){$('landingTarget').value=f.landingTarget||'';return}clock.stop();current().landingTarget=$('landingTarget').value||null;save();syncTransport();draw()};
function relayRoute(f,s){const relays=game.fleet.filter(v=>v.id!==f.id&&v.relay&&!v.recovered).map(v=>{let state=v.state;const prediction=clock.packet?.tracks.get(v.id)??otherPlans.find(q=>q.id===v.id)?.plan;if(prediction&&s.t<=prediction.end)state=P.sample(prediction,s.t);return {id:v.id,name:v.name,state,range:G.specs(v.design).range,relay:true}});return N.route(s,G.specs(f.design),relays,s.t,G.groundRangeMultiplier(game))}
function renderEntrySummary(){const el=$('entrySummary'),end=plan&&!dirty?plan.points.at(-1):null;if(!end){el.textContent=planning?'Waiting for current prediction.':'Open Plan flight for the entry forecast.';return}const fraction=(end.heatDose||0)/P.heatLimit;el.innerHTML=metric('Peak heating',fmt((end.peakHeat||0)/1000,1)+' kW/m²')+metric('Peak dynamic pressure',fmt((end.peakQ||0)/1000,1)+' kPa')+metric('Final heat budget',fmt(fraction*100,1)+'%')+(end.status==='destroyed'?'<p class="danger">'+(end.failure==='thermal'?'Predicted thermal loss':'Predicted destructive impact')+'</p>':fraction>.8?'<p class="orange">Heat protection nearly exhausted.</p>':'');}
const lastContents=new WeakMap();
function updateMarkup(id,html){
 const el=$(id);
 if(lastContents.get(el)!==html){el.innerHTML=html;lastContents.set(el,html)}
}
function renderReferenceBodies(fields,selected=$('reference').value){
 const reference=$('reference');
 const names=[...fields].sort((a,b)=>a.distance-b.distance).map(body=>body.name);
 updateMarkup('reference',options(names));
 if(reference.value!==selected)reference.value=selected;
}
function renderSystems(f,d,s,air,near,o,route,burning){
 const power=P.power(s,d);
 updateMarkup('orbitMetrics',metric('Altitude',fmt(o.altitude/1000,1)+' km')+
  metric('Relative speed',fmt(o.speed,1)+' m/s')+metric('Apoapsis',fmt(o.apoapsis/1000,1)+' km')+metric('Periapsis',fmt(o.periapsis/1000,1)+' km'));
 updateMarkup('craftMetrics',metric('Vessel',f.name)+metric('Status',s.status)+metric('Nearest body',near.name)+
  metric('Cargo / samples',fmt(G.activeMass(game,f))+' kg')+metric('Contracts',G.assigned(game,f).length)+
  (s.impactSpeed!=null?metric('Impact speed',fmt(s.impactSpeed,1)+' m/s'):''));
 const indicators=[['Engine',burning?'Firing':'Idle',burning],['Gear',s.gear?'Extended':'Stowed',s.gear],
  ['Parachute',s.chute?'Deployed':s.chuteWarning?'Unsafe':'Stowed',s.chute||s.chuteWarning]];
 updateMarkup('deploymentState',indicators.map(([label,value,on])=>'<div class="'+(on?'lit':'')+'"><span>'+label+'</span><b>'+value+'</b></div>').join(''));
 updateMarkup('resourceMetrics',metric('Stage',((s.stage||0)+1)+' / '+(d.stages?.length||1))+metric('Active tank',fmt(s.fuel)+' kg')+
  metric('Total propellant',fmt(P.totalFuel(s,d))+' kg')+metric('Battery',fmt(s.energy,1)+' kWh')+metric('Solar',power.eclipse?'Eclipse':fmt(power.net,2)+' kW net'));
 updateMarkup('commsMetrics',metric('Signal',route?(route.length>1?'Relay / '+(route.length-1)+' hop(s)':'Direct Earth'):'Offline')+
  (route?metric('Network path',route.map(x=>x.name).join(' → ')):''));
 updateMarkup('entryMetrics',metric('Atmosphere',air.name||'Vacuum')+metric('Air-relative speed',fmt(air.speed,1)+' m/s')+
  metric('Dynamic pressure',fmt(air.pressure/1000,2)+' kPa')+metric('Drag',fmt(air.dragG,2)+' g')+
  metric('Heating',fmt(air.heatFlux/1000,1)+' kW/m²')+metric('Heat load',fmt(air.heatDose/1e6,1)+' / '+fmt(air.heatLimit/1e6)+' MJ/m²'));
 updateMarkup('heatState','<meter aria-label="Heat budget used" min="0" max="1" value="'+P.clamp(air.heatDose/air.heatLimit,0,1)+'"></meter>'+
  (s.failure==='thermal'?'<p class="danger">Thermal failure</p>':''));
}
// The visibility budget applies only to lines. Every live marker uses the
// worker track for its vessel, including when headings overlap or paths are off.
function liveFleetPaths(packet,f){
 if(!packet||!$('fleetPaths').checked)return [];
 packet.visiblePaths??=O.previewFleet(game,f).map(v=>({id:v.id,plan:packet.tracks.get(v.id)}));
 return packet.visiblePaths;
}
function draw(){
 const f=current();if(!f||game.scene!=='flight')return;
 const packet=clock.packet,activeTrack=packet?.tracks.get(f.id),d=G.vesselSpecs(game,f);
 const s=activeTrack?P.sample(activeTrack,clock.time):planning&&plan&&!dirty?P.sample(plan,f.state.t+cursor):f.state;
 const chart=planning?plan:livePath?.plan.end>=s.t?livePath.plan:activeTrack;
 const baseline=planning?coast:chart===livePath?.plan?livePath?.coast:null;
 const tracks=planning?otherPlans:liveFleetPaths(packet,f);
 const fields=P.fields(s.p,s.t);
 renderReferenceBodies(fields);
 const air=P.aero(s,P.stageSpec(d,s)),near=fields.reduce((a,b)=>a.altitude<b.altitude?a:b),o=P.orbit(s,near.name),route=relayRoute(f,s);
 const burning=s.status==='flight'&&s.fuel>0&&f.nodes.some(n=>(!n.kind||n.kind==='burn')&&n.throttle>0&&s.t>=n.start&&s.t<n.start+n.duration);
 hud.update({state:s,vessel:f,design:d,orbit:o,body:near.name,route,burning,cursor,limitedRate:clock.running&&clock.playbackRate<liveRate*.98?clock.playbackRate:null,atmosphere:air.name});
 if(hud.panel()==='systems'){

  renderSystems(f,d,s,air,near,o,route,burning);
  updateMarkup('forces',[...fields].sort((a,b)=>P.len(b.a)-P.len(a.a)).slice(0,5).map(b=>metric(b.name,P.len(b.a).toExponential(2)+' m/s²')).join(''));renderEntrySummary();
 }
 if(!planning&&hud.panel()==='layers'){
  const airborne=game.fleet.filter(O.flying).length;
  $('fleetPreviewStatus').textContent=airborne+' airborne in the simulation · '+tracks.length+' other paths displayed.';
 }
 if(hud.panel()==='mission'){
  const objectives=G.assigned(game,f).map(c=>'<div class="objective">'+esc(c.title)+'<br>'+esc(c.phase||'In progress')+
   (c.deadline?'<br>'+fmt(Math.max(0,c.accepted+c.deadline-s.t)/60,1)+' min left':'')+'</div>');
  updateMarkup('missionObjectives',objectives.join('')||'<small>No active contracts.</small>');
  const approaches=plan&&!dirty?(plan.encounters||[]).map(e=>'<button data-encounter="'+(e.t-f.state.t).toFixed(3)+'">'+esc(e.name)+' · '+fmt(e.altitude/1000)+' km<br>+ '+fmt((e.t-f.state.t)/60,1)+' min · '+fmt(e.speed/1000,2)+' km/s'+(e.vinf!=null?'<br>v∞ '+fmt(e.vinf/1000,2)+' km/s'+(e.turn!==null&&e.altitude>0?' · ideal turn '+fmt(e.turn,1)+'°':''):'')+'</button>').join(''):'';
  updateMarkup('encounters',approaches||'<small>'+(!planning?'Open Plan flight to inspect closest approaches.':dirty?'Waiting for prediction.':'No closest approaches in this window.')+'</small>');
  renderLandingTarget(f,s);
 }
 renderGizmoInfo();
 map.draw({
  landingTarget:S.byId[f.landingTarget]||null,live:liveEdit,incoming:gizmoDrag?.rail||incoming?.track,
  hasPrevious:incoming?.previous,movingTime:gizmoDrag?.key==='time',selected:f.nodes.indexOf(selectedNode),
  design:d,route,fields,stale:planning&&dirty,state:s,ref:$('reference').value,startTime:chart?.points[0].t??f.state.t,
  bodyHorizon:+$('bodyHorizon').value||(planning?duration():livePath?.seconds||duration()),
  showOrbits:$('showOrbits').checked,showDistant:$('showDistant').checked,showFuture:$('showFuture').checked,
  plan:chart,coast:baseline,nodes:f.nodes,fleet:game.fleet,otherPlans:tracks,fleetTracks:packet?.tracks,liveFlight:!planning,active:f.id
 });
 shipView?.update(burning,near.altitude<110000,s.stage||0,near.name,near.altitude);
 if(planning){
  const locked=busy||dirty||!!gizmoDrag;
  $('scrub').value=cursor;$('scrub').disabled=locked;$('play').disabled=locked;$('apply').disabled=locked||!cursor;
 }
}
async function advanceFleet(seconds){
 const q=O.request(game,seconds),target=game.time+seconds,result=q.fleet.length?await work(q):{results:[]},outcomes=O.assess(game,result,target),losses=outcomes.filter(x=>x.status==='destroyed');
 if(losses.length&&!confirm('Fleet forecast predicts loss of '+losses.map(x=>x.name).join(', ')+'. Advance anyway?'))throw Error('Fleet advance cancelled; no state changed.');
 game=O.commit(game,result,target).game;previewCache=null;
 if(game.scene==='flight'&&outcomes.some(o=>o.status!=='flight'))renderVesselOptions();
}
// Visual-only time lapse: the fleet transaction is committed and saved once.
function animateBaseTime(start,end){
 if(matchMedia('(prefers-reduced-motion: reduce)').matches||document.hidden||end<=start)return Promise.resolve();
 const duration=2200+1800*Math.sqrt(Math.min(1,(end-start)/86400));
 const clock=$('surfaceTime')?.closest('.card')?.querySelector('.metric b');
 const status=$('surfaceStatus');
 return new Promise(resolve=>{
  const began=performance.now();
  let frame=0;
  const finish=()=>{cancelAnimationFrame(frame);document.removeEventListener('visibilitychange',visibility);resolve()};
  const visibility=()=>{if(document.hidden)finish()};
  document.addEventListener('visibilitychange',visibility);
  function tick(now){
   const p=Math.min(1,Math.max(0,(now-began)/duration));
   // Smooth acceleration and deceleration, with a continuous solar clock.
   const eased=p*p*(3-2*p),time=start+(end-start)*eased;
   try{
    updateSpaceCenter($('baseMap'),{...game,time},panel);
    if(clock)clock.textContent=new Date(time*1000).toISOString().slice(0,16).replace('T',' ')+' UTC';
    if(status)status.textContent='Time lapse · '+Math.round(eased*100)+'%';
   }catch(error){console.warn('Base time lapse unavailable',error);finish();return}
   if(p>=1)finish();else frame=requestAnimationFrame(tick);
  }
  frame=requestAnimationFrame(tick);
 });
}
async function advanceSurface(){if(busy)return;const seconds=surfaceTime;busy=true;const controls=document.querySelectorAll('#base button,#base select,#menu');controls.forEach(b=>b.disabled=true);$('surfaceStatus').textContent='Advancing fleet…';let msg;try{const start=game.time;await advanceFleet(seconds);const saved=save();await animateBaseTime(start,game.time);msg=saved?'Fleet time advanced.':'Fleet advanced in memory; save failed. Export a backup.'}catch(e){msg=e.message}finally{busy=false;controls.forEach(b=>b.disabled=false);renderBase();$('surfaceStatus').textContent=msg}}
async function execute(){if(!planning||busy||dirty||gizmoDrag||!plan||!cursor)return;let f=current();const seconds=cursor;cancelPreview();clearEdit();playing=false;hud.setPlaying(false);setBusy(true);message('Executing flight and synchronizing fleet…');try{await advanceFleet(seconds);f=current();selectedNode=null;previewCache=null;top();save();plan=coast=null;otherPlans=[];dirty=true;cursor=0;setBusy(false);if(f.state.status!=='flight'){const loc=S.location(P,f.state),site=S.byId[f.landingTarget],miss=loc&&site&&site.body===loc.body&&f.state.failure!=='thermal'?' / target error '+fmt(P.surfaceDistance(site.body,loc,site)/1000,1)+' km':'';alert(f.state.status.toUpperCase()+' / '+f.state.body+' / '+(f.state.failure==='thermal'?'Thermal failure':fmt(f.state.impactSpeed,1)+' m/s')+(loc?' / '+coord(loc):'')+miss);enterBase()}else{renderNodes();draw();calculate()}}catch(e){message(e.message);setBusy(false)}}
async function toggleView(force){
 if(!$('shipView').classList.contains('hidden')&&!force){disposeView();return}
 const surface=P.nearest(current().state.p,current().state.t).altitude<110000;
 hud.setCamera(true,surface);show('shipView',true);
 const token=++viewToken,host=document.createElement('div');
 host.className='camera-image';host.textContent='Connecting camera…';$('shipView').replaceChildren(host);
 try{
  const m=await import('./ship-view.mjs');if(token!==viewToken)return;
  const view=await m.createShipView(host,current().design);
  if(token!==viewToken)view.dispose();else{shipView=view;draw()}
 }catch{
  if(token===viewToken)host.textContent='3D camera unavailable';
 }
}
$('closeCamera').onclick=()=>toggleView();
$('centerVessel').onclick=e=>map.centerVessel(e.detail>=2);
$('zoomIn').onclick=()=>map.zoom(1/1.35);
$('zoomOut').onclick=()=>map.zoom(1.35);
document.querySelector('[data-add-burn]').onclick=()=>addNode();
$('encounters').onclick=e=>{const b=e.target.closest('[data-encounter]');if(b&&plan&&!dirty&&!busy){cursor=P.clamp(+b.dataset.encounter,0,plan.end-current().state.t);draw()}};$('back').onclick=enterBase;$('vessel').onchange=()=>{map.cancelGesture();clock.stop();game.active=$('vessel').value;enterFlight(true)};$('reference').onchange=()=>{map.reset($('reference').value);draw()};$('resetZoom').onclick=()=>{map.reset($('reference').value);draw()};$('solarOverview').onclick=()=>{$('reference').value='Sun';map.overview();draw()};for(const id of ['bodyHorizon','showOrbits','showFuture','showDistant'])$(id).onchange=draw;$('mapTilt').oninput=()=>map.tilt(+$('mapTilt').value);$('topView').onclick=()=>{$('mapTilt').value=0;map.top()};$('focusShip').onclick=()=>toggleView();$('addNode').onclick=()=>addNode();$('predict').onclick=calculate;for(const id of ['autoHorizon','escapeHorizon','horizon'])$(id).onchange=()=>{map.cancelGesture();enterPlanning();showHorizonMode();storeHorizons();invalidate()};$('fleetPaths').onchange=()=>{previewCache=null;if(planning&&!busy)calculate();else draw()};$('apply').onclick=execute;$('scrub').oninput=()=>{if(planning&&plan&&!dirty&&!gizmoDrag){cursor=+$('scrub').value;draw()}};$('play').onclick=()=>{if(planning&&plan&&!dirty&&!gizmoDrag){playing=!playing;hud.setPlaying(playing);lastFrame=performance.now()}};
$('switchFlightMode').onclick=()=>planning?returnToLive():enterPlanning();
$('livePlay').onclick=()=>{
 if(planning||busy)return;
 clock.stop();game.settings.livePaused=game.settings.livePaused!==true;syncTransport();save();draw();
 if(game.settings.livePaused&&(!livePath||livePath.plan.end<=game.time)){
  cancelPreview();clearLivePath();refreshLivePath(performance.now());
 }
};
$('liveTransport').onclick=e=>{
 const button=e.target.closest('[data-rate]');if(!button||planning||busy||+button.dataset.rate===liveRate)return;
 clock.stop();liveRate=+button.dataset.rate;syncTransport();draw();
};
let lastPreviewDraw=0;
function animate(t){
 map.tick(t);flushGizmo();
 if(clock.running&&!document.hidden&&t-lastPreviewDraw>=1000/30){
  if(advanceLive(t))draw();
  refreshLivePath(t);lastPreviewDraw=t;
 }else if(playing&&plan&&!busy){
  const dt=Math.min(.1,(t-lastFrame)/1000),end=plan.end-current().state.t;
  cursor=Math.min(end,cursor+dt*+$('warp').value);
  if(t-lastPreviewDraw>=33||cursor>=end){draw();lastPreviewDraw=t}
  if(cursor>=end){playing=false;hud.setPlaying(false)}
 }
 lastFrame=t;requestAnimationFrame(animate);
}
requestAnimationFrame(animate);
function advanceLive(now){
 const previous=game.time,advanced=clock.tick(now);
 // Save an already integrated fleet at a window boundary. Manual saves,
 // pauses and page exits also include the displayed fraction of a window.
 if(clock.running&&game.time!==previous&&now-lastLiveSave>=10000){
  lastLiveSave=now;
  if(!save())clock.finish($('save').title);
 }
 return advanced;
}
// Background tabs normally lose animation frames. Advance their verified
// intervals on a timer, with no canvas work and no accumulated offline debt.
function scheduleBackgroundTick(){
 clearTimeout(backgroundTimer);backgroundTimer=null;
 if(!document.hidden||!clock.running||pageSuspended)return;
 backgroundTimer=setTimeout(()=>{
  if(!document.hidden||!clock.running||pageSuspended)return;
  advanceLive(performance.now());scheduleBackgroundTick();
 },500);
}
function suspendFlight(){
 pageSuspended=true;clearTimeout(backgroundTimer);
 if(game.scene!=='flight')return;
 if(clock.running){clock.stop();save()}
 playing=false;hud.setPlaying(false);
}
function wakeFlight(){
 pageSuspended=false;
 if(game.scene==='flight'){syncTransport();refreshLivePath(performance.now())}
}
document.addEventListener('visibilitychange',()=>{
 if(game.scene!=='flight')return;
 if(document.hidden){
  if(clock.running)save(clock.snapshot());
  playing=false;hud.setPlaying(false);
 }else{refreshLivePath(performance.now());draw()}
 scheduleBackgroundTick();
});
document.addEventListener('freeze',suspendFlight);
document.addEventListener('resume',wakeFlight);
window.addEventListener('pagehide',suspendFlight);
window.addEventListener('pageshow',wakeFlight);
// Archive changes are explicit; switching never overwrites a different expedition.
function archiveStatus(text){$('menuStatus').textContent=text}
function renderArchive(){const el=$('slotList');el.replaceChildren();for(const s of vault.list()){const row=document.createElement('div');row.className='archive-slot'+(s.id===vault.active()?' active':'');const title=document.createElement('strong');title.textContent=s.name+(s.id===vault.active()?' · ACTIVE':'');const details=document.createElement('small');details.textContent=s.mode+' · '+s.fleet+' vessels · '+s.progress+' contracts · '+new Date(s.updated).toLocaleString();row.append(title,details);const buttons=document.createElement('div');buttons.className='archive-actions';for(const [label,fn,disabled] of [['Load',()=>{if(!save())throw Error('Current save failed. Export it before switching.');activate(vault.switchTo(s.id))},s.id===vault.active()],['Rename',()=>{const n=prompt('Expedition name',s.name);if(n!==null)vault.rename(s.id,n)},false],['Export',()=>download(vault.get(s.id),s.name),false],['Restore copy',()=>{if(!save())throw Error('Current save failed');activate(vault.restore(s.id))},!s.checkpoint],['Delete',()=>{if(confirm('Delete local expedition '+s.name+'?'))vault.remove(s.id)},s.id===vault.active()]]){const b=document.createElement('button');b.textContent=label;b.disabled=disabled;b.onclick=()=>archiveAction(fn);buttons.append(b)}row.append(buttons);el.append(row)}$('slotName').textContent=vault.list().find(s=>s.id===vault.active())?.name||'Unsaved session';if(vault.issue())archiveStatus(vault.issue())}
function archiveAction(fn){if(cloudBusy){archiveStatus('Finish the cloud operation first.');return}try{fn();renderArchive()}catch(e){archiveStatus(e.message)}}
function activate(g){clock.stop();infra.site='earth-equator';infra.vessel='';infra.status='';ops.preview=null;ops.status='';cancelPreview();game=g;draft={...game.designs[0]};designIndex=0;panel='overview';$('menuDialog').close();if(game.scene==='flight'&&current()?.state.status==='flight')enterFlight();else enterBase()}
function download(g,label){const url=URL.createObjectURL(new Blob([JSON.stringify(g,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='solar-explorers-'+String(label||'save').replace(/[^a-z0-9_-]+/gi,'-').slice(0,60)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
$('save').onclick=()=>{if(save(clock.running?clock.snapshot():game)){$('save').textContent='Saved';setTimeout(()=>{if(!$('save').classList.contains('danger'))$('save').textContent='Save'},1000)}};
function openMenu({persist=true,connectCloud=true}={}){if(busy||$('menuDialog').open)return;clock.stop();map.cancelGesture();gizmoDrag=null;playing=false;hud.setPlaying(false);if(persist)save();renderArchive();$('menuDialog').showModal();$('menuDialog').scrollTop=0;$('resume').focus({preventScroll:true});if(connectCloud)cloudAction(setupCloud)}
$('menu').onclick=()=>openMenu();
$('menuDialog').addEventListener('close',()=>{if(game.scene==='flight'){syncTransport();refreshLivePath(performance.now())}if(document.activeElement===document.body)$('menu').focus({preventScroll:true})});
$('menuDialog').querySelector('.cloud-section').addEventListener('toggle',e=>{if(e.currentTarget.open&&$('menuDialog').open)cloudAction(setupCloud)});
$('resume').onclick=()=>{if(!cloudBusy){$('menuDialog').close();if(game.scene==='base')selectPanel('overview')}};$('menuDialog').addEventListener('cancel',e=>{if(cloudBusy)e.preventDefault()});
function newGame(mode){archiveAction(()=>{if(!save())throw Error('Current save failed. Export it first.');const n=prompt('Name your new expedition',mode==='career'?'New career':'Creative sandbox');if(n!==null)activate(vault.add(G.fresh(mode),n))})}
$('career').onclick=()=>newGame('career');$('creative').onclick=()=>newGame('creative');
$('checkpoint').onclick=()=>archiveAction(()=>{if(vault.list().find(s=>s.id===vault.active())?.checkpoint&&!confirm('Replace the existing checkpoint for this expedition?'))return;vault.checkpoint(game);archiveStatus('Checkpoint saved. Restore it as a separate expedition at any time.')});
$('duplicate').onclick=()=>archiveAction(()=>{if(!save())throw Error('Current save failed');activate(vault.add(game,($('slotName').textContent)+' · copy'))});
$('export').onclick=()=>download(game,$('slotName').textContent);$('rawBackup').onclick=()=>{try{const raw=vault.rawBackup();if(raw===null)throw Error('No stored archive found.');const url=URL.createObjectURL(new Blob([raw],{type:'application/json'})),link=document.createElement('a');link.href=url;link.download='solar-explorers-full-archive.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}catch(e){archiveStatus(e.message)}};
$('import').onchange=async()=>{try{const f=$('import').files[0];if(!f||f.size>8000000)throw Error('Choose a local JSON backup below 8 MB.');const x=JSON.parse(await f.text());const full=vault.isArchive(x);if(!full&&!G.valid(x))throw Error('Invalid expedition or full archive schema.');if(cloudBusy||!$('menuDialog').open)throw Error('Finish the current operation before importing.');if(full){if(vault.issue()){if(!confirm('Have you exported the raw backup? Replace the blocked archive with this validated full archive?'))return}else{if(!save())throw Error('Current save failed. Export it first.');if(!confirm('Import all '+x.slots.length+' expedition slots and their checkpoints as independent copies? Existing slots will be retained.'))return}activate(vault.importArchive(x));return}if(vault.issue()){if(!confirm('Local archive is unavailable. Have you exported the raw backup? Replace the blocked archive with this expedition?'))return;activate(vault.recover(G.migrate(x),f.name.replace(/\.json$/i,'')))}else{if(!save())throw Error('Current save failed. Export it first.');activate(vault.add(G.migrate(x),f.name.replace(/\.json$/i,'')))}}catch(e){archiveStatus(e.message)}finally{$('import').value=''}};
window.addEventListener('storage',e=>{if(e.key===null||e.key==='solar-explorers.archive.v1'){if(clock.running){clock.stop();game.settings.livePaused=true;syncTransport();draw()}archiveStatus('Archive changed in another tab. Export current game and reload before saving.');$('save').classList.add('danger');$('save').textContent='Reload required'}});

// Cloud transfers are opt-in. A remote download always creates a new local slot.
let cloud=null,cloudBusy=false,cloudRows=[],cloudUser=null;
function cloudStatus(t){$('cloudStatus').textContent=t}
function cloudControls(){const enabled=!!cloudUser&&!cloudBusy;for(const id of ['cloudUpload','cloudRefresh','cloudClear','cloudLogout'])$(id).disabled=!enabled;for(const id of ['cloudGoogle','cloudGithub'])$(id).disabled=!configured()||!!cloudUser||cloudBusy;$('cloudAccount').textContent=cloudUser?'Signed in · '+(cloudUser.email||'account'):'Not signed in'}
async function cloudAction(fn){if(cloudBusy||busy)return;cloudBusy=true;cloudControls();renderCloudRows();try{await fn()}catch(e){cloudStatus(e.message)}finally{cloudBusy=false;cloudControls();renderCloudRows()}}
function renderCloudRows(){const host=$('cloudList');host.replaceChildren();if(!cloudUser)return;for(const row of cloudRows){const el=document.createElement('div');el.className='archive-slot';const title=document.createElement('strong');title.textContent=row.name;const details=document.createElement('small');details.textContent='Revision '+row.revision+' · '+new Date(row.updated_at).toLocaleString();el.append(title,details);const buttons=document.createElement('div');buttons.className='archive-actions';for(const [label,fn] of [['Download as copy',async()=>{if(!save())throw Error('Current local save failed. Export it first.');const active=vault.active(),account=cloudUser?.id,x=await cloud.api.download(row);if(vault.active()!==active||cloudUser?.id!==account||!$('menuDialog').open)throw Error('Session changed; download cancelled.');activate(vault.add(G.migrate(x.game),x.name+' · cloud'));renderArchive()}],['Replace with active',async()=>{if(!confirm('Replace cloud revision '+row.revision+' of '+row.name+' with the active expedition?'))return;await cloud.api.replace(row,game,$('slotName').textContent);await refreshCloud();cloudStatus('Cloud revision updated.')}],['Delete',async()=>{if(confirm('Delete cloud backup '+row.name+'?')){await cloud.api.remove(row);await refreshCloud();cloudStatus('Cloud backup deleted.')}}]]){const b=document.createElement('button');b.textContent=label;b.disabled=cloudBusy;b.onclick=()=>cloudAction(fn);buttons.append(b)}el.append(buttons);host.append(el)}}
async function refreshCloud(){cloudRows=await cloud.api.list();renderCloudRows()}
async function setupCloud(){if(!configured()){cloudStatus('Cloud service not configured. Local play and JSON exports are available.');cloudControls();return}if(!cloud){cloud=await connect(G);cloud.client.auth.onAuthStateChange((_event,session)=>{const next=session?.user||null;if(next?.id!==cloudUser?.id){cloudRows=[];cloudUser=next;cloudControls();renderCloudRows()}else cloudUser=next});const {data,error}=await cloud.client.auth.getSession();if(error)throw Error(error.message);cloudUser=data.session?.user||null}cloudControls();if(cloudUser){await refreshCloud();cloudStatus('Private cloud backups ready. Transfers are manual.')}else cloudStatus('Sign in to enable cloud backups. No game data is uploaded until you choose Upload.')}
async function login(provider){await setupCloud();if(!cloud)throw Error('Cloud service not configured.');if(!save())throw Error('Local save failed; export before signing in.');const redirectTo=location.origin+location.pathname;const {error}=await cloud.client.auth.signInWithOAuth({provider,options:{redirectTo}});if(error)throw Error(error.message)}
$('cloudGoogle').onclick=()=>cloudAction(()=>login('google'));$('cloudGithub').onclick=()=>cloudAction(()=>login('github'));
$('cloudRefresh').onclick=()=>cloudAction(async()=>{await refreshCloud();cloudStatus('Cloud list refreshed.')});
$('cloudUpload').onclick=()=>cloudAction(async()=>{if(!confirm('Upload a private copy of the active expedition to your cloud account?'))return;await cloud.api.create(game,$('slotName').textContent);await refreshCloud();cloudStatus('Private cloud backup created.')});
$('cloudLogout').onclick=()=>cloudAction(async()=>{const {error}=await cloud.client.auth.signOut({scope:'local'});if(error)throw Error(error.message);cloudUser=null;cloudRows=[];cloudStatus('Signed out. Local expeditions were not removed.')});
$('cloudClear').onclick=()=>cloudAction(async()=>{if(!confirm('Permanently delete ALL cloud backups for this account? Local saves will remain.'))return;await cloud.api.clear();await refreshCloud();cloudStatus('All cloud backups deleted. This does not delete your sign-in account.')});
cloudControls();
if(game.scene==='flight'&&current()?.state.status==='flight')enterFlight();else enterBase();
let firstMenu=true;try{firstMenu=sessionStorage.getItem('solar-explorers.command-seen')!=='1';sessionStorage.setItem('solar-explorers.command-seen','1')}catch{/* storage unavailable */}
if(configured()&&new URLSearchParams(location.search).has('code')){$('menuDialog').querySelector('.cloud-section').open=true;openMenu({persist:false})}else if(firstMenu)openMenu({persist:false,connectCloud:false});
