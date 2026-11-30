import {P} from './physics.mjs';
import {S} from './surface.mjs';

const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
const smooth=(a,b,x)=>{const u=clamp((x-a)/(b-a));return u*u*(3-2*u)};
const wrap=x=>((x%24)+24)%24;

// The campus uses the same body rotation, epoch and ephemerides as launches.
// Local solar time is a modeled hour angle, not a terrestrial time zone.
export function solarLighting(body,t,site=S.launchSites(body)[0]||S.forBody(body)[0]||{lat:0,lon:0},physics=P){
 const sun=physics.unit(physics.sub(physics.position('Sun',t),physics.position(body,t)));
 const up=physics.surfaceUnit(body,t,site.lat,site.lon);
 const equator=physics.surfaceUnit(body,t,0,site.lon);
 const east=[-equator[1],equator[0],0];
 const north=physics.cross(up,east);
 const vertical=clamp(physics.dot(up,sun),-1,1),e=physics.dot(east,sun),n=physics.dot(north,sun);
 const elevation=Math.asin(vertical)*180/Math.PI;
 const hour=wrap(12+Math.atan2(-e,physics.dot(equator,sun))*12/Math.PI);
 const rising=hour<12;
 const phase=elevation< -12?'Complete night':elevation<0?(rising?'Dawn':'Getting late'):elevation<10?(rising?'Morning':'Evening'):hour<10?'Morning':hour<14?'Noon':hour<17?'Afternoon':'Evening';
 const daylight=smooth(-12,32,elevation),lamps=1-smooth(-8,8,elevation),warm=smooth(-10,1,elevation)*(1-smooth(7,30,elevation));
 const length=clamp(1/Math.max(.25,Math.tan(Math.max(0,elevation)*Math.PI/180)),.25,3.6);
 const horizontal=Math.hypot(e,n)||1;
 return {elevation,hour,phase,daylight,lamps,warm,sunEast:e,sunNorth:n,sunUp:vertical,shadowX:-e/horizontal*length*7,shadowY:n/horizontal*length*5,shadowOpacity:smooth(-2,8,elevation)*.55};
}
export function formatSolarHour(hour){const minutes=Math.floor(wrap(hour)*60+1e-8)%1440;return String(Math.floor(minutes/60)).padStart(2,'0')+':'+String(minutes%60).padStart(2,'0')}

