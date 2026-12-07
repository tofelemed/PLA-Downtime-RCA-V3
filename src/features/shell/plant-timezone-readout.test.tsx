import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PlantTimezoneReadout } from './plant-timezone-readout';

const timezone = vi.hoisted(() => ({ value: { timezone: 'Asia/Tehran', source: 'plant', loading: false } }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => timezone.value }));

describe('PlantTimezoneReadout', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-15T12:00:00Z'));
  });
  afterEach(() => vi.useRealTimers());

  it('shows the zone and its UTC offset', () => {
    timezone.value = { timezone: 'Asia/Tehran', source: 'plant', loading: false };
    render(<PlantTimezoneReadout />);
    expect(screen.getByText('Asia/Tehran · UTC+03:30')).toBeInTheDocument();
  });

  it('says so, as a warning status hidden below md, when the zone is unknown', () => {
    timezone.value = { timezone: 'UTC', source: 'utc-fallback', loading: false };
    render(<PlantTimezoneReadout />);
    const status = screen.getByRole('status');
    expect(status).toHaveTextContent('Plant time zone unknown — times in UTC');
    expect(status).toHaveClass('text-warning', 'hidden', 'md:inline-flex');
    expect(status.querySelector('svg')).not.toBeNull();
  });

  it('below 768 px the warning stays as its glyph in warning tone, named by the full sentence (UI review 0.3)', () => {
    timezone.value = { timezone: 'UTC', source: 'utc-fallback', loading: false };
    render(<PlantTimezoneReadout />);
    const glyph = screen.getByRole('button', { name: 'Plant time zone unknown — times in UTC' });
    expect(glyph).toHaveClass('text-warning', 'md:hidden');
    expect(glyph).not.toHaveClass('hidden');
    expect(glyph.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });

  it('a known zone adds no glyph on phones (the readout may stay hidden there)', () => {
    timezone.value = { timezone: 'Asia/Tehran', source: 'plant', loading: false };
    render(<PlantTimezoneReadout />);
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('shows nothing while the plant clock is loading: no unknown-zone warning, no placeholder UTC zone', () => {
    timezone.value = { timezone: 'UTC', source: 'plant', loading: true };
    const { container } = render(<PlantTimezoneReadout />);
    expect(container).toBeEmptyDOMElement();
  });

  it.each([
    ['UTC', '2026-01-15T12:00:00Z', 'UTC · UTC+00:00'],
    ['Europe/Berlin', '2026-01-15T12:00:00Z', 'Europe/Berlin · UTC+01:00'],
    ['Europe/Berlin', '2026-07-15T12:00:00Z', 'Europe/Berlin · UTC+02:00'],
  ])('shows %s at %s as "%s" (zero offset and daylight saving)', (zone, now, expected) => {
    vi.setSystemTime(new Date(now));
    timezone.value = { timezone: zone, source: 'plant', loading: false };
    render(<PlantTimezoneReadout />);
    expect(screen.getByText(expected)).toBeInTheDocument();
  });
});
