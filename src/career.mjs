import {P} from './physics.mjs';
export function career(P,specs){
 const factions={
 'ORBITAL UNION':{contact:'Mara Voss',role:'Flight director',line:'Make the routine reliable. Then we can go further.'},
 'HELIO RESEARCH':{contact:'Dr. Imani Okafor',role:'Science coordinator',line:'Every measurement is a step into the unknown.'},
 'UB3R_SP4CE':{contact:'DEX-9',role:'Dispatch AI',line:'Thirty minutes or your next orbit is free. Terms apply.'},
 'AURORA TOURS':{contact:'Lena Park',role:'Expedition host',line:'Our passengers want a window seat to the universe.'},
 'SELENE LABS':{contact:'Dr. Niko Serrano',role:'Planetary geologist',line:'Bring back something nobody has touched before.'},
 'DEEP SIGNAL':{contact:'Aya Chen',role:'Network architect',line:'No explorer should have to fly alone.'},
 'FRONTIER WORKS':{contact:'Ravi Calder',role:'Infrastructure lead',line:'A foothold today, a city tomorrow.'}
 };
 const missions=[
 {sponsor:'ORBITAL UNION',title:'First light',type:'orbit',body:'Earth',target:200000,reward:36000,science:10,rank:0,description:'Establish a stable Earth orbit above the target altitude.'},
 {sponsor:'HELIO RESEARCH',title:'Atmospheric frontier',type:'altitude',body:'Earth',target:100000,reward:18000,science:5,rank:0,description:'Reach the target altitude above Earth.'},
 {sponsor:'UB3R_SP4CE',title:'Pizza in the sky',type:'delivery',body:'Earth',target:150000,reward:22000,science:6,rank:0,deadline:5400,payload:'pizza',mass:20,description:'Load a hot pizza at a base, then deliver it into a safe Earth orbit before it expires.'},
 {sponsor:'AURORA TOURS',title:'Window seat',type:'tour',body:'Earth',target:250000,reward:34000,science:12,rank:0,required:1800,payload:'passengers',mass:160,description:'Board tourists at a base, spend the required time in a safe Earth orbit, then return safely to Earth.'},
 {sponsor:'DEEP SIGNAL',title:'Network starter',type:'satellite',body:'Earth',target:500000,reward:54000,science:18,rank:1,description:'Park an antenna-equipped spacecraft in the target altitude band, then commission it as a relay.'},
 {sponsor:'HELIO RESEARCH',title:'Solar observatory',type:'research',body:'Earth',target:500000,reward:45000,science:25,rank:1,required:1200,description:'Operate a powered laboratory with a direct Earth signal in stable Earth orbit.'},
 {sponsor:'SELENE LABS',title:'Lunar reconnaissance',type:'moon',body:'Moon',target:1000000,reward:90000,science:35,rank:2,description:'Fly within the specified altitude of the Moon.'},
 {sponsor:'SELENE LABS',title:'The first handful',type:'sample',body:'Moon',target:0,reward:145000,science:55,rank:2,description:'Land on the Moon, collect a sample with a laboratory, then land safely on Earth with it.'},
 {sponsor:'FRONTIER WORKS',title:'Long night laboratory',type:'surfaceResearch',body:'Moon',target:0,reward:105000,science:45,rank:2,required:3600,description:'Land a laboratory on the Moon, activate surface research and maintain power for one hour.'},
 {sponsor:'UB3R_SP4CE',title:'Express to Selene',type:'deliverySurface',body:'Moon',target:0,reward:130000,science:30,rank:3,deadline:5*86400,payload:'supplies',mass:240,description:'Load supplies at a base and land safely on the Moon before the delivery deadline.'},
 {sponsor:'SELENE LABS',title:'Ice beyond Jupiter',type:'flyby',body:'Europa',target:750000,reward:310000,science:90,rank:5,description:'Fly within the specified altitude of Europa.'},
 {sponsor:'HELIO RESEARCH',title:'Frozen frontier',type:'surfaceResearch',body:'Enceladus',target:0,reward:450000,science:130,rank:6,required:1800,description:'Land a powered laboratory on Enceladus and maintain surface research for thirty minutes.'},
 {sponsor:'SELENE LABS',title:'A fragment of Phobos',type:'sample',body:'Phobos',target:0,reward:250000,science:85,rank:4,description:'Collect a laboratory sample on Phobos and return it safely to Earth.'},
 {sponsor:'AURORA TOURS',title:'The red horizon',type:'flyby',body:'Mars',target:2500000,reward:200000,science:65,rank:4,description:'Fly within the specified altitude of Mars.'}
 ];
 const tech=[
 {id:'lab',name:'Laboratory modules',cash:25000,science:10,requires:[]},
 {id:'relay',name:'Communications research',cash:30000,science:15,requires:[]},
 {id:'deepSignal',name:'Deep space antenna',cash:60000,science:30,requires:['relay']},
 {id:'surface',name:'Surface operations',cash:20000,science:15,requires:['lab']},
 {id:'moon',name:'Lunar launch complex',cash:90000,science:35,requires:['surface','relay'],body:'Moon'},
 {id:'mars',name:'Martian launch complex',cash:180000,science:80,requires:['moon'],body:'Mars'}
 ];
 function offers(progress,round,random=Math.random){
  const eligible=missions.filter(m=>m.rank<=progress),newest=eligible.filter(m=>m.rank===Math.min(progress,6));
  const pool=[...eligible];for(let i=pool.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]]}
  const chosen=round===0&&progress===0?missions.slice(0,4):[...(newest.length?[newest[Math.floor(random()*newest.length)]]:[]),...pool].filter((m,i,a)=>a.indexOf(m)===i).slice(0,5);
  return chosen.map(m=>({...m,id:round+'-'+missions.indexOf(m),target:Math.round(m.target*(1+Math.floor(random()*4)*.08)),state:'offered',dwell:0,required:m.required||0,deadline:m.deadline||0,phase:'awaiting',cargoLoaded:false}));
 }
 function migrate(g){
  g.log??=[];g.discoveries??=[];g.reputation??={};for(const f of g.fleet){f.samples??=[];f.relay??=false;f.surfaceLab??=false;f.recovered??=false}return g;
 }
 function note(g,text){g.log??=[];g.log.unshift({t:g.time,text:String(text).slice(0,512)});g.log.length=Math.min(g.log.length,100)}
 function discovery(g,key,description,science=5){g.discoveries??=[];if(g.discoveries.length>=100||g.discoveries.some(x=>x.key===key))return false;g.discoveries.push({key,description,t:g.time});g.science+=science;note(g,'Discovery: '+description+' (+'+science+' RP)');return true}
 const assigned=(g,f)=>g.contracts.filter(c=>c.state==='accepted'&&c.vessel===f.id);
 function complete(g,c){if(c.state!=='accepted')return;c.state='complete';c.phase='complete';g.money+=c.reward;g.science+=c.science;g.progress++;g.reputation??={};g.reputation[c.sponsor]=(g.reputation[c.sponsor]||0)+1;note(g,'Completed '+c.title+' · +'+c.reward+' CR / +'+c.science+' RP')}
 function fail(g,c,why){if(c.state!=='accepted')return;c.state='failed';c.phase=why;note(g,'Contract failed: '+c.title+' — '+why)}
 function assign(g,c,id,launch=false){
  if(c.state!=='accepted')throw Error('Contract must be accepted.');if(c.vessel===id&&id)return;
  const f=g.fleet.find(v=>v.id===id);if(id&&(!f||f.recovered||f.state.status==='destroyed'))throw Error('Select an available spacecraft.');
  if(c.cargoLoaded||c.phase==='return'||c.dwell>0)throw Error('This contract has already started; cancel it instead of transferring.');
  if(f&&c.payload){if(!launch&&f.state.status!=='landed')throw Error('Payload contracts must be loaded at a base or assigned at launch.');if(!launch&&!g.bases.includes(f.state.body))throw Error('No loading facility at this location.');c.cargoLoaded=true;c.phase='in transit'}
  c.vessel=id||null;c.dwell=0;
 }
 function assignLaunch(g,f){for(const c of g.contracts)if(c.state==='accepted'&&!c.vessel)assign(g,c,f.id,true)}
 function activeMass(g,f){return assigned(g,f).reduce((a,c)=>a+(c.cargoLoaded&&c.payload?c.mass||0:0),0)+(f.samples||[]).length*5+(f.freight||0)}
 function groundRangeMultiplier(g){return g.unlocks.includes('deepSignal')?2:1}
 function vesselSpecs(g,f){const d=specs(f.design),mass=activeMass(g,f);return {...d,dry:d.dry+mass,stages:d.stages?.map(s=>({...s,dry:s.dry+mass}))}}
 function evaluate(g,f,points){
  if(!points.length)return;const d={...specs(f.design),groundMultiplier:groundRangeMultiplier(g)};
  for(const c of assigned(g,f)){let prev=null,prevGood=false;
   for(const s of points){
    if(c.state!=='accepted')break;if(c.deadline&&s.t>c.accepted+c.deadline){fail(g,c,'Deadline expired');break}if(s.status==='destroyed'){fail(g,c,'Spacecraft lost');break}
    const body=c.body||(c.type==='moon'?'Moon':'Earth'),o=P.orbit(s,body),safe=s.status==='flight'&&o.periapsis>100000&&Number.isFinite(o.apoapsis)&&o.apoapsis<2e7,at=o.altitude>=c.target,dt=prev?Math.max(0,s.t-prev.t):0,landed=s.status==='landed',payloadOK=!c.payload||c.cargoLoaded;
    let success=false,good=false;
    if(c.type==='altitude')success=at;
    if(c.type==='orbit'||c.type==='delivery')success=safe&&at&&payloadOK;
    if(c.type==='moon'||c.type==='flyby')success=o.altitude>=0&&o.altitude<=c.target;
    if(c.type==='deliverySurface')success=landed&&s.body===body&&payloadOK;
    if(c.type==='satellite')success=f.relay&&f.design.antenna>0&&s.energy>0&&safe&&o.periapsis>=c.target*.8&&o.apoapsis<=c.target*1.2;
    if(c.type==='sample')success=landed&&s.body==='Earth'&&(f.samples||[]).some(x=>x.body===body&&x.contract===c.id);
    if(c.type==='tour'||c.type==='research'||c.type==='surfaceResearch'){
     if(c.type==='tour'&&c.phase==='return'){success=landed&&s.body==='Earth'}
     else {
      good=c.type==='surfaceResearch'?landed&&s.body===body&&f.surfaceLab&&f.design.lab>0&&s.energy>0:safe&&at&&payloadOK&&(c.type!=='research'||f.design.lab>0&&P.comm(s,d)&&s.energy>0);
      c.dwell=good?(c.dwell+(prevGood?dt:0)):0;
      if(c.dwell>=c.required){if(c.type==='tour'&&c.payload)c.phase='return';else success=true}
     }
    }
    if(success)complete(g,c);prev=s;prevGood=good;
   }
  }
  const known=new Set((g.discoveries||[]).map(d=>d.key)),s=points.at(-1);if(s.status==='flight'&&!known.has('orbit-Earth')){const o=P.orbit(s,'Earth');if(o.periapsis>100000&&Number.isFinite(o.apoapsis)&&o.apoapsis<2e7)discovery(g,'orbit-Earth','Stable Earth orbit');}if(s.status==='landed')discovery(g,'land-'+s.body,'Safe landing on '+s.body);for(const body of ['Moon','Mars',...Object.keys(P.satellites)]){if(!known.has('flyby-'+body)&&points.some(q=>{const b=P.byName[body],r=P.sub(q.p,P.position(body,q.t)),d=P.dot(r,r);return d>=b.radius**2&&d<=(b.radius+1e6)**2}))discovery(g,'flyby-'+body,'Close approach to '+body,10)}
 }
 function collect(g,f){if(f.recovered||f.state.status!=='landed'||!f.design.lab||f.state.energy<2)throw Error('An active landed laboratory with at least 2 kWh is required.');f.samples??=[];const body=f.state.body,contracts=assigned(g,f).filter(c=>c.type==='sample'&&c.body===body&&!f.samples.some(x=>x.contract===c.id));if(!contracts.length&&f.samples.some(x=>x.body===body))throw Error('A sample from this body is already aboard.');if(f.samples.length+Math.max(1,contracts.length)>20)throw Error('Sample storage is full.');f.state.energy-=2;for(const c of contracts.length?contracts:[null]){f.samples.push({body,contract:c?.id||null});if(c)c.phase='return'}discovery(g,'sample-'+body,'Surface sample from '+body,10);note(g,f.name+' collected '+body+' samples')}
 function commission(g,f){if(f.recovered||f.state.status!=='flight'||!f.design.antenna||f.state.energy<=0)throw Error('A powered spacecraft with an antenna in flight is required.');const near=P.nearest(f.state.p,f.state.t),o=P.orbit(f.state,near.name),min=near.name==='Earth'||near.name==='Mars'?120000:10000;if(o.periapsis<min||!Number.isFinite(o.apoapsis))throw Error('A stable orbit is required.');f.relay=true;for(const c of assigned(g,f)){if(c.type!=='satellite'||c.body!==near.name)continue;const low=c.target*.8,high=c.target*1.2;if(o.periapsis>=low&&o.apoapsis<=high)complete(g,c)}note(g,f.name+' commissioned as a relay')}
 function recover(g,f){if(f.recovered||f.state.status!=='landed'||!g.bases.includes(f.state.body))throw Error('Recovery requires a landed spacecraft on a body with a base.');evaluate(g,f,[f.state]);for(const c of assigned(g,f))fail(g,c,'Vessel recovered before objective complete');f.recovered=true;f.relay=false;f.surfaceLab=false;const refund=Math.floor(specs(f.design).cost*.35);if(g.mode==='career')g.money+=refund;note(g,f.name+' recovered · '+refund+' CR salvage');return refund}
 function unlock(g,id){const n=tech.find(x=>x.id===id);if(!n)throw Error('Unknown technology');if(g.unlocks.includes(id))return;if(g.mode==='career'&&n.requires.some(x=>!g.unlocks.includes(x)))throw Error('Complete prerequisite research first.');if(g.mode==='career'&&(g.money<n.cash||g.science<n.science))throw Error('Not enough credits or research.');if(g.mode==='career'){g.money-=n.cash;g.science-=n.science}g.unlocks.push(id);if(n.body&&!g.bases.includes(n.body))g.bases.push(n.body);note(g,'Unlocked '+n.name)}
 function expire(g){for(const c of g.contracts)if(c.state==='accepted'&&c.deadline&&g.time>c.accepted+c.deadline)fail(g,c,'Deadline expired')}
 return {factions,tech,offers,migrate,groundRangeMultiplier,note,discovery,assigned,complete,fail,assign,assignLaunch,activeMass,vesselSpecs,evaluate,collect,commission,recover,unlock,expire}
}
