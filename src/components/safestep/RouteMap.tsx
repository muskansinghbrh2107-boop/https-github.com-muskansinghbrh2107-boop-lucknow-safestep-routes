import L from "leaflet";
import { useEffect, useRef } from "react";

import type { Place } from "@/lib/safestep/data";
import type { ScoreBand } from "@/lib/safestep/scoring";

export type MapLine = { id: string; name: string; band: ScoreBand; points: [number, number][] };

type Props = {
  lines: MapLine[];
  selectedId: string;
  onSelect: (id: string) => void;
  start: Place;
  end: Place;
};

function pin(label: string, variant: "start" | "end") {
  return L.divIcon({
    className: "",
    html: `<div class="ss-pin ss-pin-${variant}" style="width:28px;height:28px">${label}</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  });
}

export default function RouteMap({ lines, selectedId, onSelect, start, end }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;

  useEffect(() => {
    if (!containerRef.current) return;
    const map = L.map(containerRef.current, { scrollWheelZoom: false, zoomControl: true });
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(map);
    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;
    const observer = new ResizeObserver(() => map.invalidateSize());
    observer.observe(containerRef.current);
    return () => {
      observer.disconnect();
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
  }, []);

  // Refit only when the journey (set of routes) changes, not on every selection.
  const journeyKey = lines.map((l) => l.id).join("|");
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const all = lines.flatMap((l) => l.points);
    if (all.length > 0) map.fitBounds(L.latLngBounds(all), { padding: [28, 28] });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [journeyKey]);

  useEffect(() => {
    const layer = layerRef.current;
    if (!layer) return;
    layer.clearLayers();
    const ordered = [...lines].sort((a, b) => Number(a.id === selectedId) - Number(b.id === selectedId));
    for (const line of ordered) {
      const selected = line.id === selectedId;
      const dash = line.band === "low" ? "2 12" : undefined;
      L.polyline(line.points, {
        className: "ss-line ss-line-casing",
        weight: selected ? 11 : 8,
        opacity: selected ? 0.95 : 0.7,
        interactive: false,
      }).addTo(layer);
      L.polyline(line.points, {
        className: `ss-line ss-line-${line.band}`,
        weight: selected ? 7 : 4,
        opacity: selected ? 1 : 0.75,
        ...(dash ? { dashArray: dash } : {}),
      })
        .bindTooltip(line.name, { sticky: true })
        .on("click", () => onSelectRef.current(line.id))
        .addTo(layer);
    }
    L.marker([start.lat, start.lng], { icon: pin("A", "start"), keyboard: false })
      .bindTooltip(`Start: ${start.name}`)
      .addTo(layer);
    L.marker([end.lat, end.lng], { icon: pin("B", "end"), keyboard: false })
      .bindTooltip(`Destination: ${end.name}`)
      .addTo(layer);
  }, [lines, selectedId, start, end]);

  return (
    <div
      ref={containerRef}
      role="application"
      aria-label={`Map of walking routes from ${start.name} to ${end.name}`}
      className="h-full w-full"
    />
  );
}
