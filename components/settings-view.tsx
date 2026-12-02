"use client";

import { useEffect, useRef, useState } from "react";
import { BigInput, Field, PageIntro } from "@/components/fields";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { SPECIES, type SpeciesId } from "@/lib/domain";
import { formatNumber, parseDecimal } from "@/lib/format";
import { limitLines } from "@/lib/verdict";
import { useLogbook } from "@/lib/use-logbook";
import { cn } from "@/lib/utils";

function PriceRow({ id, label, value }: { id: SpeciesId; label: string; value: number }) {
  const { setPrice } = useLogbook();
  const [text, setText] = useState(() => formatNumber(value, Number.isInteger(value) ? 0 : 2));
  return (
    <label className="grid grid-cols-[1fr_8rem] items-center gap-3 text-base">
      <span>{label}</span>
      <BigInput
        inputMode="decimal"
        aria-label={`Pris for ${label}`}
        value={text}
        onChange={(event) => setText(event.target.value)}
        onBlur={() => {
          const parsed = parseDecimal(text);
          if (parsed == null || parsed < 0 || parsed > 10000) {
            setText(formatNumber(value, Number.isInteger(value) ? 0 : 2));
            return;
          }
          setPrice(id, parsed);
          setText(formatNumber(parsed, Number.isInteger(parsed) ? 0 : 2));
        }}
      />
    </label>
  );
}

