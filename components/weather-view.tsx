"use client";

import { PageIntro } from "@/components/fields";
import {
  ConditionsSkeleton,
  DaylightCard,
  ForecastList,
  InstrumentGrid,
  MarineNotes,
  SourceLine,
  StatusBanner,
  Thresholds,
  TideCard,
  VerdictPlate,
} from "@/components/sea-cards";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useConditions } from "@/lib/use-conditions";

export function WeatherView() {
  const { loading, data } = useConditions();
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-4 md:px-8 md:py-8">
      <PageIntro
        eyebrow="Revsneset"
        title="Vær og sjø"
        lede="Vind, kast og bølger på feltet. Tidevannet er fra måleren i Hammerfest."
      />
      <StatusBanner />
      {loading && !data ? (
        <ConditionsSkeleton />
      ) : (
        <div className="grid gap-4">
          <VerdictPlate compact />
          <InstrumentGrid />
          <MarineNotes />
          <Tabs defaultValue="timer">
            <TabsList className="grid h-12 w-full grid-cols-3">
              <TabsTrigger value="timer" className="h-11 text-base">
                Timer
              </TabsTrigger>
              <TabsTrigger value="tide" className="h-11 text-base">
                Tidevann
              </TabsTrigger>
              <TabsTrigger value="lys" className="h-11 text-base">
                Lys
              </TabsTrigger>
            </TabsList>
            <TabsContent value="timer" className="pt-4">
              <ForecastList />
            </TabsContent>
            <TabsContent value="tide" className="pt-4">
              <TideCard large />
            </TabsContent>
            <TabsContent value="lys" className="pt-4">
              <DaylightCard />
            </TabsContent>
          </Tabs>
          <Thresholds />
          <SourceLine />
        </div>
      )}
    </div>
  );
}
