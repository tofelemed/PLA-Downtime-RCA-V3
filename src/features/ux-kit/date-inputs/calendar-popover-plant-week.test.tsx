import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';

const tenant = vi.hoisted(() => ({
  value: { data: undefined as { weekStart?: string } | undefined, isError: false, error: null as unknown, refetch: vi.fn() },
}));
vi.mock('@/features/settings/use-tenant-display-settings', () => ({ useActingTenant: () => tenant.value }));

const { CalendarPopover } = await import('./calendar-popover');

const open = () => {
  render(<CalendarPopover label="From" value="2026-10-15" onSelect={vi.fn()} calendar="gregorian" digits="latin" fallbackDate="2026-10-15" />);
  fireEvent.click(screen.getByRole('button', { name: 'Open calendar for From' }));
};

describe('CalendarPopover on the plant week (Task 1.6, 1.9 review fix 4)', () => {
  it('waits for the plant week start while the plant record loads', () => {
    tenant.value = { data: undefined, isError: false, error: null, refetch: vi.fn() };
    open();
    expect(screen.getByText('Loading the plant week…')).toBeInTheDocument();
  });

  it('a failed plant record shows the error with Retry, never an endless "Loading the plant week…"', () => {
    const refetch = vi.fn();
    tenant.value = { data: undefined, isError: true, error: new TypeError('Failed to fetch'), refetch };
    open();
    expect(screen.queryByText('Loading the plant week…')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Retry/ }));
    expect(refetch).toHaveBeenCalled();
  });
});
