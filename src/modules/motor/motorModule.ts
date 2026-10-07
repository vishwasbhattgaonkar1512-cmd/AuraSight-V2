import type { AuraModule, RawSignal, QualityResult, BiomarkerResult, TrustOutput } from '../../core/moduleContract';
import { TrustEngine } from '../../core/trustEngine';
// @ts-ignore
import { analyzeTappingTask } from '../../ml_engines/motorBiomarkers';

export class MotorModule implements AuraModule {
  moduleId = 'motor';
  displayName = 'Motor Tapping';

  async collect(): Promise<RawSignal[]> {
    // Collect is handled by the UI loop (MotorTappingScreen).
    return [];
  }

  async checkQuality(signals: RawSignal[]): Promise<QualityResult> {
    if (!signals || signals.length < 10) {
      return { score: 0, passed: false, reason: 'Not enough taps recorded (minimum 10 required for 10-second window)' };
    }
    // Calculate a basic quality score based on tap count density
    const score = Math.min(Math.round((signals.length / 15) * 100), 100);
    return { score, passed: true, reason: 'Sufficient taps recorded' };
  }

  async extractFeatures(signals: RawSignal[]): Promise<BiomarkerResult[]> {
    const timestamps = signals.map(s => s.timestamp);
    const result = analyzeTappingTask(timestamps);
    
    return [
      { id: 'meanITI', value: result.meanITI, confidence: 95 },
      { id: 'stdITI', value: result.stdITI, confidence: 90 },
      { id: 'cvITI', value: result.cvITI, confidence: 90 },
      { id: 'tapCount', value: result.tapCount, confidence: 100 },
      { id: 'isBradykinesiaDetected', value: result.isBradykinesiaDetected ? 1 : 0, confidence: 90 },
      { id: 'isArrhythmokinesiaDetected', value: result.isArrhythmokinesiaDetected ? 1 : 0, confidence: 90 }
    ];
  }

  async evaluate(quality: QualityResult, features: BiomarkerResult[], baselineComparison?: any): Promise<TrustOutput> {
    const trustEngine = new TrustEngine();
    return trustEngine.evaluate(this.moduleId, quality, features, baselineComparison);
  }
}

