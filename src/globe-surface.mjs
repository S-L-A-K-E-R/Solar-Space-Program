// A ray and the sphere center share the map camera's right/up/forward axes.
// Distances here are in body radii, even in the heliocentric reference frame.
const halo = 1.06;
const atmosphere = {
  Earth:[49,115,167], Venus:[122,93,47], Mars:[76,36,19], Titan:[123,81,35],
  Jupiter:[51,45,38], Saturn:[63,56,41], Uranus:[43,82,83], Neptune:[38,62,90]
};
const shade = new Float32Array(2049), hazeStrength = new Float32Array(shade.length);
for (let i = 0; i < shade.length; i++) {
  const daylight = i / 1024 - 1;
  const twilight = Math.max(0, Math.min(1, (daylight + .13) / 1.13));
  shade[i] = .09 + 1.08 * twilight ** .65;
  hazeStrength[i] = .22 + .78 * Math.max(0, daylight);
}

// Extremal slopes of the two tangents in an axial plane. If the globe crosses
// the eye plane, clip rays against the viewport rather than projecting its center.
function limits(axis, z, focal, middle, extent) {
  if (z <= halo) return [0, extent];
  const denominator = z * z - halo * halo;
  const spread = halo * Math.sqrt(denominator + axis * axis);
  return [Math.max(0, Math.floor(middle + focal * (axis * z - spread) / denominator)),
          Math.min(extent, Math.ceil(middle + focal * (axis * z + spread) / denominator))];
}

export function globeFootprint(view, radius, focal, width, height) {
  const center = view.map(value => value / radius), [x,y,z] = center;
  if (z <= -halo || Math.hypot(x,y,z) <= 1) return null;
  const sx = width / (2*focal), sy = height / (2*focal);
  if (Math.abs(x) - sx*z > halo*Math.hypot(1,sx) || Math.abs(y) - sy*z > halo*Math.hypot(1,sy)) return null;
  const [left,right] = limits(x,z,focal,width/2,width);
  const [top,bottom] = limits(-y,z,focal,height/2,height);
  if (right <= left || bottom <= top) return null;
  return {left, top, width:right-left, height:bottom-top, center, focal,
          rayX:(left-width/2)/focal, rayY:(height/2-top)/focal};
}

export function rasterSize(view, ratio, maxEdge) {
  const scale = Math.min(ratio, maxEdge / Math.max(view.width, view.height));
  return [Math.max(1, Math.round(view.width * scale)), Math.max(1, Math.round(view.height * scale))];
}

export function paintSurface(image, texture, pose) {
  const {view, right, up, back, light, phase, body, color} = pose;
  const {center:[cx,cy,cz], focal} = view;
  const {width, height, data:out} = image;
  const stepX = view.width / (width*focal), stepY = view.height / (height*focal);
  const tint = atmosphere[body] ?? [0,0,0];
  const edge = Math.max(.00001, Math.min(.25, Math.max(stepX,stepY)*Math.hypot(cx,cy,cz)));
  const invTau = 1 / (2*Math.PI), source = texture?.data;
  // ImageData dimensions are DOM getters in the browser. Read them once per
  // raster, alongside the typed pixel array, before entering the sample loop.
  const texWidth = texture?.width ?? 0, texHeight = texture?.height ?? 0;
  out.fill(0);
  for (let y = 0; y < height; y++) {
    const ry = view.rayY - (y+.5)*stepY, rowLength = 1 + ry*ry;
    const crossX = cy - cz*ry, rowDot = cy*ry + cz;
    for (let x = 0; x < width; x++) {
      const rx = view.rayX + (x+.5)*stepX, rayLength2 = rowLength + rx*rx;
      const along = cx*rx + rowDot;
      if (along <= 0) continue;
      const crossY = cz*rx - cx, crossZ = cx*ry - cy*rx;
      const impact2 = (crossX*crossX + crossY*crossY + crossZ*crossZ) / rayLength2;
      if (impact2 >= halo*halo) continue;
      const i = (y*width+x)*4;
      if (impact2 >= 1) {
        const distance = Math.sqrt(impact2)-1;
        out[i] = color[0]; out[i+1] = color[1]; out[i+2] = color[2];
        out[i+3] = 100 * (1-distance/(halo-1))**2;
        continue;
      }
      const chord = Math.sqrt((1-impact2)/rayLength2);
      const depth = along/rayLength2 - chord;
      const nx = rx*depth-cx, ny = ry*depth-cy, nz = depth-cz;
      const daylight = nx*light[0] + ny*light[1] + nz*light[2];
      const level = Math.max(0, Math.min(2048, Math.round((daylight+1)*1024)));
      const limb = 1-chord*Math.sqrt(rayLength2), limb2 = limb*limb;
      const haze = limb2*limb2*hazeStrength[level], diffuse = shade[level];
      if (source) {
        const wx = nx*right[0] + ny*up[0] - nz*back[0];
        const wy = nx*right[1] + ny*up[1] - nz*back[1];
        const wz = nx*right[2] + ny*up[2] - nz*back[2];
        const u = .5 + Math.atan2(wy,wx)*invTau - phase;
        const v = .5 - Math.asin(Math.max(-1,Math.min(1,wz)))/Math.PI;
        // Sample between texel centers. Wrap only longitude, including across
        // the date line, so close passes don't step from one square to the next.
        const tx = (u-Math.floor(u))*texWidth-.5;
        const ty = Math.max(0,Math.min(texHeight-1,v*texHeight-.5));
        const left = Math.floor(tx), top = Math.floor(ty), fx = tx-left, fy = ty-top;
        const x0 = left < 0 ? texWidth-1 : left, x1 = (x0+1) % texWidth;
        const row0 = top*texWidth, row1 = Math.min(top+1,texHeight-1)*texWidth;
        const a = (row0+x0)*4, b = (row0+x1)*4, c = (row1+x0)*4, d = (row1+x1)*4;
        for (let channel=0; channel<3; channel++) {
          const upper = source[a+channel] + fx*(source[b+channel]-source[a+channel]);
          const lower = source[c+channel] + fx*(source[d+channel]-source[c+channel]);
          out[i+channel] = (upper+fy*(lower-upper))*diffuse + tint[channel]*haze;
        }
      } else {
        for (let channel=0; channel<3; channel++) out[i+channel] = color[channel]*diffuse + tint[channel]*haze;
      }
      out[i+3] = 100 + 155*Math.min(1,(1-impact2)/edge);
    }
  }
}
