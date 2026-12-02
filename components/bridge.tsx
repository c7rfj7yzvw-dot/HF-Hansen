"use client";

import Link from "next/link";
import { useState } from "react";
import { CatchDialog } from "@/components/catch-dialog";
import { PageIntro } from "@/components/fields";
import {
  ConditionsSkeleton,
  DaylightCard,
  ForecastList,
  InstrumentGrid,
  MarineNotes,
  SourceLine,
  StatusBanner,
  TideCard,
  VerdictPlate,
} from "@/components/sea-cards";
import { Button } from "@/components/ui/button";
import { CHECKLIST, HARBOR, speciesLabel } from "@/lib/domain";
import { distanceNm, formatKg, formatKr, formatNumber, osloToday, soakStatus } from "@/lib/format";
import { catchValue } from "@/lib/stats";
import { useConditions } from "@/lib/use-conditions";
import { useLogbook } from "@/lib/use-logbook";
import { cn } from "@/lib/utils";

export function Bridge() {
  const conditions = useConditions();
  const logbook = useLogbook();
  const [open, setOpen] = useState(false);
  const [session, setSession] = useState(0);
  const today = osloToday();
  const todays = logbook.catches.filter((entry) => entry.date === today);
  const todayKg = todays.reduce((sum, entry) => sum + entry.kg, 0);
  const todayValue = todays.reduce((sum, entry) => sum + catchValue(entry.kg, entry.pricePerKg), 0);
  const activeGear = logbook.gear.filter((item) => item.active);
  const checks = logbook.checklist[today] ?? {};
  const done = CHECKLIST.every((item) => checks[item.id]);
  const stay = conditions.data?.verdict.level === "stay";

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-4 md:px-8 md:py-8">
      <PageIntro
        eyebrow={logbook.settings.homePort}
        title="I dag"
        lede="Vurdering for feltet ved Revsneset, tidevann i Hammerfest og det som står i sjøen."
      />
      <ExampleNote />
      <StatusBanner />
      {conditions.loading && !conditions.data ? (
        <ConditionsSkeleton />
      ) : (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1.45fr)_minmax(300px,0.9fr)]">
          <div className="grid content-start gap-4">
            <VerdictPlate />
            <InstrumentGrid />
            <MarineNotes />
            <section>
              <div className="mb-2 flex items-baseline justify-between">
                <h2 className="text-lg font-semibold">Neste timer</h2>
                <Link href="/vaer" className="text-base font-semibold text-brass">
                  Hele varslet
                </Link>
              </div>
              <ForecastList limit={8} />
            </section>
          </div>
          <div className="grid content-start gap-4">
            <TideCard />
            <DaylightCard />
            <section className="panel p-4">
              <div className="flex items-baseline justify-between gap-3">
                <h2 className="text-lg font-semibold">Redskap i sjøen</h2>
                <Link href="/kart" className="font-semibold text-brass">
                  Kart
                </Link>
              </div>
              {logbook.ready && activeGear.length === 0 ? (
                <p className="mt-3 text-base text-muted-foreground">Ingen redskap merket i sjøen.</p>
              ) : null}
              <ul className="mt-3 grid gap-3">
                {activeGear.map((gear) => {
                  const soak = soakStatus(gear);
                  return (
                    <li key={gear.id} className="rounded-xl border border-border p-3">
                      <p className="text-base font-semibold">{gear.name}</p>
                      <p
                        className={cn(
                          "mt-1 text-base",
                          soak.level === "long" && "text-stay",
                          soak.level === "check" && "text-marginal",
                        )}
                      >
                        {soak.label}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {formatKgDistance(gear.lat, gear.lon)}
                      </p>
                    </li>
                  );
                })}
              </ul>
            </section>
            <section className="panel p-4">
              <h2 className="text-lg font-semibold">Fangst i dag</h2>
              <p className="num mt-2 text-3xl font-semibold">
                {formatKg(todayKg)}
                <span className="ml-3 text-xl">{formatKr(todayValue)}</span>
              </p>
              {todays.length === 0 ? (
                <p className="mt-2 text-base text-muted-foreground">Ingenting logget i dag.</p>
              ) : (
                <ul className="mt-3 grid gap-1 text-base">
                  {todays.map((entry) => (
                    <li key={entry.id}>
                      {speciesLabel(entry.species)} {formatKg(entry.kg)}
                    </li>
                  ))}
                </ul>
              )}
              <Button
                type="button"
                size="touch"
                className="mt-4 w-full"
                onClick={() => {
                  setSession((value) => value + 1);
                  setOpen(true);
                }}
              >
                Logg fangst
              </Button>
            </section>
            <section className="panel p-4">
              <h2 className="text-lg font-semibold">Før du går fra kai</h2>
              <ul className="mt-3 grid gap-2">
                {CHECKLIST.map((item) => {
                  const on = Boolean(checks[item.id]);
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        aria-pressed={on}
                        className="flex min-h-14 w-full items-center gap-3 rounded-xl border border-border px-3 text-left text-base"
                        onClick={() => logbook.toggleCheck(item.id)}
                      >
                        <span
                          className={cn(
                            "grid size-7 place-items-center rounded-md border-2 border-brass font-semibold",
                            on && "bg-primary text-primary-foreground",
                          )}
                          aria-hidden
                        >
                          {on ? "✓" : ""}
                        </span>
                        {item.label}
                      </button>
                    </li>
                  );
                })}
              </ul>
              {done ? (
                <p className="mt-3 text-base font-semibold">
                  {stay ? "Alt er sjekket, men været sier bli i havn." : "Klar til å gå fra kai."}
                </p>
              ) : null}
            </section>
          </div>
        </div>
      )}
      <SourceLine />
      <CatchDialog key={session} open={open} onOpenChange={setOpen} initial={null} />
    </div>
  );
}

function formatKgDistance(lat: number, lon: number): string {
  const miles = distanceNm(HARBOR, { lat, lon });
  return `${formatNumber(miles, 0)} nm fra ${HARBOR.name}`;
}

function ExampleNote() {
  const { ready, hasExamples, removeExamples } = useLogbook();
  if (!ready || !hasExamples) return null;
  return (
    <div className="panel mb-4 flex flex-col gap-3 border-brass p-4 sm:flex-row sm:items-center sm:justify-between">
      <p>
        Eksempeldata ligger inne: ett garn ved Revsneset og noen fangster. De teller i statistikken til du fjerner dem.
      </p>
      <Button type="button" variant="outline" className="h-12 shrink-0" onClick={removeExamples}>
        Fjern eksempeldata
      </Button>
    </div>
  );
}
