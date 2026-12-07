import { SOURCE_AUTHORITY_DEFAULT } from '../../../periods/policy-bodies';
import { selectAuthority } from './authority';
import { manualCandidate } from './manual-candidate';
import { PeriodOutputEvent } from './output-distribution';

const DAY_SHIFT = {
  from: new Date('2026-11-03T02:30:00Z'),
  to: new Date('2026-11-03T14:30:00Z'),
};

const output = (
  sourceKind: PeriodOutputEvent['sourceKind'],
  from: string,
  to: string,
  quantity: string,
): PeriodOutputEvent => ({
  identity: `${sourceKind ?? 'unknown'}-${from}`,
  revision: 1,
  start: new Date(from),
  end: new Date(to),
  quantity,
  rejects: null,
  uom: 't',
  sourceKind,
});

const manualOutput = (from: string, to: string, quantity: string) =>
  output('manual', from, to, quantity);

describe('manualCandidate (3.9, I06)', () => {
  it('a manual primary uses people-entered output: 321.4 t over the Day shift (I06)', () => {
    const selection = selectAuthority(
      { ...SOURCE_AUTHORITY_DEFAULT, primarySource: 'manual' },
      {
        candidates: {
          manual: manualCandidate(
            [
              manualOutput(
                '2026-11-03T02:30:00Z',
                '2026-11-03T14:30:00Z',
                '321.4',
              ),
            ],
            DAY_SHIFT,
            true,
            [],
          ),
        },
        ambiguous: [],
      },
      DAY_SHIFT,
    );
    expect(selection).toMatchObject({
      role: 'primary',
      selected: { source: 'manual', method: 'output_events' },
    });
    expect(selection.selected?.quantity?.toString()).toBe('321.4');
  });

  it('reads only manual output events; feed output is not part of it', () => {
    const candidate = manualCandidate(
      [
        manualOutput('2026-11-03T02:30:00Z', '2026-11-03T08:30:00Z', '150'),
        output('source', '2026-11-03T08:30:00Z', '2026-11-03T14:30:00Z', '170'),
        output(null, '2026-11-03T08:30:00Z', '2026-11-03T14:30:00Z', '9'),
      ],
      DAY_SHIFT,
      true,
      [],
    );
    expect(candidate).toMatchObject({
      source: 'manual',
      label: 'manual',
      method: 'output_events',
      available: true,
    });
    expect(candidate.quantity?.toString()).toBe('150');
  });

  it('no manual output in the window → not available', () => {
    const candidate = manualCandidate(
      [output('source', '2026-11-03T02:30:00Z', '2026-11-03T14:30:00Z', '1')],
      DAY_SHIFT,
      true,
      [],
    );
    expect(candidate.available).toBe(false);
    expect(candidate.quantity).toBeNull();
  });
});
