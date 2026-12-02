import type { LatLon } from "@/lib/route";
import { cellKey, roundCoord } from "@/lib/route";
import { buildPointSeries, type PointSeries } from "@/lib/parse";

const TTL_MS = 30 * 60 * 1000;
const STORAGE_KEY = "maestro-route-cells-v1";

type CachedCell = {
  at: number;
  location: unknown;
  ocean: unknown | null;
};

const memory = new Map<string, CachedCell>();
const inflight = new Map<string, Promise<CachedCell>>();

function readStore(): Record<string, CachedCell> {
  if (typeof sessionStorage === "undefined") return {};
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object") return {};
    return parsed as Record<string, CachedCell>;
  } catch {
    return {};
  }
}

function writeStore(cells: Record<string, CachedCell>): void {
  if (typeof sessionStorage === "undefined") return;
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(cells));
  } catch {
    /* Nettleseren kan avslå mer lagring. Minnet holder likevel denne økten. */
  }
}

function fresh(cell: CachedCell | undefined, now: number): cell is CachedCell {
  return cell != null && now - cell.at < TTL_MS && cell.location != null;
}

async function getJson(url: string): Promise<unknown> {
  const response = await fetch(url, { signal: AbortSignal.timeout(15_000) });
  if (!response.ok) throw new Error(String(response.status));
  return response.json() as Promise<unknown>;
}

async function download(key: string, lat: number, lon: number): Promise<CachedCell> {
  const query = `lat=${lat.toFixed(2)}&lon=${lon.toFixed(2)}`;
  const location = await getJson(`https://api.met.no/weatherapi/locationforecast/2.0/complete?${query}`);
  let ocean: unknown | null = null;
  try {
    ocean = await getJson(`https://api.met.no/weatherapi/oceanforecast/2.0/complete?${query}`);
  } catch {
    ocean = null;
  }
  const cell = { at: Date.now(), location, ocean };
  memory.set(key, cell);
  const stored = readStore();
  const now = Date.now();
  const next: Record<string, CachedCell> = {};
  for (const [storedKey, value] of Object.entries(stored)) {
    if (fresh(value, now)) next[storedKey] = value;
  }
  next[key] = cell;
  writeStore(next);
  return cell;
}

async function loadCell(point: LatLon): Promise<CachedCell> {
  const lat = roundCoord(point.lat);
  const lon = roundCoord(point.lon);
  const key = cellKey(point);
  const now = Date.now();
  const cached = memory.get(key) ?? readStore()[key];
  if (fresh(cached, now)) {
    memory.set(key, cached);
    return cached;
  }
  const pending = inflight.get(key);
  if (pending) return pending;
  const task = download(key, lat, lon).finally(() => inflight.delete(key));
  inflight.set(key, task);
  return task;
}

export async function fetchRouteSeries(points: LatLon[]): Promise<Map<string, PointSeries>> {
  const unique = new Map<string, LatLon>();
  for (const point of points) unique.set(cellKey(point), point);
  const entries = [...unique.entries()];
  const series = new Map<string, PointSeries>();
  let cursor = 0;
  const worker = async () => {
    while (cursor < entries.length) {
      const current = cursor;
      cursor += 1;
      const entry = entries[current];
      if (!entry) continue;
      const [key, point] = entry;
      try {
        const cell = await loadCell(point);
        series.set(key, buildPointSeries(cell.location, cell.ocean));
      } catch {
        /* Punktet droppes. Ruten vises med de punktene som kom inn. */
      }
    }
  };
  await Promise.all([worker(), worker()]);
  return series;
}
