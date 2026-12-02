import type { HourPoint, Verdict, VerdictLevel, WeatherWindow } from "@/lib/domain";
import { beaufort, formatNumber, formatShortDay, formatTime, osloDate } from "@/lib/format";

export const LIMITS = {
  goWind: 8,
  goGust: 12,
  goWave: 1.5,
  stayWind: 12,
  stayGust: 16,
  stayWave: 2.5,
  pressureCaution: -1.5,
} as const;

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

function titleFor(level: VerdictLevel): string {
  switch (level) {
    case "go":
      return "Gå ut";
    case "marginal":
      return "Vurder";
    case "stay":
      return "Bli i havn";
    default: {
      const unknown: never = level;
      return unknown;
    }
  }
}

export function judge(input: {
  windSpeed: number | null;
  windGust: number | null;
  waveHeight: number | null;
  pressureChange3h?: number | null;
  strictMissing?: boolean;
}): Verdict {
  if (input.windSpeed == null && input.windGust == null && input.waveHeight == null) {
    return {
      level: "marginal",
      title: "Ukjent",
      reasons: ["Varslet mangler vind og sjø."],
    };
  }

  const reasons: string[] = [];
  let level: VerdictLevel = "go";
  const bump = (next: VerdictLevel): VerdictLevel => (rank(next) > rank(level) ? next : level);

  if (input.windSpeed == null) {
    level = bump("marginal");
    if (input.strictMissing) reasons.push("Vind mangler i varslet.");
  } else if (input.windSpeed >= LIMITS.stayWind) {
    level = bump("stay");
    reasons.push(
      `Vind ${formatNumber(input.windSpeed, 1)} m/s, ${beaufort(input.windSpeed).label.toLowerCase()}.`,
    );
  } else if (input.windSpeed >= LIMITS.goWind) {
    level = bump("marginal");
    reasons.push(
      `Vind ${formatNumber(input.windSpeed, 1)} m/s, ${beaufort(input.windSpeed).label.toLowerCase()}.`,
    );
  }

  if (input.windGust != null && input.windGust >= LIMITS.stayGust) {
    level = bump("stay");
    reasons.push(
      `Vindkast ${formatNumber(input.windGust, 1)} m/s, ${beaufort(input.windGust).label.toLowerCase()}.`,
    );
  } else if (input.windGust != null && input.windGust >= LIMITS.goGust) {
    level = bump("marginal");
    reasons.push(`Vindkast ${formatNumber(input.windGust, 1)} m/s.`);
  }

  if (input.waveHeight == null && input.strictMissing) {
    level = bump("marginal");
    reasons.push("Bølgehøyde mangler, så dette er ikke et grønt lys.");
  } else if (input.waveHeight != null && input.waveHeight >= LIMITS.stayWave) {
    level = bump("stay");
    reasons.push(`Bølger ${formatNumber(input.waveHeight, 1)} m.`);
  } else if (input.waveHeight != null && input.waveHeight >= LIMITS.goWave) {
    level = bump("marginal");
    reasons.push(`Bølger ${formatNumber(input.waveHeight, 1)} m.`);
  }

  if (input.pressureChange3h != null && input.pressureChange3h <= LIMITS.pressureCaution) {
    const fast = input.pressureChange3h <= -3;
    reasons.push(
      fast
        ? `Lufttrykket faller raskt, ${formatNumber(input.pressureChange3h, 1)} hPa på 3 timer.`
        : `Lufttrykket faller, ${formatNumber(input.pressureChange3h, 1)} hPa på 3 timer.`,
    );
    level = bump("marginal");
  }

  if (level === "go" && reasons.length === 0) {
    reasons.push("Vind, kast og bølger er innenfor det en liten båt vanligvis klarer.");
  }

  let note: string | undefined;
  if (
    level === "stay" &&
    input.windSpeed != null &&
    input.windSpeed >= LIMITS.stayWind &&
    input.waveHeight != null &&
    input.waveHeight < LIMITS.goWave
  ) {
    note = "Bølgene er fortsatt moderate. På åpent hav bygger sjøen seg fort i denne vinden.";
  }

  return { level, title: titleFor(level), reasons, note };
}

