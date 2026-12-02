"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type MutableRefObject } from "react";
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from "react-leaflet";
import L from "leaflet";
import { GearForm } from "@/components/gear-form";
import { Button } from "@/components/ui/button";
import { GROUND, HARBOR, STORAGE, gearLabel, gearLetter, type Gear } from "@/lib/domain";
import { distanceNm, formatLat, formatLon, formatNumber, soakStatus } from "@/lib/format";
import { useLogbook } from "@/lib/use-logbook";
import { cn } from "@/lib/utils";
import "leaflet/dist/leaflet.css";

type BaseMap = "night" | "chart";

function readBase(): BaseMap {
  const stored = localStorage.getItem(STORAGE.basemap);
  return stored === "chart" ? "chart" : "night";
}

function subscribeBase(listener: () => void) {
  window.addEventListener("maestro-basemap", listener);
  return () => window.removeEventListener("maestro-basemap", listener);
}

function pin(letter: string, background: string, color: string, selected: boolean): L.DivIcon {
  const size = selected ? 44 : 36;
  return L.divIcon({
    className: "maestro-pin",
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    html: `<div style="width:${size}px;height:${size}px;border-radius:999px;display:grid;place-items:center;font-weight:700;font-size:16px;background:${background};color:${color};border:2px solid ${selected ? "#f2f6f8" : background};box-shadow:0 2px 8px rgba(0,0,0,.45)">${letter}</div>`,
  });
}

function gearColor(gear: Gear): { background: string; color: string } {
  if (!gear.active) return { background: "#8aa0b0", color: "#102028" };
  const level = soakStatus(gear).level;
  if (level === "long") return { background: "#ff6b6b", color: "#1a0a0c" };
  if (level === "check") return { background: "#f0b429", color: "#1a1206" };
  return { background: "#e4b15a", color: "#1a1206" };
}

function MapTools({
  mapRef,
  placing,
  onPick,
}: {
  mapRef: MutableRefObject<L.Map | null>;
  placing: boolean;
  onPick: (lat: number, lon: number) => void;
}) {
  const map = useMap();
  useEffect(() => {
    mapRef.current = map;
    const zoom = L.control.zoom({ position: "topright" });
    const scale = L.control.scale({ imperial: false, metric: true, position: "bottomleft" });
    zoom.addTo(map);
    scale.addTo(map);
    return () => {
      zoom.remove();
      scale.remove();
    };
  }, [map, mapRef]);
  useMapEvents({
    click(event) {
      if (!placing) return;
      onPick(event.latlng.lat, event.latlng.lng);
    },
  });
  return null;
}

