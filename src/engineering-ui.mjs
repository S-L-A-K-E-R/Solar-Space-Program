import {E} from './engineering.mjs';
import {P} from './physics.mjs';
import {createEngineeringView} from './engineering-view.mjs';
const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),fmt=(n,d=0)=>Number.isFinite(n)?n.toLocaleString('en-US',{maximumFractionDigits:d}):'—',clone=x=>JSON.parse(JSON.stringify(x));
// Owns a draft only. Saved blueprints are immutable snapshots.
export function mountEngineering(host,{game,onSave,onLegacy}){
 host.innerHTML='<div class="engineering-head"><div><div class="eyebrow">VEHICLE ASSEMBLY / ENGINEERING 2.0</div><h2>Assembly hangar</h2></div><button id="legacyEditor">Classic builder</button></div><div class="engineering-grid"><aside class="panel engineering-palette"><h3>Part catalogue</h3><div id="engineeringCatalog"></div><h3>Blueprint</h3><label>Saved modular design<select id="engineeringLoad"></select></label><button id="engineeringNew">New capsule</button><button id="engineeringExample">Load starter layout</button><label>Name<input id="engineeringName" type="text" maxlength="48"></label><button id="engineeringSave" class="primary">Save as new blueprint</button></aside><div class="engineering-work"><div class="engineering-toolbar"><button id="engineeringUndo">↶ Undo</button><button id="engineeringRedo">↷ Redo</button><button id="engineeringFit">Fit view</button><label>Symmetry<select id="engineeringMode"><option value="single">Single</option><option value="radial">Radial</option><option value="X">Mirror X</option><option value="Z">Mirror Z</option><option value="both">Both axes</option></select></label><select id="engineeringCount" aria-label="Radial copies"><option>2</option><option>3</option><option>4</option><option>6</option></select></div><div id="engineeringCanvas" aria-label="Interactive 3D spacecraft assembly"></div><div class="engineering-hint">Drag empty space to orbit · Scroll to zoom · Click a part to select it · Choose or drag a part onto a cyan socket</div><div id="engineeringStatus" role="status"></div></div><aside class="panel engineering-inspector"><h3>Assembly tree</h3><div id="engineeringTree"></div><button id="engineeringRemove">Remove selected branch</button><h3>Compatible sockets</h3><select id="engineeringSocket" aria-label="Attachment socket"></select><button id="engineeringAttach">Attach selected part</button><h3>Flight analysis</h3><div id="engineeringStats"></div><div id="engineeringStages"></div></aside></div>';
 const $=id=>host.querySelector('#'+id),catalog=E.catalog;
 let parts=E.blank(),selected='pod',type='tank',mode='single',symmetry=2,name='New explorer',past=[],future=[],view=null,dead=false,fit=true,sockets=[];
 const status=t=>$('engineeringStatus').textContent=t;
 const allowed=k=>game.mode==='creative'||(k!=='lab'||game.unlocks.includes('lab'))&&(k!=='antenna'||game.unlocks.includes('relay')||!parts.some(p=>p.type==='antenna'));
 function snapshot(){return {parts:clone(parts),selected,name:$('engineeringName').value}}
 function record(){past.push(snapshot());if(past.length>40)past.shift();future=[]}
 function restore(x){parts=clone(x.parts);selected=x.selected;name=x.name;$('engineeringName').value=name;refresh(true)}
 function pickType(k){if(!catalog[k]||k==='pod'||!allowed(k)){status('Research required or part unavailable.');return false}type=k;refresh();return true}
 function select(id){selected=id;refresh()}
 function attach(s,k=type){try{if(k!==type){if(!pickType(k))return}if(!allowed(type))throw Error('Research required.');const next=E.attach(parts,s.parent,s.socket,type,mode,symmetry);E.build(next,name);if(game.mode==='career'&&!game.unlocks.includes('relay')&&next.filter(p=>p.type==='antenna').length>1)throw Error('Unlock communications research for additional antennas.');record();parts=next;selected=parts.at(-1).id;status('Attached '+catalog[type].name+'.');refresh(true)}catch(e){status(e.message)}}
 function metric(k,v){return '<div class="metric"><span>'+esc(k)+'</span><b>'+esc(v)+'</b></div>'}
 function refresh(forceFit=false){
  const {layout,maxStage}=E.inspect(parts),b=E.build(parts,$('engineeringName').value),d=E.specs(parts,P.AU,P.G0,false);
  if(!layout.some(p=>p.id===selected))selected=layout[0].id;
  $('engineeringCatalog').innerHTML=Object.entries(catalog).filter(([k])=>k!=='pod').map(([k,c])=>'<button class="engineering-part '+(type===k?'chosen':'')+'" data-type="'+k+'" draggable="'+allowed(k)+'" '+(!allowed(k)?'disabled':'')+'><span>'+esc(c.category)+'</span><b>'+esc(c.name)+'</b><small>'+fmt(c.mass)+' kg · '+fmt(c.cost)+' CR'+(c.thrust?' · '+fmt(c.thrust/1000)+' kN / '+c.isp+' s':'')+(c.fuel?' · '+fmt(c.fuel/1000,1)+' t fuel':'')+'</small></button>').join('');
  $('engineeringTree').innerHTML=layout.map(p=>'<button class="tree-part '+(p.id===selected?'chosen':'')+'" data-id="'+p.id+'"><span>ST '+(maxStage-p.stage+1)+'</span> '+esc(catalog[p.type].name)+' <small>'+p.id+'</small></button>').join('');
  sockets=allowed(type)?E.sockets(parts,type).filter(s=>{try{const next=E.attach(parts,s.parent,s.socket,type,mode,symmetry);E.build(next,name);if(game.mode==='career'&&!game.unlocks.includes('relay')&&next.filter(p=>p.type==='antenna').length>1)return false;return true}catch{return false}}):[];
  // Selected parent sockets first; other valid sockets remain available.
  sockets.sort((a,b)=>Number(b.parent===selected)-Number(a.parent===selected));
  $('engineeringSocket').innerHTML=sockets.map((s,i)=>'<option value="'+i+'">'+esc(s.label)+'</option>').join('');$('engineeringAttach').disabled=!sockets.length;$('engineeringRemove').disabled=selected===layout[0].id;
  $('engineeringStats').innerHTML=metric('Parts',parts.length)+metric('Wet mass',fmt((d.dry+d.fuel)/1000,2)+' t')+metric('Dry mass',fmt(d.dry/1000,2)+' t')+metric('Propellant',fmt(d.fuel/1000,2)+' t')+metric('Ideal Δv',fmt(d.deltaV)+' m/s')+metric('Earth TWR',fmt(d.thrust/((d.dry+d.fuel)*P.G0),2))+metric('Cost',fmt(d.cost)+' CR');
  let ready=true;try{E.specs(parts,P.AU,P.G0)}catch{ready=false}
  $('engineeringStages').innerHTML=d.stages.map((s,i)=>'<div class="stage-card"><strong>STAGE '+(i+1)+'</strong>'+metric('Fuel',fmt(s.fuel/1000,1)+' t')+metric('Thrust',fmt(s.thrust/1000)+' kN')+metric('Isp',s.thrust?fmt(s.isp)+' s':'—')+metric('Δv',s.thrust?fmt(s.isp*P.G0*Math.log((s.dry+s.fuel)/s.dry))+' m/s':'—')+(!s.fuel||!s.thrust?'<small class="danger">Tank and engine required</small>':'')+'</div>').join('');
  $('engineeringSave').disabled=!ready||game.designs.length>=200;$('engineeringSave').title=!ready?'Each stage needs a tank and engine':game.designs.length>=200?'Blueprint limit reached':'Save a new independent blueprint';$('engineeringUndo').disabled=!past.length;$('engineeringRedo').disabled=!future.length;$('engineeringCount').disabled=mode!=='radial';
  $('engineeringLoad').innerHTML='<option value="">Select saved design…</option>'+game.designs.map((b,i)=>b.parts?'<option value="'+i+'">'+esc(b.name)+'</option>':'').join('');
  view?.update({parts,selected,sockets,mode,symmetry,initialized:true},forceFit||fit);fit=false
 }
 function example(){let p=E.blank();for(let i=0;i<5;i++){const parent=p.at(-1).id;p=E.attach(p,parent,'bottom','tank')}p=E.attach(p,p.at(-1).id,'engine:0','lifter','radial',4);p=E.attach(p,'pod','side:0','panel','radial',2);p=E.attach(p,'pod','side:3','antenna');p=E.attach(p,'p1','side:0','gear','radial',3);p=E.attach(p,'p1','side:3','chute');return p}
 $('engineeringName').value=name;
 $('engineeringCatalog').onclick=e=>{const b=e.target.closest('[data-type]');if(b)pickType(b.dataset.type)};
 $('engineeringCatalog').ondragstart=e=>{const b=e.target.closest('[data-type]');if(!b||!allowed(b.dataset.type)){e.preventDefault();return}type=b.dataset.type;e.dataTransfer.setData('text/plain',type);e.dataTransfer.effectAllowed='copy';// do not replace the drag source during the native gesture
 sockets=E.sockets(parts,type).filter(s=>{try{E.attach(parts,s.parent,s.socket,type,mode,symmetry);return true}catch{return false}});view?.update({parts,selected,sockets,mode,symmetry,initialized:true},false)};
 $('engineeringCatalog').ondragend=()=>refresh();
 $('engineeringTree').onclick=e=>{const b=e.target.closest('[data-id]');if(b)select(b.dataset.id)};
 $('engineeringMode').onchange=e=>{mode=e.target.value;refresh()};$('engineeringCount').onchange=e=>{symmetry=+e.target.value;refresh()};
 $('engineeringAttach').onclick=()=>{const s=sockets[+$('engineeringSocket').value];if(s)attach(s)};
 $('engineeringRemove').onclick=()=>{try{const next=E.remove(parts,selected);record();parts=next;selected='pod';refresh(true);status('Removed selected part and attached descendants. Undo restores the branch.')}catch(e){status(e.message)}};
 $('engineeringUndo').onclick=()=>{if(past.length){future.push(snapshot());restore(past.pop())}};$('engineeringRedo').onclick=()=>{if(future.length){past.push(snapshot());restore(future.pop())}};
 $('engineeringFit').onclick=()=>view?.fit();
 function replace(next,label){record();parts=clone(next);selected='pod';$('engineeringName').value=label;refresh(true)}
 $('engineeringNew').onclick=()=>replace(E.blank(),'New explorer');
 $('engineeringExample').onclick=()=>{try{replace(example(),'Atlas demonstrator');status('Example layout loaded. Plan its ascent; orbit is not guaranteed.')}catch(e){status(e.message)}};
 $('engineeringLoad').onchange=e=>{if(e.target.value==='')return;const b=game.designs[+e.target.value];if(b?.parts)replace(b.parts,b.name)};
 $('engineeringSave').onclick=()=>{try{const b=E.build(parts,$('engineeringName').value);E.specs(b.parts,P.AU,P.G0);onSave(b);status('Blueprint saved. Available at the launch complex.');refresh()}catch(e){status(e.message)}};
 $('legacyEditor').onclick=onLegacy;
 refresh();
 createEngineeringView($('engineeringCanvas'),{attach,select}).then(v=>{if(dead){v.dispose();return}view=v;refresh(true)}).catch(()=>{if(!dead){$('engineeringCanvas').textContent='3D view unavailable. Use the catalogue, assembly tree and socket selector to build.';status('WebGL unavailable; numerical editor remains functional.')}});
 return {dispose(){dead=true;view?.dispose();host.replaceChildren()}}
}
