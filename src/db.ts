import Dexie, { type Table } from 'dexie';

export interface Profile { id?: number; uuid: string; createdAt: number; updatedAt: number; }
export interface Session { id?: number; uuid: string; profileId: number; timestamp: number; deviceId: string; }
export interface FaceScreeningResult {
  id?: number; sessionId: number; timestamp: number;
  earLeft: number; earRight: number; mouthRigidity: number; eyebrowRigidity: number; facialAsymmetry: number;
  qualityScore: number; qualityPassed: boolean;
  trustTier: string; confidenceScore: number; explanation: string; isProvisionalBaseline?: boolean; deltas?: any;
}
export interface ModuleResult {
  id?: number; sessionId: number; moduleId: string; timestamp: number;
  qualityScore: number; qualityPassed: boolean;
  trustTier: string; confidenceScore: number; explanation: string; isProvisionalBaseline?: boolean; deltas?: any;
  data: any;
}
export interface MediaRef { id?: number; sessionId: number; filename: string; type: string; }
export interface MedicalDocument {
  id?: number; profileId: number; type: string; timestamp: number;
  ocrConfidence: number; llmParsedFieldsJson: string; humanVerified: boolean;
}
export interface Consent { id?: number; profileId: number; version: string; timestamp: number; status: string; }
export interface Baseline { id?: number; profileId: number; moduleId: string; timestamp: number; valuesJson?: string; }
export interface Trend { id?: number; profileId: number; moduleId: string; metricId: string; }
export interface ConsistencyCheck { id?: number; sessionId: number; timestamp: number; }
export interface LLMCache { id?: number; promptHash: string; timestamp: number; modelName: string; downloadedAt: number; sizeBytes: number; version: string; }
export interface AuditEvent { id?: number; timestamp: number; eventType: string; profileId: number; }
export interface PassportExport { id?: number; profileId: number; timestamp: number; }

export class AuraSightDatabase extends Dexie {
  profiles!: Table<Profile, number>;
  sessions!: Table<Session, number>;
  faceScreeningResults!: Table<FaceScreeningResult, number>;
  moduleResults!: Table<ModuleResult, number>;
  mediaRefs!: Table<MediaRef, number>;
  medicalDocuments!: Table<MedicalDocument, number>;
  consents!: Table<Consent, number>;
  baselines!: Table<Baseline, number>;
  trends!: Table<Trend, number>;
  consistencyChecks!: Table<ConsistencyCheck, number>;
  llmCache!: Table<LLMCache, number>;
  auditEvents!: Table<AuditEvent, number>;
  passportExports!: Table<PassportExport, number>;

  constructor() {
    super('AuraSightDB');
    this.version(2).stores({
      profiles: '++id, uuid, createdAt, updatedAt',
      sessions: '++id, uuid, profileId, timestamp, deviceId',
      faceScreeningResults: '++id, sessionId, timestamp',
      moduleResults: '++id, sessionId, moduleId, timestamp',
      mediaRefs: '++id, sessionId, filename, type',
      medicalDocuments: '++id, profileId, type, timestamp',
      consents: '++id, profileId, version, timestamp, status',
      baselines: '++id, profileId, moduleId, timestamp',
      trends: '++id, profileId, moduleId, metricId',
      consistencyChecks: '++id, sessionId, timestamp',
      llmCache: '++id, promptHash, timestamp',
      auditEvents: '++id, timestamp, eventType, profileId',
      passportExports: '++id, profileId, timestamp'
    });
  }
}

export const db = new AuraSightDatabase();




// @ts-ignore
if (typeof window !== "undefined") window.__db = db;