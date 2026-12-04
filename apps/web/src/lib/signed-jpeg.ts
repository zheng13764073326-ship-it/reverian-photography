import reverian from '../assets/signatures/reverian.webp?url';
import wanfeng from '../assets/signatures/wanfeng.webp?url';

function surface(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas unavailable');
  return {canvas, context};
}

async function decode(url: string, signal: AbortSignal) {
  const response = await fetch(url, {signal});
  if (!response.ok) throw new Error('Image unavailable');
  const objectUrl = URL.createObjectURL(await response.blob());
  try {
    const image = new Image();
    image.src = objectUrl;
    await image.decode();
    return image;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function signedJpeg(source: string, signal: AbortSignal): Promise<Blob> {
  signal.throwIfAborted();
  const signature = Math.random() < 0.5 ? reverian : wanfeng;
  const [photo, mask] = await Promise.all([decode(source, signal), decode(signature, signal)]);
  signal.throwIfAborted();

  const width = photo.naturalWidth;
  const height = photo.naturalHeight;
  const {canvas, context} = surface(width, height);
  try {
    context.fillStyle = '#fff';
    context.fillRect(0, 0, width, height);
    context.drawImage(photo, 0, 0);
    const shortSide = Math.min(width, height);
    const margin = Math.round(shortSide * 0.032);
    const stampWidth = Math.max(1, Math.round(Math.min(shortSide * 0.17, mask.naturalWidth)));
    const stampHeight = Math.max(1, Math.round(stampWidth * mask.naturalHeight / mask.naturalWidth));
    const x = width - stampWidth - margin;
    const y = height - stampHeight - margin;

    const sample = surface(12, 8);
    sample.context.drawImage(photo, x, y, stampWidth, stampHeight, 0, 0, 12, 8);
    const pixels = sample.context.getImageData(0, 0, 12, 8).data;
    let brightness = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      brightness += 0.2126 * pixels[i] + 0.7152 * pixels[i + 1] + 0.0722 * pixels[i + 2];
    }
    const darkInk = brightness / (pixels.length / 4) > 142;

    const stamp = surface(stampWidth, stampHeight);
    stamp.context.drawImage(mask, 0, 0, stampWidth, stampHeight);
    stamp.context.globalCompositeOperation = 'source-in';
    stamp.context.fillStyle = darkInk ? '#201f1c' : '#fffaf2';
    stamp.context.fillRect(0, 0, stampWidth, stampHeight);
    context.globalAlpha = 0.87;
    context.shadowColor = darkInk ? 'rgba(255,255,255,.32)' : 'rgba(0,0,0,.45)';
    context.shadowBlur = Math.max(1, stampHeight / 38);
    context.drawImage(stamp.canvas, x, y);
    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('JPEG unavailable')), 'image/jpeg', 0.94);
    });
  } finally {
    canvas.width = canvas.height = 0;
  }
}
