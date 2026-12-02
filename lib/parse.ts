import { GROUND, type ConditionsPayload, type HourPoint, type MoonInfo, type SunInfo, type TideExtreme, type TidePoint, type Verdict } from "@/lib/domain";
import { moonPhaseName } from "@/lib/format";
import { judge } from "@/lib/verdict";

type LocPoint = {
  time: string;
  airTemperature: number | null;
  windSpeed: number | null;
  windGust: number | null;
  windDirection: number | null;
  pressure: number | null;
  precipitation: number | null;
  symbol: string | null;
};

type OceanPoint = {
  time: string;
  waveHeight: number | null;
  waveDirection: number | null;
  seaTemperature: number | null;
  currentSpeed: number | null;
  currentDirection: number | null;
};

export type TideParse = {
  station: { name: string; code: string; lat: number; lon: number } | null;
  extremes: TideExtreme[];
  curve: TidePoint[];
  notice: string | null;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function num(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function str(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

function detailsOf(node: unknown): Record<string, unknown> {
  if (!isRecord(node) || !isRecord(node.details)) return {};
  return node.details;
}

function summaryCode(node: unknown): string | null {
  if (!isRecord(node) || !isRecord(node.summary)) return null;
  return str(node.summary.symbol_code);
}

export function parseLocation(json: unknown): LocPoint[] {
  if (!isRecord(json) || !isRecord(json.properties) || !Array.isArray(json.properties.timeseries)) {
    throw new Error("Uventet svar fra Meteorologisk institutt.");
  }
  const points: LocPoint[] = [];
  for (const item of json.properties.timeseries) {
    if (!isRecord(item) || typeof item.time !== "string" || !isRecord(item.data)) continue;
    const instant = detailsOf(item.data.instant);
    const hour = isRecord(item.data.next_1_hours) ? item.data.next_1_hours : null;
    const block = hour ?? (isRecord(item.data.next_6_hours) ? item.data.next_6_hours : null);
    const hourDetails = hour ? detailsOf(hour) : {};
    points.push({
      time: item.time,
      airTemperature: num(instant.air_temperature),
      windSpeed: num(instant.wind_speed),
      windGust: num(instant.wind_speed_of_gust),
      windDirection: num(instant.wind_from_direction),
      pressure: num(instant.air_pressure_at_sea_level),
      precipitation: hour ? num(hourDetails.precipitation_amount) : null,
      symbol: summaryCode(block),
    });
  }
  if (points.length === 0) throw new Error("Meteorologisk institutt sendte et tomt varsel.");
  return points;
}

export function parseOcean(json: unknown): { lat: number | null; lon: number | null; points: OceanPoint[] } | null {
  if (!isRecord(json) || !isRecord(json.properties) || !Array.isArray(json.properties.timeseries)) {
    return null;
  }
  let lat: number | null = null;
  let lon: number | null = null;
  if (isRecord(json.geometry) && Array.isArray(json.geometry.coordinates)) {
    const [rawLon, rawLat] = json.geometry.coordinates;
    if (typeof rawLon === "number" && typeof rawLat === "number") {
      lon = rawLon;
      lat = rawLat;
    }
  }
  const points: OceanPoint[] = [];
  for (const item of json.properties.timeseries) {
    if (!isRecord(item) || typeof item.time !== "string" || !isRecord(item.data)) continue;
    const instant = detailsOf(item.data.instant);
    points.push({
      time: item.time,
      waveHeight: num(instant.sea_surface_wave_height),
      waveDirection: num(instant.sea_surface_wave_from_direction),
      seaTemperature: num(instant.sea_water_temperature),
      currentSpeed: num(instant.sea_water_speed),
      currentDirection: num(instant.sea_water_to_direction),
    });
  }
  if (points.length === 0) return null;
  return { lat, lon, points };
}

function timeOf(node: unknown): string | null {
  if (!isRecord(node)) return null;
  return str(node.time);
}

function elevationOf(node: unknown): number | null {
  if (!isRecord(node)) return null;
  return num(node.disc_centre_elevation);
}

export function parseSun(json: unknown): SunInfo | null {
  if (!isRecord(json) || !isRecord(json.properties)) return null;
  const props = json.properties;
  const sunrise = timeOf(props.sunrise);
  const sunset = timeOf(props.sunset);
  const noon = isRecord(props.solarnoon) ? props.solarnoon : null;
  const solarNoon = timeOf(noon);
  const solarNoonElevation = elevationOf(noon);
  const visible = noon ? noon.visible === true : false;
  const neither = sunrise == null && sunset == null;
  const polarDay = neither && (visible || (solarNoonElevation != null && solarNoonElevation > 0));
  const polarNight = neither && !polarDay;
  return { sunrise, sunset, solarNoon, solarNoonElevation, polarNight, polarDay };
}

export function parseMoon(json: unknown): MoonInfo | null {
  if (!isRecord(json) || !isRecord(json.properties)) return null;
  const props = json.properties;
  const phaseAngle = num(props.moonphase);
  const high = isRecord(props.high_moon) ? props.high_moon : null;
  return {
    phaseAngle,
    phaseName: phaseAngle == null ? null : moonPhaseName(phaseAngle),
    moonrise: timeOf(props.moonrise),
    moonset: timeOf(props.moonset),
    highMoon: timeOf(high),
    highMoonElevation: elevationOf(high),
  };
}

function decodeXml(value: string): string {
  return value
    .replaceAll("&quot;", '"')
    .replaceAll("&apos;", "'")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&amp;", "&");
}

function attributes(source: string): Record<string, string> {
  const result: Record<string, string> = {};
  for (const match of source.matchAll(/([\w:]+)="([^"]*)"/g)) {
    const key = match[1];
    const value = match[2];
    if (key && value != null) result[key] = decodeXml(value);
  }
  return result;
}

export function parseTide(xml: string): TideParse {
  const noticeMatch = /cominfo="([^"]*)"/.exec(xml);
  const notice = noticeMatch?.[1] ? decodeXml(noticeMatch[1]) : null;
  const locationMatch = /<location\b([^>]*)\/?>/.exec(xml);
  const location = locationMatch?.[1] ? attributes(locationMatch[1]) : {};
  const lat = Number(location.latitude);
  const lon = Number(location.longitude);
  const station =
    location.name && location.code && Number.isFinite(lat) && Number.isFinite(lon)
      ? { name: location.name, code: location.code, lat, lon }
      : null;
  const extremes: TideExtreme[] = [];
  const curve: TidePoint[] = [];
  for (const match of xml.matchAll(/<waterlevel\b([^>]*)\/?>/g)) {
    const source = match[1];
    if (!source) continue;
    const attrs = attributes(source);
    const value = Number(attrs.value);
    const time = attrs.time;
    const flag = (attrs.flag ?? "").toLowerCase();
    if (!time || !Number.isFinite(value)) continue;
    if (flag === "high" || flag === "low") {
      extremes.push({ time, valueCm: value, kind: flag });
    } else if (flag === "pre") {
      curve.push({ time, valueCm: value });
    }
  }
  extremes.sort((a, b) => a.time.localeCompare(b.time));
  curve.sort((a, b) => a.time.localeCompare(b.time));
  return { station, extremes, curve, notice };
}

