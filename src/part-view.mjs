// Shared procedural geometry for the editor and modular flight detail.
import {E} from './engineering.mjs';
export function partMesh(T,p){
 const c=E.catalog[p.type],group=new T.Group(),mat=(color,metalness=.35)=>new T.MeshStandardMaterial({color,metalness,roughness:.45});
 const metal=mat(0xc6d2d7),dark=mat(0x263a46),gold=mat(0xc4a36a),blue=mat(0x255d9f),glass=mat(0x397d9a,.65);
 function add(geo,m,x=0,y=0,z=0){const q=new T.Mesh(geo,m);q.position.set(x,y,z);group.add(q);return q}
 if(p.type==='pod'){add(new T.CylinderGeometry(.38,c.r,c.h,24),metal);add(new T.CylinderGeometry(.43,.55,.25,24),glass,0,.19,0);add(new T.CylinderGeometry(.73,.73,.10,24),dark,0,-.55,0)}
 else if(c.category==='Propellant'){add(new T.CylinderGeometry(c.r,c.r,c.h,24),metal);for(const y of [-c.h/2+.08,c.h/2-.08])add(new T.CylinderGeometry(c.r+.025,c.r+.025,.12,24),dark,0,y,0);add(new T.BoxGeometry(.12,c.h*.7,.025),gold,0,0,c.r)}
 else if(c.category==='Propulsion'){add(new T.CylinderGeometry(c.r*.7,c.r*.7,c.h*.35,16),gold,0,c.h*.30,0);add(new T.CylinderGeometry(c.r*.35,c.r,c.h*.72,20,true),dark,0,-c.h*.12,0)}
 else if(p.type==='decoupler'){add(new T.CylinderGeometry(c.r,c.r,c.h,16),gold);for(const y of [-c.h*.4,c.h*.4])add(new T.CylinderGeometry(c.r+.015,c.r+.015,.09,16),dark,0,y,0)}
 else if(p.type==='panel'){add(new T.BoxGeometry(.5,.08,.48),blue);for(let j=-1;j<=1;j++)add(new T.BoxGeometry(.015,.09,.48),metal,j*.15,0,0)}
 else if(p.type==='antenna'){add(new T.CylinderGeometry(.045,.045,.28,12),metal);add(new T.SphereGeometry(.18,16,8,0,Math.PI*2,0,Math.PI/2),gold,0,.10,0)}
 else if(p.type==='gear'){const leg=add(new T.CylinderGeometry(.06,.08,.6,12),dark);leg.rotation.z=-.25;add(new T.BoxGeometry(.3,.1,.28),metal,0,-.3,0)}
 else if(p.type==='chute'){add(new T.BoxGeometry(.36,.28,.36),gold);add(new T.BoxGeometry(.38,.07,.38),dark,0,.1,0)}
 else{add(new T.BoxGeometry(.48,.45,.48),metal);add(new T.BoxGeometry(.3,.23,.03),glass,0,0,.25)}
 group.position.set(...p.pos);group.rotation.y=-p.angle;group.userData={part:p.id,stage:p.stage,type:p.type};return group
}
export function disposeTree(root){const gs=new Set(),ms=new Set();root.traverse(o=>{if(o.geometry)gs.add(o.geometry);if(o.material)for(const m of Array.isArray(o.material)?o.material:[o.material])ms.add(m)});gs.forEach(g=>g.dispose());ms.forEach(m=>m.dispose())}
export function buildModel(T,parts){const {layout,maxStage}=E.inspect(parts),group=new T.Group(),flames=[];for(const p of layout){const mesh=partMesh(T,p);mesh.userData.flightStage=maxStage-p.stage;group.add(mesh);if(E.catalog[p.type].thrust){const flame=new T.Mesh(new T.ConeGeometry(.15,.9,16),new T.MeshBasicMaterial({color:0x73dfff,transparent:true,opacity:.8}));flame.rotation.z=Math.PI;flame.position.y=-E.catalog[p.type].h/2-.4;flame.visible=false;mesh.add(flame);flames.push({mesh,flame})}}return {group,flames}}
