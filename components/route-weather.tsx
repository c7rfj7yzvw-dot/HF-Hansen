"use client";

import { useEffect, useState } from "react";
import { HARBOR, type Gear, type VerdictLevel } from "@/lib/domain";
import { fetchRouteSeries } from "@/lib/fetch-route";
import { formatNumber, formatShortDay, formatTime, formatTripTime, msToKnots } from "@/lib/format";
import {
  buildRoute,
  cellKey,
  limitRouteSamples,
  routeOutlook,
  sampleRoute,
  travelHours,
  worseLevel,
  type BuiltRoute,
  type LatLon,
  type RouteSegment,
} from "@/lib/route";
import { describeWindows, findWindows } from "@/lib/verdict";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

export type RouteDraw = {
  segments: RouteSegment[];
  origin: LatLon;
  device: boolean;
};

type Fix = LatLon & { device: boolean };

function levelClass(level: VerdictLevel, part: "border" | "bg" | "dot"): string {
  if (level === "go") return part === "dot" ? "bg-go" : part === "bg" ? "bg-go-bg" : "border-go";
  if (level === "marginal") {
    return part === "dot" ? "bg-marginal" : part === "bg" ? "bg-marginal-bg" : "border-marginal";
  }
  return part === "dot" ? "bg-stay" : part === "bg" ? "bg-stay-bg" : "border-stay";
}

function locate(): Promise<Fix> {
  const harbor: Fix = { lat: HARBOR.lat, lon: HARBOR.lon, device: false };
  if (typeof navigator === "undefined" || !navigator.geolocation) return Promise.resolve(harbor);
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          lat: position.coords.latitude,
          lon: position.coords.longitude,
          device: true,
        });
      },
      () => resolve(harbor),
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 5 * 60 * 1000 },
    );
  });
}

