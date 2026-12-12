import { useId } from 'react';
import { Button } from '@/features/ux-kit/controls/button';
import { Input } from '@/features/ux-kit/controls/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { Field } from '../components/field';
import { NativeSelect } from '../components/native-select';
import { SOURCE_CLASS_OPTIONS, SOURCE_OPTIONS, type EntryValues } from './hierarchy-form';

export interface HierarchyEntryFieldsProps {
  index: number;
  count: number;
  entry: EntryValues;
  error?: string;
  onChange: (next: EntryValues) => void;
  onMove: (to: number) => void;
  onRemove: () => void;
}

function CrossBoundary({ index, entry, set }: { index: number; entry: EntryValues; set: (next: Partial<EntryValues>) => void }) {
  const stockId = useId();
  return (
    <div className="grid gap-3 border-l-2 pl-4 sm:col-span-2 sm:grid-cols-3">
      <div className="flex items-center gap-2 sm:col-span-3">
        <Switch id={stockId} checked={entry.inventoryChangeAccounted} onCheckedChange={(on) => set({ inventoryChangeAccounted: on })} data-testid={`authority-entry-stock-${index}`} />
        <Label htmlFor={stockId}>The record already includes the stock change between the boundaries (otherwise it is never a substitute)</Label>
      </div>
      <Field id={`authority-entry-lag-${index}`} label="Lag (seconds)" hint="Signal sources only">
        <Input id={`authority-entry-lag-${index}`} inputMode="numeric" value={entry.lagSeconds} onChange={(e) => set({ lagSeconds: e.target.value })} />
      </Field>
      <div className="sm:col-span-2">
        <Field id={`authority-entry-evidence-${index}`} label="Evidence">
          <Input id={`authority-entry-evidence-${index}`} maxLength={500} value={entry.evidenceRef} onChange={(e) => set({ evidenceRef: e.target.value })} data-testid={`authority-entry-evidence-${index}`} />
        </Field>
      </div>
    </div>
  );
}

/** Move up / Move down / Remove as ghost buttons; a disabled one says why beside it (page 58 ruling 12). */
function RankCommands({ index, count, onMove, onRemove }: Pick<HierarchyEntryFieldsProps, 'index' | 'count' | 'onMove' | 'onRemove'>) {
  const ids = { up: useId(), down: useId(), remove: useId() };
  const first = index === 0;
  const last = index === count - 1;
  const only = count === 1;
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 sm:col-span-2">
      <Button variant="ghost" disabled={first} aria-describedby={first ? ids.up : undefined} onClick={() => onMove(index - 1)}>
        Move up
      </Button>
      <DisabledReason id={ids.up} reason={first ? 'Already first.' : null} />
      <Button variant="ghost" disabled={last} aria-describedby={last ? ids.down : undefined} onClick={() => onMove(index + 1)}>
        Move down
      </Button>
      <DisabledReason id={ids.down} reason={last ? 'Already last.' : null} />
      <Button variant="ghost" disabled={only} aria-describedby={only ? ids.remove : undefined} onClick={onRemove}>
        Remove
      </Button>
      <DisabledReason id={ids.remove} reason={only ? 'A version needs at least one source.' : null} />
    </div>
  );
}

/**
 * One ranked source as a titled part without a frame (page 58 ruling 12): kind, source, optional signal and its boundary
 * in two columns at 40 px, the cross-boundary switch with its fields indented, then the rank's commands.
 */
export function HierarchyEntryFields({ index, count, entry, error, onChange, onMove, onRemove }: HierarchyEntryFieldsProps) {
  const set = (next: Partial<EntryValues>) => onChange({ ...entry, ...next });
  const format = useNumberFormat();
  const crossId = useId();
  return (
    <fieldset className="min-w-0 border-t pt-3 first:border-t-0 first:pt-0" data-testid="authority-entry">
      <legend className="float-left mb-1 w-full p-0 text-sm font-semibold">Rank {format.number(index + 1)}</legend>
      <div className="clear-both grid gap-3 pt-1 sm:grid-cols-2">
        <Field id={`authority-entry-class-${index}`} label="Kind">
          <NativeSelect id={`authority-entry-class-${index}`} size="form" value={entry.sourceClass} onChange={(v) => set({ sourceClass: v })} options={SOURCE_CLASS_OPTIONS} />
        </Field>
        <Field id={`authority-entry-source-${index}`} label="Source">
          <NativeSelect id={`authority-entry-source-${index}`} size="form" value={entry.source} onChange={(v) => set({ source: v })} options={SOURCE_OPTIONS} />
        </Field>
        <Field id={`authority-entry-signal-${index}`} label="Signal (optional)" hint="Tag or topic of the one signal this rank reads">
          <Input id={`authority-entry-signal-${index}`} maxLength={500} value={entry.signalSourceKey} onChange={(e) => set({ signalSourceKey: e.target.value })} data-testid={`authority-entry-signal-${index}`} />
        </Field>
        <Field id={`authority-entry-boundary-${index}`} label="Boundary of this source" error={error}>
          <Input id={`authority-entry-boundary-${index}`} value={entry.boundary} onChange={(e) => set({ boundary: e.target.value })} />
        </Field>
        <div className="flex items-center gap-2 sm:col-span-2">
          <Switch id={crossId} checked={entry.crossBoundary} onCheckedChange={(on) => set({ crossBoundary: on })} data-testid={`authority-entry-cross-${index}`} />
          <Label htmlFor={crossId}>Measured at another boundary (declare how it is brought to the boundary the ranked sources stand for)</Label>
        </div>
        {entry.crossBoundary && <CrossBoundary index={index} entry={entry} set={set} />}
        <RankCommands index={index} count={count} onMove={onMove} onRemove={onRemove} />
      </div>
    </fieldset>
  );
}
