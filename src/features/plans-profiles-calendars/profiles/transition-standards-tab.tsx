import { useTransitionStandards } from '@/api/v2/queries/profiles';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { DataTable } from '@/features/ux-kit/data-table';
import { FocusedListNotice } from '@/features/ux-kit/focused-list-notice';
import { Section } from '@/features/ux-kit/page-layout';
import { ReadOnlyHint } from '@/features/ux-kit/read-only-hint';
import { useAnchorFocus } from '@/features/ux-kit/use-anchor-focus';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { infiniteListState, useSeekAnchor } from '@/features/ux-kit/use-seek-anchor';
import { ChooseUnitEmpty } from '../components/choose-unit-empty';
import { usePlanningRefs } from '../hooks/use-planning-refs';
import { useUnitParam } from '../hooks/use-unit-param';
import { transitionsHelp } from '../model/profiles-help';
import { AddTransitionStandard } from './add-transition-standard';
import { ProfilesBand } from './profiles-band';
import { transitionStandardColumns } from './transition-standard-columns';

/**
 * The grade-transition matrix of a unit (LA-08): approved reference durations per directional product
 * change, catalyst family and operating mode (SME E1; blank = any, the most specific entry applies). Transition loss
 * within the reference is an allowance, the rest an overrun; a change with no approved entry is all loss, flagged — the
 * matrix is never filled with a default. The band chooses the unit; "Add transition standard" sits in the card head,
 * disabled with its reason until a unit is chosen (page 53 rulings 3, 7).
 */
export function TransitionStandardsTab() {
  const { canApproveProfiles } = useCapabilities();
  const refs = usePlanningRefs();
  const wide = useMediaQuery('(min-width: 640px)', true);
  // a deep link names the unit of the linked row (`?unitId=…#…`); the choice stays in the URL
  const [unitId] = useUnitParam();
  const anchor = useAnchorFocus('transition-standard-');
  const standards = useTransitionStandards(unitId, anchor.focus);
  useSeekAnchor(anchor, infiniteListState(standards.query));
  const actions = (
    <>
      <AddTransitionStandard />
      <ReadOnlyHint />
    </>
  );
  return (
    <div className="space-y-4" data-testid="transition-standards-tab">
      <ProfilesBand tab="transitions" refs={refs} />
      <FocusedListNotice anchor={anchor} what="transition standards" />
      <Section framed title="Transition standards" titleHidden actions={actions} help={transitionsHelp()}>
        {unitId ? (
          <DataTable
            caption="Transition standards"
            columns={transitionStandardColumns({ refs, withActions: canApproveProfiles, wide })}
            rows={standards.rows}
            getRowKey={(s) => s.id}
            getRowAnchor={(s) => `transition-standard-${s.id}`}
            pager={standards.pager}
            status={standards.status}
            empty={{ title: 'No transition standards', text: 'No transition standards: every grade change of this unit counts as loss, flagged “no transition standard”.' }}
          />
        ) : (
          <ChooseUnitEmpty what="grade-transition matrix" />
        )}
      </Section>
    </div>
  );
}
