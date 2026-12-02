import type { Metadata } from "next";
import { Bridge } from "@/components/bridge";

export const metadata: Metadata = { title: "I dag" };

export default function Page() {
  return <Bridge />;
}
