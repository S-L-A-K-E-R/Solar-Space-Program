import {P} from './physics.mjs';
function gameModule(P){
 const KEY='solar-explorers.v1',uid=()=>globalThis.crypto?.randomUUID?.()||`${Date.now()}-${Math.random()}`;
 const defaultDesign={name:'Pioneer Mk I',tanks:2,engines:2,panels:2,antenna:1,gear:1,chute:1,lab:0,symmetry:2};
 function specs(b){return {dry:2200+700*b.engines+450*b.tanks+90*b.panels+150*b.antenna+120*b.gear+80*b.chute+500*b.lab,fuel:18000*b.tanks,energy:80+20*b.panels,solar:1.8*b.panels,draw:.6+.2*b.lab,thrust:560000*b.engines,isp:355,area:5+1.4*b.tanks,range:b.antenna?P.AU*4:0,cost:8000+4000*b.engines+3000*b.tanks+1200*b.panels+2000*b.antenna+600*b.gear+400*b.chute+5000*b.lab}}
 const templates=[
 ['ORBITAL UNION','First light','orbit',200000,16000,10,'Establish a stable Earth orbit above the target altitude.'],
 ['HELIO RESEARCH','Atmospheric frontier','altitude',100000,9000,5,'Reach the target altitude above Earth.'],
 ['UB3R_SP4CE','Pizza in the sky','delivery',150000,13000,6,'Deliver a hot pizza into Earth orbit within the deadline.'],
 ['AURORA TOURS','Window seat','tour',250000,22000,12,'Remain in a safe Earth orbit for the required time.'],
 ['SELENE LABS','Lunar reconnaissance','moon',1000000,85000,35,'Fly within the target altitude of the Moon.'],
 ['DEEP SIGNAL','Solar observatory','research',500000,30000,25,'Operate a laboratory in Earth orbit with power and a signal.']
 ];
 function offers(progress,round){const limit=progress<2?4:6,offset=round%limit;return Array.from({length:Math.min(limit,4)},(_,i)=>{const k=(offset+i)%limit,[sponsor,title,type,target,reward,science,description]=templates[k];return {id:`${round}-${k}`,sponsor,title,type,target:Math.round(target*(1+(round%4)*.08)),reward,science,description,state:'offered',dwell:0,required:type==='tour'?1800:type==='research'?1200:0,deadline:type==='delivery'?5400:0}})}
 function fresh(mode='career'){const t=Math.floor(Date.now()/1000);return {version:1,mode,time:t,money:180000,science:0,progress:0,round:0,contracts:offers(0,0),designs:[{...defaultDesign}],fleet:[],active:null,base:'Earth',bases:['Earth'],unlocks:['hangar','contracts','control','pad'],settings:{assisted:false},scene:'base'}}
 function load(){try{const x=JSON.parse(localStorage.getItem(KEY));return valid(x)?x:null}catch{return null}}
 function valid(x){return x?.version===1&&['career','creative'].includes(x.mode)&&Number.isFinite(x.time)&&Number.isFinite(x.money)&&Number.isFinite(x.science)&&Array.isArray(x.designs)&&x.designs.length&&x.designs.every(b=>typeof b.name==='string'&&['tanks','engines','panels','antenna','gear','chute','lab','symmetry'].every(k=>Number.isInteger(b[k])&&b[k]>=0&&b[k]<=12)&&b.engines>0&&b.tanks>0)&&Array.isArray(x.fleet)&&x.fleet.every(f=>f.state?.p?.length===3&&f.state?.v?.length===3&&[...f.state.p,...f.state.v,f.state.t,f.state.fuel,f.state.energy].every(Number.isFinite)&&f.design&&Array.isArray(f.nodes))&&Array.isArray(x.contracts)&&Array.isArray(x.bases)&&Array.isArray(x.unlocks)&&x.settings}
 function save(x){localStorage.setItem(KEY,JSON.stringify(x))}
 function launch(g,b,assisted){const d=specs(b);if(g.mode==='career'&&g.money<d.cost)throw Error('Insufficient credits for this vessel.');if(g.mode==='career')g.money-=d.cost;const f={id:uid(),name:b.name,design:{...b},state:P.launch(g.time,d,g.base,assisted),nodes:[],origin:g.base,launched:g.time};g.fleet.push(f);g.active=f.id;return f}
 function evaluate(g,f,points){if(!points.length)return;const d=specs(f.design);for(const c of g.contracts){if(c.state!=='accepted'||c.vessel!==f.id)continue;let last=null;for(const s of points){if(c.state!=='accepted')break;if(c.deadline&&s.t>c.accepted+c.deadline){c.state='failed';break}if(s.status==='destroyed'){c.state='failed';break}const o=P.orbit(s,c.type==='moon'?'Moon':'Earth'),safe=o.periapsis>100000&&Number.isFinite(o.apoapsis)&&o.apoapsis<2e7,at=o.altitude>=c.target,elapsed=last?Math.max(0,s.t-last.t):0;let success=false;
 if(c.type==='altitude')success=at;if(c.type==='orbit'||c.type==='delivery')success=safe&&at;if(c.type==='moon')success=o.altitude>=0&&o.altitude<=c.target;if(c.type==='tour'||c.type==='research'){const good=safe&&at&&(c.type!=='research'||(f.design.lab>0&&P.comm(s,d)&&s.energy>0));c.dwell=good?c.dwell+elapsed:0;success=c.dwell>=c.required}if(success){c.state='complete';g.money+=c.reward;g.science+=c.science;g.progress++}last=s}}}
 function accept(g,id,vessel){const c=g.contracts.find(x=>x.id===id);if(!c||c.state!=='offered')throw Error('Contract not available');c.state='accepted';c.accepted=g.time;c.vessel=vessel||null}
 function refresh(g){g.round++;g.contracts=[...g.contracts.filter(c=>c.state!=='offered'),...offers(g.progress,g.round)]}
 function unlock(g,id){const prices={lab:[25000,10],relay:[30000,15],moon:[90000,35]};const [cash,sci]=prices[id];if(g.unlocks.includes(id))return;if(g.mode==='career'&&(g.money<cash||g.science<sci))throw Error('Not enough credits or research.');if(g.mode==='career'){g.money-=cash;g.science-=sci}g.unlocks.push(id);if(id==='moon'&&!g.bases.includes('Moon'))g.bases.push('Moon')}
 return {KEY,defaultDesign,specs,fresh,valid,load,save,launch,evaluate,accept,refresh,unlock}
}
export const G=gameModule(P);
