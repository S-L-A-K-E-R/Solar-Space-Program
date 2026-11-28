function archive(storage,G,now=()=>Date.now(),id=()=>globalThis.crypto?.randomUUID?.()||`${Date.now()}-${Math.random()}`){
 const KEY='solar-explorers.archive.v1',MAX=20,clone=x=>JSON.parse(JSON.stringify(x)),name=x=>String(x||'').trim().slice(0,60)||'Untitled expedition';
 let raw=null,state=null,blocked=null;
 function validGame(g){return G.valid(g)}
 function checked(g){if(!validGame(g))throw Error('Invalid game save.');const copy=clone(g);if(!validGame(copy))throw Error('Game cannot be serialized safely.');return copy}
 function envelope(x){return x?.version===1&&Array.isArray(x.slots)&&x.slots.length>0&&x.slots.length<=MAX&&new Set(x.slots.map(s=>s?.id)).size===x.slots.length&&x.slots.every(s=>s&&typeof s.id==='string'&&typeof s.name==='string'&&Number.isFinite(s.updated)&&validGame(s.game)&&(!s.checkpoint||validGame(s.checkpoint)))&&x.slots.some(s=>s.id===x.active)}
 function slot(g,label){return {id:id(),name:name(label),updated:now(),game:checked(g),checkpoint:null}}
 function write(next){if(blocked)throw Error(blocked);if(!envelope(next))throw Error('Invalid archive; previous save preserved.');if(storage.getItem(KEY)!==raw)throw Error('Archive changed in another tab. Export your current game and reload before saving.');const encoded=JSON.stringify(next);storage.setItem(KEY,encoded);raw=encoded;state=next}
 function boot(){try{raw=storage.getItem(KEY);if(raw!==null){const x=JSON.parse(raw);if(!envelope(x))throw Error('Archive is damaged. Existing data has been preserved.');state=x;return load()}const old=storage.getItem(G.KEY);const g=old===null?G.fresh():JSON.parse(old);if(!validGame(g))throw Error('Legacy save is damaged. Existing data has been preserved.');const s=slot(g,old===null?'First expedition':'Migrated expedition');write({version:1,active:s.id,slots:[s]});return load()}catch(e){blocked='Local archive unavailable: '+e.message;return G.fresh()}}
 function load(){return G.migrate(checked(state.slots.find(s=>s.id===state.active).game))}
 function active(){return state?.active||null}
 function list(){return (state?.slots||[]).map(({game,checkpoint,...s})=>({...s,mode:game.mode,time:game.time,fleet:game.fleet.length,progress:game.progress,checkpoint:!!checkpoint}))}
 function save(g){if(!state||blocked)throw Error(blocked||'Archive unavailable');if(storage.getItem(KEY)!==raw)throw Error('Archive changed in another tab. Export your current game and reload before saving.');const s=state.slots.find(s=>s.id===state.active);if(JSON.stringify(s.game)===JSON.stringify(g))return;const next=clone(state),v=next.slots.find(s=>s.id===next.active);v.game=checked(g);v.updated=now();write(next)}
 function add(g,label){if(!state||blocked)throw Error(blocked||'Archive unavailable');if(state.slots.length>=MAX)throw Error('20-slot limit reached. Export and remove an unused slot first.');const next=clone(state),s=slot(g,label);next.slots.push(s);next.active=s.id;write(next);return load()}
 function switchTo(key){if(!state||blocked)throw Error(blocked||'Archive unavailable');const next=clone(state);if(!next.slots.some(s=>s.id===key))throw Error('Save not found');next.active=key;write(next);return load()}
 function rename(key,label){if(!state||blocked)throw Error(blocked||'Archive unavailable');const next=clone(state),s=next.slots.find(s=>s.id===key);if(!s)throw Error('Save not found');s.name=name(label);write(next)}
 function checkpoint(g){if(!state||blocked)throw Error(blocked||'Archive unavailable');const next=clone(state),s=next.slots.find(s=>s.id===next.active);s.game=checked(g);s.checkpoint=checked(g);s.updated=now();write(next)}
 function restore(key){if(!state||blocked)throw Error(blocked||'Archive unavailable');const s=state.slots.find(s=>s.id===key);if(!s?.checkpoint)throw Error('No checkpoint');return add(s.checkpoint,s.name+' · checkpoint')}
 function remove(key){if(!state||blocked)throw Error(blocked||'Archive unavailable');if(!state.slots.some(s=>s.id===key))throw Error('Save not found');if(key===state.active)throw Error('Switch to another expedition first.');const next=clone(state);next.slots=next.slots.filter(s=>s.id!==key);write(next)}
 function get(key){const s=state?.slots.find(s=>s.id===key);if(!s)throw Error('Save not found');return checked(s.game)}
 // Explicit recovery only: caller must offer a raw backup and confirmation.
 function recover(g,label){if(!blocked)throw Error('Archive is not blocked; import into a new slot instead.');const s=slot(g,label),next={version:1,active:s.id,slots:[s]};if(!envelope(next))throw Error('Invalid recovery archive.');if(storage.getItem(KEY)!==raw)throw Error('Archive changed in another tab. Reload first.');const encoded=JSON.stringify(next);storage.setItem(KEY,encoded);raw=encoded;state=next;blocked=null;return load()}
 function isArchive(x){try{return envelope(x)}catch{return false}}
 function importArchive(x){if(!isArchive(x))throw Error('Invalid full archive.');const imported=clone(x);if(blocked){if(storage.getItem(KEY)!==raw)throw Error('Archive changed in another tab. Reload first.');const encoded=JSON.stringify(imported);storage.setItem(KEY,encoded);raw=encoded;state=imported;blocked=null;return load()}if(!state)throw Error('Archive unavailable');if(state.slots.length+imported.slots.length>MAX)throw Error('Import exceeds the 20-slot limit. Export and remove unused slots first.');const next=clone(state);for(const s of imported.slots){const old=s.id;s.id=id();next.slots.push(s);if(old===imported.active)next.active=s.id}write(next);return load()}
 function issue(){return blocked}
 function rawBackup(){return storage.getItem(KEY)??storage.getItem(G.KEY)}
 return {boot,load,active,list,save,add,switchTo,rename,checkpoint,restore,remove,get,recover,isArchive,importArchive,issue,rawBackup}
}
export {archive};
