import {E} from './engineering.mjs';
import {partMesh,disposeTree} from './part-view.mjs';
// The renderer is isolated from blueprint state: all writes go through the graph API.
export async function createEngineeringView(host,callbacks){
 const T=await import('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js');
 const scene=new T.Scene();scene.background=new T.Color(0x101b26);const camera=new T.PerspectiveCamera(45,1,.05,200);
 const renderer=new T.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));host.replaceChildren(renderer.domElement);const canvas=renderer.domElement;canvas.style.touchAction='none';
 scene.add(new T.HemisphereLight(0xddeeff,0x243644,2.4));const sun=new T.DirectionalLight(0xffffff,3);sun.position.set(6,9,5);scene.add(sun);
 const grid=new T.GridHelper(40,40,0x3a5769,0x243c4c);scene.add(grid);const model=new T.Group(),ports=new T.Group();scene.add(model,ports);
 let yaw=.65,pitch=.2,distance=10,center=new T.Vector3(),state=null,dead=false,drag=null,hover=null,frame=0,rafPending=false;
 const ray=new T.Raycaster(),pointer=new T.Vector2();function paint(){rafPending=false;if(dead)return;camera.position.set(center.x+distance*Math.cos(pitch)*Math.sin(yaw),center.y+distance*Math.sin(pitch),center.z+distance*Math.cos(pitch)*Math.cos(yaw));camera.lookAt(center);renderer.render(scene,camera)}
 function queue(){if(!rafPending&&!dead){rafPending=true;frame=requestAnimationFrame(paint)}}
 function resize(){const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();queue()}
 const obs=new ResizeObserver(resize);obs.observe(host);
 function clear(g){for(const o of [...g.children]){disposeTree(o);g.remove(o)}}
 function update(next,fit=false){state=next;clear(model);clear(ports);const {layout,maxStage}=E.inspect(next.parts);for(const p of layout){const q=partMesh(T,p);q.traverse(o=>{if(o.isMesh&&p.id===next.selected){o.material.emissive?.setHex(0x226d72);o.material.emissiveIntensity=.75}});model.add(q)}
  for(const s of next.sockets){const q=new T.Mesh(new T.SphereGeometry(.12,12,8),new T.MeshBasicMaterial({color:0x62e5db,transparent:true,opacity:.85,depthTest:false}));q.position.set(...s.pos);q.userData.socket=s;q.renderOrder=10;ports.add(q)}
  if(next.mode!=='single'){const selected=layout.find(p=>p.id===next.selected)||layout[0],y=selected.pos[1];const axes=next.mode==='X'?[[1,0]]:next.mode==='Z'?[[0,1]]:next.mode==='both'?[[1,0],[0,1]]:Array.from({length:next.symmetry},(_,i)=>[Math.cos(i*2*Math.PI/next.symmetry),Math.sin(i*2*Math.PI/next.symmetry)]);for(const [x,z] of axes){const line=new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(-x*2.5,y,-z*2.5),new T.Vector3(x*2.5,y,z*2.5)]),new T.LineBasicMaterial({color:0xffb75e,transparent:true,opacity:.6}));model.add(line)}}
  const bottom=Math.min(...layout.map(p=>p.pos[1]-E.catalog[p.type].h/2)),top=Math.max(...layout.map(p=>p.pos[1]+E.catalog[p.type].h/2));grid.position.y=bottom-.2;if(fit||!state.initialized){center.set(0,(bottom+top)/2,0);distance=Math.max(6,(top-bottom)*1.6+2)}queue()
 }
 function pick(e){const b=canvas.getBoundingClientRect();if(!b.width||!b.height)return {};pointer.set((e.clientX-b.left)/b.width*2-1,-(e.clientY-b.top)/b.height*2+1);ray.setFromCamera(pointer,camera);const port=ray.intersectObjects(ports.children,false)[0];if(port)return {socket:port.object.userData.socket};const hit=ray.intersectObjects(model.children,true).find(h=>h.object.isMesh);let o=hit?.object;while(o&&o!==model&&!o.userData.part)o=o.parent;return {part:o?.userData.part}}
 canvas.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY,moved:false,button:e.button};canvas.setPointerCapture(e.pointerId)});
 canvas.addEventListener('pointermove',e=>{if(!drag){const p=pick(e);canvas.style.cursor=p.socket||p.part?'pointer':'grab';return}const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(Math.abs(dx)+Math.abs(dy)>2)drag.moved=true;if(drag.moved){yaw-=dx*.008;pitch=Math.max(-1.5,Math.min(1.5,pitch+dy*.008));drag.x=e.clientX;drag.y=e.clientY;queue()}});
 canvas.addEventListener('pointerup',e=>{if(drag&&!drag.moved&&drag.button===0){const p=pick(e);if(p.socket)callbacks.attach(p.socket);else if(p.part)callbacks.select(p.part)}drag=null});
 canvas.addEventListener('pointercancel',()=>drag=null);canvas.addEventListener('lostpointercapture',()=>drag=null);canvas.addEventListener('contextmenu',e=>e.preventDefault());canvas.addEventListener('wheel',e=>{e.preventDefault();distance=Math.max(2,Math.min(100,distance*Math.exp(e.deltaY*.001)));queue()},{passive:false});
 canvas.addEventListener('dragover',e=>{e.preventDefault();e.dataTransfer.dropEffect='copy'});canvas.addEventListener('drop',e=>{e.preventDefault();const p=pick(e),type=e.dataTransfer.getData('text/plain');if(p.socket)callbacks.attach(p.socket,type)});
 resize();return {update,fit(){if(state)update(state,true)},dispose(){dead=true;cancelAnimationFrame(frame);obs.disconnect();disposeTree(scene);renderer.dispose();renderer.forceContextLoss();canvas.remove()}}
}
