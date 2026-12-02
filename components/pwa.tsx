"use client";

import { useEffect } from "react";
import { withBase } from "@/lib/base-path";

export function PwaRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator)) return;
    const script = withBase("/sw.js");
    navigator.serviceWorker.register(script, { scope: withBase("/") }).catch(() => {
      /* Installasjon er valgfri. Appen virker i nettleseren uten. */
    });
  }, []);
  return null;
}
