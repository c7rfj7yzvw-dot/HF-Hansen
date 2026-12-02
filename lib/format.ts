import { SOAK_LIMITS, type Gear, type GearType } from "@/lib/domain";

const COMPASS = [
  "N",
  "NNØ",
  "NØ",
  "ØNØ",
  "Ø",
  "ØSØ",
  "SØ",
  "SSØ",
  "S",
  "SSV",
  "SV",
  "VSV",
  "V",
  "VNV",
  "NV",
  "NNV",
] as const;

const BEAUFORT: { max: number; force: number; label: string }[] = [
  { max: 0.2, force: 0, label: "Stille" },
  { max: 1.5, force: 1, label: "Flau vind" },
  { max: 3.3, force: 2, label: "Svak vind" },
  { max: 5.4, force: 3, label: "Lett bris" },
  { max: 7.9, force: 4, label: "Laber bris" },
  { max: 10.7, force: 5, label: "Frisk bris" },
  { max: 13.8, force: 6, label: "Liten kuling" },
  { max: 17.1, force: 7, label: "Stiv kuling" },
  { max: 20.7, force: 8, label: "Sterk kuling" },
  { max: 24.4, force: 9, label: "Liten storm" },
  { max: 28.4, force: 10, label: "Full storm" },
  { max: 32.6, force: 11, label: "Sterk storm" },
  { max: Number.POSITIVE_INFINITY, force: 12, label: "Orkan" },
];

const SYMBOLS: Record<string, string> = {
  clearsky: "Klart",
  fair: "Lettskyet",
  partlycloudy: "Delvis skyet",
  cloudy: "Skyet",
  fog: "Tåke",
  rain: "Regn",
  lightrain: "Lett regn",
  heavyrain: "Kraftig regn",
  rainshowers: "Regnbyger",
  lightrainshowers: "Lette regnbyger",
  heavyrainshowers: "Kraftige regnbyger",
  sleet: "Sludd",
  lightsleet: "Lett sludd",
  heavysleet: "Kraftig sludd",
  snow: "Snø",
  lightsnow: "Lett snø",
  heavysnow: "Kraftig snø",
  snowshowers: "Snøbyger",
  lightsnowshowers: "Lette snøbyger",
  heavysnowshowers: "Kraftige snøbyger",
  rainandthunder: "Regn og torden",
  snowandthunder: "Snø og torden",
  sleetandthunder: "Sludd og torden",
  heavyrainandthunder: "Kraftig regn og torden",
};

export function formatNumber(value: number, digits = 0): string {
  return new Intl.NumberFormat("nb-NO", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value);
}

export function formatSigned(value: number, digits = 1): string {
  const body = formatNumber(Math.abs(value), digits);
  if (value < 0) return `−${body}`;
  if (value > 0) return `+${body}`;
  return body;
}

export function formatKr(value: number): string {
  const digits = Number.isInteger(value) ? 0 : 2;
  return `${formatNumber(value, digits)} kr`;
}

export function formatKg(value: number): string {
  const digits = Number.isInteger(value) ? 0 : 1;
  return `${formatNumber(value, digits)} kg`;
}

export function formatTemp(value: number | null): string {
  if (value == null) return "–";
  return `${formatNumber(value, 1)}°`;
}

export function msToKnots(ms: number): number {
  return ms * 1.943844;
}

export function compass(degrees: number): string {
  const normalized = ((degrees % 360) + 360) % 360;
  const index = Math.round(normalized / 22.5) % 16;
  return COMPASS[index] ?? "N";
}

export function angleDiff(a: number, b: number): number {
  const delta = Math.abs(a - b) % 360;
  return delta > 180 ? 360 - delta : delta;
}

export function beaufort(ms: number): { force: number; label: string } {
  const found = BEAUFORT.find((step) => ms <= step.max);
  return found ?? { force: 12, label: "Orkan" };
}

