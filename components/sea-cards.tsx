"use client";

import type { HourPoint, MoonInfo, SunInfo, TideExtreme, VerdictLevel } from "@/lib/domain";
import {
  beaufort,
  compass,
  crossSea,
  distanceNm,
  formatLat,
  formatLon,
  formatLongDay,
  formatNumber,
  formatShortDay,
  formatTemp,
  formatTime,
  msToKnots,
  osloDate,
  relativeFrom,
  symbolLabel,
  updatedLabel,
} from "@/lib/format";
import { tideLevelAt } from "@/lib/parse";
import { describeWindows, findWindows, limitLines } from "@/lib/verdict";
import { useConditions } from "@/lib/use-conditions";
import { useNow } from "@/lib/use-now";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

function levelRankClass(level: VerdictLevel, part: "border" | "bg" | "dot"): string {
  if (level === "go") return part === "dot" ? "bg-go" : part === "bg" ? "bg-go-bg" : "border-go";
  if (level === "marginal") {
    return part === "dot" ? "bg-marginal" : part === "bg" ? "bg-marginal-bg" : "border-marginal";
  }
  return part === "dot" ? "bg-stay" : part === "bg" ? "bg-stay-bg" : "border-stay";
}

export function StatusBanner() {
  const { data, error, offline, stale, refresh, refreshing } = useConditions();
  const now = useNow();
  if (!error && !offline && !stale) return null;
  const fetched = data && now ? updatedLabel(data.fetchedAt, now) : data ? "Lagret varsel" : null;
  let message = error;
  if (offline && data) message = `Ingen nett. ${fetched ?? "Viser sist lagrede varsel."}`;
  if (offline && !data) message = "Ingen nett og ingen lagret varsel.";
  if (!offline && !error && stale && fetched) message = `${fetched}. Hent et nytt varsel før du går ut.`;
  if (!message) return null;
  return (
    <div className="panel mb-4 flex flex-col gap-3 border-marginal p-4 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-base">{message}</p>
      <Button type="button" variant="outline" className="h-12" onClick={refresh} disabled={refreshing}>
        {refreshing ? "Henter…" : "Hent på nytt"}
      </Button>
    </div>
  );
}

export function ConditionsSkeleton() {
  return (
    <div className="grid gap-4" aria-busy="true">
      <p className="text-lg">Henter vær og sjø for Revsneset…</p>
      <div className="panel h-52 animate-pulse" />
      <div className="grid grid-cols-2 gap-3">
        <div className="panel h-32 animate-pulse" />
        <div className="panel h-32 animate-pulse" />
        <div className="panel h-32 animate-pulse" />
        <div className="panel h-32 animate-pulse" />
      </div>
    </div>
  );
}