export function mergeTide(parts: TideParse[]): TideParse {
  const station = parts.find((part) => part.station)?.station ?? null;
  const notice = parts.find((part) => part.notice)?.notice ?? null;
  const extremes = parts.flatMap((part) => part.extremes);
  const curve = parts.flatMap((part) => part.curve);
  const uniqueExtremes = new Map(extremes.map((item) => [`${item.time}:${item.kind}`, item]));
  const uniqueCurve = new Map(curve.map((item) => [item.time, item]));
  return {
    station,
    notice,
    extremes: [...uniqueExtremes.values()].sort((a, b) => a.time.localeCompare(b.time)),
    curve: [...uniqueCurve.values()].sort((a, b) => a.time.localeCompare(b.time)),
  };
}

function toHour(loc: LocPoint, ocean: OceanPoint | undefined): HourPoint {
  const verdict = judge({
    windSpeed: loc.windSpeed,
    windGust: loc.windGust,
    waveHeight: ocean?.waveHeight ?? null,
    strictMissing: false,
  }).level;
  return {
    time: loc.time,
    airTemperature: loc.airTemperature,
    windSpeed: loc.windSpeed,
    windGust: loc.windGust,
    windDirection: loc.windDirection,
    pressure: loc.pressure,
    precipitation: loc.precipitation,
    symbol: loc.symbol,
    waveHeight: ocean?.waveHeight ?? null,
    waveDirection: ocean?.waveDirection ?? null,
    seaTemperature: ocean?.seaTemperature ?? null,
    currentSpeed: ocean?.currentSpeed ?? null,
    currentDirection: ocean?.currentDirection ?? null,
    verdict,
  };
}

export type PointSeries = {
  current: HourPoint;
  hourly: HourPoint[];
  pressureChange3h: number | null;
  verdict: Verdict;
};

