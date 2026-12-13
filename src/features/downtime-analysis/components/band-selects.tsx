import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { BandSelect } from '@/features/pla-analytics/components/band-select';
import { REVISION_OPTIONS } from '@/features/pla-analytics/reports/revision-options';
import { classLabel, trendLabel } from '../model/band-summary';
import { SCHEDULE_FILTERS, TREND_GROUPS, type DowntimeFilters, type ScheduleFilter, type TrendGroup } from '../model/downtime-filters';

type Patch = (patch: Partial<DowntimeFilters>) => void;

const REVISIONS = ['approved', 'shown'] as const;
type Revision = (typeof REVISIONS)[number];

/** Line 2's selects have fixed widths (page 13 F2, as page 10's band), so the line keeps one row at 1440; full width in the phone sheet. */
export function ScheduleSelect({ value, onChange }: { value: ScheduleFilter; onChange: Patch }) {
  return <BandSelect id="downtime-class" label="Schedule class" value={value} options={SCHEDULE_FILTERS} labelOf={classLabel} onChange={(scheduleClass) => onChange({ scheduleClass })} widthClass="sm:w-36" />;
}

export function TrendSelect({ value, onChange }: { value: TrendGroup; onChange: Patch }) {
  return <BandSelect id="downtime-trend" label="Trend by" value={value} options={TREND_GROUPS} labelOf={trendLabel} onChange={(trendBy) => onChange({ trendBy })} widthClass="sm:w-32" />;
}

/** As on Reports and the PLA band: approved figures only, or the approved revision else the open draft. Same `approved` URL param. */
export function RevisionSelect({ approvedOnly, onChange }: { approvedOnly: boolean; onChange: Patch }) {
  return (
    <BandSelect<Revision>
      id="downtime-revision"
      label="Revision"
      value={approvedOnly ? 'approved' : 'shown'}
      options={REVISIONS}
      labelOf={(revision) => REVISION_OPTIONS[revision]}
      onChange={(revision) => onChange({ approvedOnly: revision === 'approved' })}
    />
  );
}

/** Micro-stops in the period figures (page 13 ruling 6): a checkbox whose label says what it does; no hover text. */
export function MicroStopsToggle({ checked, onChange }: { checked: boolean; onChange: Patch }) {
  return (
    <div className="flex h-8 items-center gap-2 text-[13px]">
      <Checkbox id="downtime-micro" checked={checked} onCheckedChange={(value) => onChange({ includeMicroStops: value === true })} />
      <Label htmlFor="downtime-micro">Include micro-stops</Label>
    </div>
  );
}
