export type TrustTier = 'high' | 'moderate' | 'limited' | 'insufficient';

export interface RawSignal {
  timestamp: number;
  data: any;
}

export interface QualityResult {
  passed: boolean;
  score: number;
  reason?: string;
}

export interface BiomarkerResult {
  id: string;
  value: any;
  confidence: number;
}

export interface TrustOutput {
  tier: TrustTier;
  confidenceScore: number;
}

export interface AuraModule {
  moduleId: string;
  displayName: string;
  collect(): Promise<RawSignal[]>;
  checkQuality(signals: RawSignal[]): Promise<QualityResult>;
  extractFeatures(signals: RawSignal[]): Promise<BiomarkerResult[]>;
  evaluate(quality: QualityResult, features: BiomarkerResult[], baselineComparison?: any): Promise<any>;
}

