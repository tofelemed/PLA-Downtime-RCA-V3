import { useMemo, useState } from 'react';
import { useRcaLinks } from '@/api/v2/queries/rca-cases';
import { useLinkTargetToRca } from '@/api/v2/queries/rca-commands';
import type { RcaLinkType } from '@/api/v2/types/rca';
import { Button } from '@/features/ux-kit/controls/button';
import { Input } from '@/features/ux-kit/controls/input';
import { Label } from '@/components/ui/label';
import { SELECT_CLASS } from '@/features/pla-analytics/components/filter-classes';
import { FriendlyErrorAlert } from '@/features/ux-kit/errors';
import { FormField } from '@/features/ux-kit/form-field';
import { FormPart } from '@/features/ux-kit/form-part';
import { hasWindow, linkedLossLineKeys, type LinkPickerFilters } from '../model/link-picker';
import { LINK_TYPE_LABELS } from '../model/rca-labels';
import { useRcaFormat } from '../use-rca-format';
import { EventLinkPicker } from './event-link-picker';
import { LinkPickerFiltersBar } from './link-picker-filters-bar';
import type { PickerProps } from './link-row-button';
import { LossLinePicker } from './loss-line-picker';
import { OccurrencePicker } from './occurrence-picker';
import { RawReferenceForm } from './raw-reference-form';
import { useLinkPickerFilters } from './use-link-picker-filters';

const PICKER_TYPES = ['event', 'loss_line', 'occurrence', 'work_order'] as const;
type PickerType = (typeof PICKER_TYPES)[number];

const SEARCH_LABELS: Readonly<Record<Exclude<PickerType, 'work_order'>, string>> = {
  event: 'Search event descriptions',
  loss_line: 'Search reason or cause event',
  occurrence: 'Search event descriptions',
};

function WorkOrderField({ busy, onLink }: { busy: boolean; onLink: (targetId: string) => Promise<boolean> }) {
  const [number, setNumber] = useState('');
  return (
    <div className="flex flex-wrap items-end gap-2">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="link-work-order">Work order number</Label>
        <Input id="link-work-order" className="w-64" value={number} onChange={(e) => setNumber(e.target.value)} />
      </div>
      <Button type="button" disabled={number.trim() === '' || busy} onClick={() => void onLink(number.trim()).then((ok) => ok && setNumber(''))}>
        Link
      </Button>
    </div>
  );
}

function LinkTypeField({ value, onChange }: { value: PickerType; onChange: (type: PickerType) => void }) {
  return (
    <FormField id="link-type" label="Link">
      <select id="link-type" className={`${SELECT_CLASS} w-full sm:w-56`} value={value} onChange={(e) => onChange(PICKER_TYPES.find((type) => type === e.target.value) ?? 'event')}>
        {PICKER_TYPES.map((type) => (
          <option key={type} value={type}>
            {LINK_TYPE_LABELS[type]}
          </option>
        ))}
      </select>
    </FormField>
  );
}

/** "Linked." / "Already linked." after a pick, or why the link was refused. */
function LinkFeedback({ message, error }: { message: string | null; error: unknown }) {
  return (
    <>
      {message && (
        <p role="status" className="text-sm text-muted-foreground">
          {message}
        </p>
      )}
      {error ? <FriendlyErrorAlert error={error} /> : null}
    </>
  );
}

interface PickerFinderProps {
  linkType: Exclude<PickerType, 'work_order'>;
  filters: ReturnType<typeof useLinkPickerFilters>;
  picker: PickerProps & { filters: LinkPickerFilters };
  linkedKeys: ReadonlySet<string>;
}

/** The search filters of a picker, then its server list. */
function PickerFinder({ linkType, filters, picker, linkedKeys }: PickerFinderProps) {
  return (
    <>
      <LinkPickerFiltersBar
        idPrefix={`link-${linkType}`}
        value={filters.value}
        onChange={filters.onChange}
        searchLabel={SEARCH_LABELS[linkType]}
        windowError={hasWindow(filters.value) || linkType !== 'occurrence' ? null : 'Choose a From day on or before the To day.'}
      />
      {linkType === 'event' && <EventLinkPicker {...picker} />}
      {linkType === 'loss_line' && <LossLinePicker {...picker} linkedKeys={linkedKeys} />}
      {linkType === 'occurrence' && <OccurrencePicker {...picker} />}
    </>
  );
}

/**
 * Adds a link, in its own card (page 19 ruling 40): part "What to link" (the link type), then part "Find it" — events,
 * approved loss lines and stop occurrences picked from server searches (unit, reason, window, text; default window 30
 * days around the trigger event), work orders by number. A raw reference stays available under "Advanced".
 */
export function AddLinkForm({ rcaId }: { rcaId: string }) {
  const link = useLinkTargetToRca();
  const links = useRcaLinks(rcaId);
  const { timezone } = useRcaFormat();
  const filters = useLinkPickerFilters(links.data, timezone);
  const [linkType, setLinkType] = useState<PickerType>('event');
  const [message, setMessage] = useState<string | null>(null);
  const linkedIds = useMemo(() => new Set((links.data ?? []).map((item) => item.targetId)), [links.data]);
  const linkedKeys = useMemo(() => linkedLossLineKeys(links.data ?? []), [links.data]);
  const submit = async (type: RcaLinkType, targetId: string): Promise<boolean> => {
    setMessage(null);
    const result = await link.submit({ rcaId, body: { linkType: type, targetId } }).catch(() => null);
    if (!result) return false;
    setMessage(result.created ? 'Linked.' : 'Already linked.');
    return true;
  };
  const pick = (targetId: string) => void submit(linkType, targetId);
  const picker = { onLink: pick, busy: link.isPending, linkedIds, filters: filters.value };
  return (
    <div className="space-y-4" data-testid="add-link">
      <FormPart title="What to link">
        <LinkTypeField value={linkType} onChange={setLinkType} />
      </FormPart>
      <FormPart title="Find it">
        <div className="min-w-0 space-y-3 sm:col-span-2">
          {linkType === 'work_order' ? (
            <WorkOrderField busy={link.isPending} onLink={(targetId) => submit('work_order', targetId)} />
          ) : (
            <PickerFinder linkType={linkType} filters={filters} picker={picker} linkedKeys={linkedKeys} />
          )}
        </div>
      </FormPart>
      <LinkFeedback message={message} error={link.error} />
      <RawReferenceForm busy={link.isPending} onLink={submit} />
    </div>
  );
}
