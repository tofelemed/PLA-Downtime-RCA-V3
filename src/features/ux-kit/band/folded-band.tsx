import { useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { ActionIcon, UiIcon } from '@/lib/icons';

export interface FoldedBandProps {
  label: string;
  /** what the band is set to, in its controls' own words ("All units · Last 30 days · Include drafts") */
  summary: string;
  children: ReactNode;
  end?: ReactNode;
  testId?: string;
}

/**
 * The band on a phone (UI review X2): one button that reads what the band is set to and opens the same controls,
 * in the same order with the far-end links last, in a bottom sheet (focus kept inside, Escape closes). Nothing is
 * removed; the first figure of the page moves up to the first screen.
 */
export function FoldedBand({ label, summary, children, end, testId }: FoldedBandProps) {
  const [open, setOpen] = useState(false);
  return (
    <section role="group" aria-label={label} data-testid={testId} className="rounded-lg border bg-card p-2">
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger asChild>
          <Button type="button" variant="ghost" aria-haspopup="dialog" className="h-auto min-h-10 w-full justify-between gap-2 whitespace-normal px-2 py-2 text-left font-normal" data-testid="band-summary">
            <span className="flex min-w-0 items-center gap-2">
              <ActionIcon.filter aria-hidden="true" className="h-4 w-4 shrink-0 text-muted-foreground" />
              <span className="min-w-0">
                <span className="sr-only">{`${label}:`}</span> {summary}
              </span>
            </span>
            <UiIcon.chevronDown aria-hidden="true" className="h-4 w-4 shrink-0 text-muted-foreground" />
          </Button>
        </SheetTrigger>
        <SheetContent side="bottom" className="max-h-[85dvh] overflow-y-auto">
          <SheetHeader className="text-left">
            <SheetTitle>{label}</SheetTitle>
            <SheetDescription className="sr-only">Every control of the band; changes apply as you make them.</SheetDescription>
          </SheetHeader>
          <div className="mt-4 flex flex-col items-stretch gap-3" data-testid={testId ? `${testId}-sheet` : undefined}>
            {children}
            {end && <div className="flex flex-wrap items-center gap-3">{end}</div>}
          </div>
        </SheetContent>
      </Sheet>
    </section>
  );
}