export function RouteWeather({
  gears,
  knots,
  onDraw,
  onClose,
}: {
  gears: Gear[];
  knots: number;
  onDraw: (draw: RouteDraw | null) => void;
  onClose: () => void;
}) {
  const [fix, setFix] = useState<Fix | null>(null);
  const [routes, setRoutes] = useState<BuiltRoute[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const gearKey = gears.map((gear) => gear.id).join(",");

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const here = await locate();
      if (cancelled) return;
      setFix(here);
      const groups = limitRouteSamples(gears.map((gear) => sampleRoute(here, gear)));
      const series = await fetchRouteSeries(groups.flat());
      if (cancelled) return;
      const built = gears.flatMap((gear, index) => {
        const samples = groups[index];
        if (!samples) return [];
        const route = buildRoute(gear.name, samples, series);
        return route ? [route] : [];
      });
      if (built.length === 0) {
        setError("Meteorologisk institutt svarte ikke. Prøv igjen om litt.");
        onDraw(null);
        return;
      }
      setRoutes(built);
      onDraw({
        segments: built.flatMap((route) => route.segments),
        origin: here,
        device: here.device,
      });
    })();
    return () => {
      cancelled = true;
      onDraw(null);
    };
    // gearKey is the selected gear. onDraw is stable in the map screen.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gearKey]);

  const now = new Date();
  const outlook = routes ? routeOutlook(routes, now) : [];
  const tripLevel = routes ? worseLevel(routes.map((route) => route.verdict.level)) : "marginal";
  const worstRoute = routes?.slice().sort((a, b) => {
    const order = { go: 0, marginal: 1, stay: 2 };
    return order[b.verdict.level] - order[a.verdict.level];
  })[0];
  const windowText = describeWindows(
    findWindows(
      outlook.map((hour) => ({
        time: hour.time,
        airTemperature: null,
        windSpeed: hour.windSpeed,
        windGust: hour.windGust,
        windDirection: null,
        pressure: null,
        precipitation: null,
        symbol: null,
        waveHeight: hour.waveHeight,
        waveDirection: null,
        seaTemperature: null,
        currentSpeed: null,
        currentDirection: null,
        verdict: hour.level,
      })),
    ),
    now,
  );

  return (
    <div className="grid gap-3 px-4 py-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">Vær på veien</h2>
        <button type="button" className="min-h-12 text-base font-semibold text-brass" onClick={onClose}>
          Tilbake
        </button>
      </div>
      <p className="text-sm text-muted-foreground">
        {fix == null
          ? "Finner posisjonen…"
          : fix.device
            ? "Fra der du er, i rett linje ut til redskapet."
            : "Posisjonen ble ikke delt, så ruten starter i Hammerfest havn."}
      </p>
      {error ? <p className="text-base">{error}</p> : null}
      {routes == null && !error ? <p className="text-base">Henter været langs ruten…</p> : null}
      {worstRoute ? (
        <section
          aria-label="Vurdering av turen"
          className={cn("rounded-2xl border-2 p-4", levelClass(tripLevel, "border"), levelClass(tripLevel, "bg"))}
        >
          <p className="flex items-center gap-3 text-sm font-semibold tracking-[0.16em] uppercase">
            <span className={cn("size-4 rounded-full", levelClass(tripLevel, "dot"))} aria-hidden />
            {gears.length > 1 ? "Verste tur" : worstRoute.name}
          </p>
          <h3 className="font-display text-5xl italic leading-none">{worstRoute.verdict.title}</h3>
          <ul className="mt-3 grid gap-1 text-base">
            {worstRoute.verdict.reasons.map((reason) => (
              <li key={reason}>{reason}</li>
            ))}
          </ul>
          {worstRoute.verdict.note ? <p className="mt-2 text-sm text-muted-foreground">{worstRoute.verdict.note}</p> : null}
          <p className="mt-3 text-base font-semibold">{windowText}</p>
        </section>
      ) : null}
      {routes?.map((route) => {
        const out = travelHours(route.miles, knots);
        return (
          <section key={route.name} className="panel p-4">
            <h3 className="text-lg font-semibold">{route.name}</h3>
            <p className="num mt-1 text-base">
              {formatNumber(route.miles, 0)} nm · {formatTripTime(out)} ut · {formatTripTime(out * 2)} tur og retur
            </p>
            <p className="text-sm text-muted-foreground">{formatNumber(knots, knots % 1 === 0 ? 0 : 1)} knop</p>
            <p className="mt-3 text-base">
              Verste punkt {route.worst.miles < 0.5 ? "ved start" : `${formatNumber(route.worst.miles, 0)} nm ute`}:{" "}
              {route.worst.windSpeed == null ? "vind mangler" : `${formatNumber(route.worst.windSpeed, 1)} m/s`}
              {route.worst.windGust == null ? "" : `, kast ${formatNumber(route.worst.windGust, 1)}`}
              {route.worst.waveHeight == null ? "" : `, bølger ${formatNumber(route.worst.waveHeight, 1)} m`}
              {route.worst.windSpeed != null ? ` · ${formatNumber(msToKnots(route.worst.windSpeed), 0)} kn` : ""}
            </p>
            <ul className="mt-3 grid gap-2">
              {route.points.map((point, index) => (
                <li key={`${cellKey(point.position)}-${index}`} className="flex items-baseline justify-between gap-3 text-base">
                  <span className="flex items-center gap-2">
                    <span className={cn("size-3 shrink-0 rounded-full", levelClass(point.level, "dot"))} aria-hidden />
                    {index === 0 ? "Start" : index === route.points.length - 1 ? "Redskap" : `${formatNumber(point.miles, 0)} nm`}
                  </span>
                  <span className="num text-right">
                    {point.windSpeed == null ? "–" : `${formatNumber(point.windSpeed, 1)} m/s`}
                    {point.windGust == null ? "" : ` / ${formatNumber(point.windGust, 1)}`}
                    {point.waveHeight == null ? "" : ` · ${formatNumber(point.waveHeight, 1)} m`}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
      {outlook.length > 0 ? (
        <section className="panel p-4">
          <h3 className="text-lg font-semibold">Neste timer</h3>
          <p className="mt-1 text-sm text-muted-foreground">Verste punkt på ruten, time for time. Velg når du går og når du snur.</p>
          <ul className="mt-3 grid gap-2">
            {outlook.slice(0, 12).map((hour) => (
              <li key={hour.time} className="flex items-baseline justify-between gap-3 text-base">
                <span className="flex items-center gap-2">
                  <span className={cn("size-3 shrink-0 rounded-full", levelClass(hour.level, "dot"))} aria-hidden />
                  {formatShortDay(hour.time)} {formatTime(hour.time)}
                </span>
                <span className="num text-right">
                  {hour.windSpeed == null ? "–" : `${formatNumber(hour.windSpeed, 1)} m/s`}
                  {hour.windGust == null ? "" : ` / ${formatNumber(hour.windGust, 1)}`}
                  {hour.waveHeight == null ? "" : ` · ${formatNumber(hour.waveHeight, 1)} m`}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <p className="text-sm text-muted-foreground">
        Vær og sjø fra Meteorologisk institutt. Samme punkt brukes i 30 minutter. Dette er en rett linje, ikke en seilingsled.
      </p>
      <Button type="button" variant="outline" className="h-12" onClick={onClose}>
        Tilbake til redskap
      </Button>
    </div>
  );
}
