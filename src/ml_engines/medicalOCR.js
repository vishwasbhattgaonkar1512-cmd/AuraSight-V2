// medicalOCR.js
// Pure Edge-ML utility for AuraSight – Offline Tesseract.js OCR
// Returns raw text + confidence only (no regex parsing)
//
// Accuracy notes: phone photos are large, unevenly lit and slightly tilted, which
// is what drags Tesseract's confidence down. Before recognition we therefore
//   1. resize to a text size Tesseract likes (~2000px on the long side),
//   2. flatten uneven lighting / shadows,
//   3. stretch contrast,
//   4. straighten (deskew) small tilts and add a white margin,
// and if the first read is not confident enough we retry on a binarised copy and
// keep the better result. The rejection threshold itself is unchanged.

import Tesseract from 'tesseract.js';

// -------------------------------------------------
// Configuration (100% offline – local paths only)
// -------------------------------------------------
const OCR_BASE   = '/models/ocr_data';
const WORKER_PATH = `${OCR_BASE}/worker.min.js`;
const CORE_PATH   = `${OCR_BASE}/tesseract-core-simd.wasm.js`;
const LANG_PATH   = `${OCR_BASE}`;               // contains eng.traineddata

const MIN_CONFIDENCE = 65;                       // reject handwriting / low quality
const GOOD_ENOUGH = 85;                          // stop trying other versions above this
const BLUR_VARIANCE_THRESHOLD = 80;              // tune on real blurry samples

const MAX_SIDE = 2200;                           // downscale huge camera photos
const MIN_SIDE = 1600;                           // upscale tiny images
const PAD = 24;                                  // white margin around the page

// -------------------------------------------------
// Worker singleton
// -------------------------------------------------
let worker = null;

/**
 * Create (or return) a fully offline Tesseract worker.
 * @returns {Promise<Tesseract.Worker>}
 */
async function getWorker() {
  if (!worker) {
    worker = await Tesseract.createWorker('eng', 1, {
      workerPath: WORKER_PATH,
      corePath:   CORE_PATH,
      langPath:   LANG_PATH,
      logger: () => {}                           // silence logs
    });
  }
  return worker;
}

// -------------------------------------------------
// Image helpers
// -------------------------------------------------

/** Turn a Blob into an HTMLImageElement */
function blobToImage(blob) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('IMAGE_REJECTED: Failed to decode image blob.'));
    };
    img.src = url;
  });
}

/** Draw the source onto a canvas of a sensible size for OCR. */
function scaledCanvas(img) {
  const w0 = img.naturalWidth  || img.width  || img.videoWidth;
  const h0 = img.naturalHeight || img.height || img.videoHeight;
  if (!w0 || !h0) {
    throw new Error('IMAGE_REJECTED: Unable to read image dimensions.');
  }
  const longSide = Math.max(w0, h0);
  let scale = 1;
  if (longSide > MAX_SIDE) scale = MAX_SIDE / longSide;
  else if (longSide < MIN_SIDE) scale = Math.min(2, MIN_SIDE / longSide);

  const w = Math.max(1, Math.round(w0 * scale));
  const h = Math.max(1, Math.round(h0 * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, w, h);
  return canvas;
}

/** Luminance (0-255) of every pixel. */
function toGray(canvas) {
  const w = canvas.width, h = canvas.height;
  const data = canvas.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h).data;
  const gray = new Float32Array(w * h);
  for (let i = 0, j = 0; i < data.length; i += 4, j++) {
    gray[j] = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
  }
  return gray;
}

/** Same simple "is this image washed out / flat" heuristic as before. */
function contrastVariance(gray) {
  let sum = 0;
  const boosted = new Float32Array(gray.length);
  for (let i = 0; i < gray.length; i++) {
    const c = Math.min(255, Math.max(0, (gray[i] - 128) * 1.4 + 128));
    boosted[i] = c;
    sum += c;
  }
  const mean = sum / boosted.length;
  let variance = 0;
  for (let i = 0; i < boosted.length; i++) {
    const d = boosted[i] - mean;
    variance += d * d;
  }
  return variance / boosted.length;
}

