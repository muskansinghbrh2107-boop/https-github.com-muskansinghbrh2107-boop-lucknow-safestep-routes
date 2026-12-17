import type { Database } from "@/integrations/supabase/types";

export type ModerationReport = Database["public"]["Tables"]["community_reports"]["Row"];
export type ModerationAccess = "ok" | "wrong_passcode" | "not_configured";

/** The only gate on pending/rejected reports: the presenter's passcode, kept as a server secret. */
export function checkPasscode(expected: string | undefined, given: string): ModerationAccess {
  if (!expected || expected.trim().length === 0) return "not_configured";
  return given.length > 0 && given === expected.trim() ? "ok" : "wrong_passcode";
}

const COLUMNS = "id, route_id, segment_id, observed_at, description, tags, tone, status, reviewed_at, created_at";

export async function fetchReportsForModeration(): Promise<ModerationReport[]> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("community_reports")
    .select(COLUMNS)
    .order("created_at", { ascending: false })
    .order("id", { ascending: true })
    .limit(500);
  if (error) {
    console.error("[moderation] list failed", error.message);
    throw new Error("Could not load reports for moderation");
  }
  return data;
}

/** Returns false when the report was already reviewed (or does not exist). */
export async function decideReport(id: string, decision: "approved" | "rejected"): Promise<boolean> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("community_reports")
    .update({ status: decision, reviewed_at: new Date().toISOString() })
    .eq("id", id)
    .eq("status", "pending")
    .select("id");
  if (error) {
    console.error("[moderation] update failed", error.message);
    throw new Error("Could not update the report");
  }
  return data.length > 0;
}
