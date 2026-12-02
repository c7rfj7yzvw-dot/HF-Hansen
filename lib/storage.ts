import {
  DEFAULT_PRICES,
  CHECKLIST,
  DEFAULT_SETTINGS,
  GROUND,
  SPECIES,
  STORAGE,
  type ChecklistId,
  type CatchEntry,
  type ChecklistState,
  type Gear,
  type Settings,
  type SpeciesId,
  type ThemeName,
  isGearType,
  isSpeciesId,
} from "@/lib/domain";
import { osloToday, shiftDate } from "@/lib/format";

export type StoredBook = {
  settings: Settings;
  gear: Gear[];
  catches: CatchEntry[];
  checklist: ChecklistState;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function text(value: unknown, fallback: string): string {
  return typeof value === "string" ? value : fallback;
}

function themeOf(value: unknown): ThemeName {
  return value === "day" ? "day" : "night";
}

function knotsOf(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 1 || value > 30) return 8;
  return Math.round(value * 10) / 10;
}

export function normalizeSettings(raw: unknown): Settings {
  const base: Settings = {
    ...DEFAULT_SETTINGS,
    prices: { ...DEFAULT_PRICES },
  };
  if (!isRecord(raw)) return base;
  const prices = { ...base.prices };
  if (isRecord(raw.prices)) {
    for (const species of SPECIES) {
      const value = raw.prices[species.id];
      if (typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 10000) {
        prices[species.id] = value;
      }
    }
  }
  return {
    version: 1,
    theme: themeOf(raw.theme),
    skipper: text(raw.skipper, base.skipper).slice(0, 80),
    boatName: text(raw.boatName, base.boatName).slice(0, 40),
    reg: text(raw.reg, base.reg).slice(0, 20),
    callSign: text(raw.callSign, base.callSign).slice(0, 20),
    homePort: text(raw.homePort, base.homePort).slice(0, 40),
    boatSpeedKnots: knotsOf(raw.boatSpeedKnots),
    prices,
  };
}

function normalizeGear(raw: unknown): Gear | null {
  if (!isRecord(raw) || typeof raw.id !== "string" || typeof raw.name !== "string") return null;
  if (typeof raw.type !== "string" || !isGearType(raw.type)) return null;
  if (typeof raw.lat !== "number" || typeof raw.lon !== "number") return null;
  if (!Number.isFinite(raw.lat) || !Number.isFinite(raw.lon)) return null;
  if (typeof raw.setAt !== "string") return null;
  return {
    id: raw.id,
    name: raw.name.slice(0, 80),
    type: raw.type,
    lat: raw.lat,
    lon: raw.lon,
    setAt: raw.setAt,
    hauledAt: typeof raw.hauledAt === "string" ? raw.hauledAt : null,
    note: text(raw.note, "").slice(0, 500),
    active: raw.active !== false,
    example: raw.example === true,
  };
}

function normalizeCatch(raw: unknown): CatchEntry | null {
  if (!isRecord(raw) || typeof raw.id !== "string") return null;
  if (typeof raw.date !== "string" || typeof raw.species !== "string" || !isSpeciesId(raw.species)) return null;
  if (typeof raw.kg !== "number" || typeof raw.pricePerKg !== "number") return null;
  if (!(raw.kg > 0) || raw.pricePerKg < 0) return null;
  if (typeof raw.lat !== "number" || typeof raw.lon !== "number") return null;
  return {
    id: raw.id,
    date: raw.date,
    time: text(raw.time, ""),
    species: raw.species,
    kg: raw.kg,
    pricePerKg: raw.pricePerKg,
    lat: raw.lat,
    lon: raw.lon,
    gearId: typeof raw.gearId === "string" ? raw.gearId : null,
    place: text(raw.place, "").slice(0, 80),
    note: text(raw.note, "").slice(0, 500),
    example: raw.example === true,
    createdAt: text(raw.createdAt, new Date().toISOString()),
  };
}

function readJson(key: string): unknown {
  const raw = localStorage.getItem(key);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
}

export function seedBook(now = new Date()): StoredBook {
  const today = osloToday(now);
  const gear: Gear = {
    id: "seed-revsneset",
    name: "Garn ved Revsneset fyr",
    type: "garn",
    lat: GROUND.lat,
    lon: GROUND.lon,
    setAt: new Date(now.getTime() - 40 * 3_600_000).toISOString(),
    hauledAt: null,
    note: "Eksempelposisjon. Endre, røkt eller slett når du bruker loggen på ekte.",
    active: true,
    example: true,
  };
  const row = (
    daysAgo: number,
    time: string,
    species: SpeciesId,
    kg: number,
    note: string,
  ): CatchEntry => ({
    id: `seed-${daysAgo}-${species}-${time}`,
    date: shiftDate(today, -daysAgo),
    time,
    species,
    kg,
    pricePerKg: DEFAULT_PRICES[species],
    lat: GROUND.lat,
    lon: GROUND.lon,
    gearId: gear.id,
    place: "Revsneset",
    note,
    example: true,
    createdAt: now.toISOString(),
  });
  return {
    settings: { ...DEFAULT_SETTINGS, prices: { ...DEFAULT_PRICES } },
    gear: [gear],
    catches: [
      row(1, "07:40", "torsk", 150, "Fin torsk på garn"),
      row(1, "07:50", "sei", 70, ""),
      row(2, "08:10", "torsk", 120, ""),
      row(4, "09:00", "sei", 95, ""),
      row(6, "08:20", "hyse", 40, ""),
    ],
    checklist: {},
  };
}

export function emptyBook(): StoredBook {
  return {
    settings: { ...DEFAULT_SETTINGS, prices: { ...DEFAULT_PRICES } },
    gear: [],
    catches: [],
    checklist: {},
  };
}

function persist(book: StoredBook): void {
  localStorage.setItem(STORAGE.init, "1");
  localStorage.setItem(STORAGE.settings, JSON.stringify(book.settings));
  localStorage.setItem(STORAGE.gear, JSON.stringify(book.gear));
  localStorage.setItem(STORAGE.catches, JSON.stringify(book.catches));
  localStorage.setItem(STORAGE.checklist, JSON.stringify(book.checklist));
}

export function loadBook(): StoredBook {
  if (typeof window === "undefined") return emptyBook();
  if (localStorage.getItem(STORAGE.init) !== "1") {
    const seeded = seedBook();
    persist(seeded);
    return seeded;
  }
  const settings = normalizeSettings(readJson(STORAGE.settings));
  const gearRaw = readJson(STORAGE.gear);
  const catchRaw = readJson(STORAGE.catches);
  const checkRaw = readJson(STORAGE.checklist);
  const gear = Array.isArray(gearRaw) ? gearRaw.map(normalizeGear).filter((item): item is Gear => item != null) : [];
  const catches = Array.isArray(catchRaw)
    ? catchRaw.map(normalizeCatch).filter((item): item is CatchEntry => item != null)
    : [];
  const allowed = new Set<string>(CHECKLIST.map((item) => item.id));
  const checklist: ChecklistState = {};
  if (isRecord(checkRaw)) {
    for (const [date, value] of Object.entries(checkRaw)) {
      if (!isRecord(value)) continue;
      const day: Partial<Record<ChecklistId, boolean>> = {};
      for (const [id, checked] of Object.entries(value)) {
        if (checked === true && allowed.has(id)) day[id as ChecklistId] = true;
      }
      checklist[date] = day;
    }
  }
  return { settings, gear, catches, checklist };
}

export function saveBook(book: StoredBook): void {
  persist(book);
}