/** Separable max (dilate=true) or box-average filter on a small float image. */
function filter1D(src, w, h, radius, mode) {
  const tmp = new Float32Array(src.length);
  const out = new Float32Array(src.length);
  const reduce = (a, b) => (mode === 'max' ? Math.max(a, b) : a + b);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let acc = mode === 'max' ? -Infinity : 0, n = 0;
      for (let k = -radius; k <= radius; k++) {
        const xx = Math.min(w - 1, Math.max(0, x + k));
        acc = reduce(acc, src[y * w + xx]); n++;
      }
      tmp[y * w + x] = mode === 'max' ? acc : acc / n;
    }
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let acc = mode === 'max' ? -Infinity : 0, n = 0;
      for (let k = -radius; k <= radius; k++) {
        const yy = Math.min(h - 1, Math.max(0, y + k));
        acc = reduce(acc, tmp[yy * w + x]); n++;
      }
      out[y * w + x] = mode === 'max' ? acc : acc / n;
    }
  }
  return out;
}

/**
 * Remove uneven lighting: estimate the "paper" brightness on a coarse grid
 * (max filter ignores the dark text, blur smooths it) then divide it out.
 */
function flattenIllumination(gray, w, h) {
  const cell = 16;
  const sw = Math.max(4, Math.ceil(w / cell));
  const sh = Math.max(4, Math.ceil(h / cell));
  const small = new Float32Array(sw * sh);
  const counts = new Uint16Array(sw * sh);
  for (let y = 0; y < h; y++) {
    const sy = Math.min(sh - 1, (y / cell) | 0);
    for (let x = 0; x < w; x++) {
      const si = sy * sw + Math.min(sw - 1, (x / cell) | 0);
      small[si] += gray[y * w + x];
      counts[si]++;
    }
  }
  for (let i = 0; i < small.length; i++) small[i] = counts[i] ? small[i] / counts[i] : 255;

  const paper = filter1D(filter1D(small, sw, sh, 2, 'max'), sw, sh, 2, 'avg');

  const out = new Float32Array(gray.length);
  for (let y = 0; y < h; y++) {
    const fy = Math.min(sh - 1.001, Math.max(0, y / cell - 0.5));
    const y0 = fy | 0, ty = fy - y0;
    for (let x = 0; x < w; x++) {
      const fx = Math.min(sw - 1.001, Math.max(0, x / cell - 0.5));
      const x0 = fx | 0, tx = fx - x0;
      const a = paper[y0 * sw + x0], b = paper[y0 * sw + x0 + 1];
      const c = paper[(y0 + 1) * sw + x0], d = paper[(y0 + 1) * sw + x0 + 1];
      const bg = Math.max(30, (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty);
      out[y * w + x] = Math.min(255, (gray[y * w + x] / bg) * 255);
    }
  }
  return out;
}

/** Stretch so the darkest ~0.5% of pixels become black and paper stays white. */
function stretchContrast(values) {
  const hist = new Uint32Array(256);
  for (let i = 0; i < values.length; i++) hist[Math.min(255, values[i] | 0)]++;
  const target = values.length * 0.005;
  let acc = 0, lo = 0;
  for (let v = 0; v < 256; v++) { acc += hist[v]; if (acc >= target) { lo = v; break; } }
  if (lo > 200) return values;                    // blank page, leave alone
  const scale = 255 / (255 - lo);
  for (let i = 0; i < values.length; i++) {
    values[i] = Math.min(255, Math.max(0, (values[i] - lo) * scale));
  }
  return values;
}

/** Estimate text-line tilt in degrees (small angles only). 0 if unsure. */
function estimateSkew(gray, w, h) {
  const step = Math.max(1, Math.ceil(Math.max(w, h) / 700));
  const cell = 16;
  const cw = Math.ceil(w / cell);
  const inkPerCell = new Uint16Array(cw * Math.ceil(h / cell));
  const xs = [], ys = [], cellOf = [];
  for (let y = 0; y < h; y += step) {
    for (let x = 0; x < w; x += step) {
      if (gray[y * w + x] < 110) {
        const ci = ((y / cell) | 0) * cw + ((x / cell) | 0);
        inkPerCell[ci]++;
        xs.push(x); ys.push(y); cellOf.push(ci);
      }
    }
  }
  // Text covers a modest share of a cell; page edges / shadows cover most of it.
  const perCellMax = Math.ceil((cell / step) * (cell / step) * 0.4);
  const px = [], py = [];
  for (let i = 0; i < xs.length; i++) {
    if (inkPerCell[cellOf[i]] <= perCellMax) { px.push(xs[i]); py.push(ys[i]); }
  }
  if (px.length < 500) return 0;
  const offset = Math.max(w, h) + 2;
  const bins = new Int32Array(offset * 2 + 2);

  const score = (deg) => {
    const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
    bins.fill(0);
    for (let i = 0; i < px.length; i++) bins[((py[i] * c - px[i] * s) + offset) | 0]++;
    let sc = 0;
    for (let i = 0; i < bins.length; i++) sc += bins[i] * bins[i];
    return sc;
  };

  const base = score(0);
  let best = 0, bestScore = base;
  for (let d = -8; d <= 8; d += 0.5) {
    const sc = score(d);
    if (sc > bestScore) { bestScore = sc; best = d; }
  }
  let fine = best, fineScore = bestScore;
  for (let d = best - 0.5; d <= best + 0.5; d += 0.1) {
    const sc = score(d);
    if (sc > fineScore) { fineScore = sc; fine = d; }
  }
  // Only correct when the gain is clear
  return Math.abs(fine) >= 0.4 && fineScore > base * 1.03 ? fine : 0;
}

/** Build the final grayscale canvas (rotated to straighten, with a white margin). */
function buildCleanCanvas(values, w, h, skewDeg) {
  const src = document.createElement('canvas');
  src.width = w; src.height = h;
  const sctx = src.getContext('2d', { willReadFrequently: true });
  const img = sctx.createImageData(w, h);
  for (let i = 0, j = 0; i < values.length; i++, j += 4) {
    const v = values[i];
    img.data[j] = img.data[j + 1] = img.data[j + 2] = v;
    img.data[j + 3] = 255;
  }
  sctx.putImageData(img, 0, 0);

  const out = document.createElement('canvas');
  out.width = w + PAD * 2;
  out.height = h + PAD * 2;
  const ctx = out.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, out.width, out.height);
  ctx.imageSmoothingQuality = 'high';
  ctx.translate(out.width / 2, out.height / 2);
  if (skewDeg) ctx.rotate((-skewDeg * Math.PI) / 180);
  ctx.drawImage(src, -w / 2, -h / 2);
  return out;
}