export function symbolLabel(code: string | null): string {
  if (!code) return "Ukjent";
  const base = code.replace(/_(day|night|polartwilight)$/, "");
  return SYMBOLS[base] ?? "Værskifte";
}

export function moonPhaseName(angle: number): string {
  const normalized = ((angle % 360) + 360) % 360;
  if (normalized < 22.5 || normalized >= 337.5) return "Nymåne";
  if (normalized < 67.5) return "Voksende sigd";
  if (normalized < 112.5) return "Første kvarter";
  if (normalized < 157.5) return "Voksende måne";
  if (normalized < 202.5) return "Fullmåne";
  if (normalized < 247.5) return "Minkende måne";
  if (normalized < 292.5) return "Siste kvarter";
  return "Minkende sigd";
}

export function osloDate(iso: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Oslo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(iso));
}

export function osloToday(now = new Date()): string {
  return osloDate(now.toISOString());
}

export function shiftDate(date: string, days: number): string {
  const [year, month, day] = date.split("-").map(Number);
  const utc = new Date(Date.UTC(year, month - 1, day));
  utc.setUTCDate(utc.getUTCDate() + days);
  return utc.toISOString().slice(0, 10);
}

export function osloOffset(date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Europe/Oslo",
    timeZoneName: "shortOffset",
    hour: "2-digit",
  }).formatToParts(date);
  const name = parts.find((part) => part.type === "timeZoneName")?.value ?? "GMT+1";
  const match = /GMT([+-])(\d{1,2})(?::(\d{2}))?/.exec(name);
  if (!match) return "+01:00";
  return `${match[1]}${match[2].padStart(2, "0")}:${(match[3] ?? "00").padStart(2, "0")}`;
}

export function osloWallToIso(local: string): string {
  const match = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})/.exec(local);
  if (!match) return new Date(local).toISOString();
  const date = match[1] ?? "";
  const hour = match[2] ?? "00";
  const minute = match[3] ?? "00";
  const rough = new Date(`${date}T${hour}:${minute}:00Z`);
  const offset = osloOffset(rough);
  return new Date(`${date}T${hour}:${minute}:00${offset}`).toISOString();
}

export function isoToOsloInput(iso: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Oslo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(iso));
  const read = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? "00";
  return `${read("year")}-${read("month")}-${read("day")}T${read("hour")}:${read("minute")}`;
}

export function osloNowInput(now = new Date()): string {
  return isoToOsloInput(now.toISOString());
}

