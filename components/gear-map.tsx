"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type MutableRefObject } from "react";
import { CircleMarker, MapContainer, Marker, Polyline, TileLayer, useMap, useMapEvents } from "react-leaflet";
import L from "leaflet";
import { GearForm } from "@/components/gear-form";
import { Button } from "@/components/ui/button";
import { GROUND, HARBOR, STORAGE, gearLabel, gearLetter, type Gear, type VerdictLevel } from "@/lib/domain";
import { RouteWeather, type RouteDraw } from "@/components/route-weather";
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

function MapLayerOrder() {
  const map = useMap();
  useLayoutEffect(() => {
    const markerPane = map.getPane("markerPane");
    const tooltipPane = map.getPane("tooltipPane");
    const popupPane = map.getPane("popupPane");
    if (markerPane) markerPane.style.zIndex = "650";
    if (tooltipPane) tooltipPane.style.zIndex = "680";
    if (popupPane) popupPane.style.zIndex = "700";
  }, [map]);
  return null;
}

function routeColor(level: VerdictLevel): string {
  switch (level) {
    case "go":
      return "#3ddba0";
    case "marginal":
      return "#f0b429";
    case "stay":
      return "#ff8b8b";
    default: {
      const unknown: never = level;
      return unknown;
    }
  }
}

function GearDetails({
  item,
  selected,
  onOpen,
  onHaul,
  onReset,
  onRoute,
}: {
  item: Gear;
  selected: boolean;
  onOpen: (item: Gear) => void;
  onHaul: (id: string) => void;
  onReset: (id: string) => void;
  onRoute: (item: Gear) => void;
}) {
  const soak = soakStatus(item);
  const miles = distanceNm(HARBOR, item);
  return (
    <div className={cn("border-b border-border", selected && "bg-accent")}>
      <button type="button" className="w-full px-4 py-3 text-left" onClick={() => onOpen(item)}>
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
      <div className="grid grid-cols-2 gap-2 px-4 pb-4">
        {item.active ? (
          <Button type="button" variant="outline" className="h-12" onClick={() => onHaul(item.id)}>
            Røktet nå
          </Button>
        ) : (
          <Button type="button" variant="outline" className="h-12" onClick={() => onReset(item.id)}>
            Sett ut igjen
          </Button>
        )}
        <Button type="button" variant="secondary" className="h-12" onClick={() => onRoute(item)}>
          Vær på veien
        </Button>
      </div>
    </div>
  );
}

