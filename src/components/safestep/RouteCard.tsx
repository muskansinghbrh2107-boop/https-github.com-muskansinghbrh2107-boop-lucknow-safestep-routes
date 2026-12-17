import { CheckCircle2, CircleHelp, Clock, Footprints, Lightbulb, Share2, TriangleAlert } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { formatDistance, type Journey } from "@/lib/safestep/data";
import {
  explainRoute,
  scoreBand,
  UNKNOWN_LABEL,
  type Confidence,
  type RouteScore,
  type TimeOfDay,
} from "@/lib/safestep/scoring";

const BAND_STYLES = {
  high: { ring: "border-teal text-teal-strong", bar: "bg-teal", label: "Higher indicators" },
  mid: { ring: "border-warning text-warning-strong", bar: "bg-warning", label: "Moderate indicators" },
  low: { ring: "border-dashed border-slate text-slate", bar: "bg-slate", label: "Limited data" },
} as const;

const CONFIDENCE_STYLES: Record<Confidence, string> = {
  High: "bg-teal-soft text-teal-strong",
  Medium: "bg-warning-soft text-warning-strong",
  Low: "bg-slate-soft text-foreground",
};

export function formatTimestamp(iso: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata",
  }).format(new Date(iso));
}

export function buildShareText(journey: Journey, result: RouteScore): string {
  return [
    "My planned walking route (SafeStep AI)",
    `Start: ${journey.from.name}`,
    `Destination: ${journey.to.name}`,
    `Chosen route: ${result.route.name}`,
    `Distance: ${formatDistance(result.route.distanceM)}`,
    `Estimated time: ${result.route.walkMins} min walk`,
  ].join("\n");
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = document.createElement("textarea");
    area.value = text;
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    area.remove();
    return ok;
  }
}

type Props = {
  journey: Journey;
  result: RouteScore;
  all: RouteScore[];
  time: TimeOfDay;
  selected: boolean;
  isTop: boolean;
  onSelect: () => void;
};

