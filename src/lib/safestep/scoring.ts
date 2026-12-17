import type { Indicator, RouteOption, Segment } from "./data";

export type TimeOfDay = "day" | "evening";
export type CategoryKey = "lighting" | "walkpath" | "activity" | "community" | "continuity";
export type Confidence = "High" | "Medium" | "Low";

/** The weighted rubric behind the Available-Indicators Score. Weights are percentages. */
export const RUBRIC: { key: CategoryKey; label: string; weight: number; gapLabel: string }[] = [
  { key: "lighting", label: "Lighting & Visibility", weight: 30, gapLabel: "Street lighting status" },
  { key: "walkpath", label: "Walkpath & Accessibility", weight: 25, gapLabel: "Footpath status" },
  { key: "activity", label: "Activity & Public Transport Access", weight: 20, gapLabel: "Activity level" },
  { key: "community", label: "Verified Recent Community Reports", weight: 15, gapLabel: "Community reports" },
  { key: "continuity", label: "Route Continuity & Minimal Isolated Detours", weight: 10, gapLabel: "Route continuity" },
];

export const UNKNOWN_LABEL = "Unknown / No Recent Data";

export type ReportForScoring = {
  route_id: string;
  status: string;
  tone: string;
  reviewed_at: string | null;
};

export type CategoryResult = {
  key: CategoryKey;
  label: string;
  weight: number;
  /** null means Unknown / No Recent Data for the whole route. */
  value: number | null;
  /** Share of the route's length (0-1) that has data for this category. */
  coverage: number;
  unknownSegments: Segment[];
};

export type RouteScore = {
  route: RouteOption;
  /** null only if no indicator at all has data. */
  score: number | null;
  confidence: Confidence;
  /** Weighted share (0-1) of the rubric that is backed by data. */
  dataCoverage: number;
  categories: CategoryResult[];
  lastUpdated: string;
  approvedReportCount: number;
};

const COMMUNITY_BASE = 70;
const POSITIVE_STEP = 6;
const CONCERN_STEP = 8;

function segmentValue(seg: Segment, key: CategoryKey, time: TimeOfDay): Indicator {
  switch (key) {
    case "lighting":
      return time === "evening" ? seg.lightingEvening : seg.lightingDay;
    case "walkpath":
      return seg.walkpath;
    case "activity":
      return time === "evening" ? seg.activityEvening : seg.activityDay;
    case "continuity":
      return seg.continuity;
    case "community":
      return null;
  }
}

function clamp(n: number): number {
  return Math.max(0, Math.min(100, n));
}

export function scoreRoute(route: RouteOption, time: TimeOfDay, reports: ReportForScoring[]): RouteScore {
  // Only moderator-approved reports count. Pending and rejected ones never change a score.
  const approved = reports.filter((r) => r.route_id === route.id && r.status === "approved");
  const totalLength = route.segments.reduce((sum, s) => sum + s.lengthM, 0) || 1;

  const categories = RUBRIC.map((rubric): CategoryResult => {
    if (rubric.key === "community") {
      if (approved.length === 0) {
        return { key: rubric.key, label: rubric.label, weight: rubric.weight, value: null, coverage: 0, unknownSegments: [] };
      }
      const delta = approved.reduce(
        (sum, r) => sum + (r.tone === "positive" ? POSITIVE_STEP : r.tone === "concern" ? -CONCERN_STEP : 0),
        0,
      );
      return {
        key: rubric.key,
        label: rubric.label,
        weight: rubric.weight,
        value: Math.round(clamp(COMMUNITY_BASE + delta)),
        coverage: 1,
        unknownSegments: [],
      };
    }
    let knownLength = 0;
    let weighted = 0;
    const unknownSegments: Segment[] = [];
    for (const seg of route.segments) {
      const v = segmentValue(seg, rubric.key, time);
      if (v === null) {
        unknownSegments.push(seg);
      } else {
        knownLength += seg.lengthM;
        weighted += v * seg.lengthM;
      }
    }
    return {
      key: rubric.key,
      label: rubric.label,
      weight: rubric.weight,
      value: knownLength > 0 ? Math.round(weighted / knownLength) : null,
      coverage: knownLength / totalLength,
      unknownSegments,
    };
  });

  // Unknown indicators are left out of the score (never assumed good or bad);
  // they lower the Data Confidence instead.
  const known = categories.filter((c) => c.value !== null);
  const knownWeight = known.reduce((sum, c) => sum + c.weight, 0);
  const score =
    knownWeight > 0 ? Math.round(known.reduce((sum, c) => sum + (c.value ?? 0) * c.weight, 0) / knownWeight) : null;

  const dataCoverage = categories.reduce((sum, c) => sum + c.weight * c.coverage, 0) / 100;
  const confidence: Confidence = dataCoverage >= 0.85 ? "High" : dataCoverage >= 0.6 ? "Medium" : "Low";

  const lastUpdated = approved.reduce(
    (latest, r) => (r.reviewed_at && Date.parse(r.reviewed_at) > Date.parse(latest) ? r.reviewed_at : latest),
    route.surveyedOn,
  );

  return { route, score, confidence, dataCoverage, categories, lastUpdated, approvedReportCount: approved.length };
}

