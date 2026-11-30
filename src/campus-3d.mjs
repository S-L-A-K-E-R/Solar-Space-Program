// Campus coordinates: +X east, +Z south, +Y up. No game-state writes.
// The mainland operations district is west, the launch complex is on the eastern island.
export const anchors={control:[-85,220],lab:[850,581],contracts:[-85,386],hangar:[585,386],pad:[1140,220],antenna:[220,-13]};
export const mainland=[[-305,720],[-350,530],[-337,350],[-285,205],[-290,55],[-245,-68],[-155,-146],[5,-184],[165,-164],[290,-180],[400,-145],[530,-155],[675,-122],[792,-83],[870,-16],[910,72],[915,155],[937,252],[954,348],[982,430],[1010,530],[976,662],[820,740],[525,786],[215,773],[-65,753]];
export const researchIsland=[[994,110],[1018,56],[1090,25],[1205,29],[1290,60],[1333,120],[1343,204],[1302,265],[1242,303],[1125,310],[1040,280],[993,241],[984,175]];
export const bridges=[[885,103,1035,103],[900,235,1035,235]];
export function inPolygon(x,z,polygon){
 let inside=false;
 for(let i=0,j=polygon.length-1;i<polygon.length;j=i++){const [a,b]=polygon[i],[c,d]=polygon[j];if((b>z)!==(d>z)&&x<(c-a)*(z-b)/(d-b)+a)inside=!inside}
 return inside;
}
export function onLand(x,z,margin=0){
 return [[0,0],[-margin,0],[margin,0],[0,-margin],[0,margin]].every(([dx,dz])=>[mainland,researchIsland].some(poly=>inPolygon(x+dx,z+dz,poly)));
}
export function mountainHeight(x,z,peaks){
 return peaks.reduce((h,[px,pz,sx,sz,peak])=>{const r=Math.hypot((x-px)/sx,(z-pz)/sz),f=Math.max(0,1-r);return Math.max(h,peak*f*(.76+.24*Math.cos((x-px)*.021+(z-pz)*.013)**2));},0);
}
export function routeAt(points,distance){
 const lengths=points.map(([x,z],i)=>Math.hypot(points[(i+1)%points.length][0]-x,points[(i+1)%points.length][1]-z));
 const total=lengths.reduce((a,b)=>a+b,0);
 if(!total)return {x:points[0][0],z:points[0][1],heading:0};
 let d=((distance%total)+total)%total;
 for(let i=0;i<points.length;i++){const len=lengths[i];if(!len)continue;
  if(d<len){const [x,z]=points[i],[a,b]=points[(i+1)%points.length];return {x:x+(a-x)*d/len,z:z+(b-z)*d/len,heading:Math.atan2(a-x,b-z)}}
  d-=len;
 }
 return {x:points[0][0],z:points[0][1],heading:0};
}
// Streets stay outside building footprints; the runway has its own taxiway.
export const roads=[[-205,103,1290,103],[-205,103,-205,405],[-205,235,1290,235],[-205,405,751,405],[100,103,100,405],[404,235,404,405],[751,103,751,405],[751,405,852,405],[852,405,852,446],[832,365,832,405],[702,330,751,330],[220,-20,220,103],[1290,103,1290,235]];
export const taxiway=[618,405,618,474];
export const vehicleRoutes=[
 [[-205,103],[100,103],[100,235],[-205,235]],
 [[-205,235],[404,235],[404,405],[-205,405]],
 [[751,108],[751,405],[852,405],[852,435],[844,435],[844,412],[743,412],[743,108]],
 [[751,103],[1290,103],[1290,235],[751,235]]
];
const roadRect=([a,b,c,d],width)=>[Math.min(a,c)-width/2,Math.min(b,d)-width/2,Math.max(a,c)+width/2,Math.max(b,d)+width/2];
export function onRoad(x,z,segments=roads,width=22){
 return segments.some(segment=>{const [a,b,c,d]=roadRect(segment,width);return x>=a&&x<=c&&z>=b&&z<=d});
}
// Tessellate the union, not overlapping strips: each road corner has one surface.
export function roadTiles(segments,width){
 const rects=segments.map(segment=>roadRect(segment,width));
 const xs=[...new Set(rects.flatMap(r=>[r[0],r[2]]))].sort((a,b)=>a-b);
 const zs=[...new Set(rects.flatMap(r=>[r[1],r[3]]))].sort((a,b)=>a-b);
 const tiles=[];
 for(let i=0;i<xs.length-1;i++)for(let j=0;j<zs.length-1;j++){
  const x=xs[i],z=zs[j],a=xs[i+1],b=zs[j+1];
  if(onRoad((x+a)/2,(z+b)/2,segments,width))tiles.push([x,z,a,b]);
 }
 return tiles;
}
export const plots=[[-200,115,228,122],[1020,105,244,128],[-197,280,224,112],[467,272,235,120],[738,425,219,157],[780,253,105,112],[365,135,78,100],[168,-99,104,75]];
const inside=(x,z,[a,b,w,h],m)=>x>a-m&&x<a+w+m&&z>b-m&&z<b+h+m;
// Keep the central utility corridor, coastal bend and launch approach clear.
const clearZones=[[350,245,110,145],[722,55,90,90],[760,376,165,85],[265,110,60,55]];
export function clearGround(x,z){
 return x>-330&&x<1340&&z>-180&&z<770&&!(z>445&&z<611&&x>-20&&x<765)&&!plots.some(p=>inside(x,z,p,18))&&!clearZones.some(p=>inside(x,z,p,8))&&!onRoad(x,z,[...roads,taxiway],54);
}
// Camera interpolation is independent of rendering and simulation state.
export function campusFocusPose(aspect,overviewDistance,progress){
 const t=Math.max(0,Math.min(1,progress)),u=t*t*(3-2*t);
 const d=520,halfWidth=d*Math.tan(21*Math.PI/180)*aspect;
 // Leave the actual research building visible to the left of its central console.
 const x=anchors.lab[0]-550+Math.min(320,halfWidth*.76),z=anchors.lab[1]-300-65;
 const mix=(a,b)=>a+(b-a)*u;
 return {position:[mix(0,x),mix(overviewDistance*.43,d*.55),mix(overviewDistance-35,z+d)],target:[mix(0,x),mix(25,35),mix(-35,z)]};
}
export async function createCampus3D(campus,onReady,onFailure){
 const T=await import('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js');
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(42,1,2,15000);
 const overviewCamera=camera.clone();
 const renderer=new T.WebGLRenderer({antialias:true,powerPreference:'low-power'});
 renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5));
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
 renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;
 const canvas=renderer.domElement;canvas.className='campus-canvas';canvas.setAttribute('aria-hidden','true');campus.prepend(canvas);
 const world=new T.Group();world.position.set(-550,0,-300);scene.add(world);
 const ambient=new T.HemisphereLight(0xcce7ff,0x53604d,1);scene.add(ambient);
 const sun=new T.DirectionalLight(0xffffff,2.8);sun.castShadow=true;scene.add(sun,sun.target);
 Object.assign(sun.shadow.camera,{left:-1050,right:1050,top:1050,bottom:-1050,near:1,far:4400});sun.shadow.camera.updateProjectionMatrix();
 sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.00025;sun.shadow.normalBias=1;
 const mats=new Map();
 const mat=(color,extra={})=>{const key=JSON.stringify([color,extra]);if(!mats.has(key))mats.set(key,new T.MeshStandardMaterial({color,roughness:.84,...extra}));return mats.get(key)};
 const cube=new T.BoxGeometry(1,1,1),cylinder=new T.CylinderGeometry(1,1,1,16),cone=new T.ConeGeometry(1,1,10),sphere=new T.IcosahedronGeometry(1,1);
 const m={concrete:mat(0x889492),road:mat(0x455259),edge:mat(0x73817c),paint:mat(0xd8d6b7),white:mat(0xd1d9d9),steel:mat(0x637b86),dark:mat(0x263b49),roof:mat(0x9fb3bd),orange:mat(0xc78a48),glass:mat(0x426879,{roughness:.35}),panel:mat(0x224965,{metalness:.45,roughness:.35}),rubber:mat(0x1e262a),ground:mat(0x536c52),rock:mat(0xa09c8d),water:mat(0x427b91,{roughness:.32}),sand:mat(0xa6b8a0)};
 const glow=mat(0xe2c28c,{emissive:0xffc56d,emissiveIntensity:0}),blue=mat(0x8ebac5,{emissive:0x71dcff,emissiveIntensity:0}),red=mat(0xb95645,{emissive:0xff4232,emissiveIntensity:0});
 function mesh(g,material,x,y,z,sx,sy,sz,parent=world,shadow=true){const o=new T.Mesh(g,material);o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.castShadow=shadow;o.receiveShadow=true;parent.add(o);return o}
 const box=(x,z,w,d,h,material,bottom=0,parent=world,shadow=true)=>mesh(cube,material,x,bottom+h/2,z,w,h,d,parent,shadow);
 const cyl=(x,z,r,h,material,bottom=0,parent=world)=>mesh(cylinder,material,x,bottom+h/2,z,r,h,r,parent);
 const group=(x=0,z=0,y=0,parent=world)=>{const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g};
 function strip(x,z,a,b,width,material,y=.2,parent=world){const o=box((x+a)/2,(z+b)/2,Math.hypot(a-x,b-z),width,.18,material,y,parent,false);o.rotation.y=-Math.atan2(b-z,a-x);return o}
 const earth=group(),other=group();
 // One ocean below the land. No nearly coplanar shore/water overlays.
 box(550,300,22000,22000,2,m.water,-11,earth,false);
 box(550,300,11000,11000,2,m.ground,-2,other,false);
 const coastMaterial=mat(0xc0b58a,{side:T.DoubleSide});
 function land(poly,center,material,parent=earth){
  const shape=new T.Shape();poly.forEach(([x,z],i)=>i?shape.lineTo(x,-z):shape.moveTo(x,-z));shape.closePath();
  const top=new T.Mesh(new T.ShapeGeometry(shape),material);top.rotation.x=-Math.PI/2;top.receiveShadow=true;parent.add(top);
  // Sloping beach strip, ending just below the single ocean surface.
  const [cx,cz]=center,outer=poly.map(([x,z])=>[cx+(x-cx)*1.045,cz+(z-cz)*1.045]),vertices=[];
  for(let i=0;i<poly.length;i++){const j=(i+1)%poly.length,[a,b]=poly[i],[c,d]=poly[j],[e,f]=outer[i],[g,h]=outer[j];vertices.push(a,0,b,e,-10,f,c,0,d,c,0,d,e,-10,f,g,-10,h)}
  const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geometry.computeVertexNormals();
  const beach=new T.Mesh(geometry,coastMaterial);beach.receiveShadow=true;parent.add(beach);
 }
 land(mainland,[320,280],m.ground);land(researchIsland,[1160,165],m.ground);
 // Bridges share the road elevation, but have physical decks, abutments and piers.
 for(const [x,z,a] of bridges){
  box((x+a)/2,z,a-x+12,35,3.8,m.concrete,-3.15,earth);
  for(const px of [x+15,(x+a)/2,a-15])for(const dz of [-9,9])box(px,z+dz,7,7,10,m.steel,-9,earth);
  for(const side of [-1,1]){const zz=z+side*16;
   for(let xx=x;xx<=a;xx+=12)box(xx,zz,1.3,1.3,4,m.steel,.65,earth);
   strip(x,zz,a,zz,1.4,m.white,4.4,earth);
   strip(x,zz,a,zz,1,m.steel,2.4,earth);
  }
 }
 // Far rugged islands form a layered mountain skyline without covering the campus.
 const ridges=[
  {x:-1850,z:-2400,w:3000,d:1150,peaks:[[-2850,-2460,800,540,470],[-2050,-2520,750,530,680],[-1360,-2350,800,460,410],[-850,-2520,620,470,510]]},
  {x:1150,z:-2820,w:3700,d:1500,peaks:[[-180,-2800,760,620,510],[470,-2870,680,650,760],[1120,-3010,840,620,590],[1820,-2860,680,650,870],[2580,-2750,800,600,520]]}
 ];
 const mountainMaterial=mat(0xffffff,{vertexColors:true,roughness:1});
 for(const r of ridges){
  const geometry=new T.PlaneGeometry(r.w,r.d,65,30);geometry.rotateX(-Math.PI/2);const pos=geometry.attributes.position,colors=[];
  const baseColor=new T.Color(0x52766a),peakColor=new T.Color(0x9ca6a0),rockColor=new T.Color(0x687f76);
  for(let i=0;i<pos.count;i++){
   const x=pos.getX(i)+r.x,z=pos.getZ(i)+r.z,h=mountainHeight(x,z,r.peaks),noise=(Math.sin(x*.045)*Math.cos(z*.037)+Math.sin(z*.081+x*.029))*8;
   pos.setY(i,-12+Math.max(0,h+noise*Math.min(1,h/40)));
   const color=baseColor.clone().lerp(rockColor,Math.min(1,h/300)).lerp(peakColor,Math.max(0,(h-420)/580));colors.push(color.r,color.g,color.b);
  }
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));geometry.computeVertexNormals();
  const mountain=new T.Mesh(geometry,mountainMaterial);mountain.position.set(r.x,0,r.z);earth.add(mountain);
 }
 for(const [x,z,w,d] of plots)box(x+w/2,z+d/2,w,d,.65,m.concrete,0,world,false);
 // Pave above the apron surface (y=.65), with seamless corner and T-junction unions.
 function roadSurface(segments,width,y,material){
  const vertices=[];
  for(const [x,z,a,b] of roadTiles(segments,width))vertices.push(x,y,z,x,y,b,a,y,b,x,y,z,a,y,b,a,y,z);
  const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geometry.computeVertexNormals();
  const surface=new T.Mesh(geometry,material);surface.receiveShadow=true;world.add(surface);
 }
 const paved=[...roads,taxiway];
 roadSurface(paved,31,.70,m.edge);roadSurface(paved,22,.74,m.road);
 for(const segment of roads){
  const [x,z,a,b]=segment,len=Math.hypot(a-x,b-z),others=paved.filter(r=>r!==segment);
  for(let j=10;j+8<len-4;j+=24){
   const u=(j+4)/len,px=x+(a-x)*u,pz=z+(b-z)*u;
   if(onRoad(px,pz,others,34))continue; // no stray stripes through intersections
   strip(x+(a-x)*j/len,z+(b-z)*j/len,x+(a-x)*(j+8)/len,z+(b-z)*(j+8)/len,1,m.paint,.76);
  }
 }
 // A separate marked taxiway, never used by ambient road traffic.
 strip(618,426,618,463,1.3,m.orange,.76);
 for(const z of [448,452])strip(610,z,626,z,1.5,m.orange,.76);
 // Short paved entrances, not disconnected roads pointing at the runway.
 for(const x of [-85,585])box(x,397,24,17,.67,m.concrete,0,world,false);
 const runway=group(380,530,.7);runway.rotation.y=6*Math.PI/180;
 box(0,0,700,84,.5,m.edge,0,runway,false);box(0,0,684,70,.4,m.road,.5,runway,false);
 for(let x=-280;x<300;x+=48)box(x,0,22,2,.12,m.paint,1,runway,false);
 for(const x of [-302,302])for(let i=-2;i<=2;i++)for(const z of [-20,20])box(x+i*6,z,3,17,.12,m.paint,1,runway,false);
 for(let x=-285;x<=300;x+=48)for(const z of [-37,37])box(x,z,2.4,2.4,1.2,blue,1,runway,false);
 function building(x,z,w,d,h,material=m.white,bottom=1){
  box(x,z,w,d,h,material,bottom);box(x,z,w+4,d+4,3,m.roof,bottom+h);
  for(let i=-w/2+12;i<w/2-6;i+=15)box(x+i,z+d/2+.7,9,1,8,glow,bottom+h*.48);
  for(let i=-d/2+12;i<d/2-6;i+=17)box(x+w/2+.7,z+i,1,9,8,glow,bottom+h*.48);
 }
 function dish(x,z,y,r){cyl(x,z,2,9,m.steel,y);const o=mesh(sphere,m.white,x,y+12,z,r,2,r);o.rotation.z=.42;const arm=box(x+3,z,1.3,1.3,8,m.steel,y+12);arm.rotation.z=-.4;mesh(sphere,red,x+5,y+20,z,1.8,1.8,1.8)}
 // Mission control is a distinct tall operations tower in the western district.
 building(-85,169,142,72,26);building(-64,157,56,40,65,m.steel,29);
 box(-64,178,48,1.2,15,m.glass,69);box(-64,157,63,46,3,m.roof,96);
 for(let y=42;y<=86;y+=11)box(-36,157,1.5,26,4,m.glass,y);
 dish(-64,155,99,12);dish(-134,160,29,10);
 box(-108,169,4,43,29,m.dark,28);
 building(-85,326,136,65,25);building(-85,327,75,42,12,m.steel,29);box(-85,361,26,1.4,19,m.glass,1);box(-85,370,46,20,3,m.orange,23);for(const x of [-106,-64])box(x,377,2,2,23,m.steel,1);
 {
 const before=new Set(world.children);
 building(1125,164,139,70,30);building(1090,158,51,48,31,m.steel,34);dish(1090,158,68,11);
 // The observatory is part of the mainland research campus.
 cyl(1180,162,38,27,m.white,1);cyl(1180,162,36,14,m.steel,28);
 const dome=mesh(new T.SphereGeometry(1,40,20,0,Math.PI*2,0,Math.PI/2),mat(0x345e78,{metalness:.5,roughness:.19}),1180,42,162,36,36,36);dome.castShadow=true;
 const ribGeometry=new T.TorusGeometry(36,.65,5,28,Math.PI/2);
 for(let j=0;j<8;j++){const rib=group(1180,162,42);rib.rotation.y=j*Math.PI/4;mesh(ribGeometry,m.steel,0,0,0,1,1,1,rib);}
 cyl(1180,162,36.5,2,m.steel,42);box(1180,162,3,34,1.2,m.roof,77);
 for(const x of [1045,1250])box(x,215,18,14,.68,m.concrete,0,world,false);
 for(const child of world.children)if(!before.has(child)){child.position.x+=-290;child.position.z+=341;}
 }
 // Assembly hangar adjacent to the rollout corridor.
 box(585,325,167,84,61,m.white,1);box(585,325,175,88,5,m.roof,62);
 box(585,368,139,2,46,m.dark,1);box(585,369.2,128,2,40,m.steel,2);
 for(let x=527;x<=645;x+=13)box(x,371,1.3,1,40,m.roof,2);
 box(585,370,153,2,5,m.orange,48);for(let x=520;x<660;x+=19)box(x,370,10,2,4,glow,54);
 // Launch complex and gantry.
 {
 const before=new Set(world.children);
 cyl(850,505,46,3,m.edge,1);cyl(850,505,33,1,m.dark,4);
 for(let i=0;i<4;i++){const a=i*Math.PI/2;box(850+Math.cos(a)*39,505+Math.sin(a)*39,6,6,1.5,blue,3)}
 for(const x of [795,809])for(const z of [485,499])box(x,z,2.6,2.6,88,m.steel,1);
 for(let y=5;y<88;y+=12){box(802,492,17,17,1.4,m.white,y);for(const s of [-1,1]){const o=box(802,492+s*7,1.5,1.5,19,m.steel,y);o.rotation.z=s*.7}}
 box(826,492,38,6,3,m.orange,56);box(802,492,18,18,3,m.roof,89);box(802,492,3,3,4,red,92);
 cyl(850,505,8,57,m.white,5);cyl(850,505,8.2,5,m.orange,33);mesh(cone,m.white,850,71,505,8,18,8);
 for(let i=0;i<4;i++){const a=i*Math.PI/2;const fin=box(850+Math.sin(a)*9,505+Math.cos(a)*9,3,11,15,m.steel,6);fin.rotation.y=a}
 building(914,551,43,28,14);
 for(const child of world.children)if(!before.has(child)){child.position.x+=290;child.position.z+=-341;}
 }
 // Four tanks in a fenced yard; solar panels in a separate utility plot.
 for(const x of [807,851])for(const z of [283,324]){cyl(x,z,13,22,m.white,2);mesh(sphere,m.white,x,24,z,13,5,13);cyl(x,z,13.5,2,m.steel,8)}
 for(const x of [807,851])strip(x,283,x,342,2.5,m.orange,1);strip(807,342,851,342,2.5,m.orange,1);
 for(const [x,z,a,b] of [[783,256,883,256],[783,256,783,362],[883,256,883,362],[783,362,823,362],[843,362,883,362]]){
  const len=Math.hypot(a-x,b-z);for(let d=0;d<=len;d+=10)box(x+(a-x)*d/len,z+(b-z)*d/len,1.2,1.2,6,m.steel,1);strip(x,z,a,b,.8,m.white,6);strip(x,z,a,b,.8,m.white,3)}
 building(404,154,54,24,12);
 for(const x of [384,420])for(const z of [187,215]){box(x,z,2,2,7,m.steel,1);const g=group(x,z,8);g.rotation.x=-.42;box(0,0,29,19,1.1,m.panel,0,g);for(let i=-10;i<=10;i+=5)box(i,0,.35,19,.2,m.steel,1.2,g,false);box(0,0,29,.45,.2,m.steel,1.2,g,false)}
 // Earth Deep Signal station: construction foundation becomes a parabolic reflector.
 const station=group(220,-60,1,earth),stationBuilt=group(0,0,0,station),stationLocked=group(0,0,0,station);
 cyl(0,0,31,2,m.edge,0,station);cyl(0,0,25,2,m.concrete,2,station);box(0,38,12,10,.5,m.concrete,0,station,false);
 for(const x of [-23,23])for(const z of [-19,19])box(x,z,3,3,5,m.orange,3,stationLocked);
 box(0,0,32,26,4,m.steel,4,stationLocked);
 cyl(0,0,12,9,m.steel,4,stationBuilt);cyl(0,0,6,25,m.white,12,stationBuilt);box(0,0,18,16,6,m.steel,35,stationBuilt);
 const reflector=group(0,0,42,stationBuilt);reflector.rotation.x=.88;reflector.rotation.z=-.20;
 const profile=Array.from({length:17},(_,i)=>new T.Vector2(i*2,14*(i/16)**2));
 mesh(new T.LatheGeometry(profile,40),mat(0xc9d9db,{metalness:.25,roughness:.45,side:T.DoubleSide}),0,0,0,1,1,1,reflector);
 const rim=mesh(new T.TorusGeometry(32,.75,8,48),m.steel,0,14,0,1,1,1,reflector);rim.rotation.x=Math.PI/2;
 function brace(a,b,parent){const start=new T.Vector3(...a),end=new T.Vector3(...b),v=end.clone().sub(start),mid=start.clone().add(end).multiplyScalar(.5),o=mesh(cylinder,m.steel,mid.x,mid.y,mid.z,.8,v.length(),.8,parent);o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize())}
 for(let j=0;j<4;j++){const a=j*Math.PI/2;brace([Math.cos(a)*29,12,Math.sin(a)*29],[0,30,0],reflector)}
 cyl(0,0,2.1,5,m.dark,27,reflector);mesh(sphere,red,0,32,0,1.6,1.6,1.6,reflector);stationBuilt.visible=false;
 const trees=[],rocks=[];
 // Deterministic, instanced landscaping; never plant in the ocean or on roads.
 for(let i=0;i<1500;i++){const x=-325+i*137.51%1660,z=-175+i*91.73%940;if(!clearGround(x,z))continue;
  if(onLand(x,z,8)&&!trees.some(p=>Math.hypot(p[0]-x,p[1]-z)<15))trees.push([x,z,5+i%6]);
  if(i%4===0)rocks.push([x,z,2+i%5]);
 }
 function instances(g,material,positions,parent,transform){const batch=new T.InstancedMesh(g,material,positions.length),o=new T.Object3D();
  positions.forEach((p,i)=>{transform(o,p,i);o.updateMatrix();batch.setMatrixAt(i,o.matrix)});batch.castShadow=true;batch.receiveShadow=true;parent.add(batch);return batch}
 instances(cylinder,mat(0x715b43),trees,earth,(o,[x,z,r])=>{o.position.set(x,r*.65,z);o.scale.set(r*.16,r*1.3,r*.16)});
 const leaves=instances(sphere,mat(0x567d49),trees,earth,(o,[x,z,r],i)=>{o.position.set(x,r*1.5,z);o.scale.set(r*.85,r*1.12,r*.85);o.rotation.y=i*1.4});
 trees.forEach((_,i)=>leaves.setColorAt(i,new T.Color([0x95ac83,0xc0cd9d,0x799a70][i%3])));
 instances(sphere,m.rock,rocks,other,(o,[x,z,r],i)=>{o.position.set(x,r*.25,z);o.scale.set(r,r*.6,r*.8);o.rotation.y=i});
 // The distant mountain mesh replaces the old row of small hills.
 const lights=[];
 for(const [x,z] of [[-185,85],[-85,85],[119,85],[350,85],[458,85],[714,85],[771,195],[771,286],[771,365],[870,427],[-85,423],[640,430],[364,254],[448,254],[468,423],[716,423],[789,253],[879,365],[1050,85],[1240,85],[1050,253],[1240,253]]){
  cyl(x,z,.8,12,m.steel,1);box(x+2,z,5,2,1,m.steel,12);box(x+4,z,2,2,.7,glow,11.4)}
 for(const [x,z] of [[-85,215],[1140,194],[-85,365],[585,375],[850,556],[832,343],[220,-31]]){const l=new T.PointLight(0xffd3a0,0,105,2);l.position.set(x,19,z);world.add(l);lights.push(l)}
 function vehicle(color,truck=false){const g=group();box(0,0,truck?7:5,truck?14:9,2.8,mat(color),1.3,g);box(0,truck?4:0,4.5,4,2.6,m.glass,4,g);
  if(truck)box(0,-3,6,7,4,m.roof,4,g);
  for(const x of [-2.6,2.6])for(const z of [-3,3]){const wheel=cyl(x,z,1.4,1.1,m.rubber,.15,g);wheel.rotation.z=Math.PI/2;wheel.position.y=1.35}
  for(const x of [-1.6,1.6])box(x,truck?7.2:4.7,.9,.5,.8,glow,2,g,false);return g}
 for(const [x,z] of [[-171,218],[-144,218],[1043,218],[1068,218],[-168,375],[493,375]]){const car=vehicle(0x819eab);car.position.set(x,.8,z);car.rotation.y=Math.PI/2;for(let i=-1;i<=1;i++)box(x+i*10,z,.5,14,.1,m.paint,.7,world,false)}
 const loops=vehicleRoutes;
 const actors=[];
 for(let i=0;i<8;i++)actors.push({g:vehicle([0xd4aa63,0xc1d0d2,0x7895a6][i%3],i%2===0),path:loops[i%loops.length],speed:13+i%3*3,offset:i*113});
 function person(i){const g=group(),suit=mat([0xe1b76b,0xd1dbe2,0x86b1bb][i%3]);
  box(0,0,2.1,1.25,2.6,suit,2.2,g);mesh(sphere,m.white,0,5.45,0,.88,.88,.88,g);box(0,.75,1.1,.3,.75,m.dark,5.05,g);
  const legs=[-1,1].map(s=>{const p=group(s*.55,0,2.2,g);box(0,0,.7,.75,2,suit,-2,p);return p});
  const arms=[-1,1].map(s=>{const p=group(s*1.3,0,4.5,g);box(0,0,.65,.7,1.9,suit,-1.9,p);return p});return {g,legs,arms}}
 const footpaths=[[[-130,210],[-2,210],[-2,222],[-130,222]],[[1090,210],[1234,210],[1234,222],[1090,222]],[[-175,381],[3,381],[3,389],[-175,389]],[[480,381],[695,381],[695,389],[480,389]],[[775,438],[837,438],[837,448],[775,448]],[[170,-34],[204,-34],[204,-27],[170,-27]]];
 for(const path of footpaths)for(let i=0;i<path.length;i++)strip(...path[i],...path[(i+1)%path.length],2.7,m.edge,.80);
 for(let i=0;i<22;i++){const actor=person(i);actor.g.scale.setScalar(1.25);actors.push({...actor,path:footpaths[i%footpaths.length],speed:3.1+i%4*.45,offset:i*31.7,earthOnly:i%footpaths.length===5})}
 let frame=0,last=0,elapsed=0,visible=false,ready=false,dead=false,dirty=true;
 const motion=window.matchMedia('(prefers-reduced-motion: reduce)'),buttons=[...campus.querySelectorAll('.facility')];
 const mini=campus.parentElement.querySelector('.campus-mini-canvas');
 let overviewDistance=850,focusTarget=0,focusProgress=0,previewDirty=true;
 function setFocus(active){const target=active?1:0;if(target===focusTarget)return;focusTarget=target;if(motion.matches){focusProgress=target;applyCamera()}previewDirty=true;dirty=true;queue()}
 function applyCamera(){const pose=campusFocusPose(camera.aspect,overviewDistance,focusProgress);camera.position.set(...pose.position);camera.lookAt(...pose.target);camera.updateMatrixWorld();
  for(const button of buttons){const key=Object.keys(anchors).find(k=>button.classList.contains(k));if(!key)continue;const [x,z]=anchors[key],p=new T.Vector3(x-550,7,z-300).project(camera);button.style.setProperty('--campus-x',((p.x+1)*50)+'%');button.style.setProperty('--campus-y',((1-p.y)*50)+'%')}
 }
 function layout(){const w=campus.clientWidth,h=campus.clientHeight;if(!w||!h)return false;
  renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();overviewCamera.aspect=w/h;overviewCamera.updateProjectionMatrix();
  // Fit the whole campus at every aspect ratio, with a shallower perspective.
  const bounds=[[-760,0,-197],[740,0,-197],[-760,0,110],[740,0,0],[-550,0,310],[420,100,290],[-635,124,-131],[-330,115,-360],[630,85,-138]];
  let distance=850;for(let i=0;i<60;i++){overviewCamera.position.set(0,distance*.43,distance-35);overviewCamera.lookAt(0,25,-35);overviewCamera.updateMatrixWorld();if(bounds.every(p=>{const v=new T.Vector3(...p).project(overviewCamera);return Math.abs(v.x)<.88&&v.y>-.86&&v.y<.78&&v.z>-1&&v.z<1}))break;distance*=1.045;}
  overviewDistance=distance;const pose=campusFocusPose(camera.aspect,overviewDistance,0);overviewCamera.position.set(...pose.position);overviewCamera.lookAt(...pose.target);overviewCamera.updateMatrixWorld();applyCamera();
  previewDirty=true;dirty=true;return true}
 function drawOverview(){if(!mini||!focusTarget||!previewDirty)return;previewDirty=false;
  const ctx=mini.getContext('2d');if(!ctx)return;
  mini.width=320;mini.height=Math.max(1,Math.round(320/camera.aspect));
  renderer.render(scene,overviewCamera);ctx.drawImage(canvas,0,0,mini.width,mini.height);mini.dataset.ready='true';
 }
 function update(light,body,env,antennaUnlocked=false){if(dead)return;const day=light.daylight,night=light.lamps,warm=light.warm;
  earth.visible=body==='Earth';other.visible=!earth.visible;stationBuilt.visible=antennaUnlocked;stationLocked.visible=!antennaUnlocked;for(const a of actors)if(a.earthOnly)a.g.visible=earth.visible;m.ground.color.set(env.ground);m.rock.color.set(env.accent);
  const sky=body==='Earth'?new T.Color(0x0b1629).lerp(new T.Color(0x9ac4df),day).lerp(new T.Color(0xe6a16c),warm*.32):new T.Color(0x101523).lerp(new T.Color(env.ground),day*.27);scene.background=sky;scene.fog=body==='Earth'?new T.Fog(sky,2300,7600):null;ambient.intensity=.19+day*.85;ambient.color.setRGB(.70+.3*day,.78+.17*day,1);
  sun.position.set(light.sunEast*1650,Math.max(.04,light.sunUp)*1650,-light.sunNorth*1650);
  sun.color.setRGB(1,1-.37*warm,1-.65*warm);sun.intensity=2.8*Math.max(0,Math.min(1,light.sunUp*5));sun.castShadow=light.sunUp>.015;
  glow.emissiveIntensity=night*2.3;blue.emissiveIntensity=night*2.6;red.emissiveIntensity=.35+night*1.5;
  for(const l of lights)l.intensity=night*8500;previewDirty=true;dirty=true;queue()}
 function draw(now){frame=0;if(dead||!visible||document.hidden||!campus.clientWidth||!campus.clientHeight){last=0;return}
  try{if(!ready&&!layout())return;if(!last)last=now;
   if(dirty||(!motion.matches&&now-last>=40)){const dt=motion.matches?0:Math.min(.1,(now-last)/1000);last=now;elapsed+=dt;
    if(focusProgress!==focusTarget){focusProgress=motion.matches?focusTarget:focusTarget>focusProgress?Math.min(focusTarget,focusProgress+dt/.85):Math.max(focusTarget,focusProgress-dt/.85);applyCamera()}
    for(const a of actors){const p=routeAt(a.path,a.offset+elapsed*a.speed);a.g.position.set(p.x,a.legs?1.0:.8,p.z);a.g.rotation.y=p.heading;
     if(a.legs){const s=motion.matches?0:Math.sin(elapsed*a.speed*2.15+a.offset)*.55;a.legs[0].rotation.x=s;a.legs[1].rotation.x=-s;a.arms[0].rotation.x=-s;a.arms[1].rotation.x=s}}
    drawOverview();renderer.render(scene,camera);dirty=false;if(!ready){ready=true;onReady()}}
   if(!motion.matches||dirty)queue();
  }catch(error){fail(error)}}
 function queue(){if(!dead&&visible&&!document.hidden&&!frame)frame=requestAnimationFrame(draw)}
 function stop(){if(frame)cancelAnimationFrame(frame);frame=0;last=0}
 const resize=new ResizeObserver(()=>{if(!dead&&layout())queue()});
 const visibility=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;if(visible){dirty=true;queue()}else stop()});
 function documentVisibility(){if(document.hidden)stop();else{dirty=true;queue()}}
 function preference(){if(motion.matches){focusProgress=focusTarget;applyCamera()}dirty=true;queue()}
 function lost(e){e.preventDefault();fail(new Error('WebGL context lost'))}
 function fail(error){if(dead)return;dead=true;stop();resize.disconnect();visibility.disconnect();document.removeEventListener('visibilitychange',documentVisibility);motion.removeEventListener('change',preference);canvas.removeEventListener('webglcontextlost',lost);
  const geometries=new Set();scene.traverse(o=>{if(o.isInstancedMesh)o.dispose();if(o.geometry)geometries.add(o.geometry)});for(const g of geometries)g.dispose();for(const material of mats.values())material.dispose();sun.shadow.dispose();renderer.dispose();canvas.remove();onFailure(error)}
 canvas.addEventListener('webglcontextlost',lost);resize.observe(campus);visibility.observe(campus);document.addEventListener('visibilitychange',documentVisibility);motion.addEventListener('change',preference);
 return {update,setFocus};
}
