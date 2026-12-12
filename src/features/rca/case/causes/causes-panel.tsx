import { useEffect, useId, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useRcaCauses } from '@/api/v2/queries/rca-cases';
import { Button } from '@/features/ux-kit/controls/button';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { RCA_CAUSE_KIND_LABELS } from '@/features/ux-kit/labels/rca-labels';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { ActionIcon, StatusIcon } from '@/lib/icons';
import { CAUSES_ANCHOR, causesLocked, groupCauses } from '../../model/cause-form';
import { useCaseWorkspace } from '../case-context';
import { CaseCard } from '../components/case-card';
import { CauseEditor } from './cause-editor';
import { CauseItem } from './cause-item';
import { CAUSES_HELP, CAUSES_LOCKED_REASON } from './causes-help';

/** `new` = the add form is open; a cause id = that cause is edited; null = none. */
type Editing = 'new' | string | null;

function useScrollToAnchor() {
  const { hash } = useLocation();
  useEffect(() => {
    if (hash === `#${CAUSES_ANCHOR}`) document.getElementById(CAUSES_ANCHOR)?.scrollIntoView?.({ block: 'start' });
  }, [hash]);
}

/**
 * "Locked" beside the title once closure is requested (ruling 31; invariant 14 "locks say why"): a neutral badge with
 * the lock glyph, focusable so keyboard users reach the reason a pointer gets on hover.
 */
function LockedBadge() {
  const reasonId = useId();
  return (
    <>
      <StatusBadge tone="neutral" icon={StatusIcon.locked} tabIndex={0} title={CAUSES_LOCKED_REASON} aria-describedby={reasonId} data-testid="causes-locked">
        Locked
      </StatusBadge>
      <span id={reasonId} className="sr-only">
        {CAUSES_LOCKED_REASON}
      </span>
    </>
  );
}

/**
 * Item 7: the direct, contributing and root causes of the investigation, coded from the cause library, in the framed
 * card (ruling 31). Read-only once closure is requested ("Locked") or for users who cannot write RCA; the free-text root
 * cause stays the narrative.
 */
export function CausesPanel() {
  const { rca, readOnly } = useCaseWorkspace();
  const causes = useRcaCauses(rca.id);
  const [editing, setEditing] = useState<Editing>(null);
  const locked = causesLocked(rca.status);
  const canWrite = !readOnly && !locked;
  const items = causes.data ?? [];
  useScrollToAnchor();
  const add = canWrite && editing !== 'new' ? (
    <Button size="sm" onClick={() => setEditing('new')} data-testid="add-cause">
      <ActionIcon.add aria-hidden="true" className="mr-1 h-4 w-4" />
      Add cause
    </Button>
  ) : null;
  return (
    <CaseCard id={CAUSES_ANCHOR} title="Causes" status={locked ? <LockedBadge /> : undefined} help={CAUSES_HELP} actions={add}>
      <div className="space-y-3" data-testid="causes-panel">
        {canWrite && editing === 'new' && <CauseEditor onDone={() => setEditing(null)} />}
        <DataState state={dataStateOf(causes, { isEmpty: items.length === 0 })} error={causes.error} onRetry={() => causes.refetch()} detail="No causes recorded yet.">
          {groupCauses(items).filter((group) => group.causes.length > 0).map((group) => (
            <section key={group.kind} aria-label={RCA_CAUSE_KIND_LABELS[group.kind]} data-testid={`causes-${group.kind}`}>
              <h3 className="mb-1 text-sm font-medium">{RCA_CAUSE_KIND_LABELS[group.kind]}s</h3>
              <ul className="divide-y rounded border">
                {group.causes.map((cause) =>
                  canWrite && editing === cause.id ? (
                    <li key={cause.id} className="p-2"><CauseEditor key={cause.rowVersion} cause={cause} onDone={() => setEditing(null)} /></li>
                  ) : (
                    <CauseItem key={cause.id} cause={cause} canWrite={canWrite} onEdit={() => setEditing(cause.id)} />
                  ),
                )}
              </ul>
            </section>
          ))}
        </DataState>
      </div>
    </CaseCard>
  );
}
