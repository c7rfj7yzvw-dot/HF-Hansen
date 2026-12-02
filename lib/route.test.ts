import assert from "node:assert/strict";
import test from "node:test";
import { HARBOR, GROUND, type HourPoint, type VerdictLevel } from "./domain";
import { formatTripTime } from "./format";
import type { PointSeries } from "./parse";
import {
  buildRoute,
  cellKey,
  limitRouteSamples,
  routeOutlook,
  roundCoord,
  sampleRoute,
  travelHours,
  worseLevel,
} from "./route";
import { normalizeSettings } from "./storage";

function hour(time: string, level: VerdictLevel, wind: number, wave: number): HourPoint {
  return {
    time,
    airTemperature: 4,
    windSpeed: wind,
    windGust: wind + 3,
    windDirection: 200,
    pressure: 1000,
    precipitation: 0,
    symbol: null,
    waveHeight: wave,
    waveDirection: 200,
    seaTemperature: 7,
    currentSpeed: 0.2,
    currentDirection: 20,
    verdict: level,
  };
}

function series(level: VerdictLevel, wind: number, wave: number): PointSeries {
  const current = hour("2026-12-02T12:00:00Z", level, wind, wave);
  return {
    current,
    hourly: [
      current,
      hour("2026-12-02T15:00:00Z", level === "go" ? "go" : "marginal", Math.max(1, wind - 4), Math.max(0.2, wave - 0.4)),
    ],
    pressureChange3h: null,
    verdict: { level, title: level === "stay" ? "Bli i havn" : "Gå ut", reasons: [`Vind ${wind}`] },
  };
}

test("ruten sampler rett linje og runder koordinater", () => {
  const samples = sampleRoute(HARBOR, GROUND);
  assert.equal(samples[0]?.lat, HARBOR.lat);
  assert.equal(samples.at(-1)?.lon, GROUND.lon);
  assert.ok(samples.length >= 3 && samples.length <= 5);
  assert.equal(roundCoord(70.6634), 70.66);
  assert.equal(cellKey({ lat: 70.664, lon: 23.681 }), cellKey({ lat: 70.661, lon: 23.684 }));
});

test("fart og verste punkt", () => {
  assert.equal(formatTripTime(travelHours(14, 8)), "1 t 45 min");
  assert.equal(formatTripTime(travelHours(8, 8)), "1 t");
  assert.equal(worseLevel(["go", "marginal", "stay"]), "stay");
  const calm = series("go", 5, 0.6);
  const rough = series("stay", 17, 1);
  const map = new Map<string, PointSeries>([
    [cellKey(HARBOR), calm],
    [cellKey(GROUND), rough],
  ]);
  for (const point of sampleRoute(HARBOR, GROUND)) map.set(cellKey(point), calm);
  map.set(cellKey(GROUND), rough);
  const route = buildRoute("Revsneset", sampleRoute(HARBOR, GROUND), map);
  assert.ok(route);
  assert.equal(route?.verdict.level, "stay");
  assert.equal(route?.worst.position.lat, GROUND.lat);
  assert.ok((route?.miles ?? 0) > 10);
  assert.equal(route?.segments.at(-1)?.level, "stay");
});

test("utsikten tar det verste langs ruten, og for mange punkt kuttes", () => {
  const calm = series("go", 4, 0.4);
  const later = series("marginal", 9, 1.2);
  const map = new Map<string, PointSeries>([
    [cellKey(HARBOR), calm],
    [cellKey(GROUND), later],
  ]);
  const route = buildRoute("Revsneset", sampleRoute(HARBOR, GROUND), map);
  assert.ok(route);
  const outlook = routeOutlook(route ? [route] : [], new Date("2026-12-02T12:10:00Z"));
  const afternoon = outlook.find((item) => item.time === "2026-12-02T15:00:00Z");
  assert.equal(afternoon?.level, "marginal");
  const crowded = Array.from({ length: 6 }, (_, index) =>
    sampleRoute(HARBOR, { lat: 71 + index, lon: 25 + index }),
  );
  const limited = limitRouteSamples(crowded);
  const cells = new Set(limited.flat().map(cellKey));
  assert.ok(cells.size <= 8);
  assert.equal(normalizeSettings({ boatSpeedKnots: 6.24 }).boatSpeedKnots, 6.2);
  assert.equal(normalizeSettings({ boatSpeedKnots: 80 }).boatSpeedKnots, 8);
});
