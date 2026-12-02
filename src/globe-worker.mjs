import {paintSurface} from './globe-surface.mjs';

// The main thread transfers the decoded source once. Only settled poses request
// a full-detail render; its revision must still match when the result arrives.
const textures = new Map();
self.onmessage = ({data}) => {
  if (data.type === 'texture') {
    const {bitmap,body} = data;
    try {
      const ctx = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d', {willReadFrequently:true});
      ctx.drawImage(bitmap,0,0);
      textures.set(body,ctx.getImageData(0,0,bitmap.width,bitmap.height));
    } finally { bitmap.close(); }
  } else if (data.type === 'release') {
    textures.delete(data.body);
  } else if (data.type === 'refine') {
    const {pose, revision, size:[width,height]} = data, body = pose.body;
    try {
      const texture = textures.get(body);
      if (!texture) throw Error(`Missing ${body} texture`);
      const canvas = new OffscreenCanvas(width,height), ctx = canvas.getContext('2d');
      const image = ctx.createImageData(width,height);
      paintSurface(image,texture,pose);
      ctx.putImageData(image,0,0);
      const bitmap = canvas.transferToImageBitmap();
      self.postMessage({body, revision, bitmap},[bitmap]);
    } catch { self.postMessage({body, revision}); }
  }
};
