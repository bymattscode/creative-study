import { getSupabaseClient } from "@/lib/supabase";
import { parseBackupJson } from "./local-storage-repo";
import type { StudyAppState } from "./types";

const TABLE = "creative_study_workspaces";
const MAX_PAYLOAD_BYTES = 1_800_000;

export async function loadCloudWorkspace(
  userId: string
): Promise<StudyAppState | null> {
  const supabase = getSupabaseClient();
  if (!supabase || !userId) return null;

  const { data, error } = await supabase
    .from(TABLE)
    .select("state, updated_at")
    .eq("user_id", userId)
    .maybeSingle();

  if (error || !data?.state) return null;

  const parsed = parseBackupJson(JSON.stringify(data.state));
  if (!parsed.ok) return null;

  // Prefer server-authoritative updated_at when available
  const serverMs =
    typeof data.updated_at === "string" ? Date.parse(data.updated_at) : NaN;
  const authoritativeUpdatedAt = Number.isFinite(serverMs)
    ? new Date(serverMs).toISOString()
    : parsed.state.updatedAt;

  return {
    ...parsed.state,
    updatedAt: authoritativeUpdatedAt,
  };
}

export async function saveCloudWorkspace(
  userId: string,
  state: StudyAppState
): Promise<{ ok: boolean; error?: string }> {
  const supabase = getSupabaseClient();
  if (!supabase || !userId) {
    return { ok: false, error: "Supabase não configurado." };
  }

  const serialized = JSON.stringify(state);
  const byteLength = new TextEncoder().encode(serialized).length;
  if (byteLength > MAX_PAYLOAD_BYTES) {
    return {
      ok: false,
      error: "O espaço excedeu o limite seguro de sincronização.",
    };
  }

  const { error } = await supabase.from(TABLE).upsert(
    {
      user_id: userId,
      schema_version: state.version,
      state,
    },
    { onConflict: "user_id" }
  );

  if (error) {
    return {
      ok: false,
      error:
        "Não foi possível sincronizar agora. Seus dados continuam salvos localmente.",
    };
  }

  return { ok: true };
}