export function buildPointSeries(locationJson: unknown, oceanJson: unknown | null, now = new Date()): PointSeries {
  const location = parseLocation(locationJson).sort((a, b) => a.time.localeCompare(b.time));
  const ocean = oceanJson ? parseOcean(oceanJson) : null;
  const oceanByTime = new Map((ocean?.points ?? []).map((point) => [point.time, point]));
  const nowMs = now.getTime();
  const hourly = location
    .filter((point) => {
      const time = new Date(point.time).getTime();
      return time >= nowMs - 30 * 60 * 1000 && time <= nowMs + 48 * 3_600_000;
    })
    .map((point) => toHour(point, oceanByTime.get(point.time)));
  const past = location.filter((point) => new Date(point.time).getTime() <= nowMs);
  const currentLoc = past.at(-1) ?? location[0];
  if (!currentLoc) throw new Error("Meteorologisk institutt sendte et tomt varsel.");
  const current = toHour(currentLoc, oceanByTime.get(currentLoc.time));
  let pressureChange3h: number | null = null;
  if (current.pressure != null) {
    const target = new Date(current.time).getTime() - 3 * 3_600_000;
    let best: LocPoint | null = null;
    let bestGap = Number.POSITIVE_INFINITY;
    for (const point of location) {
      if (point.pressure == null) continue;
      const gap = Math.abs(new Date(point.time).getTime() - target);
      if (gap < bestGap) {
        best = point;
        bestGap = gap;
      }
    }
    if (best?.pressure != null && bestGap <= 100 * 60 * 1000) {
      pressureChange3h = Math.round((current.pressure - best.pressure) * 10) / 10;
    }
  }
  const verdict = judge({
    windSpeed: current.windSpeed,
    windGust: current.windGust,
    waveHeight: current.waveHeight,
    pressureChange3h,
    strictMissing: true,
  });
  return { current, hourly, pressureChange3h, verdict };
}

export function buildConditions(input: {
  now?: Date;
  fetchedAt?: string;
  expiresAt?: string;
  location: unknown;
  ocean: unknown | null;
  sun: unknown | null;
  moon: unknown | null;
  tide: TideParse | null;
  warnings?: string[];
}): ConditionsPayload {
  const now = input.now ?? new Date();
  const ocean = input.ocean ? parseOcean(input.ocean) : null;
  const series = buildPointSeries(input.location, input.ocean, now);
  const { current, hourly, pressureChange3h, verdict } = series;
  const sun = input.sun ? parseSun(input.sun) : null;
  const moon = input.moon ? parseMoon(input.moon) : null;
  const warnings = [...(input.warnings ?? [])];
  if (!ocean) warnings.push("Sjøvarsel er utilgjengelig. Vurderingen bygger på vinden.");
  if (!input.tide || (input.tide.extremes.length === 0 && input.tide.curve.length === 0)) {
    warnings.push("Tidevann fra Kartverket er utilgjengelig.");
  }
  return {
    fetchedAt: input.fetchedAt ?? now.toISOString(),
    expiresAt: input.expiresAt ?? new Date(now.getTime() + 30 * 60 * 1000).toISOString(),
    place: { name: GROUND.name, lat: GROUND.lat, lon: GROUND.lon },
    oceanPoint: ocean?.lat != null && ocean.lon != null ? { lat: ocean.lat, lon: ocean.lon } : null,
    tideStation: input.tide?.station ?? null,
    now: current,
    pressureChange3h,
    hourly,
    sun,
    moon,
    tide:
      input.tide && (input.tide.extremes.length > 0 || input.tide.curve.length > 0)
        ? { extremes: input.tide.extremes, curve: input.tide.curve }
        : null,
    tideNotice: input.tide?.notice ?? null,
    verdict,
    warnings,
  };
}

export function tideLevelAt(curve: { time: string; valueCm: number }[], at: number): number | null {
  if (curve.length < 2) return null;
  const times = curve.map((point) => new Date(point.time).getTime());
  const first = times[0];
  const last = times[times.length - 1];
  if (first == null || last == null || at < first || at > last) return null;
  for (let index = 1; index < times.length; index += 1) {
    const previousTime = times[index - 1];
    const nextTime = times[index];
    const previous = curve[index - 1];
    const next = curve[index];
    if (previousTime == null || nextTime == null || !previous || !next || nextTime < at) continue;
    const span = nextTime - previousTime;
    const fraction = span === 0 ? 0 : (at - previousTime) / span;
    return previous.valueCm + fraction * (next.valueCm - previous.valueCm);
  }
  return null;
}