export function formatTime(iso: string): string {
  return new Intl.DateTimeFormat("nb-NO", {
    timeZone: "Europe/Oslo",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(iso));
}

export function formatLongDay(isoOrDate: string): string {
  const date = isoOrDate.length === 10 ? new Date(`${isoOrDate}T12:00:00+01:00`) : new Date(isoOrDate);
  const label = new Intl.DateTimeFormat("nb-NO", {
    timeZone: "Europe/Oslo",
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(date);
  return capitalize(label);
}

export function formatShortDay(isoOrDate: string): string {
  const date = isoOrDate.length === 10 ? new Date(`${isoOrDate}T12:00:00+01:00`) : new Date(isoOrDate);
  const label = new Intl.DateTimeFormat("nb-NO", {
    timeZone: "Europe/Oslo",
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(date);
  return capitalize(label.replace(".", ""));
}

export function formatClock(now: Date): string {
  const label = new Intl.DateTimeFormat("nb-NO", {
    timeZone: "Europe/Oslo",
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(now);
  return capitalize(label);
}

export function capitalize(value: string): string {
  if (!value) return value;
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export function formatLat(lat: number): string {
  return `${formatNumber(Math.abs(lat), 3)}° ${lat >= 0 ? "N" : "S"}`;
}

export function formatLon(lon: number): string {
  return `${formatNumber(Math.abs(lon), 3)}° ${lon >= 0 ? "Ø" : "V"}`;
}

export function distanceNm(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const radius = 3440.065;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLon = ((b.lon - a.lon) * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * radius * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function relativeFrom(targetIso: string, now: Date): string {
  const delta = new Date(targetIso).getTime() - now.getTime();
  const past = delta < 0;
  const minutes = Math.round(Math.abs(delta) / 60000);
  if (minutes < 2) return "nå";
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  const body = hours > 0 ? (rest > 0 ? `${hours} t ${rest} min` : `${hours} t`) : `${rest} min`;
  return past ? `for ${body} siden` : `om ${body}`;
}

export function updatedLabel(iso: string, now: Date): string {
  const minutes = Math.round((now.getTime() - new Date(iso).getTime()) / 60000);
  if (minutes < 1) return "Oppdatert nå";
  if (minutes < 60) return `Oppdatert for ${minutes} min siden`;
  const hours = Math.floor(minutes / 60);
  return `Oppdatert for ${hours} t siden`;
}

export function parseDecimal(value: string): number | null {
  const trimmed = value.trim().replace(/\s/g, "").replace(",", ".");
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : null;
}

export function formatTripTime(hours: number): string {
  if (!Number.isFinite(hours) || hours <= 0) return "0 min";
  const minutes = Math.max(1, Math.round(hours * 60));
  const whole = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (whole <= 0) return `${rest} min`;
  if (rest === 0) return `${whole} t`;
  return `${whole} t ${rest} min`;
}

export function formatDuration(hours: number): string {
  if (hours < 1) return "under 1 t";
  const whole = Math.floor(hours);
  const days = Math.floor(whole / 24);
  const rest = whole % 24;
  if (days <= 0) return `${whole} t`;
  return rest > 0 ? `${days} d ${rest} t` : `${days} d`;
}

export type SoakLevel = "ok" | "check" | "long";

export function soakStatus(
  gear: Pick<Gear, "type" | "setAt" | "active" | "hauledAt">,
  now = new Date(),
): { hours: number; level: SoakLevel; label: string } {
  if (!gear.active) {
    const when = gear.hauledAt ? formatShortDay(gear.hauledAt) : "";
    return { hours: 0, level: "ok", label: when ? `Røktet ${when}` : "Røktet" };
  }
  const hours = Math.max(0, (now.getTime() - new Date(gear.setAt).getTime()) / 3_600_000);
  const limits = SOAK_LIMITS[gear.type];
  const level: SoakLevel = hours >= limits.long ? "long" : hours >= limits.check ? "check" : "ok";
  const duration = formatDuration(hours);
  if (level === "long") return { hours, level, label: `Stått for lenge · ${duration}` };
  if (level === "check") return { hours, level, label: `Bør røktes · ${duration}` };
  return { hours, level, label: `Stått i ${duration}` };
}

export function crossSea(windFrom: number | null, waveFrom: number | null): boolean {
  if (windFrom == null || waveFrom == null) return false;
  return angleDiff(windFrom, waveFrom) >= 60;
}

export function monthLabel(date: string): string {
  const stamp = new Date(`${date}T12:00:00+01:00`);
  const label = new Intl.DateTimeFormat("nb-NO", {
    timeZone: "Europe/Oslo",
    month: "long",
    year: "numeric",
  }).format(stamp);
  return capitalize(label);
}

export function gearHint(type: GearType): string {
  switch (type) {
    case "garn":
      return "Røkt garn innen et par døgn, før fisken står for lenge.";
    case "line":
      return "Line bør røktes samme dag eller neste.";
    case "teine":
      return "Teiner kan stå lenger, men sjekk dem innen en uke.";
    case "juksa":
      return "Juksa er aktivt fiske. Merk stedet hvis du vil tilbake.";
    case "annet":
      return "Noter hva som står, så du husker det i mørket.";
    default: {
      const unknown: never = type;
      return unknown;
    }
  }
}
