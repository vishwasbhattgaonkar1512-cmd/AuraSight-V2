/**
 * @file cognitiveBiomarkers.js
 * @description Pure browser-native statistical engine for cognitive task biomarkers.
 *              Zero external dependencies. 100% offline.
 * @module cognitiveBiomarkers
 */

/**
 * @typedef {Object} TrialResult
 * @property {*} expectedAnswer - The correct / expected response for the trial.
 * @property {*} givenAnswer   - The response provided by the user.
 * @property {number} reactionTimeMs - Reaction time in milliseconds (must be > 0).
 */

/**
 * @typedef {Object} CognitiveBiomarkerResult
 * @property {number} errorRate - Percentage of incorrect answers (0–100).
 * @property {number} meanReactionTime - Mean reaction time across all valid trials (ms).
 * @property {number} cognitiveFatigueDelta - Difference (ms) between second-half mean RT and first-half mean RT.
 *                                          Positive value indicates slowing (fatigue).
 * @property {boolean} isCognitiveFatigueDetected - True if second-half RT is significantly slower than first-half.
 * @property {boolean} isCognitiveImpairmentDetected - True if error rate or mean RT exceeds clinical thresholds.
 * @property {number} totalTrials - Number of trials analysed.
 * @property {number} correctTrials - Number of correct trials.
 * @property {Object} thresholds - The thresholds used for flag decisions (for transparency).
 */

/**
 * Clinical / heuristic thresholds used for impairment & fatigue flags.
 * These are deliberately conservative and task-agnostic; downstream UI
 * can override by re-running analysis with custom logic if needed.
 */
const THRESHOLDS = Object.freeze({
  /** Error rate (%) above which impairment is flagged */
  ERROR_RATE_IMPAIRMENT: 25,
  /** Mean reaction time (ms) above which impairment is flagged */
  MEAN_RT_IMPAIRMENT: 1800,
  /** Relative increase (%) of second-half RT vs first-half RT that triggers fatigue */
  FATIGUE_RELATIVE_INCREASE: 20,
  /** Absolute minimum trials required for fatigue calculation */
  MIN_TRIALS_FOR_FATIGUE: 4
});

/**
 * Analyse an array of cognitive-task trial results and return statistical biomarkers.
 *
 * @async
 * @function analyzeCognitiveTask
 * @param {TrialResult[]} trials - Array of trial objects. Each must contain
 *                                 expectedAnswer, givenAnswer and reactionTimeMs.
 * @returns {Promise<CognitiveBiomarkerResult>} Resolves to a clean biomarker object.
 * @throws {TypeError} If trials is not an array or contains malformed entries.
 *
 * @example
 * const trials = [
 *   { expectedAnswer: "RED", givenAnswer: "RED", reactionTimeMs: 620 },
 *   { expectedAnswer: "BLUE", givenAnswer: "GREEN", reactionTimeMs: 890 },
 *   // …
 * ];
 * const result = await analyzeCognitiveTask(trials);
 * // → { errorRate: 12.5, meanReactionTime: 745.3, … }
 */
async function analyzeCognitiveTask(trials) {
  // ── Input validation ──────────────────────────────────────────────────
  if (!Array.isArray(trials)) {
    throw new TypeError('analyzeCognitiveTask: trials must be an array');
  }

  const validTrials = [];
  for (let i = 0; i < trials.length; i++) {
    const t = trials[i];
    if (
      t == null ||
      typeof t !== 'object' ||
      !('expectedAnswer' in t) ||
      !('givenAnswer' in t) ||
      typeof t.reactionTimeMs !== 'number' ||
      !Number.isFinite(t.reactionTimeMs) ||
      t.reactionTimeMs <= 0
    ) {
      // Skip malformed entries rather than aborting the whole analysis
      continue;
    }
    validTrials.push(t);
  }

  const totalTrials = validTrials.length;

  // Empty / insufficient data → safe zeroed result
  if (totalTrials === 0) {
    return {
      errorRate: 0,
      meanReactionTime: 0,
      cognitiveFatigueDelta: 0,
      isCognitiveFatigueDetected: false,
      isCognitiveImpairmentDetected: false,
      totalTrials: 0,
      correctTrials: 0,
      thresholds: { ...THRESHOLDS }
    };
  }

  // ── Error rate ────────────────────────────────────────────────────────
  let correctCount = 0;
  for (let i = 0; i < totalTrials; i++) {
    // Strict equality; callers should normalise types if needed
    if (validTrials[i].expectedAnswer === validTrials[i].givenAnswer) {
      correctCount++;
    }
  }
  const errorRate = ((totalTrials - correctCount) / totalTrials) * 100;

  // ── Mean reaction time ────────────────────────────────────────────────
  let rtSum = 0;
  for (let i = 0; i < totalTrials; i++) {
    rtSum += validTrials[i].reactionTimeMs;
  }
  const meanReactionTime = rtSum / totalTrials;

  // ── Cognitive fatigue (first-half vs second-half) ─────────────────────
  let cognitiveFatigueDelta = 0;
  let isCognitiveFatigueDetected = false;

  if (totalTrials >= THRESHOLDS.MIN_TRIALS_FOR_FATIGUE) {
    const mid = Math.floor(totalTrials / 2);
    // First half: indices 0 … mid-1
    // Second half: indices mid … totalTrials-1  (may be one longer on odd N)
    let firstSum = 0;
    let secondSum = 0;
    for (let i = 0; i < mid; i++) {
      firstSum += validTrials[i].reactionTimeMs;
    }
    for (let i = mid; i < totalTrials; i++) {
      secondSum += validTrials[i].reactionTimeMs;
    }
    const firstMean = firstSum / mid;
    const secondMean = secondSum / (totalTrials - mid);
    cognitiveFatigueDelta = secondMean - firstMean;

    // Relative increase check (avoids false positives on very fast baseline)
    if (firstMean > 0) {
      const relativeIncrease = (cognitiveFatigueDelta / firstMean) * 100;
      isCognitiveFatigueDetected = relativeIncrease >= THRESHOLDS.FATIGUE_RELATIVE_INCREASE;
    }
  }

  // ── Impairment flag ───────────────────────────────────────────────────
  const isCognitiveImpairmentDetected =
    errorRate >= THRESHOLDS.ERROR_RATE_IMPAIRMENT ||
    meanReactionTime >= THRESHOLDS.MEAN_RT_IMPAIRMENT;

  // ── Return clean result ───────────────────────────────────────────────
  return {
    errorRate: Number(errorRate.toFixed(2)),
    meanReactionTime: Number(meanReactionTime.toFixed(1)),
    cognitiveFatigueDelta: Number(cognitiveFatigueDelta.toFixed(1)),
    isCognitiveFatigueDetected,
    isCognitiveImpairmentDetected,
    totalTrials,
    correctTrials: correctCount,
    thresholds: { ...THRESHOLDS }
  };
}

// Export for ES-module / bundler environments; also attach to window for classic scripts
if (typeof window !== 'undefined') {
  window.cognitiveBiomarkers = { analyzeCognitiveTask, THRESHOLDS };
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { analyzeCognitiveTask, THRESHOLDS };
}
export { analyzeCognitiveTask, THRESHOLDS };