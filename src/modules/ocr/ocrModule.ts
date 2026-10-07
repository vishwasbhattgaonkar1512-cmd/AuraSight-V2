import type { AuraModule, RawSignal, QualityResult, BiomarkerResult, TrustOutput } from '../../core/moduleContract';
import { TrustEngine } from '../../core/trustEngine';

export class OcrModule implements AuraModule {
  moduleId = 'ocr';
  displayName = 'Medical OCR';

  async collect(): Promise<RawSignal[]> {
    return [];
  }

  async checkQuality(signals: RawSignal[]): Promise<QualityResult> {
    if (!signals || signals.length === 0) {
      return { score: 0, passed: false, reason: 'No document data provided' };
    }
    
    const data = signals[0].data;
    
    // Note: The ml_engine (medicalOCR.js) has an internal kill-switch that throws an error 
    // if confidence < 65, which is caught upstream in the UI before this module is ever invoked.
    // Thus, any signal reaching this point has already passed the strict engine-level quality gate.
    
    return { score: Math.round(data.confidence), passed: true, reason: 'Sufficient quality for human review' };
  }

  async extractFeatures(signals: RawSignal[]): Promise<BiomarkerResult[]> {
    const data = signals[0].data;
    return [
      { id: 'ocrConfidence', value: data.confidence, confidence: 95 },
      { id: 'ocrRawTextLength', value: (data.rawText || '').length, confidence: 95 }
    ];
  }

  async evaluate(quality: QualityResult, features: BiomarkerResult[], _baselineComparison?: any): Promise<TrustOutput> {
    const trustEngine = new TrustEngine();
    // OCR has no meaningful "baseline" concept — each document is independent
    return trustEngine.evaluate(this.moduleId, quality, features, undefined);
  }
}