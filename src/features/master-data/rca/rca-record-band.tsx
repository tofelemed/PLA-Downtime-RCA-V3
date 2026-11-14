import { useLocation, useNavigate } from 'react-router-dom';
import { ObjectSearchSelect, PageBand } from '@/features/ux-kit/band';
import { returnTargetOf, withReturnTo } from '@/features/ux-kit/page-layout';
import type { RecordResource } from '../api/record-resource';
import { useRecordLookup } from '../api/use-record-queries';
import { mayLeave } from '../hooks/may-leave';

/** A template or checklist as the band names it. */
interface NamedRecord {
  id: string;
  name: string;
}

export interface RcaRecordBandProps {
  source: RecordResource;
  /** the band's and the field's name: "Template", "Checklist" */
  label: string;
  /** the open record (its name shows while the list loads) */
  current: NamedRecord;
  /** the address of another record of the same kind */
  pathOf: (id: string) => string;
  /** the form holds unsaved edits: choosing another record asks first */
  dirty: boolean;
}

/**
 * The RCA template / checklist object band (page 54 ruling 13, W18): one single-choice search field over every record
 * of the kind, active and retired, by name; choosing opens it (the list address in `?back=` kept), after the
 * unsaved-changes question. Below 640 px one summary button with the record's name.
 */
export function RcaRecordBand({ source, label, current, pathOf, dirty }: RcaRecordBandProps) {
  const navigate = useNavigate();
  const { search } = useLocation();
  const records = useRecordLookup<NamedRecord>(source, { status: 'all', sort: 'name' });
  const options = records.items.map((record) => ({ value: record.id, label: record.name }));
  const back = returnTargetOf(search, ['/master-data/rca']);
  const open = async (id: string | undefined) => {
    if (!id || id === current.id || !(await mayLeave(dirty))) return;
    navigate(back ? withReturnTo(pathOf(id), back) : pathOf(id));
  };
  return (
    <PageBand label={label} summary={current.name} testId="rca-record-band">
      <ObjectSearchSelect
        mode="single"
        size="band"
        widthClass="sm:w-80"
        label={label}
        allLabel={current.name}
        selectedLabel={current.name}
        options={options}
        selected={[current.id]}
        onChange={(next) => void open(next[0])}
        testId="rca-record-select"
      />
    </PageBand>
  );
}