export function findWindows(hours: HourPoint[]): WeatherWindow[] {
  const windows: WeatherWindow[] = [];
  let index = 0;
  while (index < hours.length) {
    const level = hours[index]?.verdict;
    if (!level || level === "stay") {
      index += 1;
      continue;
    }
    let end = index;
    while (end + 1 < hours.length && hours[end + 1]?.verdict === level) {
      const previous = hours[end];
      const next = hours[end + 1];
      if (!previous || !next) break;
      const gap = new Date(next.time).getTime() - new Date(previous.time).getTime();
      if (gap > 90 * 60 * 1000) break;
      end += 1;
    }
    const first = hours[index];
    const last = hours[end];
    if (first && last) {
      const startMs = new Date(first.time).getTime();
      const lastMs = new Date(last.time).getTime();
      const step = end > index ? (lastMs - startMs) / (end - index) : 60 * 60 * 1000;
      const finish = lastMs + step;
      const duration = (finish - startMs) / 3_600_000;
      if (duration >= 3) {
        windows.push({
          start: first.time,
          end: new Date(finish).toISOString(),
          hours: Math.round(duration),
          level,
        });
      }
    }
    index = end + 1;
  }
  const calm = windows.filter((window) => window.level === "go");
  return (calm.length > 0 ? calm : windows).slice(0, 3);
}

export function describeWindows(windows: WeatherWindow[], now: Date): string {
  const upcoming = windows.filter((window) => new Date(window.end).getTime() > now.getTime());
  if (upcoming.length === 0) return "Ingen brukbar periode de neste 48 timene.";
  const current = upcoming.find((window) => new Date(window.start).getTime() <= now.getTime());
  const span = (window: WeatherWindow) => {
    const sameDay = osloDate(window.start) === osloDate(window.end);
    const start = `${formatShortDay(window.start)} ${formatTime(window.start)}`;
    const end = sameDay ? formatTime(window.end) : `${formatShortDay(window.end)} ${formatTime(window.end)}`;
    return `${start}–${end}`;
  };
  if (current) {
    const kind = current.level === "go" ? "Greit vær" : "På grensen";
    return `${kind} fram til ${formatShortDay(current.end)} ${formatTime(current.end)}.`;
  }
  const next = upcoming[0];
  if (!next) return "Ingen brukbar periode de neste 48 timene.";
  const kind = next.level === "go" ? "Neste vindu" : "Ingen god periode. Minst dårlig";
  return `${kind}: ${span(next)} (${next.hours} t).`;
}

export function limitLines(): string[] {
  return [
    `Gå ut: vind under ${formatNumber(LIMITS.goWind, 0)} m/s, kast under ${formatNumber(LIMITS.goGust, 0)} m/s og bølger under ${formatNumber(LIMITS.goWave, 1)} m.`,
    `Vurder: opp til ${formatNumber(LIMITS.stayWind, 0)} m/s, kast ${formatNumber(LIMITS.stayGust, 0)} m/s og bølger ${formatNumber(LIMITS.stayWave, 1)} m.`,
    "Bli i havn: over det.",
    `Fallende lufttrykk (${formatNumber(Math.abs(LIMITS.pressureCaution), 1)} hPa eller mer på 3 timer) trekker et grønt varsel ned til vurder.`,
    `Til sammenligning: ${formatNumber(LIMITS.goWind, 0)} m/s er ${formatNumber(LIMITS.goWind * 1.943844, 0)} knop, ${formatNumber(LIMITS.stayWind, 0)} m/s er ${formatNumber(LIMITS.stayWind * 1.943844, 0)} knop.`,
    "Dette er et hjelpemiddel for en liten båt. Det er ikke et løfte om sjøen, og det erstatter ikke ditt skjønn.",
  ];
}
