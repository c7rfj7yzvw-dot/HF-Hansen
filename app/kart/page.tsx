import type { Metadata } from "next";
import { KartView } from "@/components/kart-view";

export const metadata: Metadata = { title: "Kart og redskap" };

export default function Page() {
  return <KartView />;
}
