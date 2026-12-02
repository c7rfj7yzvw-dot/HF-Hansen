import { SPECIES, type CatchEntry, type SpeciesId } from "@/lib/domain";
import { monthLabel, shiftDate } from "@/lib/format";

export type PeriodKind = "week" | "month" | "season";

export type Period = {
  kind: PeriodKind;
  label: string;
  start: string;
  end: string;
};

export type SpeciesTotal = {
  id: SpeciesId;
  label: string;
  kg: number;
  value: number;
};

export function catchValue(kg: number, pricePerKg: number): number {
  return Math.round(kg * pricePerKg * 100) / 100;
}

export function isoWeek(date: string): number {
  const [year, month, day] = date.split("-").map(Number);
  const stamp = new Date(Date.UTC(year, month - 1, day));
  const weekday = stamp.getUTCDay() || 7;
  stamp.setUTCDate(stamp.getUTCDate() + 4 - weekday);
  const yearStart = new Date(Date.UTC(stamp.getUTCFullYear(), 0, 1));
  return Math.ceil(((stamp.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7);
}

function leap(year: number): boolean {
  return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
}

export function periodRange(kind: PeriodKind, today: string): Period {
  const [year, month] = today.split("-").map(Number);
  if (kind === "week") {
    const [y, m, d] = today.split("-").map(Number);
    const stamp = new Date(Date.UTC(y, m - 1, d));
    const weekday = stamp.getUTCDay() || 7;
    const start = shiftDate(today, -(weekday - 1));
    const end = shiftDate(start, 6);
    return { kind, label: `Uke ${isoWeek(today)}`, start, end };
  }
  if (kind === "month") {
    const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const mm = String(month).padStart(2, "0");
    return {
      kind,
      label: monthLabel(`${year}-${mm}-01`),
      start: `${year}-${mm}-01`,
      end: `${year}-${mm}-${String(last).padStart(2, "0")}`,
    };
  }
  if (month === 12) {
    return {
      kind,
      label: `Vinter ${year}/${year + 1}`,
      start: `${year}-12-01`,
      end: `${year + 1}-02-${leap(year + 1) ? 29 : 28}`,
    };
  }
  if (month <= 2) {
    return {
      kind,
      label: `Vinter ${year - 1}/${year}`,
      start: `${year - 1}-12-01`,
      end: `${year}-02-${leap(year) ? 29 : 28}`,
    };
  }
  if (month <= 5) {
    return { kind, label: `Vår ${year}`, start: `${year}-03-01`, end: `${year}-05-31` };
  }
  if (month <= 8) {
    return { kind, label: `Sommer ${year}`, start: `${year}-06-01`, end: `${year}-08-31` };
  }
  return { kind, label: `Høst ${year}`, start: `${year}-09-01`, end: `${year}-11-30` };
}

export function inPeriod(date: string, period: Period): boolean {
  return date >= period.start && date <= period.end;
}

export function summarize(catches: CatchEntry[], period: Period): {
  kg: number;
  value: number;
  bySpecies: SpeciesTotal[];
} {
  const chosen = catches.filter((entry) => inPeriod(entry.date, period));
  const kg = chosen.reduce((sum, entry) => sum + entry.kg, 0);
  const value = chosen.reduce((sum, entry) => sum + catchValue(entry.kg, entry.pricePerKg), 0);
  const bySpecies = SPECIES.map((species) => {
    const rows = chosen.filter((entry) => entry.species === species.id);
    return {
      id: species.id,
      label: species.label,
      kg: rows.reduce((sum, entry) => sum + entry.kg, 0),
      value: rows.reduce((sum, entry) => sum + catchValue(entry.kg, entry.pricePerKg), 0),
    };
  }).filter((row) => row.kg > 0);
  bySpecies.sort((a, b) => b.kg - a.kg);
  return { kg, value, bySpecies };
}
