import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ObjectSearchSelect, PageBand } from '@/features/ux-kit/band';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';
import { RETURN_PARAM, withReturnTo } from '@/features/ux-kit/page-layout';
import type { MasterUnitView } from '../api/master-data-types';
import { UNITS } from '../api/record-resource';
import { useRecordLookup } from '../api/use-record-queries';
import { LifecycleActions } from '../components/lifecycle-actions';
import { RecordStatusBadge } from '../components/record-status-badge';
import type { RecordListLink } from '../hooks/record-save-result';
import { useUnitLiveText } from './unit-live';
import { codeNameLabel } from '@/features/ux-kit/format/code-name';

export interface UnitBandProps {
  /** the shown unit; null while it loads or failed */
  unit: MasterUnitView | null;
  /** where the unit was opened from: the list as it was left, or Plant hierarchy */
  back: RecordListLink;
  canWrite: boolean;
}

const RETIRE_NOTE = 'Its shifts and periods after now are removed; history stays. Events, plans and profiles keep this unit; it can no longer be chosen for new records. A unit with active assets, or with an approved period after now, cannot be retired.';

/** The plant's active units as "Name · CODE", plus the shown unit when it is retired (it is not among them). */
function useUnitOptions(unit: MasterUnitView | null) {
  const units = useRecordLookup<MasterUnitView>(UNITS, { status: 'active', sort: 'code' });
  const listed = unit === null || units.items.some((item) => item.id === unit.id) ? units.items : [...units.items, unit];
  return listed.map((item) => ({ value: item.id, label: codeNameLabel(item) }));
}

/** Another unit's page, keeping the way back the page was opened with. */
function useOpenUnit() {
  const navigate = useNavigate();
  const back = new URLSearchParams(useLocation().search).get(RETURN_PARAM);
  return (id: string) => {
    const path = `/master-data/units/${encodeURIComponent(id)}`;
    navigate(back ? withReturnTo(path, back) : path);
  };
}

/** Retire / Restore (writers) and the flat way back ("Production units ↗" or "Plant hierarchy ↗"). */
function BandEnd({ unit, back, canWrite }: UnitBandProps) {
  return (
    <>
      {unit && canWrite && <LifecycleActions source={UNITS} id={unit.id} retired={unit.retiredAt !== null} kind="unit" name={unit.name} retireNote={RETIRE_NOTE} />}
      <Link to={back.to} className="text-sm font-medium text-primary hover:underline">
        {back.label}
        <ExitGlyph />
      </Link>
    </>
  );
}

/**
 * The unit page's band (page 46 ruling 2): the unit selector (the field shows the name), its status, and at the far
 * end Retire / Restore and the way back. Below 640 px it folds into one button ("HDPE Extruder 1 · Active").
 */
export function UnitBand({ unit, back, canWrite }: UnitBandProps) {
  const options = useUnitOptions(unit);
  const open = useOpenUnit();
  const liveText = useUnitLiveText();
  const status = unit && (unit.retiredAt !== null ? 'Retired' : 'Active');
  const summary = unit ? `${unit.name} · ${status}` : 'Loading unit…';
  return (
    <PageBand label="Production unit" summary={summary} end={<BandEnd unit={unit} back={back} canWrite={canWrite} />} testId="unit-band">
      <ObjectSearchSelect
        mode="single"
        label="Production unit"
        allLabel={unit ? unit.name : 'Loading unit…'}
        selectedLabel={unit?.name}
        options={options}
        selected={unit ? [unit.id] : []}
        onChange={(next) => next[0] && open(next[0])}
        testId="unit-select"
      />
      {unit && (
        // centred on the 40 px field, not on the band's bottom line (UI review 46.8)
        <span className="self-center" data-testid="record-badge">
          <RecordStatusBadge retired={unit.retiredAt !== null} />
        </span>
      )}
      {unit && <span className="self-center text-sm text-muted-foreground" data-testid="unit-live">{liveText(unit)}</span>}
    </PageBand>
  );
}
