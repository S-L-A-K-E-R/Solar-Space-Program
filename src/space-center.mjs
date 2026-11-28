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
 return {elevation,hour,phase,daylight,lamps,warm,shadowX:-e/horizontal*length*7,shadowY:n/horizontal*length*5,shadowOpacity:smooth(-2,8,elevation)*.55};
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

function terrain(){
 let trees='',marks='',lamps='';
 // Deterministic vegetation clusters, kept clear of paved areas.
 for(let i=0;i<125;i++){
  const x=22+((i*137.51)%956),y=12+((i*91.73)%618);
  if((x>125&&x<820&&y>65&&y<455)||(x<760&&y>445&&y<600)||(x>700&&y>390))continue;
  const r=4+(i%5)*1.3;
  trees+=ellipse(x+3,y+4,r*1.15,r*.7,'#142f28','opacity=".32"')+ellipse(x,y,r,r*.8,'#385f49')+ellipse(x-2,y-2,r*.65,r*.5,'#6c8960');
 }
 for(let i=0;i<13;i++){const x=95+i*48;marks+=rect(x,529,22,3,'#d5dbca');lamps+=ellipse(x,501,2.3,2.3,'currentColor','class="campus-road-light"')+ellipse(x,562,2.3,2.3,'currentColor','class="campus-road-light"')}
 return '<svg class="campus-terrain" viewBox="0 0 1000 650" preserveAspectRatio="none" aria-hidden="true" focusable="false"><defs><pattern id="campus-grain" width="43" height="37" patternUnits="userSpaceOnUse"><path d="M3 11l5 -2m17 16l7 2m-2 -19l4 -1" stroke="#d0dbad" stroke-width="1" opacity=".18"/></pattern></defs>'+
 '<g class="campus-ground"><rect width="1000" height="650" fill="var(--site-ground,#536c52)"/><rect width="1000" height="650" fill="url(#campus-grain)"/>'+
 '<path class="campus-coast" d="M830 -10 Q804 70 877 153T919 299Q884 366 1000 410V0Z" fill="#a4b6a0"/><path class="campus-coast" d="M850 -10Q824 67 895 150T938 295Q903 360 1000 389V0Z" fill="#3b7787"/>'+
 '<g fill="none" stroke="var(--site-accent,#89936e)" opacity=".38" stroke-width="2"><path d="M-20 65Q140 -30 280 34T610 27T850 35"/><path d="M-15 90Q135 3 268 59T610 50T844 60"/><path d="M-20 400Q45 337 104 385T145 463"/><path d="M771 650Q788 575 920 544T1030 460"/><path d="M796 650Q825 593 930 566T1030 490"/></g><g class="campus-trees">'+trees+'</g>'+
 '<path d="M132 103H726Q751 103 751 132V376H852V446M230 103V371H618V103M230 371V489M618 371V498M132 235H751" stroke="#344c4b" stroke-width="31" fill="none" stroke-linejoin="round"/><path d="M132 103H726Q751 103 751 132V376H852V446M230 103V371H618V103M230 371V489M618 371V498M132 235H751" stroke="#72807a" stroke-width="22" fill="none" stroke-linejoin="round"/><path d="M132 103H726Q751 103 751 132V376H852V446M230 103V371H618V103M230 371V489M618 371V498M132 235H751" stroke="#c2c6aa" stroke-width="1.5" stroke-dasharray="10 9" fill="none"/>'+
 [[115,115,228,122],[465,105,244,128],[118,280,224,112],[467,272,235,120],[738,425,219,157]].map(a=>rect(...a,'#657773','rx="9" stroke="#a5ada0" stroke-width="2"')).join('')+
 '<g transform="rotate(-6 380 530)"><rect x="49" y="489" width="700" height="84" rx="6" fill="#273e41"/><rect x="57" y="496" width="684" height="70" rx="3" fill="#485a60" stroke="#a5ada2" stroke-width="2"/>'+marks+'<g fill="#d1d9ca">'+Array.from({length:6},(_,i)=>rect(69+i*6,503,3,16,'#d1d9ca')+rect(69+i*6,543,3,16,'#d1d9ca')+rect(702+i*5,503,3,16,'#d1d9ca')+rect(702+i*5,543,3,16,'#d1d9ca')).join('')+'</g><text x="114" y="522" fill="#d1d9ca" font-size="13" font-family="monospace">09</text><text x="670" y="552" fill="#d1d9ca" font-size="13" font-family="monospace">27</text></g>'+
 '<g class="campus-trees">'+tank(399,181,14,32)+tank(432,181,14,32)+tank(399,224,14,32)+tank(432,224,14,32)+'</g>'+
 '<g fill="none" stroke="#c6c9a8" stroke-width="1.5" opacity=".75"><path d="M131 232h190m-175 0v-12m20 12v-12m20 12v-12m20 12v-12m20 12v-12m20 12v-12m20 12v-12m20 12v-12"/><path d="M487 384h189m-175 0v-12m20 12v-12m20 12v-12m20 12v-12m20 12v-12m20 12v-12m20 12v-12m20 12v-12"/></g>'+
 '<g fill="#b7c5bd" opacity=".85"><rect x="153" y="221" width="12" height="6" rx="2"/><rect x="194" y="221" width="13" height="6" rx="2"/><rect x="540" y="375" width="14" height="6" rx="2"/><rect x="579" y="375" width="12" height="6" rx="2"/></g></g>'+
 '<g class="campus-road-lights" transform="rotate(-6 380 530)">'+lamps+'</g></svg>';
}
export function mountSpaceCenter(map){
 const campus=map.querySelector('.center-campus');
 campus.insertAdjacentHTML('afterbegin',terrain());
 for(const b of campus.querySelectorAll('.facility')){
  const kind=['control','hangar','contracts','lab','pad'].find(k=>b.classList.contains(k));
  b.querySelector('i').outerHTML=art(kind);
 }
}
export function updateSpaceCenter(map,game,panel){
 const body=game.base,site=S.launchSites(body)[0]||S.forBody(body)[0]||{lat:0,lon:0,name:'Reference site'},env=S.environment(body);
 const light=solarLighting(body,game.time,site);
 map.dataset.body=body;map.dataset.phase=light.phase;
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
