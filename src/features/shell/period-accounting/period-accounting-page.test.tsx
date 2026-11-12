import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const sonner = vi.hoisted(() => ({ toast: vi.fn() }));
vi.mock('@/components/ui/sonner', () => sonner);
const LOADED = { data: { pages: [{ items: [], nextCursor: null }] }, hasNextPage: false, isError: false, error: null, refetch: vi.fn() };
const plans = vi.hoisted(() => ({ reply: null as unknown }));
vi.mock('@/api/v2/queries/plans', () => ({ usePlans: () => plans.reply }));

const { PeriodAccountingPage } = await import('./period-accounting-page');

const renderPage = () =>
  render(
    <MemoryRouter initialEntries={['/period-accounting']}>
      <Routes>
        <Route path="/period-accounting" element={<PeriodAccountingPage />} />
        <Route path="*" element={<p>Plans</p>} />
      </Routes>
    </MemoryRouter>,
  );

describe('/period-accounting redirect (QA P-14)', () => {
  afterEach(() => {
    plans.reply = LOADED;
  });

  it('sends the hint through the accessible Sonner toast and redirects to the plan list', async () => {
    plans.reply = LOADED;
    renderPage();
    expect(await screen.findByText('Plans')).toBeInTheDocument();
    expect(sonner.toast).toHaveBeenCalledWith('Period accounting', { description: expect.stringContaining('No plan has an approved version valid today') });
  });

  it('page 9 ruling 23: while the plan list loads the header is the eyebrow and the title', () => {
    plans.reply = { data: undefined, hasNextPage: false, isError: false, error: null, refetch: vi.fn() };
    renderPage();
    expect(screen.getByText('Production loss analysis')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Period accounting' })).toBeInTheDocument();
  });
});
