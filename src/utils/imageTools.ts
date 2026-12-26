export interface ProcessImageResult {
  blob: Blob;
  dataUrl: string;
  width: number;
  height: number;
  size: number;
}

export async function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not load image.'));
    img.src = src;
  });
}

async function canvasToResult(
  canvas: HTMLCanvasElement,
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp' = 'image/jpeg',
  quality = 0.9
): Promise<ProcessImageResult> {
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Failed to encode image.'))),
      mimeType,
      quality
    );
  });
  const dataUrl = URL.createObjectURL(blob);
  return {
    blob,
    dataUrl,
    width: canvas.width,
    height: canvas.height,
    size: blob.size,
  };
}

export async function resizeImage(
  src: string,
  targetW: number,
  targetH: number,
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp' = 'image/jpeg',
  quality = 0.9
): Promise<ProcessImageResult> {
  const img = await loadImageElement(src);
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(16, Math.round(targetW));
  canvas.height = Math.max(16, Math.round(targetH));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable.');
  if (mimeType === 'image/jpeg') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvasToResult(canvas, mimeType, quality);
}

/**
 * Iteratively searches JPEG quality (and resolution fallback if needed) to land right under targetKB.
 */
export async function compressToExactKb(
  src: string,
  targetKb: number,
  maxWidth = 1200
): Promise<ProcessImageResult> {
  const img = await loadImageElement(src);
  const targetBytes = targetKb * 1024;
  let scale = Math.min(1, maxWidth / img.width);

  for (let pass = 0; pass < 4; pass++) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(120, Math.round(img.width * scale));
    canvas.height = Math.max(120, Math.round(img.height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable.');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    let low = 0.1;
    let high = 0.95;
    let bestBlob: Blob | null = null;
    for (let i = 0; i < 8; i++) {
      const mid = (low + high) / 2;
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), 'image/jpeg', mid)
      );
      if (!blob) break;
      if (blob.size <= targetBytes) {
        bestBlob = blob;
        low = mid;
      } else {
        high = mid;
      }
    }

    if (bestBlob) {
      return {
        blob: bestBlob,
        dataUrl: URL.createObjectURL(bestBlob),
        width: canvas.width,
        height: canvas.height,
        size: bestBlob.size,
      };
    }
    scale *= 0.72;
  }

  return resizeImage(src, Math.max(200, img.width * 0.4), Math.max(200, img.height * 0.4), 'image/jpeg', 0.35);
}

export async function cropImageByRatio(
  src: string,
  ratio: 'free' | '1:1' | '4:3' | '16:9' | 'passport'
): Promise<ProcessImageResult> {
  const img = await loadImageElement(src);
  let targetRatio = img.width / img.height;
  if (ratio === '1:1') targetRatio = 1;
  if (ratio === '4:3') targetRatio = 4 / 3;
  if (ratio === '16:9') targetRatio = 16 / 9;
  if (ratio === 'passport') targetRatio = 3.5 / 4.5;

  let cropW = img.width;
  let cropH = img.height;
  const imgRatio = img.width / img.height;
  if (imgRatio > targetRatio) {
    cropW = img.height * targetRatio;
  } else {
    cropH = img.width / targetRatio;
  }
  const sx = (img.width - cropW) / 2;
  const sy = (img.height - cropH) / 2;

  const canvas = document.createElement('canvas');
  canvas.width = ratio === 'passport' ? 413 : Math.round(cropW);
  canvas.height = ratio === 'passport' ? 531 : Math.round(cropH);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable.');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, sx, sy, cropW, cropH, 0, 0, canvas.width, canvas.height);
  return canvasToResult(canvas, 'image/jpeg', 0.92);
}

/**
 * Replaces near-corner background pixels cleanly (works great for plain/light backdrops).
 */
export async function replaceOrRemoveBg(
  src: string,
  bgColor: string | 'transparent',
  tolerance = 42
): Promise<ProcessImageResult> {
  const img = await loadImageElement(src);
  const canvas = document.createElement('canvas');
  canvas.width = img.width;
  canvas.height = img.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable.');
  ctx.drawImage(img, 0, 0);

  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = imageData.data;
  // Sample top-left & top-right corners to estimate backdrop color
  const samples = [
    [0, 0],
    [canvas.width - 1, 0],
    [Math.floor(canvas.width * 0.05), Math.floor(canvas.height * 0.05)],
    [Math.floor(canvas.width * 0.95), Math.floor(canvas.height * 0.05)],
  ];
  let refR = 0, refG = 0, refB = 0;
  for (const [sx, sy] of samples) {
    const idx = (sy * canvas.width + sx) * 4;
    refR += d[idx];
    refG += d[idx + 1];
    refB += d[idx + 2];
  }
  refR /= samples.length;
  refG /= samples.length;
  refB /= samples.length;

  let fillR = 255, fillG = 255, fillB = 255;
  if (bgColor !== 'transparent' && bgColor.startsWith('#') && bgColor.length === 7) {
    fillR = parseInt(bgColor.slice(1, 3), 16);
    fillG = parseInt(bgColor.slice(3, 5), 16);
    fillB = parseInt(bgColor.slice(5, 7), 16);
  }

  for (let i = 0; i < d.length; i += 4) {
    const dist = Math.hypot(d[i] - refR, d[i + 1] - refG, d[i + 2] - refB);
    if (dist < tolerance) {
      if (bgColor === 'transparent') {
        d[i + 3] = 0;
      } else {
        d[i] = fillR;
        d[i + 1] = fillG;
        d[i + 2] = fillB;
        d[i + 3] = 255;
      }
    }
  }
  ctx.putImageData(imageData, 0, 0);
  return canvasToResult(canvas, bgColor === 'transparent' ? 'image/png' : 'image/jpeg', 0.92);
}

