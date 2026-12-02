"use client";

import dynamic from "next/dynamic";

const GearMap = dynamic(() => import("@/components/gear-map"), {
  ssr: false,
  loading: () => (
    <div className="absolute inset-x-0 top-0 bottom-[var(--nav-h)] grid place-items-center md:bottom-0">
      <p className="text-lg">Laster kart…</p>
    </div>
  ),
});

export function KartView() {
  return <GearMap />;
}