const pts=a=>a.map(p=>p.join(',')).join(' ');
const poly=(a,fill,extra='')=>'<polygon points="'+pts(a)+'" fill="'+fill+'" '+extra+'/>';
const rect=(x,y,w,h,fill,extra='')=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+fill+'" '+extra+'/>';
const line=(x1,y1,x2,y2,stroke='#899a9b',w=1)=>'<path d="M'+x1+' '+y1+'L'+x2+' '+y2+'" fill="none" stroke="'+stroke+'" stroke-width="'+w+'"/>';
const ellipse=(x,y,rx,ry,fill,extra='')=>'<ellipse cx="'+x+'" cy="'+y+'" rx="'+rx+'" ry="'+ry+'" fill="'+fill+'" '+extra+'/>';
const window=(x,y,w,h)=>rect(x,y,w,h,'currentColor','class="campus-window" rx="1"');
function block(x,y,w,d,h,roof='#a7b8bd',front='#75878e',side='#475c65'){
 const dx=d*.72,dy=d*.5;
 return poly([[x,y-h],[x+w,y-h],[x+w+dx,y-h-dy],[x+dx,y-h-dy]],roof)+
 poly([[x+w,y-h],[x+w+dx,y-h-dy],[x+w+dx,y-dy],[x+w,y]],side)+
 rect(x,y-h,w,h,front)+
 line(x,y-h,x+w,y-h,'#d5e1df')+line(x+w,y-h,x+w+dx,y-h-dy,'#d5e1df')+
 line(x,y-2,x+w,y-2,'#354a52',3);
}
const windows=(x,y,count,spacing,w=12,h=9)=>Array.from({length:count},(_,i)=>window(x+i*spacing,y,w,h)).join('');
function dish(x,y){return line(x,y,x,y-20,'#d6e0dd',3)+ellipse(x,y-21,16,6,'#b9c7c5','transform="rotate(-24 '+x+' '+(y-21)+')"')+line(x,y-21,x+9,y-31,'#eff6ee',2)+ellipse(x+9,y-31,2,2,'#ff9066')}
function tank(x,y,r,h){return rect(x-r,y-h,r*2,h,'#80949a')+ellipse(x,y,r,4,'#627780')+ellipse(x,y-h,r,5,'#d5dfdc')+line(x-r+4,y-h+4,x-r+4,y-3,'#c9d3d2',2)}
function art(kind){
 let structure='',lights='';
 switch(kind){
 case 'control':
  structure=block(27,119,128,43,35)+block(78,84,53,25,29,'#b9c7c5','#8b9c9d')+dish(104,55)+dish(148,79)+rect(38,107,104,7,'#394e56')+rect(45,88,99,15,'#253e48');
  lights=windows(49,91,6,15,11,8)+windows(85,62,3,14,10,10)+window(81,108,17,10);break;
 case 'hangar':
  structure=block(19,122,153,47,70,'#c1cbca','#8b9a9f','#506470')+rect(35,62,119,57,'#344b56','rx="2"')+rect(39,65,111,51,'#536873')+
   Array.from({length:8},(_,i)=>line(44+i*13,65,44+i*13,116,'#a2afb0',2)).join('')+
   Array.from({length:4},(_,i)=>line(32+i*37,48,66+i*37,25,'#73848a',2)).join('')+rect(25,54,145,7,'#d9a968')+rect(162,98,9,21,'#2a424b');
  lights=windows(40,56,7,17,9,4)+window(162,99,7,8)+window(25,72,5,8);break;
 case 'contracts':
  structure=block(32,118,118,33,32)+block(53,87,78,27,23,'#b9c4c3','#8b9d9e')+rect(47,103,88,15,'#344b54')+rect(71,102,36,16,'#425b65')+poly([[63,102],[115,102],[128,94],[76,94]],'#d5bd86')+line(67,103,67,119,'#d4dcd8',2)+line(111,103,111,119,'#d4dcd8',2);
  lights=windows(39,91,6,17,10,8)+windows(59,70,4,17,11,8)+window(79,104,21,11);break;
 case 'lab':
  structure=block(22,122,137,34,29)+block(35,92,56,27,32,'#b4c8c7','#739197')+block(103,93,45,25,22,'#b4c8c7','#82999a')+dish(65,60)+tank(174,115,10,34)+tank(195,109,8,26)+line(160,108,174,108,'#b6c4c4',3)+rect(34,97,112,10,'#38535a');
  lights=windows(37,98,7,16,11,8)+windows(42,69,3,16,11,12)+windows(109,78,2,16,12,9)+window(83,109,14,11);break;
 case 'antenna':
  structure=block(45,126,125,32,12)+rect(100,67,20,48,'#879fa8')+poly([[75,63],[149,25],[160,42],[138,71],[106,82],[85,79]],'#c5d3d8','stroke="#708991" stroke-width="2"')+line(104,72,143,39,'#546b79',3)+line(143,39,158,24,'#c9dbe0',2)+ellipse(158,24,3,3,'#e1ae6d');lights=window(105,101,10,7);break;
 case 'pad':
  structure=poly([[24,124],[157,124],[206,89],[75,89]],'#74868a','stroke="#cbd4ce" stroke-width="2"')+
   ellipse(114,103,42,15,'#344750','stroke="#b2c1bc" stroke-width="2"')+
   rect(70,29,17,80,'#839ba1','stroke="#d1dcd8"')+
   Array.from({length:6},(_,i)=>line(71,31+i*13,86,43+i*13,'#d1dcd8',1.6)+line(86,31+i*13,71,43+i*13,'#536a73',1.6)).join('')+
   rect(83,42,27,5,'#c4bba1')+rect(83,65,27,5,'#c4bba1')+
   poly([[109,95],[111,26],[121,8],[131,26],[133,95]],'#e1e5dc','stroke="#71858d" stroke-width="1.2"')+rect(111,51,20,7,'#c76d48')+poly([[110,77],[100,98],[111,95]],'#a7b5b4')+poly([[131,77],[141,98],[132,95]],'#a7b5b4')+rect(116,95,10,6,'#34474f')+block(151,115,25,14,16);
  lights=window(155,103,12,6)+window(116,30,9,6)+window(74,29,9,5);break;
 }
 return '<svg class="campus-building" viewBox="0 0 220 148" aria-hidden="true" focusable="false"><g class="campus-shadow">'+ellipse(110,124,79,14,'#061117')+'</g><g class="campus-structure">'+structure+'</g><g class="campus-windows">'+lights+'</g></svg>';
}

