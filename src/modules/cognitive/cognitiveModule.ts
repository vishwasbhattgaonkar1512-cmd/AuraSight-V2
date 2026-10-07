import type { AuraModule, RawSignal, QualityResult, BiomarkerResult, TrustOutput } from '../../core/moduleContract';
import { TrustEngine } from '../../core/trustEngine';
// cognitiveBiomarkers.js does not use ES 'export' on its function
// (unlike motor/speech engines) — it only attaches to
// window.cognitiveBiomarkers as a fallback. We import the file for
// its side-effect (populating window) rather than its exports.
import '../../ml_engines/cognitiveBiomarkers.js';

export class CognitiveModule implements AuraModule {
  moduleId = 'cognitive';
  displayName = 'Cognitive Screening';

  async collect(): Promise<RawSignal[]> {
    return [];
  }

  async checkQuality(signals: RawSignal[]): Promise<QualityResult> {
    if (!signals || signals.length < 4) {
      // The engine requires a minimum of 4 trials to even calculate fatigue
      return { score: 0, passed: false, reason: 'Insufficient trials completed (minimum 4 required)' };
    }
    
    // As long as they completed the minimum trials, we pass quality. 
    // The engine itself scores the accuracy/RT.
    const score = Math.min(Math.round((signals.length / 10) * 100), 100);
    return { score, passed: true, reason: 'Sufficient trials recorded' };
  }

  async extractFeatures(signals: RawSignal[]): Promise<BiomarkerResult[]> {
    const trials = signals.map(s => s.data);
    
    const engine = (window as any).cognitiveBiomarkers;
    if (!engine || typeof engine.analyzeCognitiveTask !== 'function') {
      throw new Error('Cognitive engine failed to load (window.cognitiveBiomarkers not found)');
    }
    const result = await engine.analyzeCognitiveTask(trials);
    
    return [
      { id: 'errorRate', value: result.errorRate, confidence: 95 },
      { id: 'meanReactionTime', value: result.meanReactionTime, confidence: 95 },
      { id: 'cognitiveFatigueDelta', value: result.cognitiveFatigueDelta, confidence: 90 },
      { id: 'isCognitiveFatigueDetected', value: result.isCognitiveFatigueDetected ? 1 : 0, confidence: 90 },
      { id: 'isCognitiveImpairmentDetected', value: result.isCognitiveImpairmentDetected ? 1 : 0, confidence: 90 }
    ];
  }

  async evaluate(quality: QualityResult, features: BiomarkerResult[], baselineComparison?: any): Promise<TrustOutput> {
    const trustEngine = new TrustEngine();
    return trustEngine.evaluate(this.moduleId, quality, features, baselineComparison);
  }
}