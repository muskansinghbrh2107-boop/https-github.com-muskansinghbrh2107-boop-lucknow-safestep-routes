import { ROUTE_GEOMETRY } from "./route-geometry";

/** A reading from 0-100, or null when there is no recent data for the segment. */
export type Indicator = number | null;

export type Place = { id: string; name: string; lat: number; lng: number };

export type Segment = {
  id: string;
  index: number;
  name: string;
  lengthM: number;
  points: [number, number][];
  lightingDay: Indicator;
  lightingEvening: Indicator;
  walkpath: Indicator;
  activityDay: Indicator;
  activityEvening: Indicator;
  continuity: Indicator;
  strength?: string;
};

export type RouteOption = {
  id: string;
  journeyId: string;
  name: string;
  summary: string;
  distanceM: number;
  walkMins: number;
  /** When the street indicators for this route were last surveyed (ISO). */
  surveyedOn: string;
  segments: Segment[];
};

export type Journey = {
  id: string;
  from: Place;
  to: Place;
  routes: RouteOption[];
};

export const PLACES = {
  npgc: { id: "npgc", name: "National PG College", lat: 26.85645, lng: 80.94322 },
  metro: { id: "metro", name: "Hazratganj Metro Station", lat: 26.84945, lng: 80.9426 },
  sikandar: { id: "sikandar", name: "Sikandar Bagh Crossing", lat: 26.85538, lng: 80.95152 },
  hostel: { id: "hostel", name: "Hostel Lane (off Rana Pratap Marg)", lat: 26.8525, lng: 80.952 },
  market: { id: "market", name: "Janpath Market, Hazratganj", lat: 26.84709, lng: 80.94381 },
} satisfies Record<string, Place>;

type PlaceId = keyof typeof PLACES;

// [name, lightingDay, lightingEvening, walkpath, activityDay, activityEvening, continuity, strength?]
type SegmentMeta = [string, Indicator, Indicator, Indicator, Indicator, Indicator, Indicator, string?];
type RouteMeta = { letter: string; name: string; summary: string; surveyedOn: string; segments: SegmentMeta[] };

const META: Record<string, { from: PlaceId; to: PlaceId; routes: RouteMeta[] }> = {
  "npgc-metro": {
    from: "npgc",
    to: "metro",
    routes: [
      {
        letter: "a",
        name: "Main Road Route",
        summary: "Stays on the wider roads between the college and the metro gate.",
        surveyedOn: "2026-12-06T17:30:00+05:30",
        segments: [
          ["College gate stretch", 85, 78, 80, 80, 70, 90, "Wide road with working streetlights outside the college gate"],
          ["Main link road", 80, 82, 75, 85, 75, 90, "Well-lit main road near a bus stop"],
          ["Metro approach", 88, 90, 85, 92, 88, 95, "Metro gate area with an e-rickshaw stand and open shops"],
        ],
      },
      {
        letter: "b",
        name: "Shahnajaf Road Route",
        summary: "Cuts through an inner lane before joining Shahnajaf Road.",
        surveyedOn: "2026-12-04T18:10:00+05:30",
        segments: [
          ["College gate stretch", 85, 78, 80, 80, 70, 90, "Wide road with working streetlights outside the college gate"],
          ["Inner connecting lane", 70, 45, null, 60, 35, 70],
          ["Shahnajaf Road", 82, 80, 78, 80, 72, 90, "Continuous footpath along Shahnajaf Road"],
        ],
      },
      {
        letter: "c",
        name: "Western Loop Route",
        summary: "A longer loop through residential lanes to the west.",
        surveyedOn: "2026-10-21T16:45:00+05:30",
        segments: [
          ["Residential back lane", 70, null, null, 55, null, 55],
          ["Park-side lane", null, null, 50, null, null, 60],
          ["MG Road west approach", 85, 84, 80, 88, 82, 85, "Busy MG Road frontage close to the metro"],
        ],
      },
    ],
  },
  "npgc-sikandar": {
    from: "npgc",
    to: "sikandar",
    routes: [
      {
        letter: "a",
        name: "Rana Pratap Marg Route",
        summary: "Follows Rana Pratap Marg directly to the crossing.",
        surveyedOn: "2026-12-07T17:50:00+05:30",
        segments: [
          ["College lane", 82, 75, 78, 78, 65, 88, "Bus stop shelter on the main road"],
          ["Rana Pratap Marg (west)", 85, 80, 82, 80, 70, 95, "Continuous footpath along Rana Pratap Marg"],
          ["Rana Pratap Marg (east)", 84, 78, null, 82, 72, 95, "Autos and regular traffic at Sikandar Bagh Crossing"],
        ],
      },
      {
        letter: "b",
        name: "Ashok Marg Loop",
        summary: "Loops south through lanes and returns along Ashok Marg.",
        surveyedOn: "2026-11-12T18:20:00+05:30",
        segments: [
          ["Back lane behind college", 72, 55, 65, 60, 40, 65],
          ["Connecting lane", 68, null, 58, 55, null, 60],
          ["Ashok Marg", 84, 80, 80, 82, 70, 85, "Ashok Marg is a wide, active road"],
        ],
      },
    ],
  },
  "hostel-market": {
    from: "hostel",
    to: "market",
    routes: [
      {
        letter: "a",
        name: "Direct Market Route",
        summary: "The shortest way from the hostel lane to the market arcade.",
        surveyedOn: "2026-12-08T18:00:00+05:30",
        segments: [
          ["Hostel lane", 70, 58, 62, 60, 45, 80],
          ["Connecting road", 78, 72, 70, 78, 68, 85, "Auto stand near the market entrance"],
          ["Mahatma Gandhi Road", 90, 90, 88, 95, 90, 92, "MG Road arcade is lit and busy with open shops"],
        ],
      },
      {
        letter: "b",
        name: "Ashok Marg Route",
        summary: "A little longer, staying on Ashok Marg and MG Road.",
        surveyedOn: "2026-12-05T18:30:00+05:30",
        segments: [
          ["Hostel lane", 70, 58, 55, 60, 45, 75],
          ["Ashok Marg", 84, 82, 80, 80, 70, 88, "Ashok Marg is a wide, active road"],
          ["Mahatma Gandhi Road", 90, 90, 88, 95, 90, 92, "MG Road arcade is lit and busy with open shops"],
        ],
      },
      {
        letter: "c",
        name: "Shahnajaf Detour Route",
        summary: "A detour through lanes north of Shahnajaf Road.",
        surveyedOn: "2026-10-28T17:15:00+05:30",
        segments: [
          ["Hostel lane", 70, 58, 62, 60, 45, 70],
          ["Lanes north of Shahnajaf Road", null, null, 55, 50, null, 55],
          ["Market back approach", 80, null, null, 78, 70, 70],
        ],
      },
    ],
  },
  "sikandar-metro": {
    from: "sikandar",
    to: "metro",
    routes: [
      {
        letter: "a",
        name: "Ashok Marg Route",
        summary: "Along Ashok Marg, then the link road to the metro gate.",
        surveyedOn: "2026-12-09T18:15:00+05:30",
        segments: [
          ["Ashok Marg", 85, 82, 80, 82, 72, 90, "Well-lit main road with a busy bus stop"],
          ["Link road", 76, 68, null, 70, 55, 82],
          ["Metro approach", 88, 90, 85, 92, 88, 92, "Metro gate area with an e-rickshaw stand and open shops"],
        ],
      },
      {
        letter: "b",
        name: "Shahnajaf Link Route",
        summary: "Leaves Ashok Marg early through an inner lane.",
        surveyedOn: "2026-12-03T18:40:00+05:30",
        segments: [
          ["Ashok Marg", 85, 82, 80, 82, 72, 88, "Well-lit main road with a busy bus stop"],
          ["Inner lane", 68, 48, 60, 55, 38, 72],
          ["Shahnajaf Road to metro", 84, 82, 80, 86, 80, 90, "Continuous footpath along Shahnajaf Road"],
        ],
      },
      {
        letter: "c",
        name: "Rana Pratap Marg Route",
        summary: "Longer, via Rana Pratap Marg and the length of Shahnajaf Road.",
        surveyedOn: "2026-11-18T17:40:00+05:30",
        segments: [
          ["Rana Pratap Marg", 84, 80, 82, 80, 68, 85, "Continuous footpath along Rana Pratap Marg"],
          ["Shahnajaf Road (north)", 80, null, 72, 75, null, 80],
          ["Shahnajaf Road (south)", 84, 82, 80, 86, 80, 88, "Shops and autos near the metro end of Shahnajaf Road"],
        ],
      },
    ],
  },
};

