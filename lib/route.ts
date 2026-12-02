import type { HourPoint, Verdict, VerdictLevel } from "@/lib/domain";
import { distanceNm } from "@/lib/format";
import type { PointSeries } from "@/lib/parse";

export type LatLon = { lat: number; lon: number };

export type RoutePoint = {
  position: LatLon;
  miles: number;
  windSpeed: number | null;
  windGust: number | null;
  waveHeight: number | null;
  level: VerdictLevel;
  verdict: Verdict;
  hourly: HourPoint[];
};

export type RouteSegment = {
  from: LatLon;
  to: LatLon;
  level: VerdictLevel;
};

export type BuiltRoute = {
  name: string;
  miles: number;
  points: RoutePoint[];
  segments: RouteSegment[];
  verdict: Verdict;
  worst: RoutePoint;
};

export type OutlookHour = {
  time: string;
  level: VerdictLevel;
  windSpeed: number | null;
  windGust: number | null;
  waveHeight: number | null;
};

const MAX_CELLS = 8;

export function roundCoord(value: number): number {
  return Math.round(value * 100) / 100;
}

export function cellKey(point: LatLon): string {
  return `${roundCoord(point.lat).toFixed(2)},${roundCoord(point.lon).toFixed(2)}`;
}

export function sampleRoute(from: LatLon, to: LatLon): LatLon[] {
  const miles = distanceNm(from, to);
  const steps = miles < 0.5 ? 1 : Math.min(4, Math.max(1, Math.round(miles / 3)));
  const points: LatLon[] = [];
  for (let index = 0; index <= steps; index += 1) {
    const fraction = index / steps;
    points.push({
      lat: from.lat + (to.lat - from.lat) * fraction,
      lon: from.lon + (to.lon - from.lon) * fraction,
    });
  }
  return points;
}

export function travelHours(miles: number, knots: number): number {
  const speed = knots >= 1 && knots <= 30 ? knots : 8;
  if (!Number.isFinite(miles) || miles <= 0) return 0;
  return miles / speed;
}

function rank(level: VerdictLevel): number {
  switch (level) {
    case "go":
      return 0;
    case "marginal":
      return 1;
    case "stay":
      return 2;
    default: {
      const unknown: never = level;
      return unknown;
    }
  }
}

export function worseLevel(levels: VerdictLevel[]): VerdictLevel {
  let level: VerdictLevel = "go";
  for (const next of levels) {
    if (rank(next) > rank(level)) level = next;
  }
  if (levels.length === 0) return "marginal";
  return level;
}

function worsePoint(points: RoutePoint[]): RoutePoint {
  let worst = points[0];
  if (!worst) throw new Error("Tom rute");
  for (const point of points.slice(1)) {
    const rankGap = rank(point.level) - rank(worst.level);
    if (rankGap > 0) {
      worst = point;
      continue;
    }
    if (rankGap < 0) continue;
    const wind = (point.windSpeed ?? -1) - (worst.windSpeed ?? -1);
    const wave = (point.waveHeight ?? -1) - (worst.waveHeight ?? -1);
    if (wind > 0 || (wind === 0 && wave > 0)) worst = point;
  }
  return worst;
}

export function limitRouteSamples(groups: LatLon[][]): LatLon[][] {
  const unique = (routes: LatLon[][]) => new Set(routes.flat().map(cellKey)).size;
  if (unique(groups) <= MAX_CELLS) return groups;
  const ends = groups.map((points) => {
    const first = points[0];
    const last = points[points.length - 1];
    if (!first || !last) return points;
    return [first, last];
  });
  if (unique(ends) <= MAX_CELLS) return ends;
  return ends;
}

export function buildRoute(
  name: string,
  samples: LatLon[],
  seriesByKey: ReadonlyMap<string, PointSeries>,
): BuiltRoute | null {
  const from = samples[0];
  const to = samples[samples.length - 1];
  if (!from || !to) return null;
  const points: RoutePoint[] = [];
  for (const position of samples) {
    const series = seriesByKey.get(cellKey(position));
    if (!series) continue;
    points.push({
      position,
      miles: distanceNm(from, position),
      windSpeed: series.current.windSpeed,
      windGust: series.current.windGust,
      waveHeight: series.current.waveHeight,
      level: series.verdict.level,
      verdict: series.verdict,
      hourly: series.hourly,
    });
  }
  if (points.length === 0) return null;
  const segments: RouteSegment[] = [];
  for (let index = 1; index < points.length; index += 1) {
    const previous = points[index - 1];
    const next = points[index];
    if (!previous || !next) continue;
    segments.push({
      from: previous.position,
      to: next.position,
      level: worseLevel([previous.level, next.level]),
    });
  }
  const worst = worsePoint(points);
  return {
    name,
    miles: distanceNm(from, to),
    points,
    segments,
    verdict: worst.verdict,
    worst,
  };
}

export function routeOutlook(routes: BuiltRoute[], now: Date, hours = 18): OutlookHour[] {
  const byTime = new Map<string, OutlookHour>();
  const start = now.getTime() - 30 * 60 * 1000;
  const end = now.getTime() + hours * 3_600_000;
  for (const route of routes) {
    for (const point of route.points) {
      for (const hour of point.hourly) {
        const time = new Date(hour.time).getTime();
        if (time < start || time > end) continue;
        const existing = byTime.get(hour.time);
        if (!existing) {
          byTime.set(hour.time, {
            time: hour.time,
            level: hour.verdict,
            windSpeed: hour.windSpeed,
            windGust: hour.windGust,
            waveHeight: hour.waveHeight,
          });
          continue;
        }
        existing.level = worseLevel([existing.level, hour.verdict]);
        existing.windSpeed = maxOr(existing.windSpeed, hour.windSpeed);
        existing.windGust = maxOr(existing.windGust, hour.windGust);
        existing.waveHeight = maxOr(existing.waveHeight, hour.waveHeight);
      }
    }
  }
  return [...byTime.values()].sort((a, b) => a.time.localeCompare(b.time));
}

function maxOr(left: number | null, right: number | null): number | null {
  if (left == null) return right;
  if (right == null) return left;
  return Math.max(left, right);
}
