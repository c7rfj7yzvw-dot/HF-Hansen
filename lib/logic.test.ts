import assert from "node:assert/strict";
import test from "node:test";
import { catchesToCsv } from "./csv";
import { HARBOR, GROUND, type HourPoint } from "./domain";
import {
  angleDiff,
  beaufort,
  compass,
  distanceNm,
  moonPhaseName,
  osloOffset,
  soakStatus,
} from "./format";
import { buildConditions, parseTide, tideLevelAt } from "./parse";
import { catchValue, isoWeek, periodRange } from "./stats";
import { describeWindows, findWindows, judge } from "./verdict";

test("sterk kuling og stormkast gir bli i havn", () => {
  const verdict = judge({
    windSpeed: 18.9,
    windGust: 27.2,
    waveHeight: 1,
    strictMissing: true,
  });
  assert.equal(verdict.level, "stay");
  assert.equal(verdict.title, "Bli i havn");
  assert.match(verdict.reasons.join(" "), /sterk kuling/);
  assert.match(verdict.reasons.join(" "), /full storm/);
  assert.match(verdict.note ?? "", /moderate/);
});

test("rolig sjø gir gå ut, fallende trykk trekker ned", () => {
  const calm = judge({ windSpeed: 5, windGust: 7, waveHeight: 0.8, strictMissing: true });
  assert.equal(calm.level, "go");
  const falling = judge({
    windSpeed: 5,
    windGust: 7,
    waveHeight: 0.8,
    pressureChange3h: -2,
    strictMissing: true,
  });
  assert.equal(falling.level, "marginal");
  assert.equal(falling.title, "Vurder");
});

test("manglende bølger er ikke et grønt lys", () => {
  const verdict = judge({ windSpeed: 4, windGust: 6, waveHeight: null, strictMissing: true });
  assert.equal(verdict.level, "marginal");
  assert.match(verdict.reasons.join(" "), /Bølgehøyde mangler/);
});

test("helt tomt varsel er ukjent", () => {
  const verdict = judge({ windSpeed: null, windGust: null, waveHeight: null });
  assert.equal(verdict.title, "Ukjent");
});

test("vind på 9 m/s er vurder", () => {
  const verdict = judge({ windSpeed: 9, windGust: 11, waveHeight: 1 });
  assert.equal(verdict.level, "marginal");
});

test("kompass, beaufort og vinkel", () => {
  assert.equal(compass(198), "SSV");
  assert.equal(compass(0), "N");
  assert.equal(beaufort(18.9).force, 8);
  assert.equal(beaufort(27.2).force, 10);
  assert.equal(angleDiff(10, 350), 20);
  assert.equal(moonPhaseName(278), "Siste kvarter");
  assert.equal(moonPhaseName(180), "Fullmåne");
});

test("Hammerfest til Revsneset er en kysttur", () => {
  const miles = distanceNm(HARBOR, GROUND);
  assert.ok(miles > 10 && miles < 20, String(miles));
});

test("desember 2026 er vinter og uke som starter 30. november", () => {
  assert.equal(osloOffset(new Date("2026-12-02T12:00:00Z")), "+01:00");
  assert.equal(osloOffset(new Date("2026-07-02T12:00:00Z")), "+02:00");
  const week = periodRange("week", "2026-12-02");
  assert.equal(week.start, "2026-11-30");
  assert.equal(week.end, "2026-12-06");
  assert.equal(isoWeek("2026-12-02"), 49);
  const season = periodRange("season", "2026-12-02");
  assert.equal(season.start, "2026-12-01");
  assert.equal(season.end, "2027-02-28");
  assert.equal(catchValue(150, 55), 8250);
});

test("garn som har stått 40 timer bør røktes", () => {
  const now = new Date("2026-12-02T12:00:00Z");
  const status = soakStatus(
    {
      type: "garn",
      active: true,
      hauledAt: null,
      setAt: new Date(now.getTime() - 40 * 3_600_000).toISOString(),
    },
    now,
  );
  assert.equal(status.level, "check");
  assert.match(status.label, /Bør røktes/);
});

test("tidevann XML gir høyvann, lavvann og kurve", () => {
  const parsed = parseTide(`<tide>
    <service cominfo="Vedlikehold &amp; test"/>
    <locationdata>
      <location name="Hammerfest" code="HFT" latitude="70.663400" longitude="23.682100"/>
      <waterlevel value="86.9" time="2026-12-02T01:14:00+00:00" flag="low"/>
      <waterlevel value="194.4" time="2026-12-02T05:00:00+00:00" flag="pre"/>
      <waterlevel value="248.2" time="2026-12-02T07:39:00+00:00" flag="high"/>
    </locationdata>
  </tide>`);
  assert.equal(parsed.station?.code, "HFT");
  assert.equal(parsed.notice, "Vedlikehold & test");
  assert.equal(parsed.extremes.length, 2);
  assert.equal(parsed.curve.length, 1);
  const level = tideLevelAt(
    [
      { time: "2026-12-02T05:00:00Z", valueCm: 100 },
      { time: "2026-12-02T06:00:00Z", valueCm: 200 },
    ],
    new Date("2026-12-02T05:30:00Z").getTime(),
  );
  assert.equal(level, 150);
});

