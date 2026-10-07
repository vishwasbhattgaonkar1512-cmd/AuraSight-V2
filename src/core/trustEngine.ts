import type { QualityResult, BiomarkerResult, TrustOutput } from './moduleContract';
import type { BaselineComparison } from './baselineEngine';

export class TrustEngine {
  evaluate(_moduleId: string, quality: QualityResult, _features: BiomarkerResult[],
      baselineComparison?: BaselineComparison): TrustOutput {
    if (quality.passed === false) {
      return { tier: 'insufficient', confidenceScore: 0 };
    }

    if (!baselineComparison || baselineComparison.isProvisionalBaseline) {
      // First-ever session: honest tier, not "high", since there's
      // nothing yet to compare against
      return { tier: 'moderate', confidenceScore: 0.5 };
    }

    if (baselineComparison.withinNormalRange) {
      return { tier: 'high', confidenceScore: 0.85 };
    }

    return { tier: 'moderate', confidenceScore: 0.6 };
  }
}

