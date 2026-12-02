import type { CatchEntry } from "@/lib/domain";
import { speciesLabel } from "@/lib/domain";
import { catchValue } from "@/lib/stats";

function cell(value: string): string {
  if (/[;"\n\r]/.test(value)) return `"${value.replaceAll('"', '""')}"`;
  return value;
}

function decimal(value: number): string {
  return value.toFixed(2).replace(".", ",");
}

export function catchesToCsv(catches: CatchEntry[]): string {
  const header = [
    "Dato",
    "Klokkeslett",
    "Art",
    "Kg",
    "Pris per kg",
    "Verdi",
    "Sted",
    "Breddegrad",
    "Lengdegrad",
    "Notat",
    "Eksempel",
  ];
  const rows = [...catches]
    .sort((a, b) => `${a.date}T${a.time}`.localeCompare(`${b.date}T${b.time}`))
    .map((entry) => [
      entry.date,
      entry.time,
      speciesLabel(entry.species),
      decimal(entry.kg),
      decimal(entry.pricePerKg),
      decimal(catchValue(entry.kg, entry.pricePerKg)),
      entry.place,
      entry.lat.toFixed(5).replace(".", ","),
      entry.lon.toFixed(5).replace(".", ","),
      entry.note,
      entry.example ? "ja" : "nei",
    ]);
  return `\uFEFF${[header, ...rows].map((cols) => cols.map(cell).join(";")).join("\r\n")}`;
}
