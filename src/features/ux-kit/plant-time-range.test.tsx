import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from '@testing-library/react';
import { PlantTimeRange } from './plant-time-range';

const FROM = '2026-10-17T02:30:00.000Z';
const TO = '2026-10-18T02:30:00.000Z';

describe('PlantTimeRange (opt-in short, page 33 ruling 7)', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-11-13T08:00:00Z'));
  });
  afterEach(() => vi.useRealTimers());

  it('short: the plant form "17 Oct 06:00 – 18 Oct 06:00" with both full instants in the title', () => {
    const { container } = render(<PlantTimeRange short from={FROM} to={TO} tz="Asia/Tehran" />);
    const range = container.firstElementChild as HTMLElement;
    expect(range.textContent).toBe('17 Oct 06:00 – 18 Oct 06:00');
    expect(range.getAttribute('title')).toMatch(/2026-10-17 06:00.*2026-10-18 06:00/);
    expect(container.querySelectorAll('time')).toHaveLength(2);
  });

  it('short: the year when the range is outside the current plant year', () => {
    const { container } = render(<PlantTimeRange short from="2025-03-01T02:30:00.000Z" to="2025-03-02T02:30:00.000Z" tz="Asia/Tehran" />);
    expect(container.textContent).toBe('1 Mar 2025 06:00 – 2 Mar 2025 06:00');
  });

  it('short: an open end reads its label', () => {
    const { container } = render(<PlantTimeRange short from={FROM} to={null} tz="Asia/Tehran" openLabel="open-ended" />);
    expect(container.textContent).toBe('17 Oct 06:00 – open-ended');
  });

  it('without short: unchanged entry form with its arrow', () => {
    const { container } = render(<PlantTimeRange from={FROM} to={TO} tz="Asia/Tehran" withZone={false} />);
    expect(container.textContent).toBe('2026-10-17 06:00 → 2026-10-18 06:00');
  });
});
