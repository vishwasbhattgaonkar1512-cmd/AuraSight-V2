/**
 * faceBiomarkers.js
 * Offline face biomarker extraction using MediaPipe Face Mesh
 * Calculates: EAR (blink detection), Mouth Rigidity, Facial Asymmetry
 * Religion: 100% offline, browser-native, no cloud APIs
 */

// Landmark indices (MediaPipe 468-point mesh)
const LANDMARKS = {
  LEFT_EYE: [33, 160, 158, 133, 153, 144],
  RIGHT_EYE: [362, 385, 387, 263, 373, 380],
  MOUTH_TOP: 13,
  MOUTH_BOTTOM: 14,
  MOUTH_LEFT: 61,
  MOUTH_RIGHT: 291,
  NOSE_TIP: 1,
  LEFT_EYEBROW: 70,
  RIGHT_EYEBROW: 300,
};

// Circular buffer for temporal variance calculations
class TemporalBuffer {
  constructor(maxSize = 30) {
    this.buffer = [];
    this.maxSize = maxSize;
  }
  push(value) {
    this.buffer.push(value);
    if (this.buffer.length > this.maxSize) this.buffer.shift();
  }
  getVariance() {
    if (this.buffer.length < 2) return 0;
    const mean = this.buffer.reduce((a, b) => a + b, 0) / this.buffer.length;
    return this.buffer.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / this.buffer.length;
  }
  reset() {
    this.buffer = [];
  }
}

let faceMeshInstance = null;
let mouthHeightBuffer = new TemporalBuffer(30);
let mouthWidthBuffer = new TemporalBuffer(30);
let eyebrowDistanceBuffer = new TemporalBuffer(30);

/**
 * Initialize MediaPipe Face Mesh
 */
export async function initializeFaceMesh(config = {}) {
  try {
    // Dynamically grab FaceMesh (works in plain HTML testing AND React)
    const FaceMeshModel = window.FaceMesh || require('@mediapipe/face_mesh').FaceMesh;

    faceMeshInstance = new FaceMeshModel({
      // 100% OFFLINE FIX: Tells React to look in the local /public/face_mesh/ folder
      locateFile: (file) => `./face_mesh/${file}`, 
    });

    faceMeshInstance.setOptions({
      maxNumFaces: config.maxFaces || 1,
      refineLandmarks: true,
      minDetectionConfidence: 0.5,
      minTrackingConfidence: 0.5,
    });

    await new Promise((resolve, reject) => {
      faceMeshInstance.onResults(() => resolve());
      faceMeshInstance.initialize().catch(reject);
    });

    console.log('[FaceBiomarkers] 100% Offline MediaPipe Face Mesh initialized');
  } catch (error) {
    console.error('[FaceBiomarkers] Initialization failed:', error);
    throw new Error(`Face mesh initialization failed: ${error.message}`);
  }
}

function euclideanDistance(p1, p2) {
  return Math.sqrt(Math.pow(p1.x - p2.x, 2) + Math.pow(p1.y - p2.y, 2) + Math.pow(p1.z - p2.z, 2));
}

function calculateEAR(eyeLandmarks, landmarks) {
  const points = eyeLandmarks.map(idx => landmarks[idx]);
  const vertical1 = euclideanDistance(points[1], points[5]);
  const vertical2 = euclideanDistance(points[2], points[4]);
  const horizontal = euclideanDistance(points[0], points[3]);
  if (horizontal === 0) return 0;
  return (vertical1 + vertical2) / (2.0 * horizontal);
}

function calculateAsymmetry(landmarks) {
  const leftDist = euclideanDistance(landmarks[LANDMARKS.NOSE_TIP], landmarks[LANDMARKS.MOUTH_LEFT]);
  const rightDist = euclideanDistance(landmarks[LANDMARKS.NOSE_TIP], landmarks[LANDMARKS.MOUTH_RIGHT]);
  const interOcularDist = euclideanDistance(landmarks[LANDMARKS.LEFT_EYE[0]], landmarks[LANDMARKS.RIGHT_EYE[0]]);
  if (interOcularDist === 0) return 0;
  return Math.abs(leftDist - rightDist) / interOcularDist;
}

export async function processFaceFrame(videoFrame) {
  if (!faceMeshInstance) throw new Error('Face mesh not initialized.');

  return new Promise((resolve, reject) => {
    faceMeshInstance.onResults((results) => {
      if (!results.multiFaceLandmarks || results.multiFaceLandmarks.length === 0) {
        resolve({ success: false, reason: 'NO_FACE_DETECTED', timestamp: Date.now() });
        return;
      }

      const landmarks = results.multiFaceLandmarks[0];
      const avgEAR = (calculateEAR(LANDMARKS.LEFT_EYE, landmarks) + calculateEAR(LANDMARKS.RIGHT_EYE, landmarks)) / 2;
      
      const mouthHeight = euclideanDistance(landmarks[LANDMARKS.MOUTH_TOP], landmarks[LANDMARKS.MOUTH_BOTTOM]);
      const mouthWidth = euclideanDistance(landmarks[LANDMARKS.MOUTH_LEFT], landmarks[LANDMARKS.MOUTH_RIGHT]);
      
      mouthHeightBuffer.push(mouthHeight);
      mouthWidthBuffer.push(mouthWidth);
      
      const eyebrowDist = euclideanDistance(landmarks[LANDMARKS.LEFT_EYEBROW], landmarks[LANDMARKS.LEFT_EYE[0]]);
      eyebrowDistanceBuffer.push(eyebrowDist);

      const mouthRigidity = (mouthHeightBuffer.getVariance() + mouthWidthBuffer.getVariance()) / 2;
      const eyebrowRigidity = eyebrowDistanceBuffer.getVariance();
      const asymmetry = calculateAsymmetry(landmarks);

      resolve({
        success: true,
        timestamp: Date.now(),
        biomarkers: {
          ear: parseFloat(avgEAR.toFixed(4)),
          mouthRigidity: parseFloat(mouthRigidity.toFixed(6)),
          eyebrowRigidity: parseFloat(eyebrowRigidity.toFixed(6)),
          facialAsymmetry: parseFloat(asymmetry.toFixed(4)),
        },
        landmarks: landmarks // Return landmarks for UI drawing
      });
    });

    faceMeshInstance.send({ image: videoFrame }).catch(reject);
  });
}

export function resetBuffers() {
  mouthHeightBuffer.reset();
  mouthWidthBuffer.reset();
  eyebrowDistanceBuffer.reset();
}

export async function cleanup() {
  if (faceMeshInstance) {
    faceMeshInstance.close();
    faceMeshInstance = null;
  }
  resetBuffers();
}