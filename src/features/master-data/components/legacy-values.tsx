import { useId, useState, type ReactNode } from 'react';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { KpiInfo } from '@/features/pla-analytics/dashboard/kpi-info';
import { UiIcon } from '@/lib/icons';
import { cn } from '@/lib/utils';

const LEGACY_INFO = 'Kept from the previous version; calculations do not use them. Rates and ideal times come from production profiles.';
const TITLE = 'Legacy values';

export interface LegacyValuesProps {
  children: ReactNode;
  /**
   * opt-in: the part's sentence as a hint inside the folded part instead of the ⓘ beside its title (page 46 ruling 5:
   * "Calculations do not use them; rates and ideal times come from production profiles.")
   */
  hint?: string;
}

/**
 * v1 values the v2 calculations never read (DECISIONS 3.4 "Legacy fields"), folded away with a pointer to
 * what replaces them behind the ⓘ (or, opt-in, as the hint inside): rates and ideal times come from production profiles.
 * A part of the form like the others: its rule above it and its title in the part legend's look, with the chevron of
 * the fold (UI review 46.7: it no longer outranks the main part).
 */
export function LegacyValues({ children, hint }: LegacyValuesProps) {
  const [open, setOpen] = useState(false);
  const headingId = useId();
  return (
    <Collapsible open={open} onOpenChange={setOpen} asChild>
      <section aria-labelledby={headingId} className="min-w-0 border-t pt-4">
        <div className="flex items-center gap-1.5">
          <h3 id={headingId} className="text-sm font-semibold">
            <CollapsibleTrigger className="inline-flex items-center gap-2 rounded-sm">
              <UiIcon.expand aria-hidden="true" className={cn('h-4 w-4 transition-transform', !open && '-rotate-90')} />
              {TITLE}
            </CollapsibleTrigger>
          </h3>
          {!hint && <KpiInfo label={TITLE} text={LEGACY_INFO} />}
        </div>
        <CollapsibleContent className="pt-2">
          {hint && <p className="mb-3 text-xs text-muted-foreground">{hint}</p>}
          <div className="grid gap-4 sm:grid-cols-2">{children}</div>
        </CollapsibleContent>
      </section>
    </Collapsible>
  );
}
