"use client";

import { useState } from "react";
import { BigInput, BigSelect, BigTextarea, Field, dialogClass } from "@/components/fields";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { GROUND, SPECIES, speciesLabel, type CatchEntry, type SpeciesId } from "@/lib/domain";
import { formatKr, formatNumber, osloNowInput, osloToday, parseDecimal } from "@/lib/format";
import { catchValue } from "@/lib/stats";
import { useLogbook } from "@/lib/use-logbook";
import { cn } from "@/lib/utils";

type FormState = {
  date: string;
  time: string;
  species: SpeciesId;
  kg: string;
  price: string;
  gearId: string;
  lat: string;
  lon: string;
  note: string;
  rememberPrice: boolean;
};

function freshForm(gearId: string, price: number, species: SpeciesId): FormState {
  const now = osloNowInput();
  const time = now.split("T")[1] ?? "";
  return {
    date: osloToday(),
    time,
    species,
    kg: "",
    price: formatNumber(price, Number.isInteger(price) ? 0 : 2),
    gearId,
    lat: String(GROUND.lat),
    lon: String(GROUND.lon),
    note: "",
    rememberPrice: true,
  };
}

function fromEntry(entry: CatchEntry): FormState {
  return {
    date: entry.date,
    time: entry.time,
    species: entry.species,
    kg: formatNumber(entry.kg, Number.isInteger(entry.kg) ? 0 : 1),
    price: formatNumber(entry.pricePerKg, Number.isInteger(entry.pricePerKg) ? 0 : 2),
    gearId: entry.gearId ?? "custom",
    lat: String(entry.lat),
    lon: String(entry.lon),
    note: entry.note,
    rememberPrice: false,
  };
}

