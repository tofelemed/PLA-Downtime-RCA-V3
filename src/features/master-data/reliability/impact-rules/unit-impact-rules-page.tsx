import { Button } from '@/features/ux-kit/controls/button';
import { useUnitImpactRules } from '@/api/v2/queries/unit-impact-rules';
import type { UnitImpactRuleView } from '@/api/v2/types/unit-impact';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { DataTable } from '@/features/ux-kit/data-table';
import { useUserNames } from '@/features/ux-kit/labels/use-user-names';
import { Section } from '@/features/ux-kit/page-layout';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { ActionIcon } from '@/lib/icons';
import { usePlanningRefs } from '@/features/plans-profiles-calendars/hooks/use-planning-refs';
import { useUnitParam } from '@/features/plans-profiles-calendars/hooks/use-unit-param';
import { MasterDataLayout } from '../../components/master-data-layout';
import { UnitBandField } from '../../components/unit-band-field';
import { useAssetLookup } from '../shared/use-asset-lookup';
import { useReliabilityFormat } from '../shared/use-reliability-format';
import { impactRuleColumns } from './impact-rule-columns';
import { ImpactRuleForm } from './impact-rule-form';
import { impactRuleSaveResult } from './impact-rule-save-result';
import { impactRulesHelp } from './impact-rules-help';
import { AddDialog, useAddDialog } from '@/features/ux-kit/add-dialog';
import { FocusedListNotice } from '@/features/ux-kit/focused-list-notice';
import { useAnchorFocus } from '@/features/ux-kit/use-anchor-focus';
import { infiniteListState, useSeekAnchor } from '@/features/ux-kit/use-seek-anchor';

/** 50 → "50 %", 12.5 → "12.5 %" in the plant's digits. */
const shareText = (value: number, percent: (v: number, digits?: number) => string) =>
  percent(value, Number.isInteger(value) ? 0 : 1);

/**
 * `/master-data/unit-impact-rules` (plan 1.10, SME Q5 + D9): how a stop of one asset affects its unit —
 * full stop, a share of the rate, or none — and the installed standby whose start holds the output. Drafts
 * are approved by another manager; the server then re-resolves the asset's stops. A stop whose impact a
 * person stated keeps it. Page 51: the unit in the band, "Add rule" in the Rules card head, who drafted and approved each
 * rule under its state (Ask 51.3), every analysis role reads (Ask 51.2), Actions for approvers only.
 */
export function UnitImpactRulesPage() {
  const capabilities = useCapabilities();
  const { canWriteUnitImpactRules, canApproveProfiles, canViewAnalysis } = capabilities;
  const refs = usePlanningRefs();
  const anchor = useAnchorFocus('unit-impact-rule-');
  const [unitId, setUnitId] = useUnitParam();
  const rules = useUnitImpactRules({ unitId, focus: anchor.focus });
  useSeekAnchor(anchor, infiniteListState(rules.query));
  const { labelOf } = useAssetLookup();
  const { percent } = useNumberFormat();
  const format = useReliabilityFormat();
  const wide = useMediaQuery('(min-width: 640px)', true);
  const names = useUserNames(rules.rows.flatMap((rule) => [rule.createdBy, rule.approvedBy]));
  const add = useAddDialog();
  const columns = impactRuleColumns(
    {
      unitName: refs.unitName,
      assetLabel: labelOf,
      share: (fraction) => shareText(Number(fraction) * 100, percent),
      shortDateTime: format.shortDateTime,
      timezone: refs.timezone,
      names,
      withUnit: !unitId,
      approver: canApproveProfiles,
    },
    wide,
  );
  // "Add another" reopens the dialog (`useAddDialog().saved`) with an empty form
  const resultOf = (rule: UnitImpactRuleView) =>
    impactRuleSaveResult({ rule, recordLabel: `${labelOf(rule.assetId)} on ${refs.unitName(rule.unitId)}`, onAddAnother: () => undefined, capabilities });
  return (
    <MasterDataLayout title="Unit impact rules" eyebrow="Configuration" alsoAllowed={canWriteUnitImpactRules || canApproveProfiles || canViewAnalysis}>
      <UnitBandField bandLabel="Rules scope" label="Unit" allLabel="All units" value={unitId} onChange={setUnitId} testId="impact-rules-filters" />
      <Section
        framed
        title="Rules"
        help={impactRulesHelp()}
        actions={
          canWriteUnitImpactRules ? (
            <Button onClick={add.open} disabled={refs.loading} data-testid="impact-rule-new">
              <ActionIcon.add className="h-4 w-4" aria-hidden="true" />
              Add rule
            </Button>
          ) : undefined
        }
        attributes={{ 'data-testid': 'impact-rules-card' }}
      >
        <FocusedListNotice anchor={anchor} what="rules" />
        <DataTable
          caption="Unit impact rules"
          columns={columns}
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
      <AddDialog
        open={add.isOpen}
        onOpenChange={add.setOpen}
        title="Add unit impact rule"
        wide
        testId="impact-rule-dialog"
      >
        <ImpactRuleForm initialUnitId={unitId} unitOptions={refs.unitOptions} timezone={refs.timezone} resultOf={resultOf} onSaved={add.saved} onCancel={add.close} />
      </AddDialog>
      {add.resultElement}
    </MasterDataLayout>
  );
}
