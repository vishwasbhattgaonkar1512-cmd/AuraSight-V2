// speechBiomarkers.js
// Pure Edge-ML utility for AuraSight – Offline Acoustic Speech Biomarkers
// Native Web Audio API only (no STT, no external libraries)

// -------------------------------------------------
// Configuration
// -------------------------------------------------
const ANALYSIS_DURATION_MS = 10000;   // 10-second analysis window
const FFT_SIZE = 2048;
const NOISE_THRESHOLD = 0.02;        // RMS below this = silence (tune on device)
const PAUSE_MIN_MS = 500;            // minimum silence duration to count as a pause
const HYPOPHONIA_RMS_THRESHOLD = 0.04; // average RMS below this → possible hypophonia

// -------------------------------------------------
// Core function
// -------------------------------------------------

/**
 * Analyse a microphone MediaStream for acoustic speech biomarkers.
 * Does NOT perform speech-to-text – only volume, pauses and speech fraction.
 *
 * @param {MediaStream} mediaStream - Live microphone stream from getUserMedia
 * @param {number} [durationMs=10000] - Analysis window in milliseconds
 * @returns {Promise<{
 *   averageVolume: number,
 *   pauseFrequency: number,
 *   speechFraction: number,
 *   isHypophoniaDetected: boolean,
 *   durationMs: number
 * }>}
 */
export async function startSpeechAnalysis(mediaStream, durationMs = ANALYSIS_DURATION_MS) {
  if (!(mediaStream instanceof MediaStream)) {
    throw new Error('[speechBiomarkers] A valid MediaStream is required');
  }

  const audioContext = new (window.AudioContext || window.webkitAudioContext)();
  const source = audioContext.createMediaStreamSource(mediaStream);
  const analyser = audioContext.createAnalyser();
  analyser.fftSize = FFT_SIZE;
  analyser.smoothingTimeConstant = 0.3;

  source.connect(analyser);

  const bufferLength = analyser.fftSize;
  const timeDomain = new Float32Array(bufferLength);

  // Accumulators
  let sumSquares = 0;
  let sampleCount = 0;
  let speechSamples = 0;
  let pauseCount = 0;

  let inPause = false;
  let pauseStartTime = 0;

  const startTime = performance.now();
  let lastTick = startTime;

  // -------------------------------------------------
  // Sampling loop
  // -------------------------------------------------
  await new Promise((resolve) => {
    function tick(now) {
      const elapsed = now - startTime;
      if (elapsed >= durationMs) {
        resolve();
        return;
      }

      analyser.getFloatTimeDomainData(timeDomain);

      // RMS of current frame
      let frameSumSq = 0;
      for (let i = 0; i < bufferLength; i++) {
        const v = timeDomain[i];
        frameSumSq += v * v;
      }
      const frameRms = Math.sqrt(frameSumSq / bufferLength);

      sumSquares += frameSumSq;
      sampleCount += bufferLength;

      const isSpeech = frameRms >= NOISE_THRESHOLD;
      if (isSpeech) {
        speechSamples += bufferLength;

        // End of a pause?
        if (inPause) {
          const pauseDuration = now - pauseStartTime;
          if (pauseDuration >= PAUSE_MIN_MS) {
            pauseCount += 1;
          }
          inPause = false;
        }
      } else {
        // Start of a pause?
        if (!inPause) {
          inPause = true;
          pauseStartTime = now;
        }
      }

      lastTick = now;
      requestAnimationFrame(tick);
    }

    requestAnimationFrame(tick);
  });

  // Close any trailing pause
  if (inPause) {
    const pauseDuration = lastTick - pauseStartTime;
    if (pauseDuration >= PAUSE_MIN_MS) {
      pauseCount += 1;
    }
  }

  // -------------------------------------------------
  // Final metrics
  // -------------------------------------------------
  const averageVolume = sampleCount > 0
    ? Math.sqrt(sumSquares / sampleCount)
    : 0;

  const speechFraction = sampleCount > 0
    ? speechSamples / sampleCount
    : 0;

  const isHypophoniaDetected = averageVolume < HYPOPHONIA_RMS_THRESHOLD;

  // -------------------------------------------------
  // Cleanup – prevent memory leaks
  // -------------------------------------------------
  try {
    source.disconnect();
    analyser.disconnect();
  } catch (_) { /* already disconnected */ }

  if (audioContext.state !== 'closed') {
    await audioContext.close();
  }

  // Stop all tracks so the browser releases the microphone
  mediaStream.getTracks().forEach((track) => {
    track.stop();
  });

  return {
    averageVolume: Number(averageVolume.toFixed(5)),
    pauseFrequency: pauseCount,
    speechFraction: Number(speechFraction.toFixed(4)),
    isHypophoniaDetected,
    durationMs
  };
}