const WALK_M_PER_MIN = 75;

export const JOURNEYS: Journey[] = Object.entries(META).map(([journeyId, meta]) => {
  const geometry = ROUTE_GEOMETRY[journeyId] ?? [];
  const routes = meta.routes.flatMap((routeMeta, routeIndex): RouteOption[] => {
    const geo = geometry[routeIndex];
    if (!geo) return [];
    const id = `${journeyId}-${routeMeta.letter}`;
    const segments = routeMeta.segments.flatMap((seg, i): Segment[] => {
      const g = geo.segments[i];
      if (!g) return [];
      const [name, lightingDay, lightingEvening, walkpath, activityDay, activityEvening, continuity, strength] = seg;
      return [
        {
          id: `${id}-s${i + 1}`,
          index: i + 1,
          name,
          lengthM: g.lengthM,
          points: g.points,
          lightingDay,
          lightingEvening,
          walkpath,
          activityDay,
          activityEvening,
          continuity,
          ...(strength ? { strength } : {}),
        },
      ];
    });
    return [
      {
        id,
        journeyId,
        name: routeMeta.name,
        summary: routeMeta.summary,
        distanceM: geo.distanceM,
        walkMins: Math.max(1, Math.round(geo.distanceM / WALK_M_PER_MIN)),
        surveyedOn: routeMeta.surveyedOn,
        segments,
      },
    ];
  });
  return { id: journeyId, from: PLACES[meta.from], to: PLACES[meta.to], routes };
});

export const ALL_ROUTES: RouteOption[] = JOURNEYS.flatMap((j) => j.routes);

export function findRoute(routeId: string): RouteOption | undefined {
  return ALL_ROUTES.find((r) => r.id === routeId);
}

export function findJourney(fromId: string | undefined, toId: string | undefined): Journey {
  const first = JOURNEYS[0];
  if (!first) throw new Error("No sample journeys loaded");
  return (
    JOURNEYS.find((j) => j.from.id === fromId && j.to.id === toId) ??
    JOURNEYS.find((j) => j.from.id === fromId) ??
    first
  );
}

export function formatDistance(m: number): string {
  return m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${m} m`;
}

export const HELPLINES = [
  { number: "1090", name: "Women Power Line", note: "Uttar Pradesh Police helpline for women" },
  { number: "112", name: "UP Emergency", note: "Police, fire and ambulance emergency response" },
  { number: "181", name: "Women Helpline", note: "Support, counselling and referral for women" },
] as const;

export const DISCLAIMER =
  "Decision-support prototype based on available indicators — not a guarantee of personal safety and not an emergency response service.";
