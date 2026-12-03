import {P} from './physics.mjs?v=live-flight-1';
import {O,remainingNodes} from './operations.mjs?v=live-flight-1';

// Keep all completed steps. For a pause between two samples, integrate just the
// last fraction with the same forces and events as execution. Interpolation is
// used only to paint the map, never as the starting state of another flight.
function through(plan,vessel,time){
 const samples=plan.points;
 if(time>=plan.end){
  if(plan.limited&&time>plan.end)throw Error('Live physics did not reach the fleet clock.');
  return {...plan,limited:false};
 }
 // Pick the first sample at an exact boundary, before any stage fired there.
 let lo=0,hi=samples.length-1;
 while(lo<hi){const mid=(lo+hi)>>1;if(samples[mid].t<time)lo=mid+1;else hi=mid}
 const points=samples.slice(0,lo);
 if(samples[lo].t===time)points.push(samples[lo]);
 else{
  const last=points.at(-1),nodes=remainingNodes(vessel.nodes,last.t,time);
  const tail=P.predict(last,vessel.design,nodes,time-last.t,100000,{recordSteps:true});
  if(tail.limited)throw Error('Could not synchronize the live flight interval.');
  points.push(...tail.points.slice(1));
 }
 return {points,end:points.at(-1).t,limited:false};
}

function fleetThrough(request,results,time){
 return {results:results.map(({id,plan},i)=>({id,plan:through(plan,request.fleet[i],time)}))};
}

export function simulateLiveWindow(game,seconds){
 const request=O.request(game,seconds);
 // Bound the work and sample memory for the entire fleet. A demanding entry
 // or a large fleet can shorten a window without increasing the physics step.
 const budget=Math.max(16,Math.floor(1600/Math.max(1,request.fleet.length)));
 let end=game.time+seconds;
 const results=request.fleet.map(v=>{
  const nodes=remainingNodes(v.nodes,game.time,end);
  const plan=P.predict(v.state,v.design,nodes,end-game.time,budget,{recordSteps:true});
  if(plan.limited&&plan.end<=game.time+1e-5)throw Error('Live physics could not advance '+v.id+'.');
  end=Math.min(end,Math.max(game.time+.0001,plan.end));
  return {id:v.id,plan};
 });
 const packet=fleetThrough(request,results,end);
 const committed=O.commit(game,packet,end);
 return {...packet,game:committed.game,contacts:committed.outcomes.filter(o=>o.status!=='flight')};
}

export function liveSnapshot(game,packet,time){
 if(!packet||time<=game.time+1e-5)return game;
 if(time>=packet.game.time)return packet.game;
 const request=O.request(game,time-game.time);
 return O.commit(game,fleetThrough(request,packet.results,time),time).game;
}

// A two-window buffer lets the worker calculate the next interval while the
// current one plays. Only displayed time can reach the expedition or its save.
export class LiveClock {
 constructor({integrate,cancel,commit,halt,now=()=>performance.now()}){
  Object.assign(this,{integrate,cancel,commit,halt,now});
  this.generation=0;this.windows=[];this.running=false;
 }
 start(game,rate){
  if(this.running)return;
  this.running=true;this.base=game;this.time=game.time;this.rate=rate;
  this.playbackRate=rate;this.capacity=Infinity;
  this.lastFrame=null;this.fill();
 }
 async fill(){
  const previous=this.windows.at(-1),base=previous?.game??this.base;
  if(!this.running||this.pending||this.windows.length>=2||previous?.contacts.length)return;
  const seconds=Math.min(Math.max(8,this.rate),O.MAX_TIME-base.time);
  if(seconds<=1e-5){
   if(!previous)this.finish('End of the supported mission calendar reached.');
   return;
  }
  const generation=this.generation,began=this.now();
  this.pending=true;
  try{
   const packet=await this.integrate(base,seconds);
   if(generation!==this.generation)return;
   if(!packet.contacts.length){
    // When physics is the bottleneck, pace playback to worker throughput so
    // ships keep moving smoothly between replies. Leave headroom for variance.
    const throughput=(packet.game.time-base.time)*1000/Math.max(1,this.now()-began);
    this.capacity=Math.min(throughput,(this.capacity+throughput)/2);
    this.playbackRate=Math.min(this.rate,.9*this.capacity);
   }
   packet.tracks=new Map(packet.results.map(r=>[r.id,r.plan]));
   if(!this.windows.length)this.lastFrame=null;
   this.windows.push(packet);this.pending=false;this.fill();
  }catch(error){
   if(generation===this.generation)this.finish(error.message);
  }
 }
 get packet(){return this.windows[0]}
 snapshot(){return liveSnapshot(this.base,this.packet,this.time)}
 stop(){
  if(!this.running)return;
  this.running=false;this.generation++;this.cancel();this.pending=false;
  try{
   const state=this.snapshot();
   if(state!==this.base)this.commit(state);
  }finally{this.windows=[];this.base=null;this.lastFrame=null}
 }
 finish(reason,contacts=[]){
  this.stop();this.halt(reason,contacts);
 }
 tick(now){
  if(!this.running||!this.packet)return false;
  const elapsed=this.lastFrame===null?0:Math.max(0,now-this.lastFrame)/1000;
  this.lastFrame=now;
  const target=this.time+elapsed*this.playbackRate;
  while(this.packet&&target>=this.packet.game.time){
   const packet=this.windows.shift();
   this.base=packet.game;this.time=this.base.time;this.commit(this.base);
   if(packet.contacts.length){this.finish('',packet.contacts);return true}
   this.fill();
  }
  if(this.packet)this.time=target;
  return true;
 }
}
