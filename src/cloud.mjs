import {cloudConfig} from './cloud-config.mjs';
function cloudAdapter(client,G){
 const table='expedition_saves',limit=2000000;
 const unwrap=({data,error})=>{if(error)throw Error(error.message);return data};
 async function owner(){const data=unwrap(await client.auth.getUser());if(!data.user)throw Error('Sign in to access cloud saves.');return data.user.id}
 function payload(game,name){if(!G.valid(game))throw Error('Invalid game save');if(new TextEncoder().encode(JSON.stringify(game)).length>limit)throw Error('Cloud save exceeds 2 MB');return {name:String(name||'Expedition').trim().slice(0,60)||'Expedition',game}}
 async function list(){const uid=await owner();return unwrap(await client.from(table).select('id,name,revision,updated_at').eq('owner_id',uid).order('updated_at',{ascending:false}).limit(100))}
 async function create(game,name){const uid=await owner();return unwrap(await client.from(table).insert({...payload(game,name),owner_id:uid}).select('id,name,revision,updated_at').single())}
 async function replace(row,game,name){const uid=await owner(),result=unwrap(await client.from(table).update({...payload(game,name),revision:row.revision+1}).eq('owner_id',uid).eq('id',row.id).eq('revision',row.revision).select('id,name,revision,updated_at'));if(result.length!==1)throw Error('Cloud conflict: this save was changed or deleted. Refresh, then create a separate backup or explicitly replace the latest version.');return result[0]}
 async function download(row){const uid=await owner(),x=unwrap(await client.from(table).select('game,name,revision').eq('owner_id',uid).eq('id',row.id).eq('revision',row.revision).maybeSingle());if(!x)throw Error('Cloud save changed. Refresh the list.');if(!G.valid(x.game))throw Error('Cloud archive is invalid.');return x}
 async function remove(row){const uid=await owner(),x=unwrap(await client.from(table).delete().eq('owner_id',uid).eq('id',row.id).eq('revision',row.revision).select('id'));if(x.length!==1)throw Error('Cloud save changed. Refresh the list.')}
 async function clear(){const uid=await owner();unwrap(await client.from(table).delete().eq('owner_id',uid))}
 return {list,create,replace,download,remove,clear};
}
export {cloudAdapter};
export function configured(config=cloudConfig){return /^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(config.url)&&/^sb_publishable_[A-Za-z0-9_-]+$/.test(config.publishableKey)}
let pending;
export async function connect(G){if(!configured())throw Error('Cloud service is not configured. Local saves are fully available.');if(!pending)pending=(async()=>{const {createClient}=await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/+esm');const client=createClient(cloudConfig.url,cloudConfig.publishableKey,{auth:{flowType:'pkce',persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});return {client,api:cloudAdapter(client,G)}})().catch(e=>{pending=null;throw e});return pending}