export function VerdictPlate({ compact = false }: { compact?: boolean }) {
  const { data, refresh, refreshing } = useConditions();
  const now = useNow();
  if (!data?.now) return null;
  const windows = findWindows(data.hourly);
  const outlook = now ? describeWindows(windows, now) : "Regner ut neste vindu…";
  const level = data.verdict.level;
  return (
    <section
      aria-label="Vurdering for liten båt"
      className={cn(
        "rounded-2xl border-2 p-5 md:p-7",
        levelRankClass(level, "border"),
        levelRankClass(level, "bg"),
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <p className="flex items-center gap-3 text-sm font-semibold tracking-[0.16em] uppercase">
          <span className={cn("size-4 rounded-full", levelRankClass(level, "dot"))} aria-hidden />
          For en liten båt
        </p>
        <Button type="button" variant="outline" className="h-11 bg-card" onClick={refresh} disabled={refreshing}>
          {refreshing ? "Henter…" : "Oppdater"}
        </Button>
      </div>
      <h2
        className={cn(
          "num mt-3 font-display italic leading-none",
          compact ? "text-5xl" : "text-6xl md:text-7xl",
        )}
        aria-live="polite"
      >
        {data.verdict.title}
      </h2>
      <ul className="mt-4 grid gap-1 text-lg">
        {data.verdict.reasons.map((reason) => (
          <li key={reason}>{reason}</li>
        ))}
      </ul>
      {data.verdict.note ? <p className="mt-3 text-base text-muted-foreground">{data.verdict.note}</p> : null}
      <p className="mt-4 text-lg font-semibold">{outlook}</p>
      {now ? (
        <p className="mt-2 text-sm text-muted-foreground">{updatedLabel(data.fetchedAt, now)} · norsk tid</p>
      ) : null}
    </section>
  );
}

function Instrument({
  label,
  value,
  unit,
  detail,
  sub,
}: {
  label: string;
  value: string;
  unit?: string;
  detail: string;
  sub?: string;
}) {
  return (
    <article className="panel p-4">
      <p className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">{label}</p>
      <p className="num mt-2 text-5xl leading-none font-semibold">
        {value}
        {unit ? <span className="ml-1 text-xl font-medium text-muted-foreground">{unit}</span> : null}
      </p>
      <p className="mt-3 text-base">{detail}</p>
      {sub ? <p className="text-sm text-muted-foreground">{sub}</p> : null}
    </article>
  );
}

export function InstrumentGrid() {
  const { data } = useConditions();
  const nowPoint = data?.now;
  if (!data || !nowPoint) return null;
  const wind = nowPoint.windSpeed;
  const gust = nowPoint.windGust;
  const wave = nowPoint.waveHeight;
  const sea = nowPoint.seaTemperature;
  return (
    <div className="grid grid-cols-2 gap-3">
      <Instrument
        label="Vind"
        value={wind == null ? "–" : formatNumber(wind, 1)}
        unit="m/s"
        detail={
          wind == null
            ? "Mangler"
            : `${nowPoint.windDirection == null ? "" : `fra ${compass(nowPoint.windDirection)} · `}${formatNumber(msToKnots(wind), 0)} kn`
        }
        sub={wind == null ? undefined : beaufort(wind).label}
      />
      <Instrument
        label="Kast"
        value={gust == null ? "–" : formatNumber(gust, 1)}
        unit="m/s"
        detail={gust == null ? "Ikke i varslet" : `${formatNumber(msToKnots(gust), 0)} kn`}
        sub={gust == null ? undefined : beaufort(gust).label}
      />
      <Instrument
        label="Bølger"
        value={wave == null ? "–" : formatNumber(wave, 1)}
        unit="m"
        detail={
          wave == null
            ? "Sjøvarsel mangler"
            : nowPoint.waveDirection == null
              ? "Signifikant bølgehøyde"
              : `fra ${compass(nowPoint.waveDirection)}`
        }
        sub={crossSea(nowPoint.windDirection, nowPoint.waveDirection) ? "Kryssjø" : undefined}
      />
      <Instrument
        label="Sjø"
        value={sea == null ? "–" : formatNumber(sea, 1)}
        unit="°"
        detail={`Luft ${formatTemp(nowPoint.airTemperature)}`}
        sub={pressureText(nowPoint, data.pressureChange3h)}
      />
    </div>
  );
}

function cleanNotice(notice: string): string {
  return notice.replace(/https?:\/\/\S+/g, "").replace(/\s{2,}/g, " ").replace(/\s+\./g, ".").trim();
}

function pressureText(nowPoint: HourPoint, change: number | null): string {
  if (nowPoint.pressure == null) return "Lufttrykk mangler";
  const base = `${formatNumber(nowPoint.pressure, 0)} hPa`;
  if (change == null) return base;
  if (change <= -0.5) return `${base} · faller ${formatNumber(Math.abs(change), 1)}`;
  if (change >= 0.5) return `${base} · stiger ${formatNumber(change, 1)}`;
  return `${base} · stabilt`;
}

export function MarineNotes() {
  const { data } = useConditions();
  if (!data?.now) return null;
  const point = data.now;
  const bits: string[] = [];
  if (point.symbol) bits.push(symbolLabel(point.symbol));
  if (point.precipitation != null && point.precipitation > 0) {
    bits.push(`${formatNumber(point.precipitation, 1)} mm neste time`);
  }
  if (point.currentSpeed != null && point.currentDirection != null) {
    bits.push(`Strøm ${formatNumber(point.currentSpeed, 1)} m/s mot ${compass(point.currentDirection)}`);
  }
  if (crossSea(point.windDirection, point.waveDirection)) {
    bits.push("Vind og bølger kommer fra forskjellig kant, sjøen blir brattere enn høyden tilsier.");
  }
  const snap =
    data.oceanPoint == null
      ? null
      : distanceNm(data.place, data.oceanPoint) > 0.15
        ? `Sjømodellen bruker nærmeste havpunkt, ${formatLat(data.oceanPoint.lat)} ${formatLon(data.oceanPoint.lon)}.`
        : null;
  return (
    <div className="panel p-4 text-base">
      <p className="font-semibold">
        Feltet {formatLat(data.place.lat)} {formatLon(data.place.lon)}
      </p>
      {bits.length > 0 ? <p className="mt-2">{bits.join(" · ")}</p> : null}
      {snap ? <p className="mt-2 text-muted-foreground">{snap}</p> : null}
    </div>
  );
}

export function TideChart({
  curve,
  extremes,
  now,
  height = 150,
}: {
  curve: { time: string; valueCm: number }[];
  extremes: TideExtreme[];
  now: Date | null;
  height?: number;
}) {
  if (curve.length < 2) return null;
  const times = curve.map((point) => new Date(point.time).getTime());
  const start = times[0] ?? 0;
  const end = times[times.length - 1] ?? start;
  const values = curve.map((point) => point.valueCm);
  const min = Math.min(...values) - 12;
  const max = Math.max(...values) + 18;
  const width = 640;
  const xOf = (time: number) => ((time - start) / Math.max(1, end - start)) * (width - 16) + 8;
  const yOf = (value: number) => 16 + (1 - (value - min) / Math.max(1, max - min)) * (height - 32);
  const line = curve
    .map((point, index) => {
      const time = times[index] ?? start;
      const command = index === 0 ? "M" : "L";
      return `${command} ${xOf(time).toFixed(1)} ${yOf(point.valueCm).toFixed(1)}`;
    })
    .join(" ");
  const area = `${line} L ${xOf(end).toFixed(1)} ${height} L ${xOf(start).toFixed(1)} ${height} Z`;
  const nowMs = now?.getTime();
  const showNow = nowMs != null && nowMs >= start && nowMs <= end;
  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="h-auto w-full" role="img" aria-label="Tidevannskurve">
      <path d={area} fill="var(--ice)" opacity="0.25" />
      <path d={line} fill="none" stroke="var(--ice)" strokeWidth="3" />
      {extremes.map((extreme) => {
        const time = new Date(extreme.time).getTime();
        if (time < start || time > end) return null;
        return (
          <circle
            key={`${extreme.kind}-${extreme.time}`}
            cx={xOf(time)}
            cy={yOf(extreme.valueCm)}
            r="5"
            fill={extreme.kind === "high" ? "var(--brass)" : "var(--foreground)"}
          />
        );
      })}
      {showNow && nowMs != null ? (
        <line x1={xOf(nowMs)} x2={xOf(nowMs)} y1="8" y2={height - 6} stroke="var(--brass)" strokeWidth="2" />
      ) : null}
    </svg>
  );
}

export function TideCard({ large = false }: { large?: boolean }) {
  const { data } = useConditions();
  const now = useNow();
  const tide = data?.tide;
  if (!tide) {
    return (
      <section className="panel p-4">
        <h2 className="text-lg font-semibold">Tidevann Hammerfest</h2>
        <p className="mt-2 text-base text-muted-foreground">Ingen tidevannsdata akkurat nå.</p>
      </section>
    );
  }
  const level = now ? tideLevelAt(tide.curve, now.getTime()) : null;
  const upcoming = now
    ? tide.extremes.filter((extreme) => new Date(extreme.time).getTime() >= now.getTime() - 30 * 60 * 1000)
    : tide.extremes;
  const next = upcoming.slice(0, large ? 6 : 4);
  return (
    <section className="panel p-4">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-lg font-semibold">Tidevann {data?.tideStation?.name ?? "Hammerfest"}</h2>
        <p className="text-sm text-muted-foreground">over sjøkartnull</p>
      </div>
      {level != null ? (
        <p className="num mt-2 text-4xl font-semibold">
          {formatNumber(level / 100, 2)}
          <span className="ml-1 text-xl font-medium">m</span>
        </p>
      ) : (
        <p className="mt-2 text-base text-muted-foreground">Henter vannstand…</p>
      )}
      <div className="mt-3">
        <TideChart curve={tide.curve} extremes={tide.extremes} now={now} height={large ? 210 : 120} />
      </div>
      <ul className="mt-3 grid gap-2">
        {next.map((extreme) => (
          <li key={`${extreme.kind}-${extreme.time}`} className="rounded-xl border border-border px-3 py-2">
            <div className="flex items-baseline justify-between gap-3">
              <span className="font-semibold">{extreme.kind === "high" ? "Høyvann" : "Lavvann"}</span>
              <span className="num text-lg">{formatNumber(extreme.valueCm / 100, 2)} m</span>
            </div>
            <p className="text-sm text-muted-foreground">
              {formatShortDay(extreme.time)} {formatTime(extreme.time)}
              {now ? ` · ${relativeFrom(extreme.time, now)}` : ""}
            </p>
          </li>
        ))}
      </ul>
      {data?.tideNotice ? <p className="mt-3 text-sm text-muted-foreground">{cleanNotice(data.tideNotice)}</p> : null}
    </section>
  );
}

function daylightCopy(sun: SunInfo): { title: string; body: string } {
  if (sun.polarDay) return { title: "Midnattssol", body: "Sola er oppe hele døgnet." };
  if (sun.polarNight) {
    const elev = sun.solarNoonElevation;
    const noon = sun.solarNoon ? ` ved middag kl. ${formatTime(sun.solarNoon)}` : "";
    if (elev != null && elev > -6) {
      return {
        title: "Mørketid",
        body: `Sola står ${formatNumber(Math.abs(elev), 1)}° under horisonten${noon}. Et grått tussmørke midt på dagen, ellers natt.`,
      };
    }
    if (elev != null && elev > -12) {
      return {
        title: "Mørketid",
        body: `Bare et svakt tussmørke${noon}. Sola står ${formatNumber(Math.abs(elev), 1)}° under.`,
      };
    }
    return { title: "Mørketid", body: "Sola er langt under horisonten hele døgnet." };
  }
  if (sun.sunrise && sun.sunset) {
    const hours = (new Date(sun.sunset).getTime() - new Date(sun.sunrise).getTime()) / 3_600_000;
    return {
      title: "Dagslys",
      body: `Sol opp ${formatTime(sun.sunrise)}, ned ${formatTime(sun.sunset)}. Omtrent ${formatNumber(hours, 1)} timer med sol.`,
    };
  }
  return { title: "Sol", body: "Soltider mangler for i dag." };
}

function moonCopy(moon: MoonInfo): string {
  const name = moon.phaseName ?? "Måne";
  const high =
    moon.highMoon && moon.highMoonElevation != null
      ? ` Høyest kl. ${formatTime(moon.highMoon)}, ${formatNumber(moon.highMoonElevation, 0)}° over.`
      : "";
  if (moon.moonrise && moon.moonset) {
    return `${name}. Opp ${formatTime(moon.moonrise)}, ned ${formatTime(moon.moonset)}.${high}`;
  }
  if (moon.moonset) return `${name}. Månen er oppe til ${formatTime(moon.moonset)}.${high}`;
  if (moon.moonrise) return `${name}. Månen står opp ${formatTime(moon.moonrise)}.${high}`;
  return `${name}.${high}`;
}

export function DaylightCard() {
  const { data } = useConditions();
  if (!data?.sun && !data?.moon) {
    return (
      <section className="panel p-4">
        <h2 className="text-lg font-semibold">Lys</h2>
        <p className="mt-2 text-muted-foreground">Sol og måne mangler.</p>
      </section>
    );
  }
  const day = data.sun ? daylightCopy(data.sun) : null;
  return (
    <section className="panel p-4">
      <h2 className="font-display text-3xl italic leading-none">{day?.title ?? "Lys"}</h2>
      {day ? <p className="mt-3 text-base">{day.body}</p> : null}
      {data.moon ? <p className="mt-3 text-base text-muted-foreground">{moonCopy(data.moon)}</p> : null}
    </section>
  );
}

function Pip({ level }: { level: VerdictLevel }) {
  const label = level === "go" ? "Gå ut" : level === "marginal" ? "Vurder" : "Bli i havn";
  return (
    <span className="inline-flex items-center gap-2 text-sm font-semibold">
      <span className={cn("size-3 rounded-full", levelRankClass(level, "dot"))} aria-hidden />
      {label}
    </span>
  );
}

export function ForecastList({ limit }: { limit?: number }) {
  const { data } = useConditions();
  if (!data) return null;
  const hours = typeof limit === "number" ? data.hourly.slice(0, limit) : data.hourly;
  const groups = new Map<string, HourPoint[]>();
  for (const hour of hours) {
    const key = osloDate(hour.time);
    const list = groups.get(key) ?? [];
    list.push(hour);
    groups.set(key, list);
  }
  return (
    <div className="grid gap-4">
      {[...groups.entries()].map(([date, rows]) => (
        <section key={date}>
          <h3 className="mb-2 text-base font-semibold">{formatLongDay(date)}</h3>
          <ul className="grid gap-2">
            {rows.map((hour) => (
              <li key={hour.time} className="panel flex gap-3 p-3">
                <span className={cn("w-1.5 shrink-0 rounded-full", levelRankClass(hour.verdict, "dot"))} aria-hidden />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="num text-xl font-semibold">{formatTime(hour.time)}</p>
                    <Pip level={hour.verdict} />
                  </div>
                  <p className="mt-1 text-base">
                    {hour.windSpeed == null
                      ? "Vind mangler"
                      : `${hour.windDirection == null ? "" : `${compass(hour.windDirection)} `}${formatNumber(hour.windSpeed, 1)} m/s`}
                    {hour.windGust != null ? ` · kast ${formatNumber(hour.windGust, 0)}` : ""}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {symbolLabel(hour.symbol)}
                    {hour.waveHeight != null ? ` · bølger ${formatNumber(hour.waveHeight, 1)} m` : ""}
                    {` · luft ${formatTemp(hour.airTemperature)}`}
                    {hour.precipitation != null && hour.precipitation > 0
                      ? ` · ${formatNumber(hour.precipitation, 1)} mm`
                      : ""}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

export function Thresholds() {
  return (
    <details className="panel p-4">
      <summary className="flex min-h-12 cursor-pointer items-center text-lg font-semibold">Slik vurderer vi</summary>
      <ul className="mt-3 grid gap-2 text-base">
        {limitLines().map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
    </details>
  );
}

export function SourceLine() {
  return (
    <p className="mt-6 text-sm leading-relaxed text-muted-foreground">
      Vær og sjø: Meteorologisk institutt. Tidevann og sjøkart: Kartverket. Nød: VHF 16 · telefon 120.
    </p>
  );
}