export async function enhancePhoto(
  src: string,
  brightness = 110,
  contrast = 114,
  saturation = 108,
  mode: 'normal' | 'colorize' | 'scan' = 'normal'
): Promise<ProcessImageResult> {
  const img = await loadImageElement(src);
  const canvas = document.createElement('canvas');
  canvas.width = img.width;
  canvas.height = img.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable.');

  if (mode === 'scan') {
    ctx.filter = `grayscale(100%) contrast(165%) brightness(115%)`;
  } else if (mode === 'colorize') {
    ctx.filter = `sepia(35%) saturate(155%) contrast(112%) brightness(106%)`;
  } else {
    ctx.filter = `brightness(${brightness}%) contrast(${contrast}%) saturate(${saturation}%)`;
  }
  ctx.drawImage(img, 0, 0);
  ctx.filter = 'none';

  if (mode === 'colorize') {
    // Subtle natural tint overlay for warm skin/sky balance
    const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
    grad.addColorStop(0, 'rgba(90, 155, 220, 0.14)');
    grad.addColorStop(0.55, 'rgba(235, 180, 130, 0.14)');
    grad.addColorStop(1, 'rgba(70, 110, 145, 0.12)');
    ctx.globalCompositeOperation = 'soft-light';
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.globalCompositeOperation = 'source-over';
  }
  return canvasToResult(canvas, 'image/jpeg', 0.92);
}

export async function addNameAndDateStrip(
  src: string,
  name: string,
  dateStr: string
): Promise<ProcessImageResult> {
  const img = await loadImageElement(src);
  const stripH = Math.max(66, Math.round(img.height * 0.18));
  const canvas = document.createElement('canvas');
  canvas.width = img.width;
  canvas.height = img.height + stripH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable.');

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0);

  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = Math.max(2, Math.round(img.width * 0.005));
  ctx.beginPath();
  ctx.moveTo(0, img.height);
  ctx.lineTo(canvas.width, img.height);
  ctx.stroke();

  const fontSize = Math.max(16, Math.round(stripH * 0.32));
  ctx.fillStyle = '#0f172a';
  ctx.font = `700 ${fontSize}px Arial, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(name.trim().toUpperCase() || 'APPLICANT NAME', canvas.width / 2, img.height + stripH * 0.34);

  const now = new Date();
  const todayStr = `${String(now.getDate()).padStart(2, '0')}-${String(now.getMonth() + 1).padStart(2, '0')}-${now.getFullYear()}`;
  ctx.font = `600 ${Math.round(fontSize * 0.85)}px Arial, sans-serif`;
  ctx.fillText(`DOP: ${dateStr.trim() || todayStr}`, canvas.width / 2, img.height + stripH * 0.72);

  return canvasToResult(canvas, 'image/jpeg', 0.94);
}

export async function mergeSignatureOntoPhoto(
  photoSrc: string,
  signatureDataUrl: string
): Promise<ProcessImageResult> {
  const photo = await loadImageElement(photoSrc);
  const sig = await loadImageElement(signatureDataUrl);
  const stripH = Math.max(75, Math.round(photo.height * 0.22));
  const canvas = document.createElement('canvas');
  canvas.width = photo.width;
  canvas.height = photo.height + stripH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable.');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(photo, 0, 0);

  const scale = Math.min((canvas.width * 0.8) / sig.width, (stripH * 0.82) / sig.height);
  const sw = sig.width * scale;
  const sh = sig.height * scale;
  ctx.drawImage(sig, (canvas.width - sw) / 2, photo.height + (stripH - sh) / 2, sw, sh);
  return canvasToResult(canvas, 'image/jpeg', 0.94);
}

export async function generatePassportSheet(
  src: string,
  copies: 6 | 8 | 12 | 24,
  sheetType: '4x6' | 'A4'
): Promise<ProcessImageResult> {
  const passport = await cropImageByRatio(src, 'passport');
  const img = await loadImageElement(passport.dataUrl);

  const canvas = document.createElement('canvas');
  // 300 DPI equivalent sheet dimensions
  canvas.width = sheetType === '4x6' ? 1800 : 2480;
  canvas.height = sheetType === '4x6' ? 1200 : 3508;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable.');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const cols = sheetType === '4x6' ? (copies <= 6 ? 3 : 4) : copies <= 12 ? 4 : 6;
  const rows = Math.ceil(copies / cols);
  const pad = 42;
  const gap = 28;
  const cellW = Math.floor((canvas.width - pad * 2 - gap * (cols - 1)) / cols);
  const cellH = Math.floor((canvas.height - pad * 2 - gap * (rows - 1)) / rows);
  const aspect = 413 / 531;
  let drawW = cellW;
  let drawH = cellW / aspect;
  if (drawH > cellH) {
    drawH = cellH;
    drawW = cellH * aspect;
  }

  for (let i = 0; i < copies; i++) {
    const r = Math.floor(i / cols);
    const c = i % cols;
    const x = pad + c * (cellW + gap) + (cellW - drawW) / 2;
    const y = pad + r * (cellH + gap) + (cellH - drawH) / 2;
    ctx.drawImage(img, x, y, drawW, drawH);
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, drawW, drawH);
  }
  return canvasToResult(canvas, 'image/jpeg', 0.93);
}
