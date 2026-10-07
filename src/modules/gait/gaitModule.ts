import type { AuraModule, RawSignal, QualityResult, BiomarkerResult, TrustOutput } from '../../core/moduleContract';
import { TrustEngine } from '../../core/trustEngine';

export class GaitModule implements AuraModule {
  moduleId = 'gait';
  displayName = 'Gait Screening';

  async collect(): Promise<RawSignal[]> {
    return [];
  }

  async checkQuality(signals: RawSignal[]): Promise<QualityResult> {
    if (!signals || signals.length === 0) {
      return { score: 0, passed: false, reason: 'No data provided' };
    }
    
    const { readings, rawResult } = signals[0].data;
    
    // Engine explicitly requires at least 10 samples
    if (!readings || readings.length < 10) {
      return { score: 0, passed: false, reason: 'Insufficient samples collected' };
    }
    
    // Check if phone was sitting perfectly still on a table
    // Humans always have some micro-tremor/sway even when standing perfectly still. 
    // A table will have near 0 variance.
    if (rawResult.stepCount === 0 && rawResult.posturalSway < 0.05) {
      return { score: 0, passed: false, reason: 'Insufficient motion detected (phone kept flat/still)' };
    }
    
    // Quality based on step count
    if (rawResult.stepCount < 3) {
      return { score: 40, passed: false, reason: 'Too few steps detected for reliable analysis' };
    }
    
    return { score: 95, passed: true, reason: 'Sufficient gait data collected' };
  }

  async extractFeatures(signals: RawSignal[]): Promise<BiomarkerResult[]> {
    const { rawResult } = signals[0].data;
    
    return [
      { id: 'cadence', value: rawResult.cadence, confidence: 90 },
      { id: 'stepCount', value: rawResult.stepCount, confidence: 95 },
      { id: 'stepSymmetryVariance', value: rawResult.stepSymmetryVariance, confidence: 85 },
      { id: 'posturalSway', value: rawResult.posturalSway, confidence: 90 },
      { id: 'swayX', value: rawResult.swayX, confidence: 90 },
      { id: 'swayZ', value: rawResult.swayZ, confidence: 90 },
      { id: 'durationSec', value: rawResult.durationSec, confidence: 100 },
      { id: 'isAsymmetricalGait', value: rawResult.isAsymmetricalGait ? 1 : 0, confidence: 85 },
      { id: 'hasHighPosturalSway', value: rawResult.hasHighPosturalSway ? 1 : 0, confidence: 85 }
    ];
  }

  async evaluate(quality: QualityResult, features: BiomarkerResult[], _baselineComparison?: any): Promise<TrustOutput> {
    const trustEngine = new TrustEngine();
    // Generalizing baseline to gait can be a future step once this works,
    // following the same pattern already used for motor/speech/cognitive.
    // For now, returning absolute evaluation.
    return trustEngine.evaluate(this.moduleId, quality, features, undefined);
  }
}