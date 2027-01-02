import type { StudyAppState } from "./types";

/**
 * Decoupled persistence contract for Creative Study.
 * Scoped per authenticated userId to prevent cross-account cache leakage.
 */
export interface CreativeStudyRepository {
  loadState(userId?: string): Promise<StudyAppState | null>;
  saveState(state: StudyAppState, userId?: string): Promise<void>;
  resetState(userId?: string): Promise<StudyAppState>;
  clearUserCache(userId?: string): void;
  loadDemoState(referenceDate?: Date): Promise<StudyAppState>;
  exportJson(state: StudyAppState): string;
  importJson(rawJson: string, userId?: string): Promise<StudyAppState>;
}
