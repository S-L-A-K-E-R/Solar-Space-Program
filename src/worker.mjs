import {P} from './physics.mjs';
import {preview} from './flight-preview.mjs';
self.onmessage=({data:q})=>{try{if(q.kind==='predict'){self.postMessage({id:q.id,...preview(q)})}else if(q.kind==='fleet'){const results=q.fleet.map(f=>({id:f.id,plan:P.predict(f.state,f.design,f.nodes,q.seconds)}));self.postMessage({id:q.id,results})}}catch(e){self.postMessage({id:q.id,error:e.message})}};
