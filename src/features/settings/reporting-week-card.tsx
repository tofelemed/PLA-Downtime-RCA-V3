import { useState } from 'react';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { Section } from '@/features/ux-kit/page-layout';
import { CardEditButton } from './card-edit-button';
import { FactList } from './fact-list';
import { ReportingWeekDialog } from './reporting-week-dialog';
import { useActingTenant } from './use-tenant-display-settings';
import { READ_ONLY_REASON, weekStartLabel } from './week-start-choices';
import { weekendWords } from './weekend-days';

const NO_DAYS: readonly number[] = [];

/**
 * Plant settings › Reporting week (owner 14 Dec 2026): the first day of the week and the weekend days as label/value
 * rows; "Edit" at the head's end opens one dialog for both. While only the session's plant snapshot is known (it has no
 * week settings) the card waits: an edit started on it would save over the plant's real weekend.
 */
export function ReportingWeekCard() {
  const tenant = useActingTenant();
  const { canManagePlantSettings } = useCapabilities();
  const [editing, setEditing] = useState(false);
  const loaded = dataStateOf(tenant);
  const state = tenant.isPlaceholderData && loaded === 'ready' ? 'loading' : loaded;
  const saved = { weekStart: tenant.data?.weekStart ?? '', weekendDays: tenant.data?.weekendDays ?? NO_DAYS };
  const edit =
    state === 'ready' ? (
      <CardEditButton label="Edit reporting week" blockedReason={canManagePlantSettings ? null : READ_ONLY_REASON} onClick={() => setEditing(true)} />
    ) : undefined;
  return (
    <Section framed id="reporting-week" title="Reporting week" actions={edit} attributes={{ 'data-testid': 'plant-week-start' }}>
      <DataState state={state} error={tenant.error} onRetry={() => void tenant.refetch()}>
        <FactList
          testId="reporting-week-values"
          facts={[
            ['First day of the week', weekStartLabel(saved.weekStart)],
            ['Weekend days', weekendWords(saved.weekendDays)],
          ]}
        />
      </DataState>
      {editing && <ReportingWeekDialog saved={saved} onClose={() => setEditing(false)} />}
    </Section>
  );
}
