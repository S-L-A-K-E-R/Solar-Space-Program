import {performance} from 'node:perf_hooks';
import {P} from '../src/physics.mjs';
import {G} from '../src/game.mjs';
import {O} from '../src/operations.mjs';
const t=1795799000,seconds=Number(process.argv[2]||600),counts=(process.argv[3]||'1,12,40,200').split(',').map(Number);
if(!Number.isFinite(seconds)||seconds<=0||seconds>86400||counts.some(n=>!Number.isInteger(n)||n<1||n>200))throw Error('Usage: npm run benchmark -- [seconds 1..86400] [fleet counts 1..200, comma-separated]');
for(const count of counts){let g=G.fresh('creative');g.time=t;for(let i=0;i<count;i++)G.launch(g,G.defaultDesign,true);
 global.gc?.();const heapBefore=process.memoryUsage().heapUsed,start=performance.now(),q=O.request(g,seconds),results=q.fleet.map(f=>({id:f.id,plan:P.predict(f.state,f.design,f.nodes,q.seconds)})),sim=performance.now()-start,heapAfter=process.memoryUsage().heapUsed,points=results.reduce((n,r)=>n+r.plan.points.length,0),steps=results.reduce((n,r)=>n+r.plan.steps,0);
 const limited=results.filter(r=>r.plan.limited).length;let commitMs=null;if(!limited){const start=performance.now();g=O.commit(g,{results},t+seconds).game;commitMs=performance.now()-start}
 console.log(JSON.stringify({count,seconds,simMs:Math.round(sim),commitMs:commitMs===null?null:Math.round(commitMs),steps,points,limited,heapDeltaMiB:Math.round((heapAfter-heapBefore)/1048576*100)/100,valid:G.valid(g)}));
}
