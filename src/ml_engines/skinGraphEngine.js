// skinGraphEngine.js
// Pure Edge-ML utility for AuraSight – TFJS Graph Model (MobileNetV3)

import * as tf from '@tensorflow/tfjs';

// -------------------------------------------------
// Configuration
// -------------------------------------------------
const MODEL_URL = '/models/skin_model/model.json';
const INPUT_SIZE = 224;
const CLASS_LABELS = ['Acne', 'Pigmented_Lesions', 'Rashes'];

// -------------------------------------------------
// Session singleton (loads once, stays warm)
// -------------------------------------------------
let model = null;

async function getModel() {
  if (!model) {
    model = await tf.loadGraphModel(MODEL_URL);
  }
  return model;
}

// -------------------------------------------------
// Preprocess: Canvas / Image → raw 0-255 Float32 tensor [1, 224, 224, 3]
// NO normalization – the graph already contains the Rescaling layer
// -------------------------------------------------
function preprocess(imageElement) {
  return tf.tidy(() => {
    // fromPixels → [H, W, 3] uint8, cast to float32, keep values 0-255
    return tf.browser
      .fromPixels(imageElement)
      .toFloat()
      .resizeBilinear([INPUT_SIZE, INPUT_SIZE])
      .expandDims(0); // → [1, 224, 224, 3]
  });
}

// -------------------------------------------------
// Main exported function
// -------------------------------------------------
/**
 * Run skin classification on an image element.
 * @param {HTMLImageElement | HTMLCanvasElement | HTMLVideoElement} imageElement
 * @returns {Promise<{className: string, confidence: number, probabilities: number[]}>}
 */
export async function analyzeSkin(imageElement) {
  if (!imageElement) {
    throw new Error('[skinGraphEngine] imageElement is required');
  }

  const net = await getModel();

  // Everything that allocates tensors is wrapped in tf.tidy
  const result = tf.tidy(() => {
    const input = preprocess(imageElement);

    // Graph model prediction
    const output = net.predict(input);

    // Softmax is normally already applied inside the converted graph.
    // If your model outputs logits, uncomment the next line:
    // const probs = tf.softmax(output);
    const probs = output;

    const data = probs.dataSync();
    const probabilities = Array.from(data);

    let maxIdx = 0;
    let maxProb = probabilities[0];
    for (let i = 1; i < probabilities.length; i++) {
      if (probabilities[i] > maxProb) {
        maxProb = probabilities[i];
        maxIdx = i;
      }
    }

    return {
      className: CLASS_LABELS[maxIdx] ?? `class_${maxIdx}`,
      confidence: maxProb,
      probabilities
    };
  });

  return result;
}

// -------------------------------------------------
// Optional: pre-warm the model at PWA start
// -------------------------------------------------
export async function warmUpSkinModel() {
  await getModel();

  // Force WebGL / WASM kernel compilation with a dummy pass
  const dummy = tf.zeros([1, INPUT_SIZE, INPUT_SIZE, 3]);
  const net = await getModel();
  const out = net.predict(dummy);
  out.dispose();
  dummy.dispose();
}