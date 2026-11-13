import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { SourceSegmentGroups } from './source-segment-groups';

const segment = (from: string, to: string) => ({ source: 'pi_counter', from, to, quantity: null, method: 'counter_delta', quality: 'missing' as const });

describe('source segment groups (page 10 check)', () => {
  it('one segment reads "1 segment"; a day-long span names its dates, not "00:00 → 00:00"', () => {
    render(<SourceSegmentGroups segments={[segment('2026-10-28T20:30:00.000Z', '2026-10-29T20:30:00.000Z')]} uom="t" timezone="Asia/Tehran" coverageText="0 %" signalName={() => 'EXT1-Throughput'} />);
    const summary = screen.getByTestId('segment-group').querySelector('summary');
    expect(summary).toHaveTextContent(/· 1 segment \(1 missing\)/);
    expect(summary).toHaveTextContent(/29 Oct 00:00 → 30 Oct 00:00/);
  });

  it('several segments read "segments"', () => {
    render(<SourceSegmentGroups segments={[segment('2026-10-28T20:30:00.000Z', '2026-10-29T08:30:00.000Z'), segment('2026-10-29T08:30:00.000Z', '2026-10-29T20:30:00.000Z')]} uom="t" timezone="Asia/Tehran" coverageText="0 %" signalName={() => 'EXT1-Throughput'} />);
    expect(screen.getByTestId('segment-group-summary')).toHaveTextContent(/· 2 segments \(2 missing\)/);
  });
});