export default function GearMap() {
  const { gear, ready, haulGear, resetGear, settings } = useLogbook();
  const mapRef = useRef<L.Map | null>(null);
  const frameRef = useRef<HTMLDivElement | null>(null);
  const sheetRef = useRef<HTMLElement | null>(null);
  const dragStart = useRef<number | null>(null);
  const dragged = useRef(false);
  const base = useSyncExternalStore(subscribeBase, readBase, () => "night" as BaseMap);
  const [placing, setPlacing] = useState(false);
  const [showHauled, setShowHauled] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [routeGears, setRouteGears] = useState<Gear[] | null>(null);
  const [routeDraw, setRouteDraw] = useState<RouteDraw | null>(null);
  const onDraw = useCallback((draw: RouteDraw | null) => setRouteDraw(draw), []);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Gear | null>(null);
  const [draft, setDraft] = useState<{ lat: number; lon: number } | null>(null);
  const [formKey, setFormKey] = useState(0);

  const visible = gear.filter((item) => showHauled || item.active);
  const selected = visible.find((item) => item.id === selectedId) ?? null;
  const inSea = gear.filter((item) => item.active).length;
  const points = useMemo<[number, number][]>(
    () => [
      [HARBOR.lat, HARBOR.lon],
      [GROUND.lat, GROUND.lon],
      ...gear.filter((item) => item.active).map((item) => [item.lat, item.lon] as [number, number]),
    ],
    [gear],
  );

  const sheetPad = () => {
    const raw = frameRef.current?.style.getPropertyValue("--sheet-h") ?? "0";
    const value = Number.parseFloat(raw);
    return Number.isFinite(value) ? value : 0;
  };

  const fit = () => {
    const map = mapRef.current;
    if (!map || points.length === 0) return;
    const mobile = window.matchMedia("(max-width: 767px)").matches;
    const bottom = mobile ? Math.max(48, sheetPad()) : 36;
    map.fitBounds(points, {
      paddingTopLeft: [36, 80],
      paddingBottomRight: [36, bottom],
      maxZoom: 12,
    });
  };

  const revealGear = (item: Gear) => {
    setSelectedId(item.id);
    setSheetOpen(false);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        const map = mapRef.current;
        if (!map) return;
        const zoom = Math.max(map.getZoom(), 12);
        const mobile = window.matchMedia("(max-width: 767px)").matches;
        if (!mobile) {
          map.flyTo([item.lat, item.lon], zoom);
          return;
        }
        const sheet = sheetRef.current?.offsetHeight ?? 220;
        const projected = map.project([item.lat, item.lon], zoom);
        projected.y += Math.round(sheet / 2);
        map.flyTo(map.unproject(projected, zoom), zoom);
      });
    });
  };

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    map.invalidateSize();
    fit();
    // Fit once when the logbook is ready, not on every edit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  useEffect(() => {
    const frame = frameRef.current;
    const sheet = sheetRef.current;
    if (!frame || !sheet) return;
    const apply = () => {
      const mobile = window.matchMedia("(max-width: 767px)").matches;
      frame.style.setProperty("--sheet-h", mobile ? `${sheet.offsetHeight}px` : "0px");
      mapRef.current?.invalidateSize();
    };
    apply();
    const observer = new ResizeObserver(apply);
    observer.observe(frame);
    observer.observe(sheet);
    return () => observer.disconnect();
  }, [sheetOpen, selectedId, visible.length, showHauled]);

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

  const startRoute = (items: Gear[]) => {
    setRouteGears(items);
    setSheetOpen(true);
    setPlacing(false);
  };

  const closeRoute = () => {
    setRouteGears(null);
    setRouteDraw(null);
  };

  useEffect(() => {
    if (!routeDraw || routeDraw.segments.length === 0) return;
    const frame = requestAnimationFrame(() => {
      const map = mapRef.current;
      if (!map) return;
      const sheet = sheetRef.current?.offsetHeight ?? 280;
      const points = routeDraw.segments.flatMap((segment) => [segment.from, segment.to]);
      map.fitBounds(
        points.map((point) => [point.lat, point.lon] as [number, number]),
        { paddingTopLeft: [24, 76], paddingBottomRight: [24, sheet + 20], maxZoom: 12 },
      );
    });
    return () => cancelAnimationFrame(frame);
  }, [routeDraw]);

  return (
    <div
      ref={frameRef}
      className="gear-map absolute inset-x-0 top-0 bottom-[var(--nav-h)] md:bottom-0"
    >
      <div className={cn("absolute inset-0 md:right-96", base === "night" && "night-map")}>
        <MapContainer
          center={[GROUND.lat, GROUND.lon]}
          zoom={10}
          zoomControl={false}
          className="h-full w-full"
        >
          <MapLayerOrder />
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
                eventHandlers={{ click: () => revealGear(item) }}
              />
            );
          })}
          {routeDraw?.segments.map((segment, index) => (
            <Polyline
              key={`${segment.from.lat}-${segment.to.lat}-${index}`}
              positions={[
                [segment.from.lat, segment.from.lon],
                [segment.to.lat, segment.to.lon],
              ]}
              pathOptions={{ color: routeColor(segment.level), weight: 6, opacity: 0.95 }}
            />
          ))}
          {routeDraw?.device ? (
            <CircleMarker
              center={[routeDraw.origin.lat, routeDraw.origin.lon]}
              radius={8}
              pathOptions={{ color: "#f2f6f8", weight: 2, fillColor: "#e4b15a", fillOpacity: 1 }}
            />
          ) : null}
        </MapContainer>
        <div className="pointer-events-none absolute top-3 right-3 left-3 z-[1000] flex flex-wrap gap-2">
          <Button
            type="button"
            size="touch"
            className="pointer-events-auto"
            aria-pressed={placing}
            onClick={() => setPlacing((value) => !value)}
          >
            {placing ? "Avbryt" : "Nytt redskap"}
          </Button>
          <Button
            type="button"
            variant="secondary"
            className="pointer-events-auto h-14 bg-card"
            onClick={() => chooseBase(base === "night" ? "chart" : "night")}
          >
            {base === "night" ? "Sjøkart" : "Nattkart"}
          </Button>
          <Button type="button" variant="secondary" className="pointer-events-auto h-14 bg-card" onClick={fit}>
            Hele feltet
          </Button>
        </div>
        {placing ? (
          <p
            className="absolute right-3 left-3 z-[1000] rounded-xl bg-card px-4 py-3 text-base font-semibold shadow-lg"
            style={{ bottom: "calc(var(--sheet-h, 0px) + 0.75rem)" }}
          >
            Trykk der redskapet står.
          </p>
        ) : null}
      </div>
      <aside
        ref={sheetRef}
        aria-label="Redskap"
        className={cn(
          "absolute inset-x-0 bottom-0 z-20 flex flex-col rounded-t-2xl border-t border-border bg-background shadow-[0_-12px_40px_rgba(0,0,0,.45)]",
          (sheetOpen || routeGears != null) && "max-md:h-[min(62%,28rem)]",
          "md:inset-y-0 md:right-0 md:left-auto md:z-auto md:h-auto md:max-h-none md:w-96 md:rounded-none md:border-t-0 md:border-l md:shadow-none",
        )}
      >
        <button
          type="button"
          className="flex min-h-11 w-full touch-none items-center justify-center pt-2 md:hidden"
          aria-expanded={sheetOpen}
          aria-controls="redskap-liste"
          onPointerDown={(event) => {
            dragStart.current = event.clientY;
            dragged.current = false;
            event.currentTarget.setPointerCapture(event.pointerId);
          }}
          onPointerUp={(event) => {
            const start = dragStart.current;
            dragStart.current = null;
            if (start == null) return;
            const delta = event.clientY - start;
            if (Math.abs(delta) < 12) return;
            dragged.current = true;
            setSheetOpen(delta < 0);
          }}
          onClick={() => {
            if (dragged.current) {
              dragged.current = false;
              return;
            }
            setSheetOpen((open) => !open);
          }}
        >
          <span className="h-1.5 w-12 rounded-full bg-border" />
          <span className="sr-only">{sheetOpen ? "Skjul redskapslisten" : "Vis redskapslisten"}</span>
        </button>
        <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
          <div>
            <h1 className="text-lg font-semibold">Redskap</h1>
            <p className="text-sm text-muted-foreground">
              {inSea} i sjøen · G garn · L line · T teine · J juksa · H Hammerfest
            </p>
          </div>
          <button
            type="button"
            className="min-h-12 shrink-0 rounded-xl border border-border px-3 text-sm font-semibold"
            aria-pressed={showHauled}
            onClick={() => setShowHauled((value) => !value)}
          >
            {showHauled ? "Skjul røktet" : "Vis røktet"}
          </button>
        </div>
        {routeGears ? (
          <div className="min-h-0 flex-1 overflow-y-auto">
            <RouteWeather
              key={routeGears.map((item) => item.id).join(",")}
              gears={routeGears}
              knots={settings.boatSpeedKnots}
              onDraw={onDraw}
              onClose={closeRoute}
            />
          </div>
        ) : null}
        <div
          id="redskap-liste"
          className={cn(
            "min-h-0 overflow-y-auto md:flex-1",
            routeGears && "hidden",
            sheetOpen ? "flex-1" : "max-md:hidden",
          )}
        >
          {visible.filter((item) => item.active).length > 1 ? (
            <div className="px-4 pt-3">
              <Button
                type="button"
                variant="secondary"
                className="h-12 w-full"
                onClick={() => startRoute(visible.filter((item) => item.active))}
              >
                Vær til alt redskap
              </Button>
            </div>
          ) : null}
          {visible.length === 0 ? (
            <p className="px-4 py-6 text-base">Ingen redskap i sjøen. Trykk Nytt redskap og deretter i kartet.</p>
          ) : (
            <ul>
              {visible.map((item) => (
                <li key={item.id}>
                  <GearDetails
                    item={item}
                    selected={selectedId === item.id}
                    onOpen={openEdit}
                    onHaul={haulGear}
                    onReset={resetGear}
                    onRoute={(gearItem) => startRoute([gearItem])}
                  />
                </li>
              ))}
            </ul>
          )}
          <p className="px-4 py-4 text-sm text-muted-foreground">
            Posisjonene lagres bare i denne nettleseren. 1 nm er 1,852 km.
          </p>
        </div>
        <div className={cn("max-h-[min(42dvh,22rem)] overflow-y-auto md:hidden", sheetOpen && "hidden")}>
          {selected ? (
            <GearDetails
              item={selected}
              selected
              onOpen={openEdit}
              onHaul={haulGear}
              onReset={resetGear}
              onRoute={(gearItem) => startRoute([gearItem])}
            />
          ) : (
            <p className="px-4 pb-4 text-base">Trykk et merke i kartet.</p>
          )}
        </div>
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
