import type { ComponentProps, ReactNode } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export const dialogClass =
  "max-h-[min(92dvh,760px)] overflow-y-auto text-base sm:max-w-lg";

export function Field({
  label,
  htmlFor,
  hint,
  children,
}: {
  label: string;
  htmlFor: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className="grid gap-2">
      <Label htmlFor={htmlFor} className="text-base">
        {label}
      </Label>
      {children}
      {hint ? <p className="text-sm text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

export function BigInput({ className, ...props }: ComponentProps<typeof Input>) {
  return <Input className={cn("h-12 px-3 text-base md:text-base", className)} {...props} />;
}

export function BigSelect({ className, ...props }: ComponentProps<"select">) {
  return (
    <select
      className={cn(
        "h-12 w-full rounded-xl border border-input bg-card px-3 text-base text-foreground",
        className,
      )}
      {...props}
    />
  );
}

export function BigTextarea({ className, ...props }: ComponentProps<"textarea">) {
  return (
    <textarea
      className={cn(
        "min-h-24 w-full rounded-xl border border-input bg-card px-3 py-3 text-base text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50",
        className,
      )}
      {...props}
    />
  );
}

export function PageIntro({
  eyebrow,
  title,
  lede,
  action,
}: {
  eyebrow?: string;
  title: string;
  lede?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        {eyebrow ? <p className="text-sm font-semibold tracking-[0.16em] text-brass uppercase">{eyebrow}</p> : null}
        <h1 className="font-display text-4xl italic leading-none text-foreground md:text-5xl">{title}</h1>
        {lede ? <p className="mt-3 max-w-2xl text-base text-muted-foreground">{lede}</p> : null}
      </div>
      {action}
    </div>
  );
}
