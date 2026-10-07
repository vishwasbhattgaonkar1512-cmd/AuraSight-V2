import type { AuraModule, RawSignal, QualityResult, BiomarkerResult, TrustOutput } from '../../core/moduleContract';
import { TrustEngine } from '../../core/trustEngine';

export class SkinModule implements AuraModule {
  moduleId = 'skin';
  displayName = 'Skin Tracker';

  async collect(): Promise<RawSignal[]> {
    return [];
  }

  async checkQuality(signals: RawSignal[]): Promise<QualityResult> {
    if (!signals || signals.length === 0) {
      return { score: 0, passed: false, reason: 'No image provided' };
    }
    
    const data = signals[0].data;
    const confidence = data.confidence;
    
    // 3-class classification has a 33% random baseline.
    // If top probability is < 45%, the model is highly uncertain across all classes.
    // This is a legitimate "insufficient evidence" case (e.g. it's not a skin photo).
    if (confidence < 0.45) {
      return { score: Math.round(confidence * 100), passed: false, reason: 'Model uncertain (likely not a recognized skin condition or not skin)' };
    }
    
    return { score: Math.round(confidence * 100), passed: true, reason: 'Clear classification' };
  }

  async extractFeatures(signals: RawSignal[]): Promise<BiomarkerResult[]> {
    const data = signals[0].data;
    
    // data.probabilities maps to CLASS_LABELS = ['Acne', 'Pigmented_Lesions', 'Rashes']
    const p = data.probabilities;
    
    return [
      { id: 'probAcne', value: p[0], confidence: 90 },
      { id: 'probPigmentedLesions', value: p[1], confidence: 90 },
      { id: 'probRashes', value: p[2], confidence: 90 },
      { id: 'topConfidence', value: data.confidence, confidence: 95 }
      // Note: we can't emit className as a BiomarkerResult value easily since it expects number,
      // but the UI logs it and topConfidence maps it back via argmax.
    ];
  }

  async evaluate(quality: QualityResult, features: BiomarkerResult[], _baselineComparison?: any): Promise<TrustOutput> {
    const trustEngine = new TrustEngine();
    // Each photo/session is somewhat independent in raw space.
    // Future enhancement: if we have a previous photo of the exact same tagged area (e.g. "Left Arm Mole"),
    // we could compare probPigmentedLesions deltas over time using the BaselineEngine. 
    // For now, we skip baseline comparison.
    return trustEngine.evaluate(this.moduleId, quality, features, undefined);
  }
}