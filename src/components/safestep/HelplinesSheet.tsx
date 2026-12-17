import { LifeBuoy, Phone } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { HELPLINES } from "@/lib/safestep/data";

export function HelplinesSheet() {
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="secondary" size="sm" className="shrink-0">
          <LifeBuoy className="size-4" aria-hidden />
          Helplines
        </Button>
      </SheetTrigger>
      <SheetContent side="bottom" className="mx-auto max-w-lg rounded-t-2xl">
        <SheetHeader className="text-left">
          <SheetTitle>Official Support &amp; Helplines</SheetTitle>
          <SheetDescription>
            Official numbers for Lucknow / Uttar Pradesh. SafeStep AI is not an emergency service — call these numbers
            directly if you need help.
          </SheetDescription>
        </SheetHeader>
        <ul className="mt-4 space-y-2">
          {HELPLINES.map((h) => (
            <li key={h.number}>
              <a
                href={`tel:${h.number}`}
                className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-border bg-card p-3 transition-colors hover:bg-secondary"
              >
                <span className="flex size-10 items-center justify-center rounded-full bg-indigo-soft text-primary">
                  <Phone className="size-4" aria-hidden />
                </span>
                <span className="min-w-0">
                  <span className="block font-semibold text-foreground">{h.name}</span>
                  <span className="block text-sm text-muted-foreground">{h.note}</span>
                </span>
                <span className="text-xl font-extrabold tabular-nums text-primary">{h.number}</span>
              </a>
            </li>
          ))}
        </ul>
      </SheetContent>
    </Sheet>
  );
}
