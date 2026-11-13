import { Page, PageHeader } from '@/features/ux-kit/page-layout';
import { PlanBand } from './components/plan-band';

/** Why no plan opens by itself (the `/period-accounting` resolution rule, DECISIONS 2026-10-18 B-5). */
export type NoPlanReason = 'none' | 'several';

const NOTES: Readonly<Record<NoPlanReason, string>> = {
  none: 'No plan is valid today: choose one in the plan field.',
  several: 'Several plans are valid today: choose one in the plan field.',
};

/**
 * Page 9's own frame with no plan chosen (UI review 9.1, owner D17): the same header, the band with the plan selector
 * (its list opens on focus) and the plan list one click away at its end, and one line where the grid would be. The
 * address stays `/period-accounting`, so the rail stays on Period accounting; no toast, no redirect.
 */
export function PlanChooserFrame({ reason }: { reason: NoPlanReason }) {
  return (
    <Page width="wide">
      <div className="space-y-6" data-testid="plan-dashboard-v2">
        <PageHeader eyebrow="Production loss analysis" title="Period accounting" breadcrumbs={false} />
        <PlanBand planId={null} plan={null} unitName="" timezone="" />
        <p role="status" className="rounded-lg border bg-card px-4 py-6 text-sm text-muted-foreground" data-testid="period-accounting-note">
          {NOTES[reason]}
        </p>
      </div>
    </Page>
  );
}
