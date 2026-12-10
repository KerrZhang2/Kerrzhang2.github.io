// Mobile-safe image compression + 2048px Dynamic Polaroid Texture Atlas builder.
// Supports 100-320+ photos at 60fps on iOS/Android WebGL by packing 64 Polaroid cards per 2048x2048 atlas.

export const ATLAS_GRID = 8; // 8 x 8 = 64 photos per atlas
export const ATLAS_CAPACITY = ATLAS_GRID * ATLAS_GRID;
export const TILE_SIZE = 256; // 256px per tile -> 2048x2048 atlas
export const MAX_ATLAS_COUNT = 5; // Up to 320 photos simultaneously in 3D

function canvasToBlob(canvas, type = 'image/jpeg', quality = 0.84) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Canvas export failed'));
    }, type, quality);
  });
}

async function decodeImage(source) {
  // Use HTMLImageElement directly so iOS 18 Safari CoreGraphics applies portrait EXIF orientation
  // reliably (avoids iOS 18 WebKit createImageBitmap EXIF rotation bug) and supports URL strings cleanly.
  const isBlob = source instanceof Blob;
  const url = isBlob ? URL.createObjectURL(source) : source;
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    if (!isBlob && typeof url === 'string' && !url.startsWith('data:') && !url.startsWith('blob:')) {
      img.crossOrigin = 'anonymous';
    }
    const finish = () => {
      resolve({
        source: img,
        width: img.naturalWidth || img.width,
        height: img.naturalHeight || img.height,
        close: () => {
          if (isBlob) URL.revokeObjectURL(url);
        }
      });
    };
    img.onload = () => {
      if (typeof img.decode === 'function') {
        img.decode().then(finish, finish);
      } else {
        finish();
      }
    };
    img.onerror = (err) => {
      if (isBlob) URL.revokeObjectURL(url);
      reject(err);
    };
    img.src = url;
  });
}

function drawCover(ctx, img, srcW, srcH, dx, dy, dw, dh) {
  const srcRatio = srcW / srcH;
  const dstRatio = dw / dh;
  let sx = 0;
  let sy = 0;
  let sw = srcW;
  let sh = srcH;
  if (srcRatio > dstRatio) {
    sw = srcH * dstRatio;
    sx = (srcW - sw) * 0.5;
  } else {
    sh = srcW / dstRatio;
    sy = (srcH - sh) * 0.5;
  }
  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
}

// Reusable scratch canvases to avoid mobile GC thrash when importing 100+ photos
const thumbCanvas = document.createElement('canvas');
thumbCanvas.width = 256;
thumbCanvas.height = 256;
const thumbCtx = thumbCanvas.getContext('2d', { alpha: false });

const fullCanvas = document.createElement('canvas');
const fullCtx = fullCanvas.getContext('2d', { alpha: false });

export async function processUploadedFile(file, indexOffset = 0) {
  const decoded = await decodeImage(file);
  try {
    // 1. 256x256 square cover thumbnail for 3D atlas & album grid
    thumbCtx.fillStyle = '#181922';
    thumbCtx.fillRect(0, 0, 256, 256);
    drawCover(thumbCtx, decoded.source, decoded.width, decoded.height, 0, 0, 256, 256);
    const thumbBlob = await canvasToBlob(thumbCanvas, 'image/jpeg', 0.82);

    // 2. High-res capped at 1080px max edge for crisp Lightbox viewing
    const maxEdge = 1080;
    let fw = decoded.width;
    let fh = decoded.height;
    if (fw > maxEdge || fh > maxEdge) {
      const scale = maxEdge / Math.max(fw, fh);
      fw = Math.round(fw * scale);
      fh = Math.round(fh * scale);
    }
    fullCanvas.width = fw;
    fullCanvas.height = fh;
    fullCtx.drawImage(decoded.source, 0, 0, fw, fh);
    const fullBlob = await canvasToBlob(fullCanvas, 'image/jpeg', 0.86);

    const baseName = (file.name || '').replace(/\.[^.]+$/, '').trim();
    const isGenericCameraName = /^(IMG|DSC|PXL|MMExport|wx_camera|Screenshot|image|photo)[-_ ]?\d+/i.test(baseName);
    const caption = (!baseName || isGenericCameraName) ? '' : baseName.slice(0, 28);

    return {
      id: `p_${Date.now()}_${indexOffset}_${Math.random().toString(36).slice(2, 7)}`,
      caption,
      createdAt: Date.now() + indexOffset,
      thumbBlob,
      fullBlob
    };
  } finally {
    decoded.close();
  }
}

function drawRoundedRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/**
 * Draws a single Polaroid tile into a 256x256 slot of a 2048x2048 atlas canvas.
 * Warm ivory paper frame with authentic thicker bottom chin.
 */
function drawPolaroidTile(ctx, col, row, imgSource, srcW, srcH) {
  const x = col * TILE_SIZE;
  const y = row * TILE_SIZE;
  const pad = 6;
  const cardX = x + pad;
  const cardY = y + pad;
  const cardW = TILE_SIZE - pad * 2;
  const cardH = TILE_SIZE - pad * 2;

  ctx.save();
  ctx.clearRect(x, y, TILE_SIZE, TILE_SIZE);

  // Warm cotton ivory Polaroid paper
  drawRoundedRectPath(ctx, cardX, cardY, cardW, cardH, 12);
  ctx.fillStyle = '#f8f4ec';
  ctx.fill();

  // Photo inset area (authentic Polaroid proportions: equal top/side margins, deeper bottom chin)
  const sideMargin = 14;
  const topMargin = 14;
  const bottomChin = 44;
  const photoX = cardX + sideMargin;
  const photoY = cardY + topMargin;
  const photoW = cardW - sideMargin * 2;
  const photoH = cardH - topMargin - bottomChin;

  ctx.save();
  drawRoundedRectPath(ctx, photoX, photoY, photoW, photoH, 5);
  ctx.clip();
  drawCover(ctx, imgSource, srcW, srcH, photoX, photoY, photoW, photoH);
  ctx.restore();

  // Subtle hairline frame around photo inset
  drawRoundedRectPath(ctx, photoX, photoY, photoW, photoH, 5);
  ctx.strokeStyle = 'rgba(42, 34, 28, 0.14)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.restore();
}

/**
 * Builds an array of HTMLCanvasElement atlases (each 2048x2048, up to 64 tiles)
 * from an array of photo items ({ id, thumbBlob } or { id, canvas }).
 */
export async function buildPolaroidAtlases(photos) {
  const capped = photos.slice(0, ATLAS_CAPACITY * MAX_ATLAS_COUNT);
  const atlasCount = Math.max(1, Math.ceil(capped.length / ATLAS_CAPACITY));
  const atlases = [];

  for (let a = 0; a < atlasCount; a++) {
    const canvas = document.createElement('canvas');
    canvas.width = TILE_SIZE * ATLAS_GRID;
    canvas.height = TILE_SIZE * ATLAS_GRID;
    const ctx = canvas.getContext('2d');
    const slice = capped.slice(a * ATLAS_CAPACITY, (a + 1) * ATLAS_CAPACITY);
    const slots = [];

    // Decode all slice images in parallel for instant startup on mobile 4G/5G
    const decodedList = await Promise.all(
      slice.map(async (item) => {
        if (item.demoCanvas) {
          return { source: item.demoCanvas, width: item.demoCanvas.width, height: item.demoCanvas.height, close: () => {} };
        }
        const src = item.thumbBlob || item.thumbUrl;
        if (!src) return null;
        try {
          return await decodeImage(src);
        } catch {
          return null;
        }
      })
    );

    for (let i = 0; i < slice.length; i++) {
      const item = slice[i];
      const col = i % ATLAS_GRID;
      const row = Math.floor(i / ATLAS_GRID);
      const decoded = decodedList[i];

      if (decoded) {
        drawPolaroidTile(ctx, col, row, decoded.source, decoded.width, decoded.height);
        decoded.close();
      }

      slots.push({
        photoIndex: a * ATLAS_CAPACITY + i,
        id: item.id,
        col,
        row
      });
    }

    atlases.push({ canvas, slots });
  }

  return atlases;
}
