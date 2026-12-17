import { useSuspenseQuery } from "@tanstack/react-query";
import { ClientOnly, createFileRoute, type ErrorComponentProps } from "@tanstack/react-router";
import { Moon, Sun } from "lucide-react";
import { lazy, Suspense, useMemo, useState } from "react";

import { HelplinesSheet } from "@/components/safestep/HelplinesSheet";
import { ReportPanel } from "@/components/safestep/ReportPanel";
import { RouteCard } from "@/components/safestep/RouteCard";
import { cn } from "@/lib/utils";
import { DISCLAIMER, findJourney, JOURNEYS } from "@/lib/safestep/data";
import { reportsQueryOptions } from "@/lib/safestep/reports";
import { scoreBand, scoreRoute, type TimeOfDay } from "@/lib/safestep/scoring";

const RouteMap = lazy(() => import("@/components/safestep/RouteMap"));

type Search = {
  tab?: "routes" | "report";
  from?: string;
  to?: string;
  time?: TimeOfDay;
  mod?: boolean;
};

const DESCRIPTION =
  "Compare short walking routes around National PG College and Hazratganj, Lucknow, with a transparent Available-Indicators Score.";

export const Route = createFileRoute("/")({
  validateSearch: (search: Record<string, unknown>): Search => {
    const out: Search = {};
    if (search["tab"] === "report") out.tab = "report";
    if (typeof search["from"] === "string") out.from = search["from"];
    if (typeof search["to"] === "string") out.to = search["to"];
    if (search["time"] === "evening") out.time = "evening";
    if (search["mod"] === true || search["mod"] === "true") out.mod = true;
    return out;
  },
  loader: ({ context }) => context.queryClient.ensureQueryData(reportsQueryOptions),
  head: () => ({
    meta: [
      { title: "SafeStep AI — Women-First Smart Route Advisor for Lucknow" },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: "SafeStep AI — Women-First Smart Route Advisor for Lucknow" },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
  errorComponent: LoadError,
  notFoundComponent: () => <p className="p-6 text-sm text-muted-foreground">Page not found.</p>,
});

function LoadError({ reset }: ErrorComponentProps) {
  return (
    <div className="mx-auto max-w-md p-6 text-center">
      <h1 className="text-lg font-bold text-foreground">SafeStep AI could not load</h1>
      <p className="mt-2 text-sm text-muted-foreground">Community reports could not be loaded. Please try again.</p>
      <button
        onClick={() => {
          reset();
          window.location.reload();
        }}
        className="mt-4 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
      >
        Try again
      </button>
    </div>
  );
}

const selectClass =
  "h-11 w-full rounded-lg border border-input bg-card px-3 text-base font-medium text-foreground outline-hidden focus-visible:ring-3 focus-visible:ring-ring/40";

const LEGEND = [
  { label: "Higher indicator score (70+)", className: "bg-teal" },
  { label: "Moderate indicator score", className: "bg-warning" },
  { label: "Low data confidence", className: "border-t-4 border-dotted border-slate bg-transparent" },
];

function Index() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const { data: reports } = useSuspenseQuery(reportsQueryOptions);

  const tab = search.tab ?? "routes";
  const time: TimeOfDay = search.time ?? "day";
  const journey = findJourney(search.from, search.to);

  const setSearch = (patch: Partial<Search>) =>
    void navigate({ to: ".", search: (prev) => ({ ...prev, ...patch }), replace: true, resetScroll: false });

  const results = useMemo(
    () => journey.routes.map((r) => scoreRoute(r, time, reports)).sort((a, b) => (b.score ?? -1) - (a.score ?? -1)),
    [journey, time, reports],
  );
  const topId = results[0]?.route.id ?? "";
  const [picked, setPicked] = useState<string | null>(null);
  const selectedId = results.some((r) => r.route.id === picked) ? (picked ?? topId) : topId;

  const lines = useMemo(
    () =>
      results.map((r) => ({
        id: r.route.id,
        name: `${r.route.name} · score ${r.score ?? "unknown"}`,
        band: scoreBand(r),
        points: r.route.segments.flatMap((s) => s.points),
      })),
    [results],
  );

  const starts = [...new Map(JOURNEYS.map((j) => [j.from.id, j.from])).values()];
  const destinations = JOURNEYS.filter((j) => j.from.id === journey.from.id).map((j) => j.to);

  return (
    <div className="min-h-screen bg-background pb-28">
      <header className="sticky top-0 z-30 border-b border-border bg-card/95 backdrop-blur-sm">
        <div className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <img src="/favicon.svg" alt="" className="size-9 shrink-0 rounded-xl" />
            <div className="min-w-0">
              <p className="truncate text-base font-extrabold leading-tight text-primary">SafeStep AI</p>
              <p className="truncate text-xs text-muted-foreground">Women-first route advisor · Lucknow pilot</p>
            </div>
          </div>
          <HelplinesSheet />
        </div>
        <nav className="mx-auto flex max-w-6xl gap-1 px-4" aria-label="Sections">
          {(
            [
              { id: "routes", label: "Compare Routes" },
              { id: "report", label: "Report Street Condition" },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              onClick={() => setSearch(t.id === "report" ? { tab: "report" } : { tab: "routes" })}
              aria-current={tab === t.id ? "page" : undefined}
              className={cn(
                "border-b-2 px-3 py-2.5 text-sm font-semibold transition-colors",
                tab === t.id ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              {t.label}
            </button>
          ))}
        </nav>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-5">
        {tab === "routes" ? (
          <>
            <h1 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
              Compare walking routes
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Short-distance journeys around National PG College and Hazratganj, scored on the indicators we have data
              for.
            </p>

            <section className="mt-4 grid gap-3 rounded-2xl border border-border bg-card p-4 shadow-card sm:grid-cols-3" aria-label="Plan a journey">
              <div className="space-y-1.5">
                <label htmlFor="start" className="text-sm font-semibold text-foreground">
                  Start Point
                </label>
                <select
                  id="start"
                  className={selectClass}
                  value={journey.from.id}
                  onChange={(e) => {
                    const next = findJourney(e.target.value, undefined);
                    setPicked(null);
                    setSearch({ from: next.from.id, to: next.to.id });
                  }}
                >
                  {starts.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label htmlFor="destination" className="text-sm font-semibold text-foreground">
                  Destination
                </label>
                <select
                  id="destination"
                  className={selectClass}
                  value={journey.to.id}
                  onChange={(e) => {
                    setPicked(null);
                    setSearch({ from: journey.from.id, to: e.target.value });
                  }}
                >
                  {destinations.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <fieldset className="space-y-1.5">
                <legend className="text-sm font-semibold text-foreground">Time of Day</legend>
                <div className="grid h-11 grid-cols-2 rounded-lg bg-muted p-1">
                  {(
                    [
                      { id: "day", label: "Daytime", Icon: Sun },
                      { id: "evening", label: "Evening / Night", Icon: Moon },
                    ] as const
                  ).map(({ id, label, Icon }) => (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={time === id}
                      onClick={() => setSearch(id === "evening" ? { time: "evening" } : { time: "day" })}
                      className={cn(
                        "flex items-center justify-center gap-1.5 rounded-md text-sm font-semibold transition-colors",
                        time === id ? "bg-primary text-primary-foreground shadow-xs" : "text-muted-foreground",
                      )}
                    >
                      <Icon className="size-4" aria-hidden />
                      {label}
                    </button>
                  ))}
                </div>
              </fieldset>
              {time === "evening" && (
                <p className="rounded-lg bg-warning-soft px-3 py-2 text-sm text-warning-strong sm:col-span-3">
                  Evening view: lighting and activity use after-dark readings. Lighting &amp; Visibility carries the
                  largest weight (30%), so check it first.
                </p>
              )}
            </section>

            <section className="mt-4 overflow-hidden rounded-2xl border border-border bg-card shadow-card" aria-label="Route map">
              <div className="isolate z-0 h-72 w-full sm:h-96">
                <ClientOnly fallback={<div className="h-full w-full animate-pulse bg-muted" />}>
                  <Suspense fallback={<div className="h-full w-full animate-pulse bg-muted" />}>
                    <RouteMap lines={lines} selectedId={selectedId} onSelect={setPicked} start={journey.from} end={journey.to} />
                  </Suspense>
                </ClientOnly>
              </div>
              <ul className="flex flex-wrap gap-x-4 gap-y-1.5 border-t border-border px-4 py-2.5 text-xs text-muted-foreground">
                {LEGEND.map((l) => (
                  <li key={l.label} className="flex items-center gap-1.5">
                    <span className={cn("inline-block h-1 w-6 rounded-full", l.className)} aria-hidden />
                    {l.label}
                  </li>
                ))}
              </ul>
            </section>

            <section className="mt-5" aria-labelledby="options-heading">
              <h2 id="options-heading" className="text-lg font-bold text-foreground">
                {results.length} route options · {journey.from.name} → {journey.to.name}
              </h2>
              <div data-testid="route-carousel" className="relative -mx-4 mt-3 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-3 md:mx-0 md:grid md:grid-cols-2 md:overflow-visible md:px-0 lg:grid-cols-3">
                {results.map((r) => (
                  <RouteCard
                    key={r.route.id}
                    journey={journey}
                    result={r}
                    all={results}
                    time={time}
                    selected={r.route.id === selectedId}
                    isTop={r.route.id === topId}
                    onSelect={() => setPicked(r.route.id)}
                  />
                ))}
              </div>
              <p className="mt-2 text-xs text-muted-foreground">
                Indicators with no recent data are shown as “Unknown / No Recent Data”. They are left out of the score
                and lower the route’s Data Confidence instead.
              </p>
            </section>
          </>
        ) : (
          <ReportPanel
            defaultRouteId={selectedId}
            moderator={search.mod === true}
            onModeratorChange={(on) => setSearch(on ? { mod: true } : { mod: false })}
          />
        )}
      </main>

      <footer
        role="note"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-primary px-4 py-2.5 text-center text-xs leading-snug text-primary-foreground"
      >
        {DISCLAIMER}
      </footer>
    </div>
  );
}
