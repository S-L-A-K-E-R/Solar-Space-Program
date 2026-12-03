import {P} from './physics.mjs?v=live-flight-1';
import {simulateLiveWindow} from './live-flight.mjs';
import {preview,flightMap} from './flight-preview.mjs?v=live-flight-1';

self.onmessage=({data:q})=>{
 try{
  let result;
  if(q.kind==='live')result=simulateLiveWindow(q.game,q.seconds);
  else if(q.kind==='flightMap')result=flightMap(q);
  else if(q.kind==='predict')result=preview(q);
  else if(q.kind==='coast')result={plan:P.predict(q.state,q.design,[],q.seconds)};
  else if(q.kind==='fleet')result={results:q.fleet.map(f=>({id:f.id,plan:P.predict(f.state,f.design,f.nodes,q.seconds)}))};
  else throw Error('Unknown flight forecast request.');
  self.postMessage({id:q.id,...result});
 }catch(e){self.postMessage({id:q.id,error:e.message})}
};
