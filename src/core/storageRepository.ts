import { db, type ModuleResult, type FaceScreeningResult } from '../db';

export class StorageRepository {
  async saveResult(result: ModuleResult) {
    try {
      await db.moduleResults.add(result);
    } catch (error) {
      console.error('Storage error:', error);
    }
  }

  async getResultsForModule(moduleId: string) {
    try {
      return await db.moduleResults.where('moduleId').equals(moduleId).toArray();
    } catch (error) {
      console.error('Storage error:', error);
      return [];
    }
  }

  async getAllResults() {
    try {
      return await db.moduleResults.toArray();
    } catch (error) {
      console.error('Storage error:', error);
      return [];
    }
  }

  async getLatestResultForModule(moduleId: string) {
    try {
      return (await db.moduleResults.where('moduleId').equals(moduleId).reverse().sortBy('timestamp'))[0];
    } catch (error) {
      console.error('Storage error:', error);
      return null;
    }
  }

  async saveFaceScreeningResult(result: FaceScreeningResult): Promise<void> {
    try {
      await db.faceScreeningResults.add(result);
    } catch (error) {
      console.error('Storage error:', error);
    }
  }

  async getLatestFaceScreeningResult(): Promise<FaceScreeningResult | undefined> {
    try {
      return (await db.faceScreeningResults.reverse().sortBy('timestamp'))[0];
    } catch (error) {
      console.error('Storage error:', error);
      return undefined;
    }
  }
}
