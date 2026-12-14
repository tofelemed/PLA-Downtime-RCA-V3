import type { ReactNode } from 'react';
import { Input } from '@/features/ux-kit/controls/input';
import { DurationText } from '@/features/ux-kit/duration-text';
import type { UnitImpactMode } from '@/api/v2/types/unit-impact';
import { FormField } from '@/features/plans-profiles-calendars/components/form-field';
import { NativeSelect, type Option } from '@/features/plans-profiles-calendars/components/native-select';
import { PlantDateTimeField } from '@/features/plans-profiles-calendars/components/plant-date-time-field';
import { plantLocalToUtc } from '@/lib/dates';
import { IMPACT_MODE_LABELS } from './impact-rule-form-model';
import type { ImpactRuleCreate } from './use-impact-rule-create';

const MODE_OPTIONS: Option[] = (Object.keys(IMPACT_MODE_LABELS) as UnitImpactMode[]).map((m) => ({ value: m, label: IMPACT_MODE_LABELS[m] }));
/** Fields sized to their content (owner 14 Dec 2026). */
const SELECT_WIDTH = 'max-w-sm';
const SHORT_WIDTH = 'w-32';

type Form = Pick<ImpactRuleCreate, 'values' | 'set' | 'errorOf'>;

/** Step 1: the unit, its asset, how the asset's stop affects the unit and, for a partial impact, the share lost. */
export function RuleStep({ form, unitOptions, assetOptions }: { form: Form; unitOptions: Option[]; assetOptions: Option[] }) {
  const { values, set, errorOf } = form;
  return (
    <div className="space-y-3" data-testid="impact-rule-form">
      <FormField id="impactUnit" label="Unit" error={errorOf('unitId')} className={SELECT_WIDTH}>
        <NativeSelect size="form" id="impactUnit" value={values.unitId} options={unitOptions} placeholder="Choose…" onChange={(v) => set('unitId', v)} />
      </FormField>
      <FormField id="impactAsset" label="Asset" error={errorOf('assetId')} className={SELECT_WIDTH}>
        <NativeSelect size="form" id="impactAsset" value={values.assetId} options={assetOptions} placeholder="Choose…" onChange={(v) => set('assetId', v)} />
      </FormField>
      <FormField id="impactMode" label="Impact on the unit" error={errorOf('mode')} className={SELECT_WIDTH}>
        <NativeSelect size="form" id="impactMode" value={values.mode} options={MODE_OPTIONS} onChange={(v) => set('mode', v as UnitImpactMode)} />
      </FormField>
      {values.mode === 'fractional' && (
        <FormField id="impactPercent" label="Share of the rate lost (%)" error={errorOf('fraction')}>
          <Input id="impactPercent" className={SHORT_WIDTH} inputMode="decimal" value={values.percent} placeholder="50" onChange={(e) => set('percent', e.target.value)} />
        </FormField>
      )}
    </div>
  );
}

/** Step 2: the installed standby whose start in time holds the output, and its takeover window. */
export function StandbyStep({ form, standbyOptions }: { form: Form; standbyOptions: Option[] }) {
  const { values, set, errorOf } = form;
  return (
    <div className="space-y-3" data-testid="impact-rule-form">
      <FormField id="impactStandby" label="Standby that takes over (optional)" error={errorOf('standbyAssetId')} className={SELECT_WIDTH}>
        <NativeSelect size="form" id="impactStandby" value={values.standbyAssetId} options={standbyOptions} placeholder="No standby" onChange={(v) => set('standbyAssetId', v)} />
      </FormField>
      <FormField id="impactTakeover" label="Takeover window (s)" error={errorOf('takeoverSeconds')}>
        <Input id="impactTakeover" className={SHORT_WIDTH} inputMode="numeric" value={values.takeoverSeconds} onChange={(e) => set('takeoverSeconds', e.target.value)} />
      </FormField>
    </div>
  );
}

/** Step 3: why the rule holds and the validity, typed on the plant clock. */
export function WhyStep({ form, timezone }: { form: Form; timezone: string }) {
  const { values, set, errorOf } = form;
  return (
    <div className="space-y-3" data-testid="impact-rule-form">
      <FormField id="impactReason" label="Why" error={errorOf('reason')} className="max-w-md">
        <Input id="impactReason" value={values.reason} placeholder="One of two feed trains" onChange={(e) => set('reason', e.target.value)} />
      </FormField>
      <div className="max-w-sm space-y-3">
        <PlantDateTimeField id="impactFrom" label="Effective from" value={values.effectiveFrom} timezone={timezone} error={errorOf('effectiveFrom')} onChange={(v) => set('effectiveFrom', v)} />
        <PlantDateTimeField id="impactTo" label="Effective to (optional)" value={values.effectiveTo} timezone={timezone} error={errorOf('effectiveTo')} onChange={(v) => set('effectiveTo', v)} />
      </div>
    </div>
  );
}

export interface ReviewStepProps {
  form: Form;
  unitName: (id: string) => string;
  assetLabel: (id: string | null) => string;
  share: (percent: string) => string;
  shortDateTime: (iso: string) => string;
  timezone: string;
}

/** Step 4: what will be sent, as label and value rows (times on the plant clock). */
export function ReviewStep({ form, unitName, assetLabel, share, shortDateTime, timezone }: ReviewStepProps) {
  const { values } = form;
  const at = (local: string) => {
    const iso = local ? plantLocalToUtc(local, timezone) : null;
    return iso ? shortDateTime(iso) : 'Open-ended';
  };
  const impact = values.mode === 'fractional' ? `Partial: ${share(values.percent)} of the rate` : IMPACT_MODE_LABELS[values.mode];
  const rows: [string, ReactNode][] = [
    ['Unit', unitName(values.unitId)],
    ['Asset', assetLabel(values.assetId)],
    ['Impact', impact],
    ['Standby', values.standbyAssetId ? assetLabel(values.standbyAssetId) : 'No standby'],
    ['Takeover window', values.standbyAssetId ? <DurationText seconds={Number(values.takeoverSeconds)} /> : '—'],
    ['Why', values.reason.trim()],
    ['Effective from', at(values.effectiveFrom)],
    ['Effective to', at(values.effectiveTo)],
  ];
  return (
    <dl className="grid gap-x-4 gap-y-1 text-sm sm:grid-cols-[9rem_minmax(0,1fr)]" data-testid="impact-rule-review">
      {rows.map(([term, value]) => (
        <div key={term} className="contents">
          <dt className="text-muted-foreground">{term}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
