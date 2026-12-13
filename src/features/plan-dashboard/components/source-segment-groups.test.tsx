import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { SourceSegmentGroups } from './source-segment-groups';

const segment = (from: string, to: string) => ({ source: 'pi_counter', from, to, quantity: null, method: 'counter_delta', quality: 'missing' as const });

describe('source segment groups (page 10 check; compact since P02)', () => {
  it('one segment reads "1 segment"; the summary names the source and the counts only', () => {
    render(<SourceSegmentGroups segments={[segment('2026-10-28T20:30:00.000Z', '2026-10-29T20:30:00.000Z')]} uom="t" timezone="Asia/Tehran" signalName={() => 'EXT1-Throughput'} />);
    const summary = screen.getByTestId('segment-group').querySelector('summary');
    expect(summary).toHaveTextContent(/^PI counter · 1 segment \(1 missing\)$/);
  });

  it('several segments read "segments"', () => {
    render(<SourceSegmentGroups segments={[segment('2026-10-28T20:30:00.000Z', '2026-10-29T08:30:00.000Z'), segment('2026-10-29T08:30:00.000Z', '2026-10-29T20:30:00.000Z')]} uom="t" timezone="Asia/Tehran" signalName={() => 'EXT1-Throughput'} />);
    expect(screen.getByTestId('segment-group-summary')).toHaveTextContent(/· 2 segments \(2 missing\)/);
  });
});
