import type { Metadata } from "next";
import { CatchBook } from "@/components/catch-book";

export const metadata: Metadata = { title: "Fangst" };

export default function Page() {
  return <CatchBook />;
}
