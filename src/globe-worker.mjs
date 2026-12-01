// Orthographic map disc; latitude/longitude use the same spin axis and epoch
// as surface coordinates in the physics engine. Rotation reuses the UV grid.
let texture, grid;
async function loadTexture() {
  const response = await fetch(new URL('../assets/flight/earth-day.webp', import.meta.url));
  if (!response.ok) throw Error('Earth texture unavailable');
  const bitmap = await createImageBitmap(await response.blob());
  const ctx = new OffscreenCanvas(bitmap.width,bitmap.height).getContext('2d',{willReadFrequently:true});
  ctx.drawImage(bitmap,0,0);
  const pixels = ctx.getImageData(0,0,bitmap.width,bitmap.height);
  bitmap.close();
  return pixels;
}
function makeGrid(size, tilt) {
  const canvas = new OffscreenCanvas(size,size), ctx = canvas.getContext('2d');
  const image = ctx.createImageData(size,size), count = size*size;
  const longitude = new Uint16Array(count), row = new Uint32Array(count);
  const depth = new Float32Array(count), rim = new Float32Array(count);
  const ct=Math.cos(tilt*Math.PI/180), st=Math.sin(tilt*Math.PI/180);
  for (let y=0;y<size;y++) {
    const ny=1-2*(y+.5)/size;
    for (let x=0;x<size;x++) {
      const i=y*size+x, nx=2*(x+.5)/size-1, squared=nx*nx+ny*ny;
      if (squared>=1) continue;
      const nz=Math.sqrt(1-squared);
      longitude[i]=Math.min(texture.width-1, Math.floor((.5+Math.atan2(ny*ct+nz*st,nx)/(2*Math.PI))*texture.width));
      row[i]=Math.min(texture.height-1, Math.floor((.5-Math.asin(Math.max(-1,Math.min(1,-ny*st+nz*ct)))/Math.PI)*texture.height))*texture.width;
      depth[i]=nz; rim[i]=(1-nz)**4;
      image.data[i*4+3]=255*Math.min(1,(1-Math.sqrt(squared))*size/2);
    }
  }
  return {size,tilt,canvas,ctx,image,longitude,row,depth,rim};
}
self.onmessage = async ({data:{size,tilt,spin,light,key}}) => {
  try {
    texture ??= await loadTexture();
    if (size!==grid?.size || tilt!==grid.tilt) grid=makeGrid(size,tilt);
    const {canvas,ctx,image,longitude,row,depth,rim}=grid;
    const offset=(texture.width-Math.round(spin*texture.width/360))%texture.width;
    for (let y=0;y<size;y++) {
      const vertical=(1-2*(y+.5)/size)*light[1];
      for (let x=0;x<size;x++) {
        const i=y*size+x,z=depth[i];
        if (!z) continue;
        const daylight=(2*(x+.5)/size-1)*light[0]+vertical+z*light[2];
        const twilight=Math.max(0,Math.min(1,(daylight+.13)/1.13));
        const shade=.09+1.08*twilight**.65;
        const haze=rim[i]*(.22+.78*Math.max(0,daylight));
        let u=longitude[i]+offset;
        if(u>=texture.width) u-=texture.width;
        const src=(row[i]+u)*4, dst=i*4;
        image.data[dst]=texture.data[src]*shade+49*haze;
        image.data[dst+1]=texture.data[src+1]*shade+115*haze;
        image.data[dst+2]=texture.data[src+2]*shade+167*haze+3;
      }
    }
    ctx.putImageData(image,0,0);
    const bitmap=canvas.transferToImageBitmap();
    self.postMessage({key,bitmap},[bitmap]);
  } catch { self.postMessage({key}); }
};
