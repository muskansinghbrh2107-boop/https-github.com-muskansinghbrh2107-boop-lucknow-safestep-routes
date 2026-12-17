import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";

import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

import { classifyReport } from "./classifier";
import { ALL_ROUTES } from "./data";

export type CommunityReport = Database["public"]["Tables"]["community_reports"]["Row"];

export const REPORT_MAX_CHARS = 250;

export const reportsQueryOptions = queryOptions({
  queryKey: ["community-reports"],
  queryFn: async (): Promise<CommunityReport[]> => {
    const { data, error } = await supabase
      .from("community_reports")
      .select("id, route_id, segment_id, observed_at, description, tags, tone, status, reviewed_at, created_at")
      // Visitors can only read approved reports; pending and rejected ones need the moderator passcode.
      .eq("status", "approved")
      .order("created_at", { ascending: false })
      .order("id", { ascending: true })
      .limit(500);
    if (error) throw new Error("Could not load community reports");
    return data;
  },
  staleTime: 10_000,
});

export const reportInputSchema = z.object({
  routeId: z.string().refine((id) => ALL_ROUTES.some((r) => r.id === id), "Choose a route"),
  segmentId: z.string().nullable(),
  observedAt: z
    .string()
    .refine((v) => !Number.isNaN(Date.parse(v)), "Choose when you observed this")
    .refine((v) => Date.parse(v) <= Date.now() + 5 * 60_000, "The observation time cannot be in the future"),
  description: z
    .string()
    .trim()
    .min(5, "Please describe what you observed (at least 5 characters)")
    .max(REPORT_MAX_CHARS, `Keep the description to ${REPORT_MAX_CHARS} characters`),
});

export type ReportInput = z.infer<typeof reportInputSchema>;

export async function submitReport(input: ReportInput): Promise<void> {
  const parsed = reportInputSchema.parse(input);
  const route = ALL_ROUTES.find((r) => r.id === parsed.routeId);
  const segmentId = route?.segments.some((s) => s.id === parsed.segmentId) ? parsed.segmentId : null;
  const { tags, tone } = classifyReport(parsed.description);
  // New reports always start as pending; they never change a score until approved.
  const { error } = await supabase.from("community_reports").insert({
    route_id: parsed.routeId,
    segment_id: segmentId,
    observed_at: new Date(parsed.observedAt).toISOString(),
    description: parsed.description,
    tags,
    tone,
    status: "pending",
  });
  if (error) throw new Error("Could not submit the report. Please try again.");
}
