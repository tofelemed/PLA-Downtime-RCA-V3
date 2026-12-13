import { Button } from '@/features/ux-kit/controls/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/features/ux-kit/controls/input';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import type { ReasonSplitState } from '../hooks/use-reason-split';
import { useNumberFormat, type NumberFormat } from '@/features/ux-kit/use-number-format';
import { percentOf, type SplitMode, type SplitRow } from '../model/reason-split';
import { ReasonCodeSelect } from './reason-code-select';
import { SplitBalanceText } from './split-balance-text';

const UNIT_OF: Readonly<Record<SplitMode, string>> = { percent: '%', minutes: 'min', tonnes: 't' };
const VALUE_LABEL_OF: Readonly<Record<SplitMode, string>> = { percent: 'Percent of the stop', minutes: 'Minutes of the stop', tonnes: 'Tonnes of the shortfall' };

const MIN_ROWS_ID = 'split-min-rows';
const MIN_ROWS = 'A split needs at least two reasons.';
const RECOVERY_HINT = 'A share that offsets the losses: the losses less the recovery equal the shortfall';

/**
 * One reason of the split as a two-line grid (owner 13 Dec 2026: the reason select had collapsed into a one-letter
 * column): the reason picker the full width, then its share with the unit, Recovery (declared days) and Remove.
 */
function SplitRowFields({ row, split, usableAt }: { row: SplitRow; split: ReasonSplitState; usableAt?: string }) {
  const atMinimum = split.rows.length <= 2;
  return (
    <li className="grid gap-1.5 rounded-md border p-2" data-testid="split-row">
      <ReasonCodeSelect id={`split-reason-${row.key}`} value={row.reasonCodeId} onChange={(reasonCodeId) => split.update(row.key, { reasonCodeId })} allowEmpty={false} usableAt={usableAt} />
      <div className="flex flex-wrap items-center gap-3">
        <span className="flex items-center gap-1">
          <Input aria-label={VALUE_LABEL_OF[split.mode]} data-testid="split-value" inputMode="decimal" className="w-24" value={row.value} onChange={(e) => split.update(row.key, { value: e.target.value })} />
          <span className="text-sm text-muted-foreground">{UNIT_OF[split.mode]}</span>
        </span>
        {split.shortfall !== null && (
          <span className="flex items-center gap-1" title={RECOVERY_HINT}>
            <Checkbox id={`split-recovery-${row.key}`} data-testid="split-recovery" checked={row.recovery === true} onCheckedChange={(value) => split.update(row.key, { recovery: value === true })} />
            <Label htmlFor={`split-recovery-${row.key}`} className="text-xs font-normal">
              Recovery
            </Label>
          </span>
        )}
        <Button type="button" variant="ghost" size="sm" className="ms-auto" disabled={atMinimum} aria-describedby={atMinimum ? MIN_ROWS_ID : undefined} onClick={() => split.remove(row.key)}>
          Remove
        </Button>
      </div>
    </li>
  );
}

function SplitModeChoice({ split }: { split: ReasonSplitState }) {
  return (
    <RadioGroup className="flex gap-4" value={split.mode} onValueChange={(value) => split.setMode(value as SplitMode)} aria-label="Enter shares as">
      <div className="flex items-center gap-1">
        <RadioGroupItem id="split-mode-percent" value="percent" />
        <Label htmlFor="split-mode-percent" className="font-normal">Percent</Label>
      </div>
      {split.shortfall !== null ? (
        <div className="flex items-center gap-1">
          <RadioGroupItem id="split-mode-tonnes" value="tonnes" />
          <Label htmlFor="split-mode-tonnes" className="font-normal">Tonnes</Label>
        </div>
      ) : (
        <div className="flex items-center gap-1" title={split.minutesAllowed ? undefined : 'Once the stop has ended'}>
          <RadioGroupItem id="split-mode-minutes" value="minutes" disabled={!split.minutesAllowed} />
          <Label htmlFor="split-mode-minutes" className="font-normal">Minutes</Label>
        </div>
      )}
    </RadioGroup>
  );
}

function hintOf(split: ReasonSplitState, numbers: NumberFormat): string {
  if (split.mode === 'percent') return 'The percents must add up to 100.';
  if (split.mode === 'tonnes') return `The tonnes must add up to the day's shortfall (${numbers.number(split.shortfall, 2)} t).`;
  return 'The minutes must add up to the length of the stop.';
}

/**
 * D-T5 "Split across several reasons": the coder gives each reason a percent of the stop or its minutes. The
 * server normalises the weights, makes the largest the stop's reason and refuses a split that does not add up
 * (its message is shown by the dialog's error area). `percentOnly` (bulk coding): the selected stops differ in
 * length, so the minutes option is not offered. One rule line under the rows (owner 13 Dec 2026: no other text).
 */
export function ReasonSplitSection({ split, percentOnly = false, usableAt }: { split: ReasonSplitState; percentOnly?: boolean; usableAt?: string }) {
  const numbers = useNumberFormat();
  return (
    <section className="space-y-2" data-testid="reason-split">
      <div className="flex items-center gap-2">
        <Checkbox id="split-enabled" data-testid="split-enabled" checked={split.enabled} onCheckedChange={(value) => split.setEnabled(value === true)} />
        <Label htmlFor="split-enabled" className="font-normal">Split across several reasons</Label>
      </div>
      {split.enabled && (
        <>
          {percentOnly ? <p className="text-xs text-muted-foreground" data-testid="split-percent-only">Bulk coding splits by percent</p> : <SplitModeChoice split={split} />}
          <ul className="grid gap-2">
            {split.rows.map((row) => (
              <SplitRowFields key={row.key} row={row} split={split} usableAt={usableAt} />
            ))}
          </ul>
          <p className="text-xs text-muted-foreground" data-testid="split-rule">
            {split.rows.length <= 2 && <span id={MIN_ROWS_ID}>{MIN_ROWS} </span>}
            {hintOf(split, numbers)}
          </p>
          {split.uncodedShare !== null && (
            <p className="text-sm text-muted-foreground" data-testid="split-uncoded-share">
              Uncoded share {percentOf(split.uncodedShare, 2)} % — from the PLA message; code it to account for it
            </p>
          )}
          <SplitBalanceText split={split} />
          <Button type="button" variant="secondary" size="sm" onClick={split.add}>
            Add reason
          </Button>
        </>
      )}
    </section>
  );
}
