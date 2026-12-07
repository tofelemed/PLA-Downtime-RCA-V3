import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { MonthCloseView } from '@/api/v2/types/month-close';
import { hdpeClockView } from '@/test/plant-clock-view';
import { jsonResponse, stubV2Fetch } from '@/test/v2-fetch';
import { monthLabelOf } from '../model/month-label';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));

const { MonthNav } = await import('./month-nav');

/** The month the close page shows (Shahrivar 1405, older than the server's current month); only the keys month-nav reads. */
const VIEW = { monthKey: '1405-06', calendar: 'persian', previousMonthKey: '1405-05', nextMonthKey: '1405-07', deadlines: { timezone: 'Asia/Tehran' } } as MonthCloseView;
const label = (monthKey: string) => monthLabelOf(monthKey, 'persian', 'latin');

let client: QueryClient;
const serve = (path: string, body: unknown) => stubV2Fetch((call) => (call.url.pathname.endsWith(path) ? jsonResponse(200, body) : undefined));
const renderMonthNav = () =>
  render(
    <QueryClientProvider client={client}>
      <MonthNav view={VIEW} onSelect={() => undefined} />
    </QueryClientProvider>,
  );

beforeEach(() => {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
});
afterEach(() => {
  client.clear();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('month navigator (Task 1.8b)', () => {
  it('the month navigator opens on the server month 1405-08, not the browser month', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-25T12:00:00Z')); // browser month: Dey 1405 / December 2026
    serve('/v2/plant-clock', hdpeClockView({ monthKey: '1405-08', calendarSystem: 'persian' }));
    renderMonthNav();
    const select = within(screen.getByTestId('month-label')).getByRole('combobox');
    expect(await within(select).findByRole('option', { name: label('1405-08') })).toBeInTheDocument();
    const options = within(select).getAllByRole('option').map((option) => option.textContent);
    expect(options[0]).toBe(label('1405-08')); // the latest month offered is the server's
    expect(options).not.toContain(label('1405-10')); // Dey 1405, the browser's month, is not offered
    expect(options).toContain(label('1405-06'));
    vi.useRealTimers();
  });
});
