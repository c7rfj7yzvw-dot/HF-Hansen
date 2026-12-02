import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-lg px-4 py-16">
      <h1 className="font-display text-4xl italic text-brass">Siden finnes ikke</h1>
      <p className="mt-3 text-lg">Den adressen er ikke en del av loggboka.</p>
      <Link href="/" className="mt-6 inline-flex h-12 items-center font-semibold text-brass underline">
        Tilbake til i dag
      </Link>
    </div>
  );
}
