import { useState } from 'react';
import { useUnitStateMappingsPage } from '@/api/v2/queries/reliability-unit-state';
import type { UnitStateMappingView } from '@/api/v2/types/reliability';
import { Button } from '@/features/ux-kit/controls/button';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { Section } from '@/features/ux-kit/page-layout';
import { OwnEmptyMessage } from '@/features/ux-kit/data-table/data-table-states';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';
import { useSaveFeedback } from '@/features/ux-kit/save-result';
import { ActionIcon } from '@/lib/icons';
import { MasterDataLayout } from '../../components/master-data-layout';
import { UnitBandField } from '../../components/unit-band-field';
import { EditorSheet } from '@/features/ux-kit/editor-sheet';
import { useReliabilityFormat, type ReliabilityFormat } from '../shared/use-reliability-format';
import { CoveragePanel } from './coverage-panel';
import { MappingEditor } from './mapping-editor';
import { mappingSaveResult } from './mapping-save-result';
import { MappingVersionsTable } from './mapping-versions-table';
import { mappingVersionsHelp } from './unit-state-help';


function UnitStateSections({ unitId, canWrite, format }: { unitId: string; canWrite: boolean; format: ReliabilityFormat }) {
  const versions = useUnitStateMappingsPage(unitId);
  const current = versions.rows.find((m) => m.effectiveTo === null);
  const feedback = useSaveFeedback();
  const capabilities = useCapabilities();
  const [editing, setEditing] = useState(false);
  const resultOf = (saved: UnitStateMappingView) => mappingSaveResult({ saved, dateTime: format.dateTime, now: Date.now(), capabilities });
  const setOpen = (open: boolean) => {
    feedback.clearFailure();
    setEditing(open);
  };
  const action = canWrite ? (
    <Button type="button" onClick={() => setOpen(true)}>
      <ActionIcon.add className="h-4 w-4" aria-hidden="true" />
      New mapping version
    </Button>
  ) : null;
  return (
    <>
      <Section framed title="Mapping versions" help={mappingVersionsHelp()} actions={action ?? undefined} attributes={{ 'data-testid': 'mapping-versions' }}>
        <MappingVersionsTable unitId={unitId} page={versions} format={format} />
      </Section>
      <CoveragePanel unitId={unitId} format={format} />
      {canWrite && (
        <EditorSheet open={editing} onOpenChange={setOpen} title="New mapping version">
          <MappingEditor
            key={current?.id ?? 'first'}
            unitId={unitId}
            current={current}
            timezone={format.timezone}
            feedback={feedback}
            resultOf={resultOf}
            onSaved={() => setEditing(false)}
            onCancel={() => setOpen(false)}
          />
        </EditorSheet>
      )}
      {feedback.dialog}
    </>
  );
}

/**
 * `/master-data/unit-state` (SME D1 / D2): per unit, the versioned mapping of its state signal to physical
 * states with staleness settings, and the coverage of the state data with availability bounds. A new mapping
 * version opens in a side panel from "New mapping version".
 */
export function UnitStatePage() {
  const { canWriteStateMappings, canViewAnalysis } = useCapabilities();
  const format = useReliabilityFormat();
  const [params, setParams] = useLatestSearchParams();
  const unitId = params.get('unitId') ?? '';
  const choose = (next: string) => setParams(next ? { unitId: next } : {}, { replace: true });
  return (
    <MasterDataLayout title="Unit state" eyebrow="Configuration" alsoAllowed={canWriteStateMappings || canViewAnalysis}>
      <UnitBandField bandLabel="Unit state scope" label="Unit" value={unitId} onChange={choose} testId="unit-state-band" />
      {unitId ? (
        <UnitStateSections key={unitId} unitId={unitId} canWrite={canWriteStateMappings} format={format} />
      ) : (
        <div className="rounded-lg border bg-card px-4 py-10" data-testid="unit-state-choose">
          <OwnEmptyMessage text="Choose a unit to see its state mapping and coverage." />
        </div>
      )}
    </MasterDataLayout>
  );
}
