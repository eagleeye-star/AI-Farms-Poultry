// Shrink phone photos before they are stored, so a handful of pictures cannot
// fill the device's storage and silently stop the farm data from saving.
const MAX_DIM = 1280;
const QUALITY = 0.72;

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}
function drawToJpeg(img, maxDim = MAX_DIM, quality = QUALITY) {
  const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);
  return canvas.toDataURL('image/jpeg', quality);
}

export function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = (e) => resolve(e.target.result);
    r.onerror = reject;
    r.readAsDataURL(file);
  });
}

// File -> small JPEG data URL. Falls back to the original if the browser cannot decode it.
export async function shrinkImageFile(file) {
  const original = await readFileAsDataUrl(file);
  try {
    const img = await loadImage(original);
    const small = drawToJpeg(img);
    return small.length < original.length ? small : original;
  } catch { return original; }
}

const BIG = 250000; // characters; anything larger than this gets re-compressed
export async function shrinkDataUrl(dataUrl) {
  if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image') || dataUrl.length < BIG) return dataUrl;
  try {
    const img = await loadImage(dataUrl);
    const small = drawToJpeg(img);
    return small.length < dataUrl.length ? small : dataUrl;
  } catch { return dataUrl; }
}

// Walk the whole farm data and shrink every large stored photo.
export async function shrinkStoredPhotos(data) {
  let before = 0, after = 0, count = 0;
  async function walk(v) {
    if (typeof v === 'string') {
      if (v.startsWith('data:image') && v.length >= BIG) {
        const s = await shrinkDataUrl(v);
        before += v.length; after += s.length; if (s !== v) count += 1;
        return s;
      }
      return v;
    }
    if (Array.isArray(v)) { const out = []; for (const x of v) out.push(await walk(x)); return out; }
    if (v && typeof v === 'object') {
      const out = {};
      for (const k of Object.keys(v)) out[k] = await walk(v[k]);
      return out;
    }
    return v;
  }
  const next = await walk(data);
  return { data: next, count, savedChars: before - after };
}

export function storedPhotoChars(data) {
  let total = 0;
  (function walk(v) {
    if (typeof v === 'string') { if (v.startsWith('data:image') && v.length >= BIG) total += v.length; }
    else if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === 'object') Object.keys(v).forEach((k) => walk(v[k]));
  })(data);
  return total;
}
