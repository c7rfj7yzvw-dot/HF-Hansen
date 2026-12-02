"use client";

import { useState } from "react";
import { CatchDialog } from "@/components/catch-dialog";
import { PageIntro } from "@/components/fields";
import { Button } from "@/components/ui/button";
import { speciesLabel, type CatchEntry } from "@/lib/domain";
import { catchesToCsv } from "@/lib/csv";
import { formatKg, formatKr, formatLongDay, formatNumber, osloToday } from "@/lib/format";
import { catchValue, periodRange, summarize, type PeriodKind } from "@/lib/stats";
import { useLogbook } from "@/lib/use-logbook";
import { cn } from "@/lib/utils";

const PERIODS: PeriodKind[] = ["week", "month", "season"];

export function CatchBook() {
  const { catches, ready } = useLogbook();
  const [periodKind, setPeriodKind] = useState<PeriodKind>("week");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<CatchEntry | null>(null);
  const [session, setSession] = useState(0);
  const today = osloToday();
  const period = periodRange(periodKind, today);
  const stats = summarize(catches, period);
  const maxKg = stats.bySpecies[0]?.kg ?? 0;
  const sorted = [...catches].sort((a, b) => `${b.date}T${b.time}`.localeCompare(`${a.date}T${a.time}`));
  const groups = new Map<string, CatchEntry[]>();
  for (const entry of sorted) {
    const list = groups.get(entry.date) ?? [];
    list.push(entry);
    groups.set(entry.date, list);
  }
  const grouped = [...groups.entries()];

  const openNew = () => {
    setEditing(null);
    setSession((value) => value + 1);
    setOpen(true);
  };
  const openEdit = (entry: CatchEntry) => {
    setEditing(entry);
    setSession((value) => value + 1);
    setOpen(true);
  };
  const exportCsv = () => {
    const blob = new Blob([catchesToCsv(catches)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `maestro-fangst-${today}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-4 md:px-8 md:py-8">
      <PageIntro
        eyebrow="Fangstdagbok"
        title="Fangst"
        lede="Kilo, pris og verdi. Uke starter på mandag. Vinter er desember til februar."
        action={
          <div className="flex gap-2">
            <Button type="button" variant="outline" className="h-12" onClick={exportCsv} disabled={catches.length === 0}>
              Eksporter
            </Button>
            <Button type="button" size="touch" onClick={openNew}>
              Ny fangst
            </Button>
          </div>
        }
      />
      <div className="grid grid-cols-3 gap-2">
        {PERIODS.map((kind) => {
          const item = periodRange(kind, today);
          const summary = summarize(catches, item);
          const active = kind === periodKind;
          return (
            <button
              key={kind}
              type="button"
              aria-pressed={active}
              className={cn("panel min-h-28 p-3 text-left", active && "ring-2 ring-brass")}
              onClick={() => setPeriodKind(kind)}
            >
              <span className="text-sm font-semibold text-muted-foreground">{item.label}</span>
              <span className="num mt-2 block text-2xl font-semibold">{ready ? formatKg(summary.kg) : "–"}</span>
              <span className="text-sm">{ready ? formatKr(summary.value) : ""}</span>
            </button>
          );
        })}
      </div>
      <section className="panel mt-4 p-4">
        <h2 className="text-lg font-semibold">{period.label}</h2>
        {stats.bySpecies.length === 0 ? (
          <p className="mt-2 text-muted-foreground">Ingen fangst i perioden.</p>
        ) : (
          <ul className="mt-3 grid gap-3">
            {stats.bySpecies.map((row) => (
              <li key={row.id}>
                <div className="flex items-baseline justify-between gap-3 text-base">
                  <span className="font-semibold">{row.label}</span>
                  <span className="num">
                    {formatKg(row.kg)} · {formatKr(row.value)}
                  </span>
                </div>
                <div className="mt-2 h-3 overflow-hidden rounded-full bg-accent">
                  <div
                    className="h-full rounded-full bg-primary"
                    style={{ width: `${maxKg > 0 ? Math.max(8, (row.kg / maxKg) * 100) : 0}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="mt-6">
        <h2 className="mb-3 text-lg font-semibold">Hele loggen</h2>
        {grouped.length === 0 ? (
          <div className="panel p-5">
            <p className="text-lg">Ingen fangst logget ennå.</p>
            <p className="mt-2 text-muted-foreground">
              Når du kommer i land, legg inn art og kilo. Verdien regnes ut fra prisene dine.
            </p>
            <Button type="button" size="touch" className="mt-4" onClick={openNew}>
              Logg første fangst
            </Button>
          </div>
        ) : (
          <div className="grid gap-5">
            {grouped.map(([date, rows]) => {
              const kg = rows.reduce((sum, entry) => sum + entry.kg, 0);
              const value = rows.reduce((sum, entry) => sum + catchValue(entry.kg, entry.pricePerKg), 0);
              return (
                <section key={date}>
                  <div className="mb-2 flex items-baseline justify-between gap-3">
                    <h3 className="text-base font-semibold">{formatLongDay(date)}</h3>
                    <p className="num text-sm text-muted-foreground">
                      {formatKg(kg)} · {formatKr(value)}
                    </p>
                  </div>
                  <ul className="grid gap-2">
                    {rows.map((entry) => (
                      <li key={entry.id}>
                        <button
                          type="button"
                          className="panel flex w-full items-center justify-between gap-3 p-4 text-left"
                          onClick={() => openEdit(entry)}
                        >
                          <span>
                            <span className="block text-lg font-semibold">
                              {speciesLabel(entry.species)}
                              {entry.example ? (
                                <span className="ml-2 text-sm font-medium text-brass">Eksempel</span>
                              ) : null}
                            </span>
                            <span className="text-sm text-muted-foreground">
                              {entry.time || "uten klokkeslett"} · {entry.place} · {formatNumber(entry.pricePerKg, 0)} kr/kg
                              {entry.note ? ` · ${entry.note}` : ""}
                            </span>
                          </span>
                          <span className="num text-right">
                            <span className="block text-xl font-semibold">{formatKg(entry.kg)}</span>
                            <span className="text-sm">{formatKr(catchValue(entry.kg, entry.pricePerKg))}</span>
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })}
          </div>
        )}
      </section>
      <CatchDialog key={`${session}-${editing?.id ?? "ny"}`} open={open} onOpenChange={setOpen} initial={editing} />
    </div>
  );
}
