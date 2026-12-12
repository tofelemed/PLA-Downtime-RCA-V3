import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GlobalWindowProvider, useGlobalWindow } from '@/features/ux-kit/global-window';

const zone = vi.hoisted(() => ({ value: { timezone: 'Asia/Tehran', source: 'plant' } as { timezone: string; source: string } }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => zone.value }));

const { HeaderWindow } = await import('./header-window');

function WindowedPage() {
  const { key, offset } = useGlobalWindow();
  return <span data-testid="page-window">{`${key}:${offset}`}</span>;
}

function renderHeader(withPage = true) {
  return render(
    <MemoryRouter>
      <GlobalWindowProvider>
        <HeaderWindow />
        {withPage && <WindowedPage />}
      </GlobalWindowProvider>
    </MemoryRouter>,
  );
}

describe('HeaderWindow (owner P01 D2, D7)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-12T08:00:00Z'));
    zone.value = { timezone: 'Asia/Tehran', source: 'plant' };
  });
  afterEach(() => vi.useRealTimers());

  it('is hidden when no open page reads the window', () => {
    renderHeader(false);
    expect(screen.queryByTestId('header-window')).toBeNull();
  });

  it('the preset drives the page; the range is in plant dates and the zone is named once', () => {
    renderHeader();
    const select = screen.getByRole('combobox', { name: 'Time window' });
    expect(select).toHaveDisplayValue('30 days');
    expect(screen.getByTestId('header-window-range')).toHaveTextContent('12 Nov – 12 Dec 2026');
    expect(screen.getAllByText('Asia/Tehran')).toHaveLength(1);
    fireEvent.change(select, { target: { value: '1y' } });
    expect(screen.getByTestId('page-window')).toHaveTextContent('1y:0');
  });

  it('‹ steps a window back, › is disabled at now with its reason, and Now returns', () => {
    renderHeader();
    const later = screen.getByRole('button', { name: 'Later window' });
    expect(later).toBeDisabled();
    expect(later).toHaveAttribute('title', 'The window already ends now');
    expect(screen.queryByRole('button', { name: 'Now' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Earlier window' }));
    expect(screen.getByTestId('page-window')).toHaveTextContent('30d:1');
    expect(later).toBeEnabled();
    fireEvent.click(screen.getByRole('button', { name: 'Now' }));
    expect(screen.getByTestId('page-window')).toHaveTextContent('30d:0');
  });

  it('says when the plant has no zone set', () => {
    zone.value = { timezone: 'UTC', source: 'fallback' };
    renderHeader();
    expect(screen.getByTestId('header-window-zone')).toHaveTextContent('UTC (plant zone not set)');
  });
});
