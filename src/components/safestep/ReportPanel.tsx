import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, KeyRound, ShieldCheck, X } from "lucide-react";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { classifyReport } from "@/lib/safestep/classifier";
import { findRoute, JOURNEYS } from "@/lib/safestep/data";
import { decideModerationReport, listModerationReports } from "@/lib/safestep/moderation.functions";
import {
  REPORT_MAX_CHARS,
  reportInputSchema,
  reportsQueryOptions,
  submitReport,
  type CommunityReport,
} from "@/lib/safestep/reports";

import { formatTimestamp } from "./RouteCard";

const fieldClass =
  "h-11 w-full rounded-lg border border-input bg-card px-3 text-base text-foreground outline-hidden focus-visible:ring-3 focus-visible:ring-ring/40";

function localNow(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function describeLocation(report: CommunityReport): string {
  const route = findRoute(report.route_id);
  if (!route) return "Unknown route";
  const journey = JOURNEYS.find((j) => j.id === route.journeyId);
  const seg = route.segments.find((s) => s.id === report.segment_id);
  return `${journey ? `${journey.from.name} → ${journey.to.name} · ` : ""}${route.name}${seg ? ` · Segment ${seg.index} (${seg.name})` : ""}`;
}

function TagList({ tags }: { tags: string[] }) {
  if (tags.length === 0) return <span className="text-xs text-muted-foreground">No category detected</span>;
  return (
    <ul className="flex flex-wrap gap-1.5" aria-label="Auto-assigned categories">
      {tags.map((t) => (
        <li key={t} className="rounded-full bg-teal-soft px-2 py-0.5 text-xs font-semibold text-teal-strong">
          {t}
        </li>
      ))}
    </ul>
  );
}

const TONE_LABEL: Record<string, string> = {
  concern: "Reads as a concern",
  positive: "Reads as a positive observation",
  neutral: "Reads as neutral",
};

type Props = {
  defaultRouteId: string;
  moderator: boolean;
  onModeratorChange: (on: boolean) => void;
};

export function ReportPanel({ defaultRouteId, moderator, onModeratorChange }: Props) {
  const queryClient = useQueryClient();
  const listReports = useServerFn(listModerationReports);
  const decideReport = useServerFn(decideModerationReport);

  // The passcode is kept in memory only: it is never saved on the device or put in the address bar.
  const [passcode, setPasscode] = useState("");
  const [passcodeDraft, setPasscodeDraft] = useState("");
  const moderation = useQuery({
    queryKey: ["moderation-reports"],
    queryFn: () => listReports({ data: { passcode } }),
    enabled: moderator && passcode.length > 0,
    refetchInterval: (query) => (query.state.data?.access === "ok" ? 10_000 : false),
    gcTime: 0,
  });
  const access = passcode.length > 0 ? moderation.data?.access : undefined;
  const unlocked = moderator && access === "ok";

  const [routeId, setRouteId] = useState(defaultRouteId);
  const [segmentId, setSegmentId] = useState("");
  const [observedAt, setObservedAt] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setObservedAt(localNow());
  }, []);

  const route = findRoute(routeId);
  const preview = useMemo(() => classifyReport(description), [description]);

  const submit = useMutation({
    mutationFn: submitReport,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["moderation-reports"] });
      setDescription("");
      setSegmentId("");
      setError(null);
      toast.success("Report submitted for moderation", {
        description: "It will not change any route score until a moderator approves it.",
      });
    },
    onError: (e) => setError(e instanceof Error ? e.message : "Could not submit the report."),
  });

  const moderate = useMutation({
    mutationFn: async (input: { id: string; decision: "approved" | "rejected" }) => {
      const result = await decideReport({ data: { passcode, ...input } });
      if (result.access !== "ok") throw new Error("The moderator passcode was not accepted.");
      if (!result.updated) throw new Error("This report was already reviewed.");
    },
    onSuccess: async (_, vars) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: reportsQueryOptions.queryKey }),
        queryClient.invalidateQueries({ queryKey: ["moderation-reports"] }),
      ]);
      toast.success(
        vars.decision === "approved" ? "Report approved — route score and timestamp updated" : "Report rejected",
      );
    },
    onError: async (e) => {
      await queryClient.invalidateQueries({ queryKey: ["moderation-reports"] });
      toast.error(e instanceof Error ? e.message : "Could not update the report.");
    },
  });

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    const parsed = reportInputSchema.safeParse({ routeId, segmentId: segmentId || null, observedAt, description });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Please check the form.");
      return;
    }
    setError(null);
    submit.mutate(parsed.data);
  };

  const reports = unlocked ? (moderation.data?.reports ?? []) : [];
  const pending = reports.filter((r) => r.status === "pending");
  const reviewed = reports.filter((r) => r.status !== "pending").slice(0, 6);

  const onUnlock = (event: FormEvent) => {
    event.preventDefault();
    const next = passcodeDraft.trim();
    if (!next) return;
    setPasscodeDraft("");
    if (next === passcode) void moderation.refetch();
    else setPasscode(next);
  };

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <section className="rounded-2xl border border-border bg-card p-4 shadow-card sm:p-5" aria-labelledby="report-heading">
        <h2 id="report-heading" className="text-xl font-bold text-foreground">
          Report Street Condition
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Anonymous. No name, phone number or location tracking — please do not include personal details in the text.
        </p>
        <form onSubmit={onSubmit} className="mt-4 space-y-4" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="report-route">Route</Label>
            <select
              id="report-route"
              className={fieldClass}
              value={routeId}
              onChange={(e) => {
                setRouteId(e.target.value);
                setSegmentId("");
              }}
            >
              {JOURNEYS.map((j) => (
                <optgroup key={j.id} label={`${j.from.name} → ${j.to.name}`}>
                  {j.routes.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="report-segment">Approximate segment</Label>
            <select id="report-segment" className={fieldClass} value={segmentId} onChange={(e) => setSegmentId(e.target.value)}>
              <option value="">Whole route / not sure</option>
              {route?.segments.map((s) => (
                <option key={s.id} value={s.id}>
                  Segment {s.index} — {s.name}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="report-when">Observation date and time</Label>
            <input
              id="report-when"
              type="datetime-local"
              className={fieldClass}
              value={observedAt}
              onChange={(e) => setObservedAt(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="report-text">What did you observe?</Label>
            <Textarea
              id="report-text"
              value={description}
              onChange={(e) => setDescription(e.target.value.slice(0, REPORT_MAX_CHARS))}
              maxLength={REPORT_MAX_CHARS}
              rows={4}
              className="bg-card text-base"
              placeholder="e.g. Streetlight not working near the bus stop, footpath blocked by construction"
            />
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0" aria-live="polite">
                {description.trim().length >= 5 && (
                  <div className="space-y-1">
                    <p className="text-xs text-muted-foreground">Auto-detected categories:</p>
                    <TagList tags={preview.tags} />
                  </div>
                )}
              </div>
              <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                {description.length}/{REPORT_MAX_CHARS}
              </span>
            </div>
          </div>
          {error && (
            <p role="alert" className="rounded-lg bg-warning-soft px-3 py-2 text-sm text-warning-strong">
              {error}
            </p>
          )}
          <Button type="submit" className="h-11 w-full" disabled={submit.isPending}>
            {submit.isPending ? "Submitting…" : "Submit report"}
          </Button>
          <p className="text-xs text-muted-foreground">
            Reports go to “Pending Moderation” first and do not change route scores until approved.
          </p>
        </form>
      </section>

      <section className="space-y-4" aria-labelledby="moderation-heading">
        <div className="rounded-2xl border border-border bg-card p-4 shadow-card sm:p-5">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
            <div className="min-w-0">
              <h2 id="moderation-heading" className="flex items-center gap-2 text-lg font-bold text-foreground">
                <ShieldCheck className="size-5 shrink-0 text-primary" aria-hidden />
                Demo Moderator View
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {unlocked
                  ? `${pending.length} ${pending.length === 1 ? "report" : "reports"} pending moderation.`
                  : "For presenters and evaluators. Needs the moderator passcode."}
              </p>
            </div>
            <Switch
              checked={moderator}
              onCheckedChange={(on) => {
                if (!on) {
                  setPasscode("");
                  queryClient.removeQueries({ queryKey: ["moderation-reports"] });
                }
                onModeratorChange(on);
              }}
              aria-label="Demo Moderator View"
            />
          </div>
          {moderator && !unlocked && (
            <form onSubmit={onUnlock} className="mt-4 space-y-2">
              <Label htmlFor="moderator-passcode">Moderator passcode</Label>
              <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
                <input
                  id="moderator-passcode"
                  type="password"
                  autoComplete="off"
                  className={fieldClass}
                  value={passcodeDraft}
                  onChange={(e) => setPasscodeDraft(e.target.value)}
                />
                <Button type="submit" className="h-11" disabled={moderation.isFetching}>
                  <KeyRound className="size-4" aria-hidden />
                  {moderation.isFetching ? "Checking…" : "Unlock"}
                </Button>
              </div>
              {!moderation.isFetching && access === "wrong_passcode" && (
                <p role="alert" className="rounded-lg bg-warning-soft px-3 py-2 text-sm text-warning-strong">
                  That passcode was not accepted. Please try again.
                </p>
              )}
              {!moderation.isFetching && access === "not_configured" && (
                <p role="alert" className="rounded-lg bg-warning-soft px-3 py-2 text-sm text-warning-strong">
                  A moderator passcode has not been set for this app yet.
                </p>
              )}
              {!moderation.isFetching && moderation.isError && (
                <p role="alert" className="rounded-lg bg-warning-soft px-3 py-2 text-sm text-warning-strong">
                  Could not load reports for moderation. Please try again.
                </p>
              )}
              <p className="text-xs text-muted-foreground">
                Pending and rejected reports are only shown after the passcode is accepted. It is not saved on this
                device.
              </p>
            </form>
          )}
        </div>

        {unlocked && (
          <>
            <div className="space-y-3">
              <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Pending Moderation</h3>
              {pending.length === 0 && (
                <p className="rounded-2xl border border-dashed border-border p-4 text-sm text-muted-foreground">
                  No reports are waiting. Submit one from the form to try the workflow.
                </p>
              )}
              {pending.map((r) => (
                <article key={r.id} className="rounded-2xl border border-border bg-card p-4 shadow-card" aria-label="Pending report">
                  <p className="text-xs font-medium text-muted-foreground">{describeLocation(r)}</p>
                  <p className="mt-2 text-sm text-foreground">“{r.description}”</p>
                  <div className="mt-3 space-y-1.5">
                    <TagList tags={r.tags} />
                    <p className="text-xs text-muted-foreground">
                      {TONE_LABEL[r.tone] ?? TONE_LABEL["neutral"]} · Observed {formatTimestamp(r.observed_at)}
                    </p>
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground">
                    Approving adjusts the “Verified Recent Community Reports” part (15%) of this route’s score and its
                    “Last updated” time.
                  </p>
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <Button
                      variant="outline"
                      disabled={moderate.isPending}
                      onClick={() => moderate.mutate({ id: r.id, decision: "rejected" })}
                    >
                      <X className="size-4" aria-hidden />
                      Reject
                    </Button>
                    <Button disabled={moderate.isPending} onClick={() => moderate.mutate({ id: r.id, decision: "approved" })}>
                      <Check className="size-4" aria-hidden />
                      Approve
                    </Button>
                  </div>
                </article>
              ))}
            </div>
            {reviewed.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Recently reviewed</h3>
                <ul className="space-y-2">
                  {reviewed.map((r) => (
                    <li key={r.id} className="rounded-xl border border-border bg-card p-3 text-sm">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={
                            r.status === "approved"
                              ? "rounded-full bg-teal-soft px-2 py-0.5 text-xs font-semibold text-teal-strong"
                              : "rounded-full bg-slate-soft px-2 py-0.5 text-xs font-semibold text-foreground"
                          }
                        >
                          {r.status === "approved" ? "Approved" : "Rejected"}
                        </span>
                        <span className="text-xs text-muted-foreground">{describeLocation(r)}</span>
                      </div>
                      <p className="mt-1.5 text-foreground">“{r.description}”</p>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
