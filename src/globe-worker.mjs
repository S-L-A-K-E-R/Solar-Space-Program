// A single worker serves the whole map. Texture bytes, projection grids and
// lighting are independent: spinning a globe only changes its longitude offset.
const textures = new Map(), grids = new Map();
const textureBudget = 24 * 1024 * 1024;
let textureBytes = 0;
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

async function textureFor(body) {
  let pixels = textures.get(body);
  if (pixels) {
    textures.delete(body);
  } else {
    const file = body === 'Earth' ? 'earth-day.webp' : `globes/${body.toLowerCase()}.webp`;
    const response = await fetch(new URL(`../assets/flight/${file}`, import.meta.url));
    if (!response.ok) throw Error(`Unable to load ${body}`);
    const bitmap = await createImageBitmap(await response.blob());
    try {
      const ctx = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d', {willReadFrequently:true});
      ctx.drawImage(bitmap, 0, 0);
      pixels = ctx.getImageData(0, 0, bitmap.width, bitmap.height);
    } finally { bitmap.close(); }
    textureBytes += pixels.data.byteLength;
    while (textureBytes > textureBudget && textures.size) {
      const oldest = textures.keys().next().value;
      textureBytes -= textures.get(oldest).data.byteLength;
      textures.delete(oldest);
    }
  }
  textures.set(body, pixels);
  return pixels;
}

function projection(size, tilt) {
  const cached = grids.get(size);
  if (cached?.tilt === tilt) return cached;
  const canvas = new OffscreenCanvas(size, size), ctx = canvas.getContext('2d');
  const image = ctx.createImageData(size, size), count = size * size;
  const longitude = new Uint16Array(count), latitude = new Uint16Array(count);
  const depth = new Float32Array(count), rim = new Float32Array(count);
  const normalX = Float32Array.from({length:size}, (_, x) => 2 * (x + .5) / size - 1);
  const start = new Uint16Array(size), end = new Uint16Array(size);
  const ct = Math.cos(tilt * Math.PI / 180), st = Math.sin(tilt * Math.PI / 180);
  for (let y = 0; y < size; y++) {
    const ny = -normalX[y], halfWidth = Math.sqrt(1 - ny * ny);
    start[y] = Math.ceil((1 - halfWidth) * size / 2 - .5);
    end[y] = size - start[y];
    for (let x = start[y]; x < end[y]; x++) {
      const i = y * size + x, nx = normalX[x], squared = nx * nx + ny * ny;
      const nz = Math.sqrt(Math.max(0, 1 - squared));
      const u = .5 + Math.atan2(ny * ct + nz * st, nx) / (2 * Math.PI);
      const v = .5 - Math.asin(Math.max(-1, Math.min(1, -ny * st + nz * ct))) / Math.PI;
      longitude[i] = (u * 65536) & 65535;
      latitude[i] = Math.min(65535, v * 65536);
      depth[i] = nz; rim[i] = (1 - nz) ** 4;
      image.data[i * 4 + 3] = 255 * Math.min(1, (1 - Math.sqrt(squared)) * size / 2);
    }
  }
  const grid = {tilt, canvas, ctx, image, longitude, latitude, depth, rim, normalX, start, end};
  grids.set(size, grid);
  return grid;
}

self.onmessage = async ({data:{body, size, tilt, spin, light, key}}) => {
  try {
    const {width, height, data:source} = await textureFor(body);
    const {canvas, ctx, image, longitude, latitude, depth, rim, normalX, start, end} = projection(size, tilt);
    const offset = -Math.round(spin * 65536 / 360), output = image.data;
    const [red, green, blue] = atmosphere[body] ?? [0,0,0];
    for (let y = 0; y < size; y++) {
      const vertical = -normalX[y] * light[1];
      for (let x = start[y]; x < end[y]; x++) {
        const i = y * size + x;
        const daylight = normalX[x] * light[0] + vertical + depth[i] * light[2];
        const level = Math.max(0, Math.min(2048, Math.round((daylight + 1) * 1024)));
        const diffuse = shade[level], haze = rim[i] * hazeStrength[level];
        const u = (((longitude[i] + offset) & 65535) * width) >>> 16;
        const v = (latitude[i] * height) >>> 16;
        const src = (v * width + u) * 4, dst = i * 4;
        output[dst] = source[src] * diffuse + red * haze;
        output[dst + 1] = source[src + 1] * diffuse + green * haze;
        output[dst + 2] = source[src + 2] * diffuse + blue * haze;
      }
    }
    ctx.putImageData(image, 0, 0);
    const bitmap = canvas.transferToImageBitmap();
    self.postMessage({body, key, bitmap}, [bitmap]);
  } catch { self.postMessage({body, key}); }
};
