// gaitBiomarkers.js
// Pure Edge-ML utility for AuraSight – Offline Gait & Balance Biomarkers
// Native JavaScript Math only (no external libraries)

// -------------------------------------------------
// Configuration / Clinical thresholds
// -------------------------------------------------
const MIN_PEAK_HEIGHT = 1.2;          // m/s² above local mean to count as a step peak
const MIN_PEAK_DISTANCE_MS = 250;     // refractory period between steps
const ASYMMETRY_VARIANCE_THRESHOLD = 0.08; // high inter-step interval variance → asymmetrical
const HIGH_SWAY_THRESHOLD = 0.55;     // combined XZ std → high postural sway

// -------------------------------------------------
// Helpers
// -------------------------------------------------

/**
 * Mean of a numeric array.
 * @param {number[]} arr
 * @returns {number}
 */
function mean(arr) {
  if (arr.length === 0) return 0;
  let s = 0;
  for (let i = 0; i < arr.length; i++) s += arr[i];
  return s / arr.length;
}

/**
 * Standard deviation (population).
 * @param {number[]} arr
 * @param {number} [m]
 * @returns {number}
 */
function stdDev(arr, m) {
  if (arr.length < 2) return 0;
  const avg = m !== undefined ? m : mean(arr);
  let sumSq = 0;
  for (let i = 0; i < arr.length; i++) {
    const d = arr[i] - avg;
    sumSq += d * d;
  }
  return Math.sqrt(sumSq / arr.length);
}

/**
 * Simple peak detection on a 1-D signal with timestamp awareness.
 * Returns array of peak timestamps (ms).
 *
 * @param {number[]} values
 * @param {number[]} timestamps
 * @param {number} minHeight
 * @param {number} minDistanceMs
 * @returns {number[]}
 */
function detectPeaks(values, timestamps, minHeight, minDistanceMs) {
  const peaks = [];
  if (values.length < 3) return peaks;

  const localMean = mean(values);
  const threshold = localMean + minHeight;

  let lastPeakTime = -Infinity;

  for (let i = 1; i < values.length - 1; i++) {
    const v = values[i];
    const t = timestamps[i];

    // Local maximum above threshold and far enough from previous peak
    if (
      v > values[i - 1] &&
      v >= values[i + 1] &&
      v > threshold &&
      t - lastPeakTime >= minDistanceMs
    ) {
      peaks.push(t);
      lastPeakTime = t;
    }
  }
  return peaks;
}

// -------------------------------------------------
// Core function
// -------------------------------------------------

/**
 * Analyse an array of accelerometer readings for gait and balance biomarkers.
 *
 * Expected input format (from DeviceMotionEvent or similar):
 * [
 *   { x: number, y: number, z: number, timestamp: number },
 *   ...
 * ]
 * Units: acceleration in m/s² (or g – thresholds may need tuning),
 * timestamp in milliseconds.
 *
 * @param {Array<{x: number, y: number, z: number, timestamp: number}>} readings
 * @returns {{
 *   cadence: number,                  // steps per minute
 *   stepCount: number,
 *   stepSymmetryVariance: number,     // variance of inter-step intervals (s²)
 *   posturalSway: number,             // combined std of X and Z
 *   swayX: number,
 *   swayZ: number,
 *   durationSec: number,
 *   isAsymmetricalGait: boolean,
 *   hasHighPosturalSway: boolean
 * }}
 */
export function analyzeGaitData(readings) {
  if (!Array.isArray(readings) || readings.length < 10) {
    return {
      cadence: 0,
      stepCount: 0,
      stepSymmetryVariance: 0,
      posturalSway: 0,
      swayX: 0,
      swayZ: 0,
      durationSec: 0,
      isAsymmetricalGait: false,
      hasHighPosturalSway: false
    };
  }

  // Sort chronologically
  const sorted = readings.slice().sort((a, b) => a.timestamp - b.timestamp);

  const timestamps = sorted.map((r) => r.timestamp);
  const ys = sorted.map((r) => r.y);
  const xs = sorted.map((r) => r.x);
  const zs = sorted.map((r) => r.z);

  const durationMs = timestamps[timestamps.length - 1] - timestamps[0];
  const durationSec = durationMs / 1000;

  // ----- Step detection on vertical axis (Y) -----
  const peakTimes = detectPeaks(
    ys,
    timestamps,
    MIN_PEAK_HEIGHT,
    MIN_PEAK_DISTANCE_MS
  );

  const stepCount = peakTimes.length;

  // Cadence (steps per minute)
  const cadence = durationSec > 0
    ? (stepCount / durationSec) * 60
    : 0;

  // ----- Step symmetry (variance of inter-step intervals) -----
  const intervals = [];
  for (let i = 1; i < peakTimes.length; i++) {
    intervals.push((peakTimes[i] - peakTimes[i - 1]) / 1000); // seconds
  }
  const stepSymmetryVariance = intervals.length > 1
    ? (() => {
        const m = mean(intervals);
        let sumSq = 0;
        for (let i = 0; i < intervals.length; i++) {
          const d = intervals[i] - m;
          sumSq += d * d;
        }
        return sumSq / intervals.length;
      })()
    : 0;

  // ----- Postural sway (std of lateral axes) -----
  const swayX = stdDev(xs);
  const swayZ = stdDev(zs);
  // Combined magnitude of lateral variance
  const posturalSway = Math.sqrt(swayX * swayX + swayZ * swayZ);

  return {
    cadence: Number(cadence.toFixed(1)),
    stepCount,
    stepSymmetryVariance: Number(stepSymmetryVariance.toFixed(5)),
    posturalSway: Number(posturalSway.toFixed(4)),
    swayX: Number(swayX.toFixed(4)),
    swayZ: Number(swayZ.toFixed(4)),
    durationSec: Number(durationSec.toFixed(2)),
    isAsymmetricalGait: stepSymmetryVariance > ASYMMETRY_VARIANCE_THRESHOLD,
    hasHighPosturalSway: posturalSway > HIGH_SWAY_THRESHOLD
  };
}