export type ScoreBand = "high" | "mid" | "low";

/** Map/card colour band: low data confidence always shows as slate/dashed. */
export function scoreBand(result: RouteScore): ScoreBand {
  if (result.confidence === "Low" || result.score === null) return "low";
  return result.score >= 70 ? "high" : "mid";
}

export type Explanation = {
  heading: string;
  strengths: string[];
  watch: string[];
  gaps: string[];
  comparison: string | null;
};

export function explainRoute(result: RouteScore, all: RouteScore[], time: TimeOfDay): Explanation {
  const others = all.filter((r) => r.route.id !== result.route.id);
  const bestOther = others.reduce<RouteScore | null>(
    (best, r) => (best === null || (r.score ?? -1) > (best.score ?? -1) ? r : best),
    null,
  );
  const isTop = bestOther === null || (result.score ?? -1) >= (bestOther.score ?? -1);

  const strengths: string[] = [];
  for (const seg of result.route.segments) {
    const light = segmentValue(seg, "lighting", time);
    if (seg.strength && light !== null && light >= 72) {
      strengths.push(`${seg.strength} (Segment ${seg.index})`);
    }
  }
  const community = result.categories.find((c) => c.key === "community");
  if (community && community.value !== null && community.value >= 75) {
    strengths.push(
      `${result.approvedReportCount} verified community ${result.approvedReportCount === 1 ? "report" : "reports"}, mostly positive observations`,
    );
  }

  const watch: string[] = [];
  for (const seg of result.route.segments) {
    const light = segmentValue(seg, "lighting", time);
    const activity = segmentValue(seg, "activity", time);
    const walk = segmentValue(seg, "walkpath", time);
    const when = time === "evening" ? " in the evening" : "";
    if (light !== null && light < 55) watch.push(`Lower lighting readings on Segment ${seg.index} (${seg.name})${when}`);
    if (activity !== null && activity < 50) watch.push(`Fewer people and open shops recorded on Segment ${seg.index} (${seg.name})${when}`);
    if (walk !== null && walk < 60) watch.push(`Uneven or narrow walkpath recorded on Segment ${seg.index} (${seg.name})`);
  }
  if (community && community.value !== null && community.value < 65) {
    watch.push("Verified community reports mention recent concerns on this route");
  }

  const gaps: string[] = [];
  for (const cat of result.categories) {
    if (cat.key === "community") {
      if (cat.value === null) gaps.push("No verified community reports yet for this route");
      continue;
    }
    const rubric = RUBRIC.find((r) => r.key === cat.key);
    for (const seg of cat.unknownSegments) {
      gaps.push(`${rubric?.gapLabel ?? cat.label} unknown on Segment ${seg.index} (${seg.name})`);
    }
  }

  let comparison: string | null = null;
  if (bestOther && result.score !== null && bestOther.score !== null) {
    let biggest: { label: string; diff: number } | null = null;
    for (const cat of result.categories) {
      const other = bestOther.categories.find((c) => c.key === cat.key);
      if (cat.value === null || !other || other.value === null) continue;
      const diff = cat.value - other.value;
      if (isTop ? diff > (biggest?.diff ?? 0) : diff < (biggest?.diff ?? 0)) biggest = { label: cat.label, diff };
    }
    if (biggest) {
      comparison = `${isTop ? "Scores above" : "Scores below"} ${bestOther.route.name} mainly on ${biggest.label} (${biggest.diff > 0 ? "+" : ""}${biggest.diff} points).`;
    }
  }

  return {
    heading: isTop ? "Why this route scored higher" : "Why this route scored lower",
    strengths,
    watch,
    gaps,
    comparison,
  };
}