/** Otsu binarisation of a grayscale canvas (retry variant). */
function binarise(canvas) {
  const w = canvas.width, h = canvas.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  const hist = new Uint32Array(256);
  for (let i = 0; i < d.length; i += 4) hist[d[i]]++;
  const total = w * h;
  let sumAll = 0;
  for (let t = 0; t < 256; t++) sumAll += t * hist[t];
  let sumB = 0, wB = 0, bestVar = -1, thr = 128;
  for (let t = 0; t < 256; t++) {
    wB += hist[t];
    if (!wB) continue;
    const wF = total - wB;
    if (!wF) break;
    sumB += t * hist[t];
    const mB = sumB / wB, mF = (sumAll - sumB) / wF;
    const between = wB * wF * (mB - mF) * (mB - mF);
    if (between > bestVar) { bestVar = between; thr = t; }
  }
  const out = document.createElement('canvas');
  out.width = w; out.height = h;
  const octx = out.getContext('2d', { willReadFrequently: true });
  const oimg = octx.createImageData(w, h);
  for (let i = 0; i < d.length; i += 4) {
    const v = d[i] > thr ? 255 : 0;
    oimg.data[i] = oimg.data[i + 1] = oimg.data[i + 2] = v;
    oimg.data[i + 3] = 255;
  }
  octx.putImageData(oimg, 0, 0);
  return out;
}

// -------------------------------------------------
// Pre-processing + Blur detection (Canvas)
// -------------------------------------------------