export default function GearMap() {
  const { gear, ready, haulGear, resetGear } = useLogbook();
  const mapRef = useRef<L.Map | null>(null);
  const base = useSyncExternalStore(subscribeBase, readBase, () => "night" as BaseMap);
  const [placing, setPlacing] = useState(false);
  const [showHauled, setShowHauled] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Gear | null>(null);
  const [draft, setDraft] = useState<{ lat: number; lon: number } | null>(null);
  const [formKey, setFormKey] = useState(0);

  const visible = gear.filter((item) => showHauled || item.active);
  const points = useMemo<[number, number][]>(
    () => [
      [HARBOR.lat, HARBOR.lon],
      [GROUND.lat, GROUND.lon],
      ...gear.filter((item) => item.active).map((item) => [item.lat, item.lon] as [number, number]),
    ],
    [gear],
  );

  const fit = () => {
    const map = mapRef.current;
    if (!map || points.length === 0) return;
    map.fitBounds(points, { padding: [36, 36], maxZoom: 12 });
  };

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    map.invalidateSize();
    map.fitBounds(points, { padding: [36, 36], maxZoom: 12 });
    // Fit once when the logbook is ready, not on every edit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  const chooseBase = (next: BaseMap) => {
    localStorage.setItem(STORAGE.basemap, next);
    window.dispatchEvent(new Event("maestro-basemap"));
  };

  const openCreate = (lat: number, lon: number) => {
    setEditing(null);
    setDraft({ lat, lon });
    setFormKey((value) => value + 1);
    setFormOpen(true);
    setPlacing(false);
    mapRef.current?.flyTo([lat, lon], Math.max(mapRef.current.getZoom(), 12));
  };

  const openEdit = (item: Gear) => {
    setSelectedId(item.id);
    setEditing(item);
    setDraft(null);
    setFormKey((value) => value + 1);
    setFormOpen(true);
  };

  return (
    <div className="flex h-[calc(100dvh-var(--header-h)-var(--nav-h))] flex-col md:h-dvh md:flex-row">
      <div className={cn("relative min-h-0 flex-1", base === "night" && "night-map")}>
        <MapContainer
          center={[GROUND.lat, GROUND.lon]}
          zoom={10}
          zoomControl={false}
          className="h-full w-full"
        >
          <TileLayer
            attribution='© <a href="https://www.kartverket.no/">Kartverket</a>'
            url="https://cache.kartverket.no/v1/wmts/1.0.0/sjokartraster/default/webmercator/{z}/{y}/{x}.png"
            maxZoom={16}
          />
          <MapTools mapRef={mapRef} placing={placing} onPick={openCreate} />
          <Marker
            position={[HARBOR.lat, HARBOR.lon]}
            icon={pin("H", "#8ec8e6", "#102028", false)}
            title={HARBOR.name}
            zIndexOffset={100}
          />
          {visible.map((item) => {
            const colors = gearColor(item);
            return (
              <Marker
                key={item.id}
                position={[item.lat, item.lon]}
                icon={pin(gearLetter(item.type), colors.background, colors.color, selectedId === item.id)}
                title={item.name}
                zIndexOffset={selectedId === item.id ? 800 : 400}
                eventHandlers={{ click: () => setSelectedId(item.id) }}
              />
            );
          })}
        </MapContainer>
        <div className="absolute top-3 right-3 left-3 z-[1000] flex flex-wrap gap-2">
          <Button
            type="button"
            size="touch"
            aria-pressed={placing}
            onClick={() => setPlacing((value) => !value)}
          >
            {placing ? "Avbryt" : "Nytt redskap"}
          </Button>
          <Button
            type="button"
            variant="secondary"
            className="h-14 bg-card"
            onClick={() => chooseBase(base === "night" ? "chart" : "night")}
          >
            {base === "night" ? "Sjøkart" : "Nattkart"}
          </Button>
          <Button type="button" variant="secondary" className="h-14 bg-card" onClick={fit}>
            Hele feltet
          </Button>
        </div>
        {placing ? (
          <p className="absolute right-3 bottom-3 left-3 z-[1000] rounded-xl bg-card px-4 py-3 text-base font-semibold shadow-lg">
            Trykk der redskapet står.
          </p>
        ) : null}
      </div>
      <aside className="max-h-[42%] overflow-auto border-t border-border bg-background md:max-h-none md:w-96 md:border-t-0 md:border-l">
        <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
          <div>
            <h1 className="text-lg font-semibold">Redskap</h1>
            <p className="text-sm text-muted-foreground">G garn · L line · T teine · J juksa · H Hammerfest</p>
          </div>
          <button
            type="button"
            className="min-h-12 rounded-xl border border-border px-3 text-sm font-semibold"
            aria-pressed={showHauled}
            onClick={() => setShowHauled((value) => !value)}
          >
            {showHauled ? "Skjul røktet" : "Vis røktet"}
          </button>
        </div>
        {visible.length === 0 ? (
          <p className="px-4 py-6 text-base">
            Ingen redskap i sjøen. Trykk Nytt redskap og deretter i kartet.
          </p>
        ) : (
          <ul>
            {visible.map((item) => {
              const soak = soakStatus(item);
              const miles = distanceNm(HARBOR, item);
              return (
                <li key={item.id} id={`gear-${item.id}`} className={cn("border-b border-border", selectedId === item.id && "bg-accent")}>
                  <button type="button" className="w-full px-4 py-4 text-left" onClick={() => openEdit(item)}>
                    <p className="text-lg font-semibold">
                      {item.name}
                      {item.example ? <span className="ml-2 text-sm text-brass">Eksempel</span> : null}
                    </p>
                    <p className={cn("mt-1", soak.level === "long" && "text-stay", soak.level === "check" && "text-marginal")}>
                      {gearLabel(item.type)} · {soak.label}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {formatLat(item.lat)} {formatLon(item.lon)} · {formatNumber(miles, 0)} nm fra kai
                    </p>
                    {item.note ? <p className="mt-1 text-sm">{item.note}</p> : null}
                  </button>
                  <div className="flex gap-2 px-4 pb-4">
                    {item.active ? (
                      <Button type="button" variant="outline" className="h-12 flex-1" onClick={() => haulGear(item.id)}>
                        Røktet nå
                      </Button>
                    ) : (
                      <Button type="button" variant="outline" className="h-12 flex-1" onClick={() => resetGear(item.id)}>
                        Sett ut igjen
                      </Button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        <p className="px-4 py-4 text-sm text-muted-foreground">
          Posisjonene lagres bare i denne nettleseren. 1 nm er 1,852 km.
        </p>
      </aside>
      <GearForm
        key={formKey}
        open={formOpen}
        onOpenChange={setFormOpen}
        initial={editing}
        position={draft}
      />
    </div>
  );
}
