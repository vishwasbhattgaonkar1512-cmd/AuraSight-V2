import { db } from '../db';

export interface BaselineComparison {
  hasBaseline: boolean;
  isProvisionalBaseline: boolean; // true if THIS session just became the baseline
  deltas?: Record<string, number>;
  withinNormalRange?: boolean; // true if all deltas are small
}

export class BaselineEngine {
  private readonly RELATIVE_THRESHOLD = 0.3;
  private readonly ABSOLUTE_THRESHOLDS: Record<string, Record<string, number>> = {
    face: { ear: 0.05, mouthRigidity: 0.0005, eyebrowRigidity: 0.0005, facialAsymmetry: 0.02 },
    motor: { meanITI: 50, stdITI: 40, cvITI: 0.10 },
    speech: { averageVolume: 0.01, pauseFrequency: 1, speechFraction: 0.10 },
    cognitive: { errorRate: 15, meanReactionTime: 150 }
  };
  // TODO: these absolute thresholds are rough placeholders based on
  // observed session-to-session noise in our own testing (2-3
  // sessions), not clinically validated — flag clearly in the UI/
  // report that calibration is provisional.

  private isMeaningfulChange(moduleId: string, metric: string, current: number, base: number): boolean {
    const absDiff = Math.abs(current - base);
    const thresholds = this.ABSOLUTE_THRESHOLDS[moduleId] || {};
    if (absDiff < (thresholds[metric] || 0.001)) return false; // too small to matter at all
    const relDelta = Math.abs(base) < 0.001
      ? Math.min(absDiff / 0.001, 1)
      : absDiff / Math.abs(base);
    return relDelta > this.RELATIVE_THRESHOLD;
  }

  async compareToBaseline(
    profileId: number,
    moduleId: string,
    currentValues: Record<string, number>
  ): Promise<BaselineComparison> {
    const keys = Object.keys(currentValues);
    if (keys.length === 0 || keys.every(k => currentValues[k] === 0)) {
      return { hasBaseline: false, isProvisionalBaseline: false };
    }

    const existing = await db.baselines
      .where('profileId').equals(profileId)
      .and(b => b.moduleId === moduleId)
      .first();

    if (!existing || !existing.valuesJson) {
      await db.baselines.add({
        profileId,
        moduleId,
        timestamp: Date.now(),
        valuesJson: JSON.stringify(currentValues)
      });
      return { hasBaseline: true, isProvisionalBaseline: true };
    }

    const baselineValues = JSON.parse(existing.valuesJson);
    const EPSILON = 0.001;
    const calcRelDelta = (current: number, base: number) => {
      if (Math.abs(base) < EPSILON) {
        return Math.abs(current) < EPSILON ? 0 : Math.min(Math.abs(current) / EPSILON, 1);
      }
      return Math.abs(current - base) / Math.abs(base);
    };

    const deltas: Record<string, number> = {};
    let withinNormalRange = true;

    for (const key of keys) {
      const current = currentValues[key];
      const base = baselineValues[key] !== undefined ? baselineValues[key] : current;
      deltas[key] = calcRelDelta(current, base);
      if (this.isMeaningfulChange(moduleId, key, current, base)) {
        withinNormalRange = false;
      }
    }

    return { hasBaseline: true, isProvisionalBaseline: false, deltas, withinNormalRange };
  }

  async getOrEstablishBaseline(profileId: number, currentResult: {
    ear: number; mouthRigidity: number; eyebrowRigidity: number; facialAsymmetry: number;
  }): Promise<BaselineComparison> {
    return this.compareToBaseline(profileId, 'face', currentResult);
  }
}