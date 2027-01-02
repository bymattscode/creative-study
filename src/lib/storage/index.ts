import { LocalStorageStudyRepository } from "./local-storage-repo";
import type { CreativeStudyRepository } from "./repository";

export const studyRepository: CreativeStudyRepository =
  new LocalStorageStudyRepository();

export * from "./types";
export * from "./repository";
export * from "./demo-data";
export * from "./supabase-sync";
export {
  parseBackupJson,
  sanitizeHttpsUrl,
  STORAGE_KEY,
} from "./local-storage-repo";
