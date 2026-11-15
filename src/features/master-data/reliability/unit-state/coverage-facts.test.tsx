import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { StateCoverage } from '@/api/v2/types/reliability';
import type { ReliabilityFormat } from '../shared/use-reliability-format';
import { CoverageFacts } from './coverage-facts';

const FORMAT: ReliabilityFormat = {
  timezone: 'UTC',
  dateTime: (iso) => iso ?? '',
  shortDateTime: (iso) => iso ?? '',
  number: (value) => String(value),
  percent: (value, digits) => `${value.toFixed(digits)} %`,
  duration: (seconds) => `${seconds} s`,
};

const UNKNOWN_ONLY: StateCoverage = {
  scheduledSeconds: 604800,
  runningSeconds: 0,
  knownStoppedSeconds: 0,
  unknownSeconds: 604800,
  coverage: 0,
  availabilityLower: 0,
  availabilityUpper: 1,
  knownTimeAvailability: null,
  secondsByState: {},
};

// UI review 51 (15 Nov): absence words, never a bare dash, when a ratio has no time to stand on
describe('unit state coverage facts', () => {
  it('no observed time: "Not computed: no observed time", without the certified-availability note', () => {
    render(<CoverageFacts coverage={UNKNOWN_ONLY} format={FORMAT} />);
    const facts = screen.getByTestId('coverage-facts');
    expect(facts).toHaveTextContent('Not computed: no observed time');
    expect(facts).not.toHaveTextContent('—');
    expect(facts).not.toHaveTextContent('not the certified availability');
  });

  it('no scheduled time: "Not computed: no scheduled time" for the data coverage', () => {
    render(<CoverageFacts coverage={{ ...UNKNOWN_ONLY, scheduledSeconds: 0, unknownSeconds: 0, coverage: null, availabilityLower: null, availabilityUpper: null }} format={FORMAT} />);
    expect(screen.getByTestId('coverage-facts')).toHaveTextContent('Not computed: no scheduled time');
  });

  it('observed time: the ratio with its note', () => {
    render(<CoverageFacts coverage={{ ...UNKNOWN_ONLY, knownTimeAvailability: 0.9 }} format={FORMAT} />);
    expect(screen.getByTestId('coverage-facts')).toHaveTextContent('90.0 % (not the certified availability)');
  });
});
