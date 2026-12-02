"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CloudSun, Compass, Fish, Map, SlidersHorizontal } from "lucide-react";
import type { ReactNode } from "react";
import { formatClock } from "@/lib/format";
import { useLogbook } from "@/lib/use-logbook";
import { useNow } from "@/lib/use-now";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/", label: "I dag", icon: Compass },
  { href: "/vaer", label: "Vær", icon: CloudSun },
  { href: "/kart", label: "Kart", icon: Map },
  { href: "/fangst", label: "Fangst", icon: Fish },
  { href: "/innstillinger", label: "Mer", icon: SlidersHorizontal },
] as const;

function isCurrent(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

function Clock() {
  const now = useNow(30_000);
  return (
    <p className="num text-right text-sm font-semibold leading-tight">
      {now ? formatClock(now) : "Norsk tid"}
    </p>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { settings } = useLogbook();
  const map = pathname === "/kart" || pathname.startsWith("/kart/");

  return (
    <div className="flex h-dvh bg-background">
      <a
        href="#innhold"
        className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:m-3 focus:rounded-xl focus:bg-primary focus:px-4 focus:py-3 focus:text-primary-foreground"
      >
        Hopp til innhold
      </a>
      <aside className="hidden h-dvh w-64 shrink-0 flex-col border-r border-border bg-background md:flex">
        <div className="border-b border-border px-5 py-6">
          <p className="font-display text-4xl italic leading-none text-brass">{settings.boatName}</p>
          <p className="mt-3 text-sm font-semibold tracking-wide">
            {settings.reg} · {settings.callSign}
          </p>
          <p className="text-sm text-muted-foreground">{settings.homePort}</p>
        </div>
        <nav className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto p-3" aria-label="Hovedmeny">
          {NAV.map((item) => {
            const current = isCurrent(pathname, item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={current ? "page" : undefined}
                className={cn(
                  "flex min-h-12 items-center gap-3 rounded-xl px-3 text-base font-semibold",
                  current ? "bg-accent text-brass" : "text-foreground hover:bg-accent",
                )}
              >
                <Icon aria-hidden className="size-5" />
                {item.label === "Mer" ? "Innstillinger" : item.label}
              </Link>
            );
          })}
        </nav>
        <p className="shrink-0 border-t border-border px-5 py-4 text-sm leading-relaxed">
          <span className="text-muted-foreground">Nød på sjøen</span>
          <br />
          <span className="font-semibold">VHF 16 · telefon 120</span>
        </p>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-border bg-background pt-[env(safe-area-inset-top)] md:hidden">
          <div className="flex h-16 items-center justify-between gap-3 px-4">
            <div className="min-w-0">
              <p className="truncate font-display text-2xl italic leading-none text-brass">{settings.boatName}</p>
              <p className="mt-1 truncate text-sm font-semibold">
                {settings.reg} · {settings.callSign}
              </p>
            </div>
            <Clock />
          </div>
        </header>
        <main
          id="innhold"
          className={cn(
            "min-h-0 flex-1",
            map ? "relative overflow-hidden overscroll-none" : "overflow-auto pb-[var(--nav-h)] md:pb-0",
          )}
        >
          {children}
        </main>
        <nav
          className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-background pb-[env(safe-area-inset-bottom)] md:hidden"
          aria-label="Hovedmeny"
        >
          <div className="grid h-16 grid-cols-5">
            {NAV.map((item) => {
              const current = isCurrent(pathname, item.href);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={current ? "page" : undefined}
                  className={cn(
                    "flex flex-col items-center justify-center gap-1 text-xs font-semibold",
                    current ? "text-brass" : "text-muted-foreground",
                  )}
                >
                  <Icon aria-hidden className="size-6" />
                  {item.label}
                </Link>
              );
            })}
          </div>
        </nav>
      </div>
    </div>
  );
}