export function SettingsView() {
  const { settings, ready, saveSettings, setTheme, hasExamples, removeExamples, resetAll } = useLogbook();
  const [armed, setArmed] = useState(false);
  const [skipper, setSkipper] = useState(settings.skipper);
  const [boatName, setBoatName] = useState(settings.boatName);
  const [reg, setReg] = useState(settings.reg);
  const [callSign, setCallSign] = useState(settings.callSign);
  const [homePort, setHomePort] = useState(settings.homePort);
  const [speed, setSpeed] = useState(String(settings.boatSpeedKnots));
  const hydrated = useRef(false);

  useEffect(() => {
    if (!ready || hydrated.current) return;
    hydrated.current = true;
    setSkipper(settings.skipper);
    setBoatName(settings.boatName);
    setReg(settings.reg);
    setCallSign(settings.callSign);
    setHomePort(settings.homePort);
    setSpeed(String(settings.boatSpeedKnots));
  }, [ready, settings]);

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-4 md:px-8 md:py-8">
      <PageIntro
        eyebrow="Loggboka"
        title="Innstillinger"
        lede="Alt lagres i denne nettleseren. Ingen konto, ingen synk mellom telefon og PC."
      />
      <section className="panel p-4">
        <h2 className="text-lg font-semibold">Lys</h2>
        <p className="mt-1 text-sm text-muted-foreground">Natt er laget for mørketid og styrehus. Dag er for lyst vær og kontoret.</p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            aria-pressed={settings.theme === "night"}
            className={cn(
              "min-h-14 rounded-xl border text-base font-semibold",
              settings.theme === "night" ? "border-brass bg-primary text-primary-foreground" : "border-border",
            )}
            onClick={() => setTheme("night")}
          >
            Natt
          </button>
          <button
            type="button"
            aria-pressed={settings.theme === "day"}
            className={cn(
              "min-h-14 rounded-xl border text-base font-semibold",
              settings.theme === "day" ? "border-brass bg-primary text-primary-foreground" : "border-border",
            )}
            onClick={() => setTheme("day")}
          >
            Dag
          </button>
        </div>
      </section>
      <section className="panel mt-4 grid gap-4 p-4">
        <h2 className="text-lg font-semibold">Båt</h2>
        <Field label="Skipper" htmlFor="skipper">
          <BigInput
            id="skipper"
            value={ready ? skipper : ""}
            onChange={(event) => setSkipper(event.target.value)}
            onBlur={() => saveSettings({ skipper: skipper.trim() || settings.skipper })}
          />
        </Field>
        <Field label="Båtnavn" htmlFor="baat">
          <BigInput
            id="baat"
            value={ready ? boatName : ""}
            onChange={(event) => setBoatName(event.target.value)}
            onBlur={() => saveSettings({ boatName: boatName.trim() || settings.boatName })}
          />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Kjenningssignal" htmlFor="reg">
            <BigInput
              id="reg"
              value={ready ? reg : ""}
              onChange={(event) => setReg(event.target.value)}
              onBlur={() => saveSettings({ reg: reg.trim() || settings.reg })}
            />
          </Field>
          <Field label="Kallesignal" htmlFor="kall">
            <BigInput
              id="kall"
              value={ready ? callSign : ""}
              onChange={(event) => setCallSign(event.target.value)}
              onBlur={() => saveSettings({ callSign: callSign.trim() || settings.callSign })}
            />
          </Field>
        </div>
        <Field label="Hjemmehavn" htmlFor="havn">
          <BigInput
            id="havn"
            value={ready ? homePort : ""}
            onChange={(event) => setHomePort(event.target.value)}
            onBlur={() => saveSettings({ homePort: homePort.trim() || settings.homePort })}
          />
        </Field>
        <Field label="Fart, knop" htmlFor="fart">
          <BigInput
            id="fart"
            inputMode="decimal"
            aria-label="Fart i knop"
            value={ready ? speed : ""}
            onChange={(event) => setSpeed(event.target.value)}
            onBlur={() => {
              const parsed = parseDecimal(speed);
              if (parsed == null || parsed < 1 || parsed > 30) {
                setSpeed(String(settings.boatSpeedKnots));
                return;
              }
              const knots = Math.round(parsed * 10) / 10;
              saveSettings({ boatSpeedKnots: knots });
              setSpeed(String(knots));
            }}
          />
        </Field>
        <p className="-mt-2 text-sm text-muted-foreground">
          Brukes til tiden fra deg og ut til redskapet. 8 knop passer en liten båt.
        </p>
      </section>
      <section className="panel mt-4 grid gap-3 p-4">
        <h2 className="text-lg font-semibold">Pris per kg</h2>
        <p className="text-sm text-muted-foreground">
          Torsk 55 kr og sei 30 kr er prisene du oppga. De andre er anslag du bør rette.
        </p>
        {ready
          ? SPECIES.map((species) => (
              <PriceRow key={species.id} id={species.id} label={species.label} value={settings.prices[species.id]} />
            ))
          : null}
      </section>
      <section className="panel mt-4 p-4">
        <h2 className="text-lg font-semibold">På hjemskjermen</h2>
        <p className="mt-2 text-base">
          På iPhone: del-knappen, deretter Legg til på Hjem-skjerm. På PC: installer-ikonet i adressefeltet når siden kjører
          over HTTPS.
        </p>
        <p className="mt-2 text-sm text-muted-foreground">
          Siste værvarsel lagres lokalt. Uten nett vises det, sammen med fangsten og redskapen.
        </p>
      </section>
      <section className="panel mt-4 p-4">
        <h2 className="text-lg font-semibold">Kilder</h2>
        <ul className="mt-2 grid gap-2 text-base">
          <li>
            Vær, sjø, sol og måne hentes i nettleseren fra Meteorologisk institutt. Siden identifiserer seg med
            Origin, fordi nettleseren ikke lar oss sette User-Agent. Samme varsel brukes i minst 30 minutter.
          </li>
          <li>Tidevann: Kartverket, CC BY 4.0. Høyder over sjøkartnull.</li>
          <li>Sjøkart: Kartverket. Nattkartet er samme kart, dempet så det ikke blender.</li>
        </ul>
        <Separator className="my-4" />
        <ul className="grid gap-2 text-base">
          {limitLines().map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </section>
      <section className="panel mt-4 p-4">
        <h2 className="text-lg font-semibold">Nød</h2>
        <p className="mt-2 text-lg font-semibold">VHF kanal 16 · telefon 120</p>
        <p className="text-sm text-muted-foreground">{settings.boatName} · {settings.reg} · {settings.callSign}</p>
      </section>
      <section className="panel mt-4 grid gap-3 p-4">
        <h2 className="text-lg font-semibold">Data</h2>
        {hasExamples ? (
          <Button type="button" variant="outline" className="h-12" onClick={removeExamples}>
            Fjern eksempeldata
          </Button>
        ) : null}
        <Button
          type="button"
          variant="destructive"
          className="h-12"
          onClick={() => {
            if (!armed) {
              setArmed(true);
              return;
            }
            resetAll();
            setArmed(false);
            setSkipper("Hans-Fredrik Hansen");
            setBoatName("MAESTRO");
            setReg("F-41-H");
            setCallSign("LN6894");
            setHomePort("Hammerfest");
            setSpeed("8");
          }}
        >
          {armed ? "Ja, slett alt på denne enheten" : "Nullstill lokal data"}
        </Button>
        {armed ? <p className="text-sm">Fangst, redskap, priser og båtnavn settes tilbake. Dette kan ikke angres.</p> : null}
      </section>
    </div>
  );
}
