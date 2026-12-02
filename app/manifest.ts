import type { MetadataRoute } from "next";
import { withBase } from "@/lib/base-path";

export const dynamic = "force-static";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Maestro — fangst og vær",
    short_name: "Maestro",
    description: "Loggbok for kystfiske med MAESTRO ut fra Hammerfest.",
    start_url: withBase("/"),
    scope: withBase("/"),
    display: "standalone",
    background_color: "#070B10",
    theme_color: "#070B10",
    lang: "nb",
    icons: [
      { src: withBase("/icon-192.png"), sizes: "192x192", type: "image/png", purpose: "any" },
      { src: withBase("/icon-512.png"), sizes: "512x512", type: "image/png", purpose: "any" },
      { src: withBase("/icon-512.png"), sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