// All site geometry is expressed in the campus map's 1000 × 650 coordinate system.
 const aprons=[[115,115,228,122],[465,105,244,128],[118,280,224,112],[467,272,235,120],[738,425,219,157]];
 const serviceZone=[780,253,105,112];
 const utilityZone=[365,135,78,100];
 const paths='M132 103H726Q751 103 751 132V376H852V446M230 103V371H618V103M230 371V489M618 371V498M132 235H751M702 330H751M832 365V376M404 235V253';
 const roadSegments=[[132,103,751,103],[751,103,751,376],[751,376,852,376],[852,376,852,446],[230,103,230,489],[230,371,618,371],[618,103,618,498],[132,235,751,235],[702,330,751,330],[832,365,832,376],[404,235,404,253]];
 const inside=(x,y,[rx,ry,w,h],margin=0)=>x>=rx-margin&&x<=rx+w+margin&&y>=ry-margin&&y<=ry+h+margin;
 const runwayPoint=(x,y)=>{const a=6*Math.PI/180,dx=x-380,dy=y-530;return [380+dx*Math.cos(a)-dy*Math.sin(a),530+dx*Math.sin(a)+dy*Math.cos(a)]};
 function openGround(x,y,r=10){
  // Leave the whole coastal strip, road verges, aprons, runway and labels clear.
  if(x<r+5||x>985-r||y<r+5||y>645-r)return false;
  if((y<410&&x>800)||(y<450&&x>890))return false;
  if([...aprons,serviceZone,utilityZone,[150,230,160,26],[490,232,190,28],[145,389,160,30],[490,389,190,32],[758,580,187,30]].some(a=>inside(x,y,a,r+5)))return false;
  if(inside(...runwayPoint(x,y),[49,489,700,84],r+8))return false;
  if(roadSegments.some(([x1,y1,x2,y2])=>inside(x,y,[Math.min(x1,x2),Math.min(y1,y2),Math.abs(x2-x1),Math.abs(y2-y1)],r+19)))return false;
  return true;
 }
 function tree(x,y,r,i){
  const shade=['#355742','#42684d','#4b7050','#537452','#3d6049'][i%5],leaf=['#759268','#82a071','#688c62','#91a77a','#6a956a'][i%5];
  return ellipse(x+5,y+4,r*1.24,r*.63,'#142f28','opacity=".32"')+rect(x-1.1,y-r*.15,2.2,r*.85,'#715c43')+
   ellipse(x,y-r*.35,r*.9,r*.83,shade)+ellipse(x-r*.25,y-r*.72,r*.62,r*.54,leaf)+ellipse(x+r*.34,y-r*.15,r*.49,r*.48,shade);
 }
 function road(d,outer=31,inner=22){
  return '<path d="'+d+'" stroke="#344c4b" stroke-width="'+outer+'" fill="none" stroke-linejoin="round" stroke-linecap="round"/><path d="'+d+'" stroke="#72807a" stroke-width="'+inner+'" fill="none" stroke-linejoin="round" stroke-linecap="round"/><path d="'+d+'" stroke="#c2c6aa" stroke-width="1.5" stroke-dasharray="10 9" fill="none"/>';
 }
 function fence(x,y,w,h){
  let s='<path d="M'+(x+w/2-8)+' '+(y+h)+'H'+x+'V'+y+'H'+(x+w)+'V'+(y+h)+'H'+(x+w/2+8)+'" fill="none" stroke="#d0d5c1" stroke-width="1.5" stroke-dasharray="3 2"/>';
  for(let i=0;i<=w;i+=12)s+=rect(x+i-1,y-2,2,5,'#d3d9c5');
  for(let i=12;i<=h;i+=12)s+=rect(x-1,y+i-2,2,5,'#d3d9c5')+rect(x+w-1,y+i-2,2,5,'#d3d9c5');
  return s;
 }
 function parking(x,y,n){
  let s='';
  for(let i=0;i<n;i++)s+=line(x+i*12,y,x+i*12,y+11,'#bfc5ae',1);
  s+=line(x,y+11,x+(n-1)*12,y+11,'#bfc5ae',1);
  for(let i=0;i<n-1;i+=3)s+=rect(x+i*12+2,y+1,7,9,['#bacbd0','#7995a1','#c5b7a0'][i/3%3],'rx="1.8"')+rect(x+i*12+3,y+3,5,3,'#405761','rx=".6"');
  return s;
 }
 function panelArray(x,y){
  return block(x,y,28,13,5,'#385d79','#526b72','#40545a')+line(x+8,y-8,x+36,y-8,'#88b5c5',.8)+line(x+14,y-5,x+23,y-11,'#88b5c5',.8);
 }
 function pole(x,y){return line(x,y,x,y-12,'#7f9292',1.7)+line(x,y-12,x+5,y-12,'#9daead',1.4)+ellipse(x+5,y-12,2.2,1.5,'currentColor','class="campus-site-lamp"')}
 export function terrain(){
  let trees='',rocks='',marks='',lamps='',siteLights='',shore='',ground='';
  // Repeatable groves and varied canopy silhouettes, never inside roads or the sea.
  const planted=[];
  for(let i=0;i<620;i++){
   const x=15+(i*137.51%970),y=12+(i*91.73%626),r=3.6+(i%6)*1.05;
   if(!openGround(x,y,r+4)||planted.some(([px,py])=>Math.hypot(px-x,py-y)<r+5))continue;
   planted.push([x,y]);trees+=tree(x,y,r,i);
  }
  for(let i=0;i<210;i++){
   const x=10+i*83.7%980,y=10+i*57.23%630,r=2+i%5;
   if(!openGround(x,y,r))continue;
   rocks+=poly([[x-r,y],[x-r*.4,y-r*.65],[x+r*.55,y-r*.4],[x+r,y],[x+r*.4,y+r*.35]],'var(--site-accent,#89936e)','opacity=".36"');
  }
  for(let i=0;i<20;i++){
   const x=25+i*49.7%940,y=20+i*103.3%605;
   ground+=ellipse(x,y,30+i%4*18,13+i%5*4,'var(--site-accent,#89936e)','opacity=".09"');
  }
  for(let i=0;i<11;i++){
   const x=916+(i*17%64),y=16+i*30;
   shore+='<path d="M'+x+' '+y+'q12 -3 23 0" stroke="#a0d4ce" stroke-width="1.3" fill="none" opacity=".32"/>';
  }
  for(let i=0;i<13;i++){const x=95+i*48;marks+=rect(x,529,22,3,'#d5dbca');lamps+=ellipse(x,501,2.3,2.3,'currentColor','class="campus-road-light"')+ellipse(x,562,2.3,2.3,'currentColor','class="campus-road-light"')}
  for(const [x,y] of [[116,103],[350,103],[458,103],[714,103],[751,195],[751,286],[751,365],[858,410],[231,430],[618,430],[364,235],[448,235],[468,371],[716,371],[789,253],[879,253],[789,365],[879,365]])siteLights+=pole(x,y);
  return '<svg class="campus-terrain" viewBox="0 0 1000 650" preserveAspectRatio="none" aria-hidden="true" focusable="false"><defs><pattern id="campus-grain" width="43" height="37" patternUnits="userSpaceOnUse"><path d="M3 11l5 -2m17 16l7 2m-2 -19l4 -1" stroke="#d0dbad" stroke-width="1" opacity=".18"/></pattern><linearGradient id="campus-water" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#528d96"/><stop offset="1" stop-color="#27576d"/></linearGradient></defs>'+
  '<g class="campus-ground"><rect width="1000" height="650" fill="var(--site-ground,#536c52)"/>'+ground+'<rect width="1000" height="650" fill="url(#campus-grain)"/>'+
  '<g class="campus-coast"><path d="M830 -10 Q804 70 877 153T919 299Q884 366 1000 410V0Z" fill="#a4b6a0"/><path d="M850 -10Q824 67 895 150T938 295Q903 360 1000 389V0Z" fill="url(#campus-water)"/><path d="M851 -10Q825 67 896 150T939 295Q904 360 1000 389" stroke="#c0dfd1" opacity=".5" stroke-width="2" fill="none"/>'+shore+'</g>'+
  '<g fill="none" stroke="var(--site-accent,#89936e)" opacity=".38" stroke-width="2"><path d="M-20 65Q140 -30 280 34T610 27T850 35"/><path d="M-15 90Q135 3 268 59T610 50T844 60"/><path d="M-20 400Q45 337 104 385T145 463"/><path d="M771 650Q788 575 920 544T1030 460"/><path d="M796 650Q825 593 930 566T1030 490"/></g><g class="campus-trees">'+trees+'</g><g class="campus-rocks">'+rocks+'</g>'+
  road(paths)+
  // Dedicated wide rollout road from the assembly apron toward the launch site.
  '<g data-zone="rollout-road">'+road('M696 330H751V376H852V446',34,25)+'<path d="M710 344h24m-7 -4 7 4 -7 4M765 390h26m-7 -4 7 4 -7 4" fill="none" stroke="#e1b96d" stroke-width="1.8"/></g>'+
  aprons.map(a=>rect(...a,'#657773','rx="9" stroke="#a5ada0" stroke-width="2"')).join('')+
  // Short taxiway connects the hangar-side access road to the runway.
  '<path d="M618 407V500" fill="none" stroke="#4b5d60" stroke-width="18"/><path d="M618 407V500" stroke="#d6b86d" stroke-width="1.5" stroke-dasharray="7 6"/>'+
  '<g transform="rotate(-6 380 530)"><rect x="49" y="489" width="700" height="84" rx="6" fill="#273e41"/><rect x="57" y="496" width="684" height="70" rx="3" fill="#485a60" stroke="#a5ada2" stroke-width="2"/>'+marks+'<g fill="#d1d9ca">'+Array.from({length:6},(_,i)=>rect(69+i*6,503,3,16,'#d1d9ca')+rect(69+i*6,543,3,16,'#d1d9ca')+rect(702+i*5,503,3,16,'#d1d9ca')+rect(702+i*5,543,3,16,'#d1d9ca')).join('')+'</g><text x="114" y="522" fill="#d1d9ca" font-size="13" font-family="monospace">09</text><text x="670" y="552" fill="#d1d9ca" font-size="13" font-family="monospace">27</text></g>'+
  '<g data-zone="propellant-storage">'+rect(...serviceZone,'#626e69','rx="5" stroke="#9ea79c" stroke-width="1.5"')+rect(789,263,87,83,'#7b8278','rx="4"')+
  '<path d="M804 286V327H855V345M855 286V327M804 327H855" fill="none" stroke="#c0ad78" stroke-width="3"/>'+
  [807,851].map(x=>tank(x,288,13,19)).join('')+[807,851].map(x=>tank(x,327,13,19)).join('')+block(820,346,22,10,10,'#9eaeab','#788b8e')+fence(784,257,97,104)+
  '<text x="832" y="358" text-anchor="middle" fill="#e4d7ab" font-size="7.5" font-family="monospace">PROPELLANT</text></g>'+
  '<g data-zone="utilities">'+rect(...utilityZone,'#657773','rx="5" stroke="#99aaa0"')+block(373,163,44,19,17)+block(373,190,44,19,13)+panelArray(374,211)+panelArray(408,211)+panelArray(374,226)+panelArray(408,226)+
  '<text x="404" y="143" fill="#d6dfce" text-anchor="middle" font-size="7" font-family="monospace">UTILITIES</text></g>'+
  '<g data-zone="parking">'+parking(128,220,17)+parking(478,216,18)+parking(128,375,17)+parking(478,375,18)+'</g>'+
  '<g data-zone="service-details">'+block(690,422,28,14,12,'#b1bdba','#7e9296')+rect(692,413,10,6,'#425d66')+
  '<g transform="translate(707 350)"><rect width="18" height="8" rx="1.5" fill="#c3ad72"/><rect x="13" width="8" height="8" rx="1.2" fill="#8da2a3"/><rect x="14" y="1" width="4" height="6" fill="#38545c"/><path d="M3 0V8M10 0V8" stroke="#837e63"/></g>'+
  '<g transform="translate(674 425)"><rect width="18" height="8" rx="1.5" fill="#9eaeb0"/><rect x="13" width="8" height="8" rx="1.2" fill="#d0d5c4"/><rect x="14" y="1" width="4" height="6" fill="#38545c"/></g></g>'+
  '<g class="campus-site-lights">'+siteLights+'</g></g>'+
  '<g class="campus-road-lights" transform="rotate(-6 380 530)">'+lamps+'</g></svg>';
 }
