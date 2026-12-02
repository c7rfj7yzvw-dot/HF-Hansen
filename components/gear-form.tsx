"use client";

import { useState } from "react";
import { BigInput, BigTextarea, Field, dialogClass } from "@/components/fields";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { GEAR_TYPES, type Gear, type GearType } from "@/lib/domain";
import { formatLat, formatLon, gearHint, isoToOsloInput, osloNowInput, osloWallToIso } from "@/lib/format";
import { useLogbook } from "@/lib/use-logbook";
import { cn } from "@/lib/utils";

export function GearForm({
  open,
  onOpenChange,
  initial,
  position,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initial: Gear | null;
  position: { lat: number; lon: number } | null;
}) {
  const { saveGear, removeGear } = useLogbook();
  const [name, setName] = useState(initial?.name ?? "");
  const [type, setType] = useState<GearType>(initial?.type ?? "garn");
  const [setAt, setSetAt] = useState(initial ? isoToOsloInput(initial.setAt) : osloNowInput());
  const [note, setNote] = useState(initial?.note ?? "");
  const [error, setError] = useState<string | null>(null);
  const lat = initial?.lat ?? position?.lat ?? null;
  const lon = initial?.lon ?? position?.lon ?? null;

  const save = () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setError("Gi redskapet et navn.");
      return;
    }
    if (lat == null || lon == null) {
      setError("Mangler posisjon.");
      return;
    }
    if (!setAt) {
      setError("Sett når det ble satt ut.");
      return;
    }
    const gear: Gear = {
      id: initial?.id ?? crypto.randomUUID(),
      name: trimmed,
      type,
      lat,
      lon,
      setAt: osloWallToIso(setAt),
      hauledAt: initial?.hauledAt ?? null,
      note: note.trim(),
      active: initial?.active ?? true,
      example: false,
    };
    saveGear(gear);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={dialogClass}>
        <DialogHeader>
          <DialogTitle className="font-display text-3xl italic">
            {initial ? "Endre redskap" : "Nytt redskap"}
          </DialogTitle>
          <DialogDescription>
            {lat != null && lon != null ? `${formatLat(lat)} ${formatLon(lon)}` : "Velg et punkt i kartet."}
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {GEAR_TYPES.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={type === item.id}
                className={cn(
                  "min-h-12 rounded-xl border text-base font-semibold",
                  type === item.id ? "border-brass bg-primary text-primary-foreground" : "border-border bg-card",
                )}
                onClick={() => setType(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
          <p className="text-sm text-muted-foreground">{gearHint(type)}</p>
          <Field label="Navn" htmlFor="redskap-navn">
            <BigInput
              id="redskap-navn"
              value={name}
              maxLength={80}
              placeholder="Garn øst for fyret"
              onChange={(event) => setName(event.target.value)}
            />
          </Field>
          <Field label="Satt ut" htmlFor="redskap-tid">
            <BigInput id="redskap-tid" type="datetime-local" value={setAt} onChange={(event) => setSetAt(event.target.value)} />
          </Field>
          <Field label="Notat" htmlFor="redskap-notat">
            <BigTextarea
              id="redskap-notat"
              value={note}
              maxLength={500}
              onChange={(event) => setNote(event.target.value)}
            />
          </Field>
          {error ? <p className="text-stay">{error}</p> : null}
          <div className="grid gap-2 sm:grid-cols-2">
            <Button type="button" variant="outline" className="h-12" onClick={() => onOpenChange(false)}>
              Avbryt
            </Button>
            <Button type="button" className="h-12" onClick={save}>
              Lagre
            </Button>
          </div>
          {initial ? (
            <Button
              type="button"
              variant="destructive"
              className="h-12"
              onClick={() => {
                removeGear(initial.id);
                onOpenChange(false);
              }}
            >
              Slett redskapet
            </Button>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}
