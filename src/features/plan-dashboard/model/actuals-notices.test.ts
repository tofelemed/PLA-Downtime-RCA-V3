import { describe, expect, it } from 'vitest';
import type { PeriodDetailView } from '@/api/v2/types/periods';
import { actualsNotices, DECLARED_ACTUALS_NOTE } from './actuals-notices';

type Slice = PeriodDetailView['slices'][number];
type Finding = { code: string; severity: 'problem' | 'info' };
const slice = (productId: string, exceptions: Finding[]): Pick<Slice, 'productId' | 'actuals'> => ({ productId, actuals: { exceptions } as unknown as Slice['actuals'] });
const nameOf = (id: string) => ({ a: 'HDPE grade A', b: 'HDPE grade B' })[id] ?? id;

describe('the Actuals card’s one "!" (owner P02)', () => {
  it('nothing to say: no lines', () => {
    expect(actualsNotices([slice('a', [])], false, nameOf)).toEqual({ lines: [], tone: 'warning' });
  });

  it('the declared basis first, then each finding in words; a note stays amber', () => {
    const notices = actualsNotices([slice('a', [{ code: 'rejects_not_measured', severity: 'info' }])], true, nameOf);
    expect(notices).toEqual({ lines: [DECLARED_ACTUALS_NOTE, 'Note: Rejects are not measured'], tone: 'warning' });
  });

  it('a problem turns it red; with several products each finding names its product', () => {
    const notices = actualsNotices([slice('a', [{ code: 'no_data', severity: 'problem' }]), slice('b', [])], false, nameOf);
    expect(notices).toEqual({ lines: ['HDPE grade A: Problem: No readings in the period'], tone: 'danger' });
  });
});
