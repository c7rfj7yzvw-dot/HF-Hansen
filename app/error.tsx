"use client";

import { Button } from "@/components/ui/button";

export default function ErrorPage({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <div className="mx-auto max-w-lg px-4 py-16">
      <h1 className="font-display text-4xl italic">Noe gikk galt</h1>
      <p className="mt-3 text-lg">{error.message || "Loggboka klarte ikke å vise siden."}</p>
      <Button type="button" className="mt-6 h-12" onClick={reset}>
        Prøv igjen
      </Button>
    </div>
  );
}
