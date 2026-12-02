import { GROUND, HARBOR, type ConditionsPayload } from "@/lib/domain";
import { osloOffset, osloToday } from "@/lib/format";
import { buildConditions, mergeTide, parseTide, type TideParse } from "@/lib/parse";

const CACHE_MS = 30 * 60 * 1000;

function round4(value: number): string {
  return value.toFixed(4);
}

function tideStamp(date: Date): string {
  return date.toISOString().slice(0, 16);
}

async function getText(url: string): Promise<string> {
  const response = await fetch(url, { signal: AbortSignal.timeout(15_000) });
  if (!response.ok) throw new Error(String(response.status));
  return response.text();
}

function tideUrl(datatype: "tab" | "pre", from: string, to: string): string {
  const params = new URLSearchParams({
    lat: round4(HARBOR.lat),
    lon: round4(HARBOR.lon),
    fromtime: from,
    totime: to,
    datatype,
    refcode: "cd",
    lang: "nb",
    interval: "60",
    dst: "0",
    tzone: "0",
    tide_request: "locationdata",
  });
  return `https://vannstand.kartverket.no/tideapi.php?${params.toString()}`;
}

export async function fetchConditions(now = new Date()): Promise<ConditionsPayload> {
  const from = tideStamp(new Date(now.getTime() - 6 * 3_600_000));
  const to = tideStamp(new Date(now.getTime() + 48 * 3_600_000));
  const lat = round4(GROUND.lat);
  const lon = round4(GROUND.lon);
  const offset = encodeURIComponent(osloOffset(now));
  const date = osloToday(now);
  const locationUrl = `https://api.met.no/weatherapi/locationforecast/2.0/complete?lat=${lat}&lon=${lon}`;
  const oceanUrl = `https://api.met.no/weatherapi/oceanforecast/2.0/complete?lat=${lat}&lon=${lon}`;
  const sunUrl = `https://api.met.no/weatherapi/sunrise/3.0/sun?lat=${lat}&lon=${lon}&date=${date}&offset=${offset}`;
  const moonUrl = `https://api.met.no/weatherapi/sunrise/3.0/moon?lat=${lat}&lon=${lon}&date=${date}&offset=${offset}`;

  const [location, ocean, sun, moon, tideTab, tidePre] = await Promise.allSettled([
    getText(locationUrl),
    getText(oceanUrl),
    getText(sunUrl),
    getText(moonUrl),
    getText(tideUrl("tab", from, to)),
    getText(tideUrl("pre", from, to)),
  ]);

  if (location.status === "rejected") {
    throw new Error("Meteorologisk institutt svarte ikke. Prøv igjen om litt.");
  }

  const warnings: string[] = [];
  if (sun.status === "rejected") warnings.push("Soloppgang fra Meteorologisk institutt er utilgjengelig.");
  if (moon.status === "rejected") warnings.push("Månevarsel er utilgjengelig.");

  let tide: TideParse | null = null;
  const tideParts: TideParse[] = [];
  if (tideTab.status === "fulfilled") tideParts.push(parseTide(tideTab.value));
  if (tidePre.status === "fulfilled") tideParts.push(parseTide(tidePre.value));
  if (tideParts.length > 0) tide = mergeTide(tideParts);

  let locationJson: unknown;
  try {
    locationJson = JSON.parse(location.value) as unknown;
  } catch {
    throw new Error("Meteorologisk institutt sendte et svar som ikke kunne leses.");
  }

  return buildConditions({
    now,
    fetchedAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + CACHE_MS).toISOString(),
    location: locationJson,
    ocean: ocean.status === "fulfilled" ? safeJson(ocean.value) : null,
    sun: sun.status === "fulfilled" ? safeJson(sun.value) : null,
    moon: moon.status === "fulfilled" ? safeJson(moon.value) : null,
    tide,
    warnings,
  });
}

function safeJson(body: string): unknown | null {
  try {
    return JSON.parse(body) as unknown;
  } catch {
    return null;
  }
}