test("sammenstilt varsel bruker vind, sjø og vindu", () => {
  const series = [0, 1, 2, 3, 4].map((hour) => ({
    time: new Date(Date.UTC(2026, 11, 2, 10 + hour)).toISOString(),
    data: {
      instant: {
        details: {
          air_temperature: 4,
          wind_speed: hour < 3 ? 5 : 14,
          wind_speed_of_gust: hour < 3 ? 7 : 18,
          wind_from_direction: 180,
          air_pressure_at_sea_level: 1000 - hour,
        },
      },
      next_1_hours: { summary: { symbol_code: "cloudy" }, details: { precipitation_amount: 0 } },
    },
  }));
  series.unshift({
    time: "2026-12-02T07:00:00.000Z",
    data: {
      instant: {
        details: {
          air_temperature: 4,
          wind_speed: 5,
          wind_speed_of_gust: 7,
          wind_from_direction: 180,
          air_pressure_at_sea_level: 1001,
        },
      },
      next_1_hours: { summary: { symbol_code: "cloudy" }, details: { precipitation_amount: 0 } },
    },
  });
  const location = { properties: { timeseries: series } };
  const ocean = {
    geometry: { coordinates: [24.36, 70.7] },
    properties: {
      timeseries: [0, 1, 2, 3, 4].map((hour) => ({
        time: new Date(Date.UTC(2026, 11, 2, 10 + hour)).toISOString(),
        data: {
          instant: {
            details: {
              sea_surface_wave_height: 0.8,
              sea_surface_wave_from_direction: 190,
              sea_water_temperature: 7,
              sea_water_speed: 0.2,
              sea_water_to_direction: 20,
            },
          },
        },
      })),
    },
  };
  const payload = buildConditions({
    now: new Date("2026-12-02T10:10:00Z"),
    location,
    ocean,
    sun: {
      properties: {
        sunrise: { time: null },
        sunset: { time: null },
        solarnoon: { time: "2026-12-02T11:11:00+01:00", disc_centre_elevation: -2.7, visible: false },
      },
    },
    moon: null,
    tide: null,
  });
  assert.equal(payload.verdict.level, "go");
  assert.equal(payload.sun?.polarNight, true);
  assert.equal(payload.hourly[0]?.waveHeight, 0.8);
  assert.equal(payload.pressureChange3h, -1);
  const windows = findWindows(payload.hourly);
  assert.ok(windows.length >= 1);
  assert.match(describeWindows(windows, new Date("2026-12-02T10:10:00Z")), /Greit vær|Neste vindu/);
});

test("csv bruker semikolon og komma", () => {
  const csv = catchesToCsv([
    {
      id: "1",
      date: "2026-12-01",
      time: "07:40",
      species: "torsk",
      kg: 150,
      pricePerKg: 55,
      lat: 70.696,
      lon: 24.366,
      gearId: null,
      place: "Revsneset",
      note: "Fin; torsk",
      example: true,
      createdAt: "2026-12-01T08:00:00Z",
    },
  ]);
  assert.ok(csv.startsWith("\uFEFFDato;"));
  assert.match(csv, /150,00/);
  assert.match(csv, /"Fin; torsk"/);
});

function quietHour(time: string, level: HourPoint["verdict"]): HourPoint {
  return {
    time,
    airTemperature: 4,
    windSpeed: level === "stay" ? 15 : 4,
    windGust: null,
    windDirection: 180,
    pressure: 1000,
    precipitation: 0,
    symbol: "cloudy",
    waveHeight: 0.5,
    waveDirection: 180,
    seaTemperature: 7,
    currentSpeed: 0.1,
    currentDirection: 10,
    verdict: level,
  };
}

test("værvindu krever minst tre timer", () => {
  const hours = [
    quietHour("2026-12-02T10:00:00Z", "stay"),
    quietHour("2026-12-02T11:00:00Z", "go"),
    quietHour("2026-12-02T12:00:00Z", "go"),
    quietHour("2026-12-02T13:00:00Z", "go"),
    quietHour("2026-12-02T14:00:00Z", "stay"),
  ];
  const windows = findWindows(hours);
  assert.equal(windows.length, 1);
  assert.equal(windows[0]?.hours, 3);
});
