import type { ReactNode } from 'react';
import { KpiInfo } from '@/features/pla-analytics/dashboard/kpi-info';
import { Section } from '@/features/ux-kit/page-layout';

const LEGACY_INFO = 'Kept from the previous version; calculations do not use them. Rates and ideal times come from production profiles.';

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
 */
export function LegacyValues({ children, hint }: LegacyValuesProps) {
  return (
    <Section
      title="Legacy values"
      headingLevel={3}
      collapsible
      defaultOpen={false}
      titleAside={hint ? undefined : <KpiInfo label="Legacy values" text={LEGACY_INFO} />}
    >
      {hint && <p className="mb-3 text-xs text-muted-foreground">{hint}</p>}
      <div className="grid gap-4 sm:grid-cols-2">{children}</div>
    </Section>
  );
}
