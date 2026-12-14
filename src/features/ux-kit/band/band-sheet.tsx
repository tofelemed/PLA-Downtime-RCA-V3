import { useState, type ReactNode } from 'react';
import { Button } from '@/features/ux-kit/controls/button';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { ActionIcon, UiIcon } from '@/lib/icons';
import { ControlPlaceProvider } from '../controls/control-place';

export interface BandSheetProps {
  /** names the button (before the summary, for screen readers) and titles the sheet */
  label: string;
  /** what the controls are set to, in their own words ("All units · Last 30 days · All periods") */
  summary: string;
  children: ReactNode;
  /** links and actions after the controls, last in the sheet */
  end?: ReactNode;
  testId?: string;
}

/**
 * Band controls on a phone (UI review X2): one button that reads what they are set to and opens the same controls,
 * in the same order with any far-end links last, full width in a bottom sheet (focus kept inside, Escape closes).
 */
export function BandSheet({ label, summary, children, end, testId }: BandSheetProps) {
  const [open, setOpen] = useState(false);
  return (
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
        <ControlPlaceProvider place={null}>
          <SheetHeader className="text-left">
            <SheetTitle>{label}</SheetTitle>
            <SheetDescription className="sr-only">Every control of the band; changes apply as you make them.</SheetDescription>
          </SheetHeader>
          <div className="mt-4 flex flex-col items-stretch gap-3" data-testid={testId ? `${testId}-sheet` : undefined}>
            {children}
            {end && <div className="flex flex-wrap items-center gap-3">{end}</div>}
          </div>
        </ControlPlaceProvider>
      </SheetContent>
    </Sheet>
  );
}
