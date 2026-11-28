function engineering(){
 const catalog={
  pod:{name:'Command capsule',category:'Command',mass:2200,cost:8000,h:1.2,r:.72,energy:80,draw:.6},
  tank:{name:'Standard tank',category:'Propellant',mass:450,fuel:18000,cost:3000,h:1.5,r:.72,count:'tanks'},
  smallTank:{name:'Compact tank',category:'Propellant',mass:260,fuel:8500,cost:1800,h:.8,r:.72,count:'tanks'},
  lifter:{name:'Atlas lift engine',category:'Propulsion',mass:700,thrust:560000,isp:450,cost:4000,h:.55,r:.23,count:'engines'},
  vacuum:{name:'Vela vacuum engine',category:'Propulsion',mass:390,thrust:180000,isp:510,cost:5500,h:.72,r:.23,count:'engines'},
  ion:{name:'Pulse high-efficiency engine',category:'Propulsion',mass:180,thrust:12000,isp:1400,cost:7500,h:.45,r:.18,count:'engines'},
  decoupler:{name:'Stage separator',category:'Structure',mass:180,cost:1800,h:.95,r:.26},
  panel:{name:'Solar array',category:'Utility',mass:90,energy:20,solar:1.8,cost:1200,h:.18,r:.25,count:'panels'},
  antenna:{name:'Communications antenna',category:'Utility',mass:150,range:4,cost:2000,h:.3,r:.18,count:'antenna'},
  gear:{name:'Landing leg',category:'Utility',mass:120,cost:600,h:.6,r:.16,count:'gear'},
  chute:{name:'Parachute pack',category:'Utility',mass:80,cost:400,h:.28,r:.2,count:'chute'},
  lab:{name:'Science module',category:'Utility',mass:500,draw:.2,cost:5000,h:.45,r:.26,count:'lab'}
 };
 const MAX=60,ring=12,known=k=>Object.prototype.hasOwnProperty.call(catalog,k),tank=k=>known(k)&&catalog[k].category==='Propellant',engine=k=>known(k)&&catalog[k].category==='Propulsion',utility=k=>known(k)&&catalog[k].category==='Utility';
 function blank(){return [{id:'pod',type:'pod',parent:null,socket:null}]}
 function inspect(parts){
  if(!Array.isArray(parts)||!parts.length||parts.length>MAX)throw Error('Invalid part count (maximum 60).');
  const index=new Map(),used=new Set(),layout=[];let maxStage=0;
  for(const p of parts){
   if(!p||typeof p.id!=='string'||!/^[a-zA-Z0-9_-]{1,64}$/.test(p.id)||index.has(p.id)||!known(p.type))throw Error('Invalid part identifier or type.');
   const c=catalog[p.type];let pos=[0,0,0],angle=0,stage=0;
   if(!layout.length){if(p.id!=='pod'||p.type!=='pod'||p.parent!==null||p.socket!==null)throw Error('The command capsule must be the root.')}
   else{const par=index.get(p.parent);if(!par||p.type==='pod'||typeof p.socket!=='string')throw Error('Parts must attach to an earlier parent.');const pc=catalog[par.type],key=p.parent+':'+p.socket;if(used.has(key))throw Error('Socket already occupied.');used.add(key);stage=par.stage+(p.type==='decoupler'?1:0);const axial=p.socket==='bottom',match=/^(side|engine):(0|[1-9]|1[01])$/.exec(p.socket);
    if(axial){if(!(par.type==='pod'||tank(par.type)||par.type==='decoupler')||!(tank(p.type)||tank(par.type)&&(p.type==='decoupler'||engine(p.type)))||par.type==='decoupler'&&!tank(p.type))throw Error('Incompatible axial socket.');if(p.type!=='decoupler'&&layout.some(q=>q.parent===par.id&&q.socket.startsWith('engine:')))throw Error('Engine cluster blocks axial socket.');pos=[par.pos[0],par.pos[1]-(pc.h+c.h)/2,par.pos[2]]}
    else if(match){const i=+match[2];angle=i*2*Math.PI/ring;if(match[1]==='side'){if(!(par.type==='pod'||tank(par.type))||!utility(p.type)||stage!==0)throw Error('Utility parts must remain on the final stage.');const rad=pc.r+c.r+.06;pos=[par.pos[0]+rad*Math.cos(angle),par.pos[1],par.pos[2]+rad*Math.sin(angle)]}
     else{if(!tank(par.type)||!engine(p.type)||layout.some(q=>q.parent===par.id&&q.socket==='bottom'&&q.type!=='decoupler'))throw Error('Engine cluster requires a free tank bottom.');const rad=.53;pos=[par.pos[0]+rad*Math.cos(angle),par.pos[1]-(pc.h+c.h)/2,par.pos[2]+rad*Math.sin(angle)]}
     for(const q of layout.filter(q=>q.parent===par.id&&q.socket.startsWith(match[1]+':'))){const distance=Math.hypot(pos[0]-q.pos[0],pos[2]-q.pos[2]);if(distance<c.r+catalog[q.type].r-.005)throw Error('Adjacent parts would overlap.')}
    }else throw Error('Unknown attachment socket.');
   }
   if(stage>3)throw Error('Four flight stages maximum.');maxStage=Math.max(maxStage,stage);const q={...p,pos,angle,stage};layout.push(q);index.set(p.id,q)
  }
  return {layout,maxStage};
 }
 function attach(parts,parent,socket,type,mode='single',symmetry=2){
  const {layout}=inspect(parts);if(!layout.some(p=>p.id===parent))throw Error('Select a parent part.');
  let sockets=[socket];const m=/^(side|engine):(\d+)$/.exec(socket);
  if(m){const i=+m[2],mod=x=>(x%ring+ring)%ring;let indices=[i];if(mode==='radial'){if(![1,2,3,4,6,12].includes(symmetry))throw Error('Unsupported symmetry');indices=Array.from({length:symmetry},(_,j)=>mod(i+j*ring/symmetry))}if(mode==='X'||mode==='both')indices.push(...indices.map(j=>mod(6-j)));if(mode==='Z'||mode==='both')indices.push(...indices.map(j=>mod(-j)));sockets=[...new Set(indices)].map(j=>m[1]+':'+j)}
  const next=parts.map(p=>({...p}));let seq=1;for(const s of sockets){while(next.some(p=>p.id==='p'+seq))seq++;next.push({id:'p'+seq++,type,parent,socket:s})}inspect(next);return next;
 }
 function remove(parts,id){if(id==='pod')throw Error('The command capsule cannot be removed.');const dead=new Set([id]);for(const p of parts)if(dead.has(p.parent))dead.add(p.id);return parts.filter(p=>!dead.has(p.id)).map(p=>({...p}))}
 function sockets(parts,type){const {layout}=inspect(parts),result=[];if(!known(type)||type==='pod')return result;for(const p of layout){const c=catalog[p.type],candidates=tank(type)?(p.type==='pod'||tank(p.type)||p.type==='decoupler'?['bottom']:[]):type==='decoupler'?(tank(p.type)?['bottom']:[]):engine(type)?(tank(p.type)?['bottom',...Array.from({length:ring},(_,i)=>'engine:'+i)]:[]):utility(type)&&(p.type==='pod'||tank(p.type))&&p.stage===0?Array.from({length:ring},(_,i)=>'side:'+i):[];for(const socket of candidates){try{const next=attach(parts,p.id,socket,type),q=inspect(next).layout.at(-1);result.push({parent:p.id,socket,pos:q.pos,label:c.name+' '+p.id+' / '+socket})}catch{}}}return result}
 function build(parts,name='Modular explorer'){
  const {layout,maxStage}=inspect(parts),counts={tanks:0,engines:0,panels:0,antenna:0,gear:0,chute:0,lab:0};
  for(const p of layout){const c=catalog[p.type];if(c.count)counts[c.count]++}if(Object.values(counts).some(n=>n>12))throw Error('Maximum 12 parts per module category.');
  return {name:String(name).trim().slice(0,48)||'Modular explorer',...counts,symmetry:2,parts:parts.map(p=>({...p}))};
 }
 function specs(parts,AU,G0,requireFlight=true){
  const {layout,maxStage}=inspect(parts),groups=Array.from({length:maxStage+1},()=>({mass:0,fuel:0,thrust:0,flow:0,cost:0,area:0}));let energy=0,solar=0,draw=0,range=0,hasGear=false,hasChute=false;
  for(const p of layout){const c=catalog[p.type],g=groups[p.stage];g.mass+=c.mass;g.fuel+=c.fuel||0;g.thrust+=c.thrust||0;g.flow+=c.thrust?c.thrust/(c.isp*G0):0;g.cost+=c.cost;g.area=Math.max(g.area,Math.PI*(Math.hypot(p.pos[0],p.pos[2])+c.r)**2);energy+=c.energy||0;solar+=c.solar||0;draw+=c.draw||0;range+=(c.range||0)*AU;hasGear||=p.type==='gear';hasChute||=p.type==='chute'}
  if(requireFlight&&groups.some(g=>g.fuel<=0||g.thrust<=0))throw Error('Every stage needs at least one tank and an engine.');
  let carried=0,carriedArea=0,stages=[];for(const g of groups){stages.unshift({fuel:g.fuel,dry:g.mass+carried,thrust:g.thrust,isp:g.flow?g.thrust/(g.flow*G0):1,area:Math.max(.5,g.area,carriedArea)});carriedArea=Math.max(carriedArea,g.area);carried+=g.mass+g.fuel}
  const total=k=>groups.reduce((s,g)=>s+g[k],0),initial=stages[0],dv=stages.reduce((s,x)=>s+x.isp*G0*Math.log((x.dry+x.fuel)/x.dry),0);
  return {dry:total('mass'),fuel:total('fuel'),cost:total('cost'),thrust:initial.thrust,isp:initial.isp,area:initial.area,energy,solar,draw,range,hasGear,hasChute,stages,deltaV:dv}
 }
 function valid(b,AU,G0){try{const x=build(b.parts,b.name);if(!['tanks','engines','panels','antenna','gear','chute','lab'].every(k=>x[k]===b[k]))return false;specs(b.parts,AU,G0);return true}catch{return false}}
 return {catalog,blank,inspect,attach,remove,sockets,build,specs,valid}
}
export const E=engineering();
