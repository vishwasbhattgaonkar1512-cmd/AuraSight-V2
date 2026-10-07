// medicalOCR.js
// Pure Edge-ML utility for AuraSight – Offline Tesseract.js OCR
// Returns raw text + confidence only (no regex parsing)

import Tesseract from 'tesseract.js';

// -------------------------------------------------
// Configuration (100% offline – local paths only)
// -------------------------------------------------
const OCR_BASE   = '/models/ocr_data';
const WORKER_PATH = `${OCR_BASE}/worker.min.js`;
const CORE_PATH   = `${OCR_BASE}/tesseract-core-simd.wasm.js`;
const LANG_PATH   = `${OCR_BASE}`;               // contains eng.traineddata

const MIN_CONFIDENCE = 65;                       // reject handwriting / low quality
const BLUR_VARIANCE_THRESHOLD = 80;              // tune on real blurry samples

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
// Pre-processing + Blur detection (Canvas)
// -------------------------------------------------

/**
 * Convert image to grayscale, boost contrast, and compute variance.
 * Throws if the image is considered too blurry.
 *
 * @param {HTMLImageElement|HTMLCanvasElement|HTMLVideoElement|Blob} source
 * @returns {Promise<{canvas: HTMLCanvasElement, variance: number}>}
 */
async function preprocessAndCheckBlur(source) {
  // Support Blob / File as well as image elements
  let imageElement = source;
  if (source instanceof Blob) {
    imageElement = await blobToImage(source);
  }

  const w = imageElement.naturalWidth  || imageElement.width  || imageElement.videoWidth;
  const h = imageElement.naturalHeight || imageElement.height || imageElement.videoHeight;

  if (!w || !h) {
    throw new Error('IMAGE_REJECTED: Unable to read image dimensions.');
  }

  const canvas = document.createElement('canvas');
  canvas.width  = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });

  ctx.drawImage(imageElement, 0, 0, w, h);

  const imageData = ctx.getImageData(0, 0, w, h);
  const data = imageData.data;
  const gray = new Float32Array(w * h);

  let sum = 0;
  for (let i = 0, j = 0; i < data.length; i += 4, j++) {
    // Luminance
    const g = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    // Mild contrast boost
    const contrasted = Math.min(255, Math.max(0, (g - 128) * 1.4 + 128));
    gray[j] = contrasted;
    data[i] = data[i + 1] = data[i + 2] = contrasted;
    sum += contrasted;
  }
  ctx.putImageData(imageData, 0, 0);

  // Variance (simple blur heuristic)
  const mean = sum / gray.length;
  let variance = 0;
  for (let i = 0; i < gray.length; i++) {
    const d = gray[i] - mean;
    variance += d * d;
  }
  variance /= gray.length;

  if (variance < BLUR_VARIANCE_THRESHOLD) {
    throw new Error('IMAGE_REJECTED: Too blurry for clinical analysis.');
  }

  return { canvas, variance };
}

/**
 * Helper: turn a Blob into an HTMLImageElement
 * @param {Blob} blob
 * @returns {Promise<HTMLImageElement>}
 */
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
  const { canvas } = await preprocessAndCheckBlur(imageSource);

  // 2. OCR
  const ocrWorker = await getWorker();
  const { data } = await ocrWorker.recognize(canvas);

  const confidence = data.confidence;   // 0–100
  const rawText    = (data.text || '').trim();

  // 3. Confidence rejection (handwriting / low quality filter)
  if (confidence < MIN_CONFIDENCE) {
    throw new Error(
      'REJECTED: Handwritten or low-quality text detected. Please upload a clear printed document.'
    );
  }

  return {
    rawText,
    confidence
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