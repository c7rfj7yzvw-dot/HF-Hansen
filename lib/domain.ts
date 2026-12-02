export const GROUND = {
  name: "Revsneset",
  lat: 70.696,
  lon: 24.366,
} as const;

export const HARBOR = {
  name: "Hammerfest",
  lat: 70.6634,
  lon: 23.6821,
} as const;

export const STORAGE = {
  init: "maestro-initialized",
  settings: "maestro-settings",
  gear: "maestro-gear",
  catches: "maestro-catches",
  checklist: "maestro-checklist",
  conditions: "maestro-conditions-v1",
  basemap: "maestro-basemap",
} as const;

export const SPECIES = [
  { id: "torsk", label: "Torsk" },
  { id: "sei", label: "Sei" },
  { id: "hyse", label: "Hyse" },
  { id: "kveite", label: "Kveite" },
  { id: "uer", label: "Uer" },
  { id: "steinbit", label: "Steinbit" },
  { id: "brosme", label: "Brosme" },
  { id: "lange", label: "Lange" },
  { id: "annen", label: "Annen" },
] as const;

export type SpeciesId = (typeof SPECIES)[number]["id"];

export const GEAR_TYPES = [
  { id: "garn", label: "Garn" },
  { id: "line", label: "Line" },
  { id: "teine", label: "Teine" },
  { id: "juksa", label: "Juksa" },
  { id: "annet", label: "Annet" },
] as const;

export type GearType = (typeof GEAR_TYPES)[number]["id"];

export const SOAK_LIMITS: Record<GearType, { check: number; long: number }> = {
  garn: { check: 36, long: 60 },
  line: { check: 18, long: 36 },
  teine: { check: 96, long: 168 },
  juksa: { check: 12, long: 24 },
  annet: { check: 48, long: 96 },
};

export const CHECKLIST = [
  { id: "vest", label: "Redningsvest på" },
  { id: "vhf", label: "VHF på, kanal 16" },
  { id: "fuel", label: "Drivstoff til tur og retur" },
  { id: "someone", label: "Noen på land vet felt og tid" },
  { id: "weather", label: "Været er vurdert" },
] as const;

export type ChecklistId = (typeof CHECKLIST)[number]["id"];

export type ThemeName = "night" | "day";

export type Settings = {
  version: 1;
  theme: ThemeName;
  skipper: string;
  boatName: string;
  reg: string;
  callSign: string;
  homePort: string;
  boatSpeedKnots: number;
  prices: Record<SpeciesId, number>;
};

export const DEFAULT_PRICES: Record<SpeciesId, number> = {
  torsk: 55,
  sei: 30,
  hyse: 22,
  kveite: 140,
  uer: 36,
  steinbit: 48,
  brosme: 32,
  lange: 38,
  annen: 40,
};

export const DEFAULT_SETTINGS: Settings = {
  version: 1,
  theme: "night",
  skipper: "Hans-Fredrik Hansen",
  boatName: "MAESTRO",
  reg: "F-41-H",
  callSign: "LN6894",
  homePort: "Hammerfest",
  boatSpeedKnots: 8,
  prices: { ...DEFAULT_PRICES },
};

export type Gear = {
  id: string;
  name: string;
  type: GearType;
  lat: number;
  lon: number;
  setAt: string;
  hauledAt: string | null;
  note: string;
  active: boolean;
  example: boolean;
};

export type CatchEntry = {
  id: string;
  date: string;
  time: string;
  species: SpeciesId;
  kg: number;
  pricePerKg: number;
  lat: number;
  lon: number;
  gearId: string | null;
  place: string;
  note: string;
  example: boolean;
  createdAt: string;
};

export type ChecklistState = Record<string, Partial<Record<ChecklistId, boolean>>>;

export type VerdictLevel = "go" | "marginal" | "stay";

export type Verdict = {
  level: VerdictLevel;
  title: string;
  reasons: string[];
  note?: string;
};

export type HourPoint = {
  time: string;
  airTemperature: number | null;
  windSpeed: number | null;
  windGust: number | null;
  windDirection: number | null;
  pressure: number | null;
  precipitation: number | null;
  symbol: string | null;
  waveHeight: number | null;
  waveDirection: number | null;
  seaTemperature: number | null;
  currentSpeed: number | null;
  currentDirection: number | null;
  verdict: VerdictLevel;
};

export type TideExtreme = {
  time: string;
  valueCm: number;
  kind: "high" | "low";
};

export type TidePoint = {
  time: string;
  valueCm: number;
};

export type SunInfo = {
  sunrise: string | null;
  sunset: string | null;
  solarNoon: string | null;
  solarNoonElevation: number | null;
  polarNight: boolean;
  polarDay: boolean;
};

export type MoonInfo = {
  phaseAngle: number | null;
  phaseName: string | null;
  moonrise: string | null;
  moonset: string | null;
  highMoon: string | null;
  highMoonElevation: number | null;
};

export type WeatherWindow = {
  start: string;
  end: string;
  hours: number;
  level: "go" | "marginal";
};

export type ConditionsPayload = {
  fetchedAt: string;
  expiresAt: string;
  place: { name: string; lat: number; lon: number };
  oceanPoint: { lat: number; lon: number } | null;
  tideStation: { name: string; code: string; lat: number; lon: number } | null;
  now: HourPoint | null;
  pressureChange3h: number | null;
  hourly: HourPoint[];
  sun: SunInfo | null;
  moon: MoonInfo | null;
  tide: { extremes: TideExtreme[]; curve: TidePoint[] } | null;
  tideNotice: string | null;
  verdict: Verdict;
  warnings: string[];
};

export function speciesLabel(id: string): string {
  const found = SPECIES.find((species) => species.id === id);
  return found ? found.label : "Ukjent";
}

export function gearLabel(type: GearType): string {
  switch (type) {
    case "garn":
      return "Garn";
    case "line":
      return "Line";
    case "teine":
      return "Teine";
    case "juksa":
      return "Juksa";
    case "annet":
      return "Annet";
    default: {
      const unknown: never = type;
      return unknown;
    }
  }
}

export function gearLetter(type: GearType): string {
  switch (type) {
    case "garn":
      return "G";
    case "line":
      return "L";
    case "teine":
      return "T";
    case "juksa":
      return "J";
    case "annet":
      return "A";
    default: {
      const unknown: never = type;
      return unknown;
    }
  }
}

export function isSpeciesId(value: string): value is SpeciesId {
  return SPECIES.some((species) => species.id === value);
}

export function isGearType(value: string): value is GearType {
  return GEAR_TYPES.some((gear) => gear.id === value);
}
