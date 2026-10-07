// motorBiomarkers.js
// Pure Edge-ML utility for AuraSight – Offline Motor Biomarkers
// Native JavaScript Math only (no external libraries)

// -------------------------------------------------
// Configuration / Clinical thresholds
// -------------------------------------------------
const SEVERE_TREMOR_JITTER_THRESHOLD = 0.35;   // normalized directional-change rate
const HIGH_VELOCITY_VARIANCE_THRESHOLD = 0.45; // coefficient of variation of speed
const BRADYKINESIA_MEAN_ITI_MS = 450;          // mean inter-tap interval above this → slow
const ARRHYTHMIA_CV_THRESHOLD = 0.30;          // ITI coefficient of variation

// -------------------------------------------------
// Helpers
// -------------------------------------------------

/**
 * Compute mean of a numeric array.
 * @param {number[]} arr
 * @returns {number}
 */
function mean(arr) {
  if (arr.length === 0) return 0;
  let sum = 0;
  for (let i = 0; i < arr.length; i++) sum += arr[i];
  return sum / arr.length;
}

/**
 * Compute standard deviation (population) of a numeric array.
 * @param {number[]} arr
 * @param {number} [precomputedMean]
 * @returns {number}
 */
function stdDev(arr, precomputedMean) {
  if (arr.length < 2) return 0;
  const m = precomputedMean !== undefined ? precomputedMean : mean(arr);
  let sumSq = 0;
  for (let i = 0; i < arr.length; i++) {
    const d = arr[i] - m;
    sumSq += d * d;
  }
  return Math.sqrt(sumSq / arr.length);
}

/**
 * Euclidean distance between two points.
 * @param {{x:number,y:number}} a
 * @param {{x:number,y:number}} b
 * @returns {number}
 */
function dist(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  return Math.sqrt(dx * dx + dy * dy);
}

// -------------------------------------------------
// Function 1 – Finger Tapping Task
// -------------------------------------------------

/**
 * Analyse a sequence of screen-tap timestamps for bradykinesia and rhythm variance.
 *
 * @param {number[]} timestamps - Array of integer timestamps in milliseconds (e.g. from performance.now() or Date.now())
 * @returns {{
 *   meanITI: number,
 *   stdITI: number,
 *   cvITI: number,
 *   tapCount: number,
 *   isBradykinesiaDetected: boolean,
 *   isArrhythmokinesiaDetected: boolean
 * }}
 */
export function analyzeTappingTask(timestamps) {
  if (!Array.isArray(timestamps) || timestamps.length < 2) {
    return {
      meanITI: 0,
      stdITI: 0,
      cvITI: 0,
      tapCount: timestamps ? timestamps.length : 0,
      isBradykinesiaDetected: false,
      isArrhythmokinesiaDetected: false
    };
  }

  // Ensure chronological order
  const sorted = timestamps.slice().sort((a, b) => a - b);

  // Inter-Tap Intervals (ms)
  const itis = [];
  for (let i = 1; i < sorted.length; i++) {
    const interval = sorted[i] - sorted[i - 1];
    if (interval > 0) itis.push(interval);
  }

  const meanITI = mean(itis);
  const stdITI = stdDev(itis, meanITI);
  const cvITI = meanITI > 0 ? stdITI / meanITI : 0;

  return {
    meanITI: Number(meanITI.toFixed(2)),
    stdITI: Number(stdITI.toFixed(2)),
    cvITI: Number(cvITI.toFixed(4)),
    tapCount: sorted.length,
    isBradykinesiaDetected: meanITI > BRADYKINESIA_MEAN_ITI_MS,
    isArrhythmokinesiaDetected: cvITI > ARRHYTHMIA_CV_THRESHOLD
  };
}

// -------------------------------------------------
// Function 2 – Spiral / Continuous Drawing Task
// -------------------------------------------------

/**
 * Analyse a continuous finger-drag path for tremor (jitter) and movement smoothness.
 *
 * @param {Array<{x: number, y: number, timestamp: number}>} points
 *        Array of coordinate objects collected during a finger drag.
 * @returns {{
 *   pathJitter: number,
 *   velocityVariance: number,
 *   meanVelocity: number,
 *   pointCount: number,
 *   hasSevereTremor: boolean,
 *   hasIrregularVelocity: boolean
 * }}
 */
export function analyzeSpiralDrawing(points) {
  if (!Array.isArray(points) || points.length < 3) {
    return {
      pathJitter: 0,
      velocityVariance: 0,
      meanVelocity: 0,
      pointCount: points ? points.length : 0,
      hasSevereTremor: false,
      hasIrregularVelocity: false
    };
  }

  // Sort by timestamp just in case
  const sorted = points.slice().sort((a, b) => a.timestamp - b.timestamp);

  // ----- Path Jitter (directional change frequency) -----
  // Measure angle change between consecutive segments.
  // High rate of large angle changes → tremor / jagged micro-movements.
  let directionChangeCount = 0;
  let segmentCount = 0;

  for (let i = 2; i < sorted.length; i++) {
    const p0 = sorted[i - 2];
    const p1 = sorted[i - 1];
    const p2 = sorted[i];

    const v1x = p1.x - p0.x;
    const v1y = p1.y - p0.y;
    const v2x = p2.x - p1.x;
    const v2y = p2.y - p1.y;

    const mag1 = Math.sqrt(v1x * v1x + v1y * v1y);
    const mag2 = Math.sqrt(v2x * v2x + v2y * v2y);

    if (mag1 < 1e-6 || mag2 < 1e-6) continue; // skip zero-length segments

    // Cosine of angle between vectors
    const dot = (v1x * v2x + v1y * v2y) / (mag1 * mag2);
    const clamped = Math.max(-1, Math.min(1, dot));
    const angle = Math.acos(clamped); // radians 0 … π

    segmentCount += 1;
    // Count significant direction changes (> ~30 degrees)
    if (angle > Math.PI / 6) {
      directionChangeCount += 1;
    }
  }

  const pathJitter = segmentCount > 0
    ? directionChangeCount / segmentCount
    : 0;

  // ----- Velocity series -----
  const velocities = [];
  for (let i = 1; i < sorted.length; i++) {
    const dt = (sorted[i].timestamp - sorted[i - 1].timestamp) / 1000; // seconds
    if (dt <= 0) continue;
    const d = dist(sorted[i - 1], sorted[i]);
    velocities.push(d / dt);
  }

  const meanVelocity = mean(velocities);
  const stdVelocity = stdDev(velocities, meanVelocity);
  const velocityVariance = meanVelocity > 0
    ? stdVelocity / meanVelocity          // coefficient of variation
    : 0;

  return {
    pathJitter: Number(pathJitter.toFixed(4)),
    velocityVariance: Number(velocityVariance.toFixed(4)),
    meanVelocity: Number(meanVelocity.toFixed(2)),
    pointCount: sorted.length,
    hasSevereTremor: pathJitter > SEVERE_TREMOR_JITTER_THRESHOLD,
    hasIrregularVelocity: velocityVariance > HIGH_VELOCITY_VARIANCE_THRESHOLD
  };
}