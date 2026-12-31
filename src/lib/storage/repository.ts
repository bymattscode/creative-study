import type { StudyAppState } from "./types";

/**
 * Decoupled persistence contract for Creative Study.
 *
 * v1 uses `LocalStorageRepository` for instant local-first persistence.
 * For v2 (Supabase Auth + Postgres):
 *   1. Implement `SupabaseStudyRepository implements CreativeStudyRepository`
 *      using authenticated `user.id` and normalized tables or JSONB snapshots.
 *   2. Swap the exported singleton in `src/lib/storage/index.ts`.
 *   3. Zero UI component refactors required.
 */
export interface CreativeStudyRepository {
  loadState(): Promise<StudyAppState | null>;
  saveState(state: StudyAppState): Promise<void>;
  resetState(): Promise<StudyAppState>;
  loadDemoState(referenceDate?: Date): Promise<StudyAppState>;
  exportJson(state: StudyAppState): string;
  importJson(rawJson: string): Promise<StudyAppState>;
}
