import {S} from './surface.mjs';
// Pure deterministic visual-only height field in local scene units.
export function relief(body,x,z){const seed=[...body].reduce((a,c)=>a+c.charCodeAt(0),0),ice=['Europa','Enceladus'].includes(body),crater=['Moon','Mercury','Phobos','Deimos','Callisto'].includes(body),dune=body==='Titan';
 const n=Math.sin(x*.31+seed)*Math.cos(z*.25-seed)+.45*Math.sin(x*.79+z*.44+seed)+.18*Math.cos(z*1.4-x*.94);
 let y=n*(ice?.24:dune?.6:.42);
 if(crater){for(let i=0;i<7;i++){const cx=Math.sin(seed+i*12.49)*19,cz=Math.cos(seed+i*7.13)*18,r=2.5+i*.39,d=Math.hypot(x-cx,z-cz)/r;y+=-.62*Math.exp(-d*d*3)+.24*Math.exp(-((d-1)**2)*22)}}
 if(ice)y+=.13*Math.sin(z*1.1+Math.sin(x*.27)*4);if(dune)y+=.48*Math.sin(x*.37+z*.12);return y;
}
export function surfaceScenery(T){
 const root=new T.Group(),geo=new T.PlaneGeometry(80,80,72,72);geo.rotateX(-Math.PI/2);
 const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:1,metalness:0}),mesh=new T.Mesh(geo,mat);root.add(mesh);
 const horizon=new T.Mesh(new T.SphereGeometry(65,40,24),new T.MeshStandardMaterial({color:0x6c777e,roughness:1}));horizon.position.y=-68;root.add(horizon);
 const positions=geo.attributes.position,colors=new Float32Array(positions.count*3);geo.setAttribute('color',new T.BufferAttribute(colors,3));let last='';
 function update(body){if(body===last)return;last=body;const env=S.environment(body),base=new T.Color(env.ground),accent=new T.Color(env.accent),col=new T.Color();for(let i=0;i<positions.count;i++){const x=positions.getX(i),z=positions.getZ(i),height=relief(body,x,z);positions.setY(i,height);col.copy(base).lerp(accent,Math.max(0,Math.min(1,.38+height*.42+.12*Math.sin(x*.9+z*.8))));col.toArray(colors,i*3)}positions.needsUpdate=true;geo.attributes.color.needsUpdate=true;geo.computeVertexNormals();horizon.material.color.set(env.ground)}
 return {root,update};
}
