// @ts-ignore
import type { AuraModule, RawSignal, QualityResult, BiomarkerResult, TrustOutput } from '../../core/moduleContract';
import { TrustEngine } from '../../core/trustEngine';

export class FaceModule implements AuraModule {
  moduleId = 'face';
  displayName = 'Facial Landmark & Micro-Expression Screening';

  async collect(): Promise<RawSignal[]> {
    return [];
  }

  async checkQuality(signals: RawSignal[]): Promise<QualityResult> {
    if (signals.length === 0) {
      return { passed: false, score: 0, reason: 'No frames captured' };
    }

    let detectedFrames = 0;
    for (const sig of signals) {
      if (sig.data && sig.data.success) {
        detectedFrames++;
      }
    }

    const detectionRate = detectedFrames / signals.length;
    if (detectionRate < 0.8) {
      return { 
        passed: false, 
        score: Math.round(detectionRate * 100), 
        reason: `Face detected in only ${Math.round(detectionRate * 100)}% of frames (minimum 80% required). Poor lighting, or face out of frame.` 
      };
    }

    return { passed: true, score: Math.round(detectionRate * 100), reason: 'Quality passed' };
  }

  async extractFeatures(signals: RawSignal[]): Promise<BiomarkerResult[]> {
    const validSignals = signals.filter(s => s.data && s.data.success);
    if (validSignals.length === 0) return [];
    
    const lastValid = validSignals[validSignals.length - 1];
    const { ear, mouthRigidity, eyebrowRigidity, facialAsymmetry } = lastValid.data.biomarkers;

    return [
      { id: 'ear', value: ear, confidence: 95 },
      { id: 'mouthRigidity', value: mouthRigidity, confidence: 90 },
      { id: 'eyebrowRigidity', value: eyebrowRigidity, confidence: 90 },
      { id: 'facialAsymmetry', value: facialAsymmetry, confidence: 90 }
    ];
  }

  async evaluate(quality: QualityResult, features: BiomarkerResult[], baselineComparison?: any): Promise<TrustOutput> {
    const trustEngine = new TrustEngine();
    return trustEngine.evaluate(this.moduleId, quality, features, baselineComparison);
  }
}