const campusViews=new WeakMap();
export function mountSpaceCenter(map){
 if(campusViews.has(map))return;
 const state={view:null,latest:null,focused:false};campusViews.set(map,state);map.dataset.renderer='loading';
 const campus=map.querySelector('.center-campus');
 // One small return control. The WebGL renderer supplies a full-base snapshot;
 // the schematic remains available when WebGL is unavailable.
 map.insertAdjacentHTML('beforeend','<button type="button" class="campus-mini" data-panel="overview" aria-label="Return to full space center"><span class="campus-mini-preview"><svg viewBox="0 0 180 88" aria-hidden="true"><rect width="180" height="88" fill="#315a68"/><path d="M0 8L100 2 129 18 139 55 115 87H0Z M151 18L178 23 179 51 150 54 143 36Z" fill="#627b62"/><path d="M18 31H117V66H18Z M117 28H156 M117 46H156" fill="none" stroke="#a0aca7" stroke-width="4"/><path d="M9 77H102" stroke="#313e44" stroke-width="7"/><g fill="#d4dfdd"><rect x="16" y="19" width="19" height="12" rx="2"/><rect x="17" y="44" width="21" height="13" rx="2"/><rect x="72" y="37" width="29" height="17" rx="2"/><rect x="151" y="25" width="14" height="18" rx="2"/></g><rect x="106" y="60" width="22" height="14" rx="2" fill="#a8e7c2"/><circle cx="117" cy="67" r="13" fill="none" stroke="#baffd4" stroke-width="1.5"/></svg><canvas class="campus-mini-canvas" aria-hidden="true"></canvas></span><span class="campus-mini-caption"><b>SPACE CENTER</b><span>↖ Full base</span></span></button>');
 campus.insertAdjacentHTML('afterbegin',terrain());
 for(const b of campus.querySelectorAll('.facility')){
  const kind=['control','hangar','contracts','lab','pad','antenna'].find(k=>b.classList.contains(k));
  b.querySelector('i').outerHTML=art(kind);
 }
 const fallback=()=>{map.classList.remove('campus-3d');map.dataset.renderer='fallback';state.view=null;campus.querySelector('.campus-canvas')?.remove()};
 import('./campus-3d.mjs').then(({createCampus3D})=>createCampus3D(campus,()=>{map.classList.add('campus-3d');map.dataset.renderer='3d'},fallback)).then(view=>{state.view=view;view.setFocus(state.focused);if(state.latest)view.update(...state.latest)}).catch(fallback);
}
export function updateSpaceCenter(map,game,panel){
 const body=game.base,site=S.launchSites(body)[0]||S.forBody(body)[0]||{lat:0,lon:0,name:'Reference site'},env=S.environment(body);
 const light=solarLighting(body,game.time,site);
 const focused=panel==='research';map.dataset.focus=focused?'research':'overview';const state=campusViews.get(map);if(state){state.focused=focused;state.view?.setFocus(focused);state.latest=[light,body,env,game.unlocks.includes('deepSignal')];state.view?.update(...state.latest)}
 map.dataset.body=body;map.dataset.phase=light.phase;map.dataset.antenna=game.unlocks.includes('deepSignal')?'operational':'locked';
 const antenna=map.querySelector('.antenna-status');if(antenna)antenna.textContent=map.dataset.antenna==='operational'?'Operational · 2× Earth range':'Construction pending';
 const style=map.style;
 const variables={'--site-ground':env.ground,'--site-accent':env.accent,'--campus-bright':(.24+.76*light.daylight).toFixed(3),'--campus-lamps':light.lamps.toFixed(3),'--campus-warm':light.warm.toFixed(3),'--campus-shadow-x':light.shadowX.toFixed(2)+'px','--campus-shadow-y':light.shadowY.toFixed(2)+'px','--campus-shadow-opacity':light.shadowOpacity.toFixed(3)};
 for(const [key,value] of Object.entries(variables))style.setProperty(key,value);
 map.querySelector('.map-label').textContent=body.toUpperCase()+' / '+env.kind.toUpperCase()+' · SURFACE COMPLEX';
 map.querySelector('.campus-time').textContent=formatSolarHour(light.hour)+' · '+light.phase;
 map.querySelector('.campus-site').textContent=site.name+' / LOCAL SOLAR TIME';
 for(const button of map.querySelectorAll('.facility')){
  if(button.dataset.panel===panel)button.setAttribute('aria-current','location');else button.removeAttribute('aria-current');
 }
 return light;
}
