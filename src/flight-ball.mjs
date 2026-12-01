import {P} from './physics.mjs';

const RAD = Math.PI / 180;
const TAU = Math.PI * 2;

// The simulator has no persistent airframe attitude. Track and climb describe
// the body-relative velocity vector in the local east/north/up frame.
export function flightPath(state, body) {
  const up = P.unit(P.sub(state.p, P.position(body, state.t)));
  const velocity = P.sub(state.v, P.velocity(body, state.t));
  const vertical = P.dot(velocity, up);
  const horizontal = P.sub(velocity, P.mul(up, vertical));
  const horizontalSpeed = P.len(horizontal);
  const east = P.cross([0, 0, 1], up);
  let heading = null;
  if (horizontalSpeed > .01 && P.len(east) > 1e-8) {
    const eastUnit = P.unit(east);
    const north = P.cross(up, eastUnit);
    heading = (Math.atan2(P.dot(horizontal, eastUnit), P.dot(horizontal, north)) / RAD + 360) % 360;
  }
  return {heading, pitch: P.len(velocity) > .01 ? Math.atan2(vertical, horizontalSpeed) / RAD : null};
}

function arc(ctx, x, y, radius, from, to, color, width = 1) {
  ctx.beginPath();
  ctx.arc(x, y, radius, from, to);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

export function createNavball(canvas) {
  const ctx = canvas.getContext('2d');
  let last = '';
  return function paint({heading, pitch}) {
    const size = Math.round(canvas.clientWidth * Math.min(globalThis.devicePixelRatio || 1, 2));
    if (!size) return;
    const bearing = Math.round(heading ?? 0) % 360;
    const elevation = Math.round(pitch ?? 0);
    const key = [size, bearing, elevation, heading === null, pitch === null].join('/');
    if (key === last) return;
    last = key;
    if (canvas.width !== size) canvas.width = canvas.height = size;
    ctx.setTransform(size / 176, 0, 0, size / 176, 0, 0);
    ctx.clearRect(0, 0, 176, 176);
    ctx.save();
    ctx.translate(88, 88);
    const r = 62, tilt = elevation * RAD, ct = Math.cos(tilt), st = Math.sin(tilt);
    function project(lat, lon) {
      const latitude = lat * RAD, delta = (lon - bearing) * RAD;
      const flat = Math.cos(latitude), up = Math.sin(latitude), ahead = flat * Math.cos(delta);
      return [r * flat * Math.sin(delta), r * (st * ahead - ct * up), ct * ahead + st * up];
    }
    function gridLine(points, color, width) {
      ctx.beginPath();
      let previousVisible = false;
      for (const [x, y, depth] of points) {
        if (depth >= -.001) {
          if (previousVisible) ctx.lineTo(x, y);
          else ctx.moveTo(x, y);
        }
        previousVisible = depth >= -.001;
      }
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.stroke();
    }

    const casing = ctx.createLinearGradient(-68,-70,67,70);
    casing.addColorStop(0,'#455c61'); casing.addColorStop(.25,'#14282e'); casing.addColorStop(.76,'#0a161c'); casing.addColorStop(1,'#34484d');
    ctx.fillStyle = casing;
    ctx.beginPath(); ctx.arc(0,0,85,0,TAU); ctx.fill();
    arc(ctx,0,0,84.5,0,TAU,'#789296');
    arc(ctx,0,0,80,-2.88,-1.77,'#8bd6d1',2.4);
    arc(ctx,0,0,80,.22,1.34,'#bd946e',2.4);
    for (let i=0; i<72; i++) {
      const a=i*TAU/72, major=i%6===0;
      const outer=77, inner=major?70:74;
      ctx.beginPath(); ctx.moveTo(inner*Math.cos(a),inner*Math.sin(a));
      ctx.lineTo(outer*Math.cos(a),outer*Math.sin(a));
      ctx.strokeStyle=major?'#c4d2d3':'#81999c'; ctx.lineWidth=major?1.4:.75; ctx.stroke();
    }
    // Heading graduations follow the velocity azimuth around the upper bezel.
    ctx.font='7px monospace'; ctx.textAlign='center'; ctx.textBaseline='middle';
    if (heading!==null) for(let offset=-60;offset<=60;offset+=30) {
      const angle=(offset-90)*RAD, value=(bearing+offset+360)%360;
      ctx.save();ctx.translate(71*Math.cos(angle),71*Math.sin(angle));ctx.rotate(offset*RAD);
      ctx.fillStyle='#15272e';ctx.fillRect(-8,-4,16,8);
      ctx.fillStyle='#d5e6e5';ctx.fillText(String(value).padStart(3,'0'),0,0);ctx.restore();
    }
    arc(ctx,0,0,r+3.5,0,TAU,'#060e13',4);
    ctx.save();
    ctx.beginPath(); ctx.arc(0,0,r,0,TAU); ctx.clip();
    const sky=ctx.createLinearGradient(0,-r,0,r);
    sky.addColorStop(0,'#245069'); sky.addColorStop(.8,'#52989f');
    ctx.fillStyle=sky; ctx.fillRect(-r,-r,2*r,2*r);
    const ground=ctx.createLinearGradient(0,-r,0,r);
    ground.addColorStop(0,'#ab794f'); ground.addColorStop(.5,'#936340'); ground.addColorStop(1,'#513c30');
    ctx.beginPath(); ctx.moveTo(-r,r);
    for(let i=0;i<=80;i++) {
      const a=Math.PI-i*Math.PI/80;
      ctx.lineTo(r*Math.cos(a),r*st*Math.sin(a));
    }
    ctx.lineTo(r,r); ctx.closePath(); ctx.fillStyle=ground; ctx.fill();
    for(let lon=0;lon<360;lon+=30) {
      const line=[];
      for(let lat=-90;lat<=90;lat+=3) line.push(project(lat,lon));
      gridLine(line,lon%90===0?'#d7e9d4a3':'#c3d6c45c',lon%90===0?1:.7);
    }
    for(let lat=-75;lat<=75;lat+=15) {
      const line=[];
      for(let lon=0;lon<=360;lon+=3) line.push(project(lat,lon));
      gridLine(line,lat===0?'#fff2c9':'#d7e4c66b',lat===0?1.8:.7);
    }
    ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.font='bold 8px monospace';
    for (const [index, letter] of ['N','E','S','W'].entries()) {
      const [x,y,z]=project(9,index*90);
      if(z>.25){ctx.fillStyle='#153441';ctx.fillText(letter,x+1,y+1);ctx.fillStyle='#e7f2e8';ctx.fillText(letter,x,y);}
    }
    ctx.font='7px monospace'; ctx.fillStyle='#e7e4c9';
    for (const lat of [-60,-30,30,60]) {
      const [x,y,z]=project(lat,bearing+21);
      if(z>.52) ctx.fillText((lat>0?'+':'')+lat,x,y-3);
    }
    const shade=ctx.createRadialGradient(-12,-13,15,0,0,r);
    shade.addColorStop(0,'#ffffff08'); shade.addColorStop(.70,'#03151b00'); shade.addColorStop(1,'#03111982');
    ctx.fillStyle=shade; ctx.fillRect(-r,-r,2*r,2*r);
    ctx.restore();
    // Fixed flight-path index; the sphere moves behind it.
    ctx.beginPath(); ctx.moveTo(-24,0); ctx.lineTo(-8,0); ctx.lineTo(0,6); ctx.lineTo(8,0); ctx.lineTo(24,0);
    ctx.strokeStyle='#392d24'; ctx.lineWidth=4.5; ctx.stroke();
    ctx.strokeStyle='#ffce7e'; ctx.lineWidth=2; ctx.stroke();
    arc(ctx,0,0,2.4,0,TAU,'#ffecb4',1.4);
    ctx.fillStyle='#ffd38a'; ctx.beginPath(); ctx.moveTo(-4,-69); ctx.lineTo(4,-69); ctx.lineTo(0,-63); ctx.closePath(); ctx.fill();
    ctx.fillStyle='#0d1b20'; ctx.fillRect(-23,61,46,13);
    ctx.font='9px monospace'; ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.fillStyle='#d9e8e4';
    ctx.fillText(pitch===null?'—':(elevation>0?'+':'')+elevation+'°',0,68);
    ctx.restore();
  };
}