/** Simple contrast-boosted grayscale (the original method), at OCR-friendly size. */
function legacyCanvas(gray, w, h) {
  const values = new Float32Array(gray.length);
  for (let i = 0; i < gray.length; i++) {
    values[i] = Math.min(255, Math.max(0, (gray[i] - 128) * 1.4 + 128));
  }
  return buildCleanCanvas(values, w, h, 0);
}

/**
 * Resize and prepare the photo. Returns two candidate images for OCR:
 *  - legacy: scaled + simple contrast boost (works well on already-clean photos)
 *  - clean : lighting flattened, contrast stretched, straightened
 * Throws if the image is considered too flat / blurry.
 *
 * @param {HTMLImageElement|HTMLCanvasElement|HTMLVideoElement|Blob} source
 * @returns {Promise<{legacy: HTMLCanvasElement, clean: HTMLCanvasElement, variance: number}>}
 */
async function preprocessAndCheckBlur(source) {
  let imageElement = source;
  if (source instanceof Blob) {
    imageElement = await blobToImage(source);
  }

  const scaled = scaledCanvas(imageElement);
  const w = scaled.width, h = scaled.height;
  const gray = toGray(scaled);

  const variance = contrastVariance(gray);
  if (variance < BLUR_VARIANCE_THRESHOLD) {
    throw new Error('IMAGE_REJECTED: Too blurry for clinical analysis.');
  }

  const legacy = legacyCanvas(gray, w, h);
  const flat = stretchContrast(flattenIllumination(gray, w, h));
  const clean = buildCleanCanvas(flat, w, h, estimateSkew(flat, w, h));

  return { legacy, clean, variance };
}

// -------------------------------------------------
// Main exported function
// -------------------------------------------------

/**
 * Perform offline OCR on a medical report image.
 * Returns only raw text and confidence. No value parsing.
 *
 * @param {HTMLImageElement|HTMLCanvasElement|HTMLVideoElement|Blob} imageSource
 * @returns {Promise<{rawText: string, confidence: number}>}
 * @throws {Error} "IMAGE_REJECTED: Too blurry..." or "REJECTED: Handwritten..."
 */
export async function extractMedicalReport(imageSource) {
  if (!imageSource) {
    throw new Error('[medicalOCR] imageSource is required');
  }

  // 1. Pre-process + blur gate
  const { legacy, clean } = await preprocessAndCheckBlur(imageSource);

  // 2. OCR – try the prepared versions in order and keep the most confident
  //    read. We stop early as soon as a read is clearly good, so clean photos
  //    stay fast; difficult ones (shadows, tilt, tables) get extra attempts.
  const ocrWorker = await getWorker();
  const attempts = [
    { input: () => legacy },
    { input: () => clean },
    { input: () => binarise(clean) },
    { input: () => clean, psm: '4' }          // single-column layout
  ];

  let best = null;
  for (const attempt of attempts) {
    if (best && best.confidence >= GOOD_ENOUGH) break;
    try {
      await ocrWorker.setParameters({ tessedit_pageseg_mode: attempt.psm || '3' });
    } catch (_) { /* best-effort */ }
    const { data } = await ocrWorker.recognize(attempt.input());
    const candidate = { confidence: data.confidence, rawText: (data.text || '').trim() };
    if (!best || candidate.confidence > best.confidence) best = candidate;
  }
  try { await ocrWorker.setParameters({ tessedit_pageseg_mode: '3' }); } catch (_) {}

  // 3. Confidence rejection (handwriting / low quality filter)
  if (best.confidence < MIN_CONFIDENCE) {
    throw new Error(
      'REJECTED: Handwritten or low-quality text detected. Please upload a clear printed document.'
    );
  }

  return {
    rawText: best.rawText,
    confidence: best.confidence
  };
}

/**
 * Optional: pre-warm the OCR worker at PWA start.
 */
export async function warmUpOCR() {
  await getWorker();
}

/**
 * Optional: terminate the worker on app shutdown.
 */
export async function terminateOCR() {
  if (worker) {
    await worker.terminate();
    worker = null;
  }
}
