"use client";

import dynamic from "next/dynamic";

const GearMap = dynamic(() => import("@/components/gear-map"), {
  ssr: false,
  loading: () => (
    <div className="grid h-[calc(100dvh-var(--header-h)-var(--nav-h))] place-items-center md:h-dvh">
      <p className="text-lg">Laster kart…</p>
    </div>
  ),
});

export function KartView() {
  return <GearMap />;
}
