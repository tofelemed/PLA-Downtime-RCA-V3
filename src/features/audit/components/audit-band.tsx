import { useId, type ReactNode } from 'react';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { FilterSelect, type FilterOption } from '@/features/admin/shared/filter-select';
import { PageBand } from '@/features/ux-kit/band';
import { DateRangeInput } from '@/features/ux-kit/date-inputs';
import { DebouncedSearchInput } from '@/features/ux-kit/debounced-search-input';
import { useShortForms } from '@/features/ux-kit/format/use-short-forms';
import { bandSummary, changesOnly, type AuditUrlFilters } from '../model/audit-filters';

export interface AuditBandProps {
  values: AuditUrlFilters;
  timezone: string;
  /** the Entries view: line 2 (search, action, record, the sign-ins switch) and the export at the far end */
  entries?: { actions: readonly FilterOption[]; entities: readonly FilterOption[]; exportButton: ReactNode };
  onChange: (patch: Partial<AuditUrlFilters>) => void;
}

const wordOf = (options: readonly FilterOption[], value: string, fallback: string) => options.find((option) => option.value === value)?.label ?? fallback;

/** "15 Oct – 14 Nov": the period's first and last plant day (`to` is the exclusive end). */
function usePeriodWords(values: AuditUrlFilters, timezone: string): string {
  const { shortDay } = useShortForms(timezone);
  const end = Date.parse(values.to);
  const last = Number.isNaN(end) ? values.to : new Date(end - 1).toISOString();
  return `${shortDay(values.from)} – ${shortDay(last)}`;
}

/** Line 2 of the Entries view: the search, Action and Record named by their options, and the sign-ins switch (Ask 63.2). */
function EntryFilters({ values, entries, onChange }: Required<Pick<AuditBandProps, 'entries'>> & Pick<AuditBandProps, 'values' | 'onChange'>) {
  const switchId = useId();
  return (
    <>
      <DebouncedSearchInput
        className="max-w-none sm:w-64 [&_input]:h-9"
        label="Search actions, records and details"
        placeholder="Search entries"
        value={values.q}
        onChange={(q) => onChange({ q })}
      />
      <FilterSelect label="Action" className="h-9" value={values.action} options={entries.actions} onChange={(action) => onChange({ action })} />
      <FilterSelect label="Record" className="h-9" value={values.entity} options={entries.entities} onChange={(entity) => onChange({ entity })} />
      <div className="flex min-h-9 items-center gap-2">
        <Switch id={switchId} checked={values.signins === '1'} onCheckedChange={(on) => onChange({ signins: on ? '1' : '' })} />
        <Label htmlFor={switchId} className="text-sm font-normal">
          Include sign-ins and views
        </Label>
      </div>
    </>
  );
}

/**
 * The audit log's band "Audit scope" (page 63 ruling 3), after the PLA band: line 1 the period (the window in force
 * shown); on Entries, line 2 the search, Action, Record and the sign-ins switch, and "Export CSV" at the far end. Below
 * 640 px one button reads "15 Oct – 14 Nov · All actions · All records · Changes only".
 */
export function AuditBand({ values, timezone, entries, onChange }: AuditBandProps) {
  const period = usePeriodWords(values, timezone);
  const summary = entries
    ? bandSummary(period, wordOf(entries.actions, values.action, 'All actions'), wordOf(entries.entities, values.entity, 'All records'), changesOnly(values))
    : period;
  const second = entries ? { label: 'Entry filters', summary, content: <EntryFilters values={values} entries={entries} onChange={onChange} /> } : undefined;
  return (
    <PageBand label="Audit scope" summary={summary} second={second} end={entries?.exportButton} testId="audit-filters">
      <div className="contents [&_input]:w-28">
        <DateRangeInput
          label="Period"
          toLabel="To"
          calendarPicker
          textEntry
          toolbar
          value={{ from: values.from || null, to: values.to || null }}
          timeZone={timezone}
          onChange={(range) => {
            if (range.from && range.to) onChange({ from: range.from, to: range.to });
          }}
        />
      </div>
    </PageBand>
  );
}
