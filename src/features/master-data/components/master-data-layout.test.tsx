import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { actAs } from '@/test/acting-user';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));

const { MasterDataLayout } = await import('./master-data-layout');
const { MasterDataGate } = await import('./master-data-gate');

const wrap = (node: ReactNode, path: string) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}>{node}</MemoryRouter>
    </QueryClientProvider>,
  );

describe('MasterDataLayout / MasterDataGate eyebrow (page 26 rulings 1, 20; opt-in)', () => {
  afterEach(() => actAs('SuperAdmin'));

  it('with an eyebrow the header is the eyebrow and the title, with no breadcrumb', () => {
    wrap(<MasterDataLayout title="Work-order operations" eyebrow="Asset reliability"><p>Body</p></MasterDataLayout>, '/master-data/work-orders');
    expect(screen.getByText('Asset reliability')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Work-order operations' })).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Breadcrumb' })).toBeNull();
    expect(document.title.startsWith('Asset reliability · Work-order operations')).toBe(true);
  });

  it('without one another master-data page keeps its header: its trail and its own tab title', () => {
    wrap(<MasterDataLayout title="Feed pump" back={{ to: '/master-data/assets', label: 'Assets' }}><p>Body</p></MasterDataLayout>, '/master-data/assets/a1');
    expect(screen.getByRole('navigation', { name: 'Breadcrumb' })).toBeInTheDocument();
    expect(screen.queryByText('Asset reliability')).toBeNull();
    expect(document.title.startsWith('Feed pump ·')).toBe(true);
  });

  it('the refusal carries the eyebrow when given, and keeps its words', () => {
    actAs('production_accountant');
    wrap(<MasterDataGate title="Work-order operations" eyebrow="Asset reliability"><p>Body</p></MasterDataGate>, '/master-data/work-orders');
    expect(screen.getByText('Asset reliability')).toBeInTheDocument();
    expect(screen.getByText('Your roles in this plant do not include Work-order operations.')).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Breadcrumb' })).toBeNull();
    expect(screen.queryByText('Body')).toBeNull();
  });

  it('pages 43–63 C-1: a refusal without its own eyebrow reads the shared "Configuration", with no breadcrumb', () => {
    actAs('production_accountant');
    wrap(<MasterDataGate title="Assets"><p>Body</p></MasterDataGate>, '/master-data/assets');
    expect(screen.getByRole('heading', { level: 1, name: 'Assets' })).toBeInTheDocument();
    expect(screen.getByText('Configuration')).toBeInTheDocument();
    expect(screen.queryByText('Asset reliability')).toBeNull();
    expect(screen.queryByRole('navigation', { name: 'Breadcrumb' })).toBeNull();
    expect(screen.getByText('Your roles in this plant do not include Assets.')).toBeInTheDocument();
  });

  it('the page header itself keeps its breadcrumb until the page opts into an eyebrow', () => {
    wrap(<MasterDataLayout title="Assets"><p>Body</p></MasterDataLayout>, '/master-data/assets');
    expect(screen.queryByText('Configuration')).toBeNull();
    expect(screen.getByText('Body')).toBeInTheDocument();
  });
});
