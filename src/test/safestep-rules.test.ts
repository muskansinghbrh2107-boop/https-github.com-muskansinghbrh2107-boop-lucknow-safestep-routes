import { describe, expect, it } from "vitest";

import { classifyReport } from "@/lib/safestep/classifier";
import { findRoute } from "@/lib/safestep/data";
import { RUBRIC, scoreRoute } from "@/lib/safestep/scoring";

const report = (route_id: string, status: string, tone: string) => ({
  route_id,
  status,
  tone,
  reviewed_at: status === "approved" ? "2026-12-16T10:00:00+05:30" : null,
});

describe("Available-Indicators Score", () => {
  it("uses the exact weighted rubric: 30 / 25 / 20 / 15 / 10", () => {
    expect(Object.fromEntries(RUBRIC.map((r) => [r.key, r.weight]))).toEqual({
      lighting: 30,
      walkpath: 25,
      activity: 20,
      community: 15,
      continuity: 10,
    });
  });

  it("shows missing data as unknown and lowers data confidence instead of guessing", () => {
    const complete = scoreRoute(findRoute("npgc-metro-a")!, "day", [report("npgc-metro-a", "approved", "positive")]);
    const gappy = scoreRoute(findRoute("npgc-metro-c")!, "evening", []);
    expect(complete.confidence).toBe("High");
    expect(gappy.confidence).toBe("Low");
    expect(gappy.categories.find((c) => c.key === "community")?.value).toBeNull();
    expect(gappy.categories.find((c) => c.key === "lighting")?.unknownSegments.length).toBe(2);
    // The score only reflects segments that have data: lighting here is the one known reading (84).
    expect(gappy.categories.find((c) => c.key === "lighting")?.value).toBe(84);
  });

  it("ignores pending and rejected reports; only approved ones change the score and timestamp", () => {
    const route = findRoute("npgc-metro-b")!;
    const base = scoreRoute(route, "day", [report(route.id, "approved", "positive")]);
    const withPending = scoreRoute(route, "day", [
      report(route.id, "approved", "positive"),
      report(route.id, "pending", "concern"),
      report(route.id, "rejected", "concern"),
    ]);
    const withApproved = scoreRoute(route, "day", [
      report(route.id, "approved", "positive"),
      report(route.id, "approved", "concern"),
      report(route.id, "approved", "concern"),
    ]);
    expect(withPending.score).toBe(base.score);
    expect(withPending.lastUpdated).toBe(base.lastUpdated);
    expect(withApproved.score).toBeLessThan(base.score!);
    expect(withApproved.lastUpdated).toBe("2026-12-16T10:00:00+05:30");
  });
});

describe("Report categoriser", () => {
  it("tags text into the five categories", () => {
    expect(classifyReport("Broken lamp, very dark near the corner").tags).toContain("Lighting");
    expect(classifyReport("Pavement waterlogged and blocked by construction").tags).toEqual(["Footpath Obstruction"]);
    expect(classifyReport("Overgrown bushes at a blind corner").tags).toEqual(["Visibility"]);
    expect(classifyReport("Street was deserted, no open shops").tags).toContain("Crowding / Activity");
    expect(classifyReport("E-rickshaw and auto stand next to the bus stop").tags).toEqual(["Transport Access"]);
  });

  it("can assign more than one category and reads the tone", () => {
    const result = classifyReport("Streetlight not working and the lane is deserted near the metro");
    expect(result.tags).toEqual(["Lighting", "Crowding / Activity", "Transport Access"]);
    expect(result.tone).toBe("concern");
    expect(classifyReport("Lights working, busy with open shops").tone).toBe("positive");
  });
});

describe("Moderator passcode", () => {
  it("only accepts the exact passcode, and nothing at all when none is set", async () => {
    const { checkPasscode } = await import("@/lib/safestep/moderation.server");
    expect(checkPasscode("lucknow-pilot", "lucknow-pilot")).toBe("ok");
    expect(checkPasscode("lucknow-pilot", "lucknow")).toBe("wrong_passcode");
    expect(checkPasscode("lucknow-pilot", "")).toBe("wrong_passcode");
    expect(checkPasscode(undefined, "")).toBe("not_configured");
    expect(checkPasscode("", "")).toBe("not_configured");
  });
});
