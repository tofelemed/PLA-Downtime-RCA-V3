import { useMemo, useState } from 'react';
import { useUnitImpactRules } from '@/api/v2/queries/unit-impact-rules';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { usePlanningRefs } from '@/features/plans-profiles-calendars/hooks/use-planning-refs';
import { useUnitParam } from '@/features/plans-profiles-calendars/hooks/use-unit-param';
import { Button } from '@/features/ux-kit/controls/button';
import { DataTable } from '@/features/ux-kit/data-table';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { FocusedListNotice } from '@/features/ux-kit/focused-list-notice';
import { useUserNames } from '@/features/ux-kit/labels/use-user-names';
import { Section } from '@/features/ux-kit/page-layout';
import { useAnchorFocus } from '@/features/ux-kit/use-anchor-focus';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { infiniteListState, useSeekAnchor } from '@/features/ux-kit/use-seek-anchor';
import { ActionIcon } from '@/lib/icons';
import { UnitScopeField } from '../../components/unit-scope-field';
import { CardHeadEnd } from '../shared/card-head-end';
import { ProductionRulesPage } from '../shared/production-rules-layout';
import { useAssetLookup } from '../shared/use-asset-lookup';
import { useReliabilityFormat } from '../shared/use-reliability-format';
import { impactRuleColumns, type ImpactRuleColumnContext } from './impact-rule-columns';
import { ImpactRuleDialog } from './impact-rule-dialog';
import { impactRulesHelp } from './impact-rules-help';

const TITLE = 'Rules';
const ADD_REASON_ID = 'impact-rule-new-reason';

/** 50 → "50 %", 12.5 → "12.5 %" in the plant's digits. */
const shareText = (value: number, percent: (v: number, digits?: number) => string) => percent(value, Number.isInteger(value) ? 0 : 1);

/** "Add rule" (primary, sm) at the right end of the Rules head; the dialog converts plant-local times, so it waits for the plant zone. */
function AddRule({ loading, onOpen }: { loading: boolean; onOpen: () => void }) {
  return (
    <>
      <DisabledReason id={ADD_REASON_ID} reason={loading ? 'Loading the plant time zone…' : null} />
      <Button size="sm" onClick={onOpen} disabled={loading} aria-describedby={loading ? ADD_REASON_ID : undefined} data-testid="impact-rule-new">
        <ActionIcon.add aria-hidden="true" />
        Add rule
      </Button>
    </>
  );
}

/** The asset's code and name apart (one value per cell), from the plant's active assets. */
function useAssetParts() {
  const { assets, labelOf } = useAssetLookup();
  return useMemo(() => {
    const byId = new Map(assets.map((asset) => [asset.id, asset]));
    const assetCode = (id: string | null) => (id ? (byId.get(id)?.code ?? 'Not in the active list') : '—');
    const assetName = (id: string | null) => (id ? (byId.get(id)?.name ?? '—') : '—');
    return { assetCode, assetName, labelOf };
  }, [assets, labelOf]);
}

/**
 * `/master-data/unit-impact-rules` (plan 1.10, SME Q5 + D9; Configuration › Production rules › Unit impact rules, owner
 * 14 Dec 2026): how a stop of one asset affects its unit — full stop, a share of the rate, or none — and the standby whose
 * start holds the output. One card: the unit filter left in its head, "?" and "Add rule" at its right end. Drafts are
 * approved by another manager approver (Actions for approvers only); every analysis role reads (Ask 51.2).
 */
export function UnitImpactRulesPage() {
  const { canWriteUnitImpactRules, canApproveProfiles, canViewAnalysis } = useCapabilities();
  const refs = usePlanningRefs();
  const anchor = useAnchorFocus('unit-impact-rule-');
  const [unitId, setUnitId] = useUnitParam();
  const rules = useUnitImpactRules({ unitId, focus: anchor.focus });
  useSeekAnchor(anchor, infiniteListState(rules.query));
  const assets = useAssetParts();
  const { percent } = useNumberFormat();
  const format = useReliabilityFormat();
  const wide = useMediaQuery('(min-width: 640px)', true);
  const names = useUserNames(rules.rows.flatMap((rule) => [rule.createdBy, rule.approvedBy]));
  const [adding, setAdding] = useState(false);
  const context: ImpactRuleColumnContext = {
    unitName: refs.unitName,
    assetCode: assets.assetCode,
    assetName: assets.assetName,
    share: (fraction) => shareText(Number(fraction) * 100, percent),
    shortDateTime: format.shortDateTime,
    timezone: refs.timezone,
    names,
    withUnit: !unitId,
    approver: canApproveProfiles,
  };
  const add = canWriteUnitImpactRules ? <AddRule loading={refs.loading} onOpen={() => setAdding(true)} /> : null;
  return (
    <ProductionRulesPage alsoAllowed={canWriteUnitImpactRules || canApproveProfiles || canViewAnalysis} readOnly={!canWriteUnitImpactRules && !canApproveProfiles}>
      <Section
        framed
        title={TITLE}
        titleAside={<UnitScopeField unitId={unitId} onChange={setUnitId} />}
        actions={<CardHeadEnd title={TITLE} help={impactRulesHelp()}>{add}</CardHeadEnd>}
        attributes={{ 'data-testid': 'impact-rules-card' }}
      >
        <FocusedListNotice anchor={anchor} what="rules" />
        <DataTable
          caption="Unit impact rules"
          columns={impactRuleColumns(context, wide)}
          rows={rules.rows}
          getRowKey={(r) => r.id}
          getRowAnchor={(r) => `unit-impact-rule-${r.id}`}
          scrollable={wide}
          pager={rules.pager}
          status={rules.status}
          empty={{
            title: 'No rules',
            text: unitId
              ? 'Every equipment stop of this unit stops it unless a person records another impact on the stop.'
              : 'Every equipment stop stops its unit unless a person records another impact on the stop.',
          }}
        />
      </Section>
      {adding && (
        <ImpactRuleDialog
          unitOptions={refs.unitOptions}
          initialUnitId={unitId}
          timezone={refs.timezone}
          unitName={refs.unitName}
          assetLabel={assets.labelOf}
          share={(typed) => shareText(Number(typed), percent)}
          shortDateTime={format.shortDateTime}
          onClose={() => setAdding(false)}
        />
      )}
    </ProductionRulesPage>
  );
}
