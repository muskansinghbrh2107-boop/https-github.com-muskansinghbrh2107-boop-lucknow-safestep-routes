export const REPORT_CATEGORIES = [
  "Lighting",
  "Footpath Obstruction",
  "Visibility",
  "Crowding / Activity",
  "Transport Access",
] as const;

export type ReportCategory = (typeof REPORT_CATEGORIES)[number];
export type ReportTone = "concern" | "positive" | "neutral";

const KEYWORDS: Record<ReportCategory, string[]> = {
  Lighting: ["dark", "streetlight", "street light", "lamp", "dim", "unlit", "well lit", "well-lit", "lit ", "lights", "lighting", "bulb"],
  "Footpath Obstruction": [
    "pavement", "footpath", "sidewalk", "blocked", "blocking", "waterlog", "water logged", "construction",
    "pothole", "debris", "garbage", "encroach", "dug up", "open drain", "manhole",
  ],
  Visibility: ["blind corner", "blind turn", "overgrown", "bushes", "isolated", "can't see", "cannot see", "hard to see", "hidden", "narrow lane", "visibility"],
  "Crowding / Activity": ["deserted", "empty", "busy", "crowd", "open shop", "shops open", "shops closed", "vendors", "people around", "nobody", "no one around", "lonely"],
  "Transport Access": ["auto stand", "auto-stand", "autos", "bus stop", "bus stand", "metro", "e-rickshaw", "erickshaw", "rickshaw", "tempo", "cab"],
};

const CONCERN_WORDS = [
  "dark", "dim", "unlit", "broken", "not working", "blocked", "blocking", "waterlog", "construction", "pothole",
  "debris", "garbage", "blind", "overgrown", "isolated", "deserted", "empty", "nobody", "no one", "lonely",
  "closed", "hard to see", "can't see", "cannot see", "dug up", "open drain", "no streetlight", "no bus", "no auto",
];
const POSITIVE_WORDS = [
  "working", "well lit", "well-lit", "bright", "repaired", "fixed", "clear", "clean", "busy", "open shop",
  "shops open", "active", "available", "smooth", "new light", "good",
];

export type Classification = { tags: ReportCategory[]; tone: ReportTone };

/** Lightweight keyword/rule-based categoriser for community reports. */
export function classifyReport(text: string): Classification {
  const t = ` ${text.toLowerCase().replace(/\s+/g, " ")} `;
  const tags = REPORT_CATEGORIES.filter((cat) => KEYWORDS[cat].some((k) => t.includes(k)));

  // "not working" must not count as the positive word "working".
  const withoutNegated = t.replace(/\b(not|isn't|aren't|no)\s+(working|clear|clean|available|open|lit|good|busy)\b/g, " negated ");
  const concerns = CONCERN_WORDS.filter((w) => t.includes(w)).length + (withoutNegated.match(/negated/g)?.length ?? 0);
  const positives = POSITIVE_WORDS.filter((w) => withoutNegated.includes(w)).length;

  const tone: ReportTone = concerns > positives ? "concern" : positives > concerns ? "positive" : "neutral";
  return { tags, tone };
}