export function CatchDialog({
  open,
  onOpenChange,
  initial,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initial: CatchEntry | null;
}) {
  const { gear, settings, saveCatch, removeCatch, setPrice } = useLogbook();
  const active = gear.filter((item) => item.active);
  const firstGearId = active[0]?.id ?? "custom";
  const torskPrice = settings.prices.torsk;
  const [form, setForm] = useState<FormState>(() =>
    initial ? fromEntry(initial) : freshForm(firstGearId, torskPrice, "torsk"),
  );
  const [error, setError] = useState<string | null>(null);
  const kg = parseDecimal(form.kg);
  const price = parseDecimal(form.price);
  const value = kg != null && price != null && kg > 0 && price >= 0 ? catchValue(kg, price) : null;
  const chosenGear = active.find((item) => item.id === form.gearId);

  const setSpecies = (species: SpeciesId) => {
    const nextPrice = settings.prices[species];
    setForm((current) => ({
      ...current,
      species,
      price: formatNumber(nextPrice, Number.isInteger(nextPrice) ? 0 : 2),
    }));
  };

  const save = () => {
    if (!form.date) {
      setError("Velg dato.");
      return;
    }
    if (kg == null || !(kg > 0) || kg > 20000) {
      setError("Skriv inn kilo, større enn null.");
      return;
    }
    if (price == null || !(price > 0) || price > 10000) {
      setError("Skriv inn pris per kg.");
      return;
    }
    const lat = chosenGear ? chosenGear.lat : parseDecimal(form.lat);
    const lon = chosenGear ? chosenGear.lon : parseDecimal(form.lon);
    if (lat == null || lon == null || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
      setError("Posisjonen er ikke gyldig.");
      return;
    }
    const entry: CatchEntry = {
      id: initial?.id ?? crypto.randomUUID(),
      date: form.date,
      time: form.time,
      species: form.species,
      kg,
      pricePerKg: price,
      lat,
      lon,
      gearId: chosenGear?.id ?? null,
      place: chosenGear?.name ?? "Egendefinert",
      note: form.note.trim(),
      example: false,
      createdAt: initial?.createdAt ?? new Date().toISOString(),
    };
    saveCatch(entry);
    if (form.rememberPrice) setPrice(form.species, price);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={dialogClass}>
        <DialogHeader>
          <DialogTitle className="font-display text-3xl italic">{initial ? "Endre fangst" : "Ny fangst"}</DialogTitle>
          <DialogDescription>Prisen låses på denne fangsten. Verdien regnes ut med en gang.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {SPECIES.map((species) => (
              <button
                key={species.id}
                type="button"
                aria-pressed={form.species === species.id}
                className={cn(
                  "min-h-12 rounded-xl border px-2 text-base font-semibold",
                  form.species === species.id
                    ? "border-brass bg-primary text-primary-foreground"
                    : "border-border bg-card",
                )}
                onClick={() => setSpecies(species.id)}
              >
                {species.label}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Dato" htmlFor="fangst-dato">
              <BigInput
                id="fangst-dato"
                type="date"
                value={form.date}
                onChange={(event) => setForm({ ...form, date: event.target.value })}
              />
            </Field>
            <Field label="Klokkeslett" htmlFor="fangst-tid">
              <BigInput
                id="fangst-tid"
                type="time"
                value={form.time}
                onChange={(event) => setForm({ ...form, time: event.target.value })}
              />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Kilo" htmlFor="fangst-kg">
              <BigInput
                id="fangst-kg"
                inputMode="decimal"
                value={form.kg}
                onChange={(event) => setForm({ ...form, kg: event.target.value })}
              />
            </Field>
            <Field label="Kr per kg" htmlFor="fangst-pris">
              <BigInput
                id="fangst-pris"
                inputMode="decimal"
                value={form.price}
                onChange={(event) => setForm({ ...form, price: event.target.value })}
              />
            </Field>
          </div>
          <p className="num text-3xl font-semibold" aria-live="polite">
            {value == null ? "–" : formatKr(value)}
          </p>
          <Field label="Husk prisen" htmlFor="fangst-husk" hint={`Standardpris for ${speciesLabel(form.species)} oppdateres hvis du huker av.`}>
            <label className="flex min-h-12 items-center gap-3 text-base" htmlFor="fangst-husk">
              <input
                id="fangst-husk"
                type="checkbox"
                className="size-6 accent-[var(--brass)]"
                checked={form.rememberPrice}
                onChange={(event) => setForm({ ...form, rememberPrice: event.target.checked })}
              />
              Bruk denne prisen neste gang
            </label>
          </Field>
          <Field label="Posisjon" htmlFor="fangst-sted">
            <BigSelect
              id="fangst-sted"
              value={form.gearId}
              onChange={(event) => setForm({ ...form, gearId: event.target.value })}
            >
              {active.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
              <option value="custom">Egendefinert posisjon</option>
            </BigSelect>
          </Field>
          {form.gearId === "custom" ? (
            <div className="grid grid-cols-2 gap-3">
              <Field label="Breddegrad" htmlFor="fangst-lat">
                <BigInput
                  id="fangst-lat"
                  inputMode="decimal"
                  value={form.lat}
                  onChange={(event) => setForm({ ...form, lat: event.target.value })}
                />
              </Field>
              <Field label="Lengdegrad" htmlFor="fangst-lon">
                <BigInput
                  id="fangst-lon"
                  inputMode="decimal"
                  value={form.lon}
                  onChange={(event) => setForm({ ...form, lon: event.target.value })}
                />
              </Field>
            </div>
          ) : null}
          <Field label="Notat" htmlFor="fangst-notat">
            <BigTextarea
              id="fangst-notat"
              value={form.note}
              maxLength={500}
              onChange={(event) => setForm({ ...form, note: event.target.value })}
            />
          </Field>
          {error ? <p className="text-base text-stay">{error}</p> : null}
          <div className="grid gap-2 sm:grid-cols-2">
            <Button type="button" variant="outline" className="h-12" onClick={() => onOpenChange(false)}>
              Avbryt
            </Button>
            <Button type="button" className="h-12" onClick={save}>
              Lagre fangst
            </Button>
          </div>
          {initial ? (
            <Button
              type="button"
              variant="destructive"
              className="h-12"
              onClick={() => {
                removeCatch(initial.id);
                onOpenChange(false);
              }}
            >
              Slett fangsten
            </Button>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}
