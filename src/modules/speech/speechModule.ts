import type { AuraModule, RawSignal, QualityResult, BiomarkerResult, TrustOutput } from '../../core/moduleContract';
import { TrustEngine } from '../../core/trustEngine';

// We bypass the generic RawSignal collection structure here because speechBiomarkers
// handles the MediaStream and raw data sampling entirely internally. 
// We will pass the pre-calculated engine result through the AuraModule pipeline.
export class SpeechModule implements AuraModule {
  moduleId = 'speech';
  displayName = 'Speech Screening';

  async collect(): Promise<RawSignal[]> {
    // Collection is fully orchestrated by startSpeechAnalysis in the UI layer
    // because it requires a live MediaStream. We just return a dummy signal array.
    return [];
  }

  async checkQuality(signals: RawSignal[]): Promise<QualityResult> {
    if (!signals || signals.length === 0 || !signals[0].data) {
      return { score: 0, passed: false, reason: 'No speech data collected' };
    }

    const data = signals[0].data;

    // TODO: these thresholds are rough placeholders based on one
    // round of manual testing (not clinically validated) — revisit
    // with more real-world samples before production use.
    const MIN_SPEECH_FRACTION = 0.15; // below this, treat as
                                        // "no meaningful speech",
                                        // not just ambient noise
    const MIN_AVERAGE_VOLUME = 0.02;

    if (data.speechFraction < MIN_SPEECH_FRACTION && data.averageVolume < MIN_AVERAGE_VOLUME) {
      return { score: 0, passed: false, reason: 'No speech detected (silence or background noise only)' };
    }

    const score = Math.min(Math.round(data.speechFraction * 100) + 50, 100);
    return { score, passed: true, reason: 'Sufficient speech detected' };
  }

  async extractFeatures(signals: RawSignal[]): Promise<BiomarkerResult[]> {
    const data = signals[0].data;
    
    return [
      { id: 'averageVolume', value: data.averageVolume, confidence: 95 },
      { id: 'pauseFrequency', value: data.pauseFrequency, confidence: 90 },
      { id: 'speechFraction', value: data.speechFraction, confidence: 95 },
      { id: 'isHypophoniaDetected', value: data.isHypophoniaDetected ? 1 : 0, confidence: 85 }
    ];
  }

  async evaluate(quality: QualityResult, features: BiomarkerResult[], baselineComparison?: any): Promise<TrustOutput> {
    const trustEngine = new TrustEngine();
    return trustEngine.evaluate(this.moduleId, quality, features, baselineComparison);
  }
}