export function RouteCard({ journey, result, all, time, selected, isTop, onSelect }: Props) {
  const band = scoreBand(result);
  const styles = BAND_STYLES[band];
  const explanation = explainRoute(result, all, time);
  const { route } = result;

  const share = async () => {
    const ok = await copyText(buildShareText(journey, result));
    if (ok) toast.success("Route summary copied", { description: "Paste it into WhatsApp or SMS to share your plan." });
    else toast.error("Could not copy the summary on this device.");
  };

  return (
    <article
      aria-label={route.name}
      className={cn(
        "relative flex w-[86vw] max-w-sm shrink-0 snap-center flex-col rounded-2xl border bg-card p-4 shadow-card transition-colors md:w-auto md:max-w-none",
        selected ? "border-primary ring-3 ring-primary/15" : "border-border",
      )}
    >
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          {isTop && (
            <p className="mb-1 inline-flex rounded-full bg-indigo-soft px-2 py-0.5 text-[11px] font-semibold text-primary">
              Highest score for this journey
            </p>
          )}
          <h3 className="text-lg font-bold leading-tight text-foreground">{route.name}</h3>
          <p className="mt-1 text-sm text-muted-foreground">{route.summary}</p>
        </div>
        <div
          className={cn("flex size-16 shrink-0 flex-col items-center justify-center rounded-full border-4", styles.ring)}
          aria-label={`Available-Indicators Score ${result.score ?? "unknown"} out of 100`}
        >
          <span className="text-xl font-extrabold leading-none tabular-nums">{result.score ?? "–"}</span>
          <span className="text-[10px] font-medium text-muted-foreground">/ 100</span>
        </div>
      </header>

      <dl className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm font-medium text-foreground">
        <div className="flex items-center gap-1.5">
          <Footprints className="size-4 text-muted-foreground" aria-hidden />
          <dt className="sr-only">Distance</dt>
          <dd>{formatDistance(route.distanceM)}</dd>
        </div>
        <div className="flex items-center gap-1.5">
          <Clock className="size-4 text-muted-foreground" aria-hidden />
          <dt className="sr-only">Walking time</dt>
          <dd>{route.walkMins} min walk</dd>
        </div>
      </dl>

      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
        <span className="font-semibold text-foreground">Available-Indicators Score · {styles.label}</span>
        <span className={cn("rounded-full px-2 py-0.5 font-semibold", CONFIDENCE_STYLES[result.confidence])}>
          Data confidence: {result.confidence}
        </span>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">Last updated {formatTimestamp(result.lastUpdated)}</p>

      <section className="mt-4" aria-label="Score breakdown">
        <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Score breakdown</h4>
        <ul className="mt-2 space-y-2.5">
          {result.categories.map((cat) => {
            const highlight = time === "evening" && cat.key === "lighting";
            return (
              <li key={cat.key} className={cn("rounded-lg", highlight && "bg-warning-soft p-2 -mx-2")}>
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-2 text-sm">
                  <span className="min-w-0 font-medium text-foreground">
                    {highlight && <Lightbulb className="mr-1 inline size-3.5 text-warning-strong" aria-hidden />}
                    {cat.label} <span className="font-normal text-muted-foreground">· {cat.weight}%</span>
                  </span>
                  <span className={cn("shrink-0 text-right font-semibold tabular-nums", cat.value === null && "text-xs text-slate")}>
                    {cat.value === null ? UNKNOWN_LABEL : cat.value}
                  </span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
                  {cat.value !== null && (
                    <div
                      className={cn("h-full rounded-full", cat.value >= 70 ? "bg-teal" : "bg-warning")}
                      style={{ width: `${cat.value}%` }}
                    />
                  )}
                </div>
                {highlight && (
                  <p className="mt-1 text-xs text-warning-strong">Evening view: using after-dark lighting readings.</p>
                )}
                {cat.value !== null && cat.unknownSegments.length > 0 && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    {UNKNOWN_LABEL} on {cat.unknownSegments.map((s) => `Segment ${s.index}`).join(", ")}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      <section className="mt-4 rounded-xl bg-secondary p-3" aria-label={explanation.heading}>
        <h4 className="text-sm font-bold text-secondary-foreground">{explanation.heading}</h4>
        {explanation.comparison && <p className="mt-1 text-sm text-foreground">{explanation.comparison}</p>}
        <ul className="mt-2 space-y-1.5 text-sm text-foreground">
          {explanation.strengths.map((s) => (
            <li key={s} className="grid grid-cols-[auto_minmax(0,1fr)] gap-2">
              <CheckCircle2 className="mt-0.5 size-4 text-teal-strong" aria-hidden />
              <span><span className="sr-only">Strength: </span>{s}</span>
            </li>
          ))}
          {explanation.watch.map((s) => (
            <li key={s} className="grid grid-cols-[auto_minmax(0,1fr)] gap-2">
              <TriangleAlert className="mt-0.5 size-4 text-warning-strong" aria-hidden />
              <span><span className="sr-only">Lower reading: </span>{s}</span>
            </li>
          ))}
          {explanation.gaps.map((s) => (
            <li key={s} className="grid grid-cols-[auto_minmax(0,1fr)] gap-2">
              <CircleHelp className="mt-0.5 size-4 text-slate" aria-hidden />
              <span><span className="font-semibold">Data gap: </span>{s}</span>
            </li>
          ))}
        </ul>
      </section>

      <div className="mt-4 grid gap-2 pt-1 md:mt-auto md:pt-4">
        <Button onClick={share} className="h-11">
          <Share2 className="size-4" aria-hidden />
          Share Planned Route
        </Button>
        <Button variant={selected ? "secondary" : "outline"} onClick={onSelect} aria-pressed={selected} className="h-11">
          {selected ? "Shown on map" : "Show on map"}
        </Button>
      </div>
    </article>
  );
}
