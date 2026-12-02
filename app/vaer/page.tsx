import type { Metadata } from "next";
import { WeatherView } from "@/components/weather-view";

export const metadata: Metadata = { title: "Vær og sjø" };

export default function Page() {
  return <WeatherView />;
}
