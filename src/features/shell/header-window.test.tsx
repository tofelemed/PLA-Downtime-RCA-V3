import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LocalDateRange } from '@/features/ux-kit/date-inputs';
import { GlobalWindowProvider, useGlobalWindow } from '@/features/ux-kit/global-window';

/** The server cuts the picked days (Task 1.8b): 06:00 Asia/Tehran = 02:30 UTC; the asked days are recorded. */
const asked = vi.hoisted(() => ({ days: [] as LocalDateRange[] }));
vi.mock('@/features/ux-kit/use-picked-plant-days', () => ({
  usePickedPlantDays: (onWindow: (window: { from: string; to: string }) => void) => ({
    pick: (days: LocalDateRange) => {
      asked.days.push(days);
      const after = new Date(Date.parse(`${days.end}T02:30:00.000Z`) + 86_400_000).toISOString();
      onWindow({ from: `${days.start}T02:30:00.000Z`, to: after });
    },
    refused: null,
  }),
}));

/** The calendar field itself is the date kit's (its own tests); here a picked day is the field's value. */
vi.mock('@/features/ux-kit/date-inputs', () => ({
  DatePickerField: ({ label, value, onChange, testId }: { label: string; value: string; onChange: (isoDate: string) => void; testId?: string }) => (
    <input aria-label={label} value={value} onChange={(event) => onChange(event.target.value)} data-testid={testId} />
  ),
}));

const { HeaderWindow } = await import('./header-window');

function WindowedPage() {
  const { key, offset, custom } = useGlobalWindow();
  return <span data-testid="page-window">{custom ? `${custom.from}|${custom.to}` : `${key}:${offset}`}</span>;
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

const pickDay = (testId: string, isoDate: string) => fireEvent.change(screen.getByTestId(testId), { target: { value: isoDate } });

describe('HeaderWindow (owner P01 D2; custom range, owner 13 Dec 2026 round 3)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    asked.days = [];
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-12T08:00:00Z'));
  });
  afterEach(() => vi.useRealTimers());

  it('is hidden when no open page reads the window', () => {
    renderHeader(false);
    expect(screen.queryByTestId('header-window')).toBeNull();
  });

  it('the preset drives the page; no ‹ › stepper or range text beside it', () => {
    renderHeader();
    const select = screen.getByRole('combobox', { name: 'Time window' });
    expect(select).toHaveDisplayValue('30 days');
    fireEvent.change(select, { target: { value: '1y' } });
    expect(screen.getByTestId('page-window')).toHaveTextContent('1y:0');
    expect(screen.queryByRole('button', { name: 'Earlier window' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Later window' })).toBeNull();
    expect(screen.queryByTestId('header-window-range')).toBeNull();
    expect(screen.getByTestId('header-custom-range')).toHaveTextContent('Custom range');
    expect(screen.queryByTestId('header-custom-clear')).toBeNull();
  });

  it('Custom range: From and To from the calendar, Apply sends the server-cut days to every page; the button reads them and × goes back', async () => {
    renderHeader();
    await userEvent.click(screen.getByTestId('header-custom-range'));
    expect(screen.getByTestId('header-custom-apply')).toBeDisabled();
    pickDay('header-custom-from', '2026-11-12');
    pickDay('header-custom-to', '2026-11-20');
    await userEvent.click(screen.getByTestId('header-custom-apply'));
    expect(asked.days).toEqual([{ start: '2026-11-12', end: '2026-11-20' }]);
    await waitFor(() => expect(screen.getByTestId('page-window')).toHaveTextContent('2026-11-12T02:30:00.000Z|2026-11-21T02:30:00.000Z'));
    expect(screen.getByTestId('header-custom-range')).toHaveTextContent('12 – 20 Nov 2026');
    expect(screen.queryByTestId('header-custom-apply')).toBeNull();
    await userEvent.click(screen.getByTestId('header-custom-clear'));
    expect(screen.getByTestId('page-window')).toHaveTextContent('30d:0');
    expect(screen.getByTestId('header-custom-range')).toHaveTextContent('Custom range');
  });

  it('choosing a preset while a custom range is in force drops it', () => {
    window.localStorage.setItem('tf.global-window-custom', JSON.stringify({ from: '2026-11-12T02:30:00.000Z', to: '2026-11-21T02:30:00.000Z', start: '2026-11-12', end: '2026-11-20' }));
    renderHeader();
    const select = screen.getByRole('combobox', { name: 'Time window' }) as HTMLSelectElement;
    expect(select.value).toBe('');
    fireEvent.change(select, { target: { value: '30d' } });
    expect(screen.getByTestId('page-window')).toHaveTextContent('30d:0');
    expect(screen.queryByTestId('header-custom-clear')).toBeNull();
  });
});
