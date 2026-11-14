import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import type { BrandingView } from '@/api/v2/types/administration';
import { AppHeader } from './app-header';
import { CONTENT_INSET_CLASS, sidebarWidthClass } from './sidebar-width';

vi.mock('@/features/plant-selector/plant-selector', () => ({ PlantSelector: () => <span>Plant</span> }));
vi.mock('./plant-timezone-readout', () => ({ PlantTimezoneReadout: () => null }));
vi.mock('@/features/notifications/notification-bell', () => ({ NotificationBell: () => null }));
vi.mock('./user-badge', () => ({ UserBadge: () => null }));
vi.mock('./theme-toggle', () => ({ ThemeToggle: () => null }));
vi.mock('./header-approvals', () => ({ HeaderApprovals: () => null }));

const renderHeader = (branding?: BrandingView, navigation?: { open: boolean; onOpen: () => void }) =>
  render(
    <MemoryRouter>
      <AppHeader branding={branding} navigation={navigation} />
    </MemoryRouter>,
  );

describe('AppHeader brand', () => {
  it('links the brand to the Dashboard with the app name, before the plant selector', () => {
    renderHeader();
    const brand = screen.getByRole('link', { name: 'Traverse Forge — go to Dashboard' });
    expect(brand).toHaveAttribute('href', '/dashboard');
    expect(brand).toHaveTextContent('Traverse Forge');
    expect(brand.compareDocumentPosition(screen.getByText('Plant')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('uses the configured app name and hides the name below 1024 px, so the plant name keeps its room (UI review 0.2)', () => {
    renderHeader({ appName: 'Marun Forge' } as BrandingView);
    const brand = screen.getByRole('link', { name: 'Marun Forge — go to Dashboard' });
    expect(brand.querySelector('span.hidden')).toHaveClass('lg:block');
    expect(brand.querySelector('span.hidden')).not.toHaveClass('sm:block');
    expect(screen.getByTestId('brand-mark')).toBeInTheDocument();
  });

  it('sits on the page surface with the border token edge: no stored brand colour tints it (owner D3)', () => {
    renderHeader({ appName: 'Traverse Forge', secondaryColor: '#ec4899', isStored: true } as BrandingView);
    const header = screen.getByRole('banner');
    expect(header).toHaveClass('bg-canvas', 'border-b');
    expect(header.getAttribute('style')).toBeNull();
  });

  it('below 640 px packs the right-hand 40 px buttons 4 px apart, so the plant switcher keeps room beside the time-zone warning (UI review 33.5)', () => {
    renderHeader(undefined, { open: false, onOpen: vi.fn() });
    const plantCell = screen.getByText('Plant').parentElement as HTMLElement;
    const actions = screen.getByRole('banner').lastElementChild as HTMLElement;
    expect(plantCell).toHaveClass('min-w-0');
    expect(actions).toHaveClass('ml-auto', 'shrink-0', 'gap-1', 'sm:gap-3');
    expect(actions).not.toHaveClass('gap-2');
  });

  it('puts the brand after the drawer menu button', () => {
    renderHeader(undefined, { open: false, onOpen: vi.fn() });
    const menu = screen.getByRole('button', { name: 'Open navigation' });
    const brand = screen.getByRole('link', { name: /go to Dashboard/ });
    expect(menu.compareDocumentPosition(brand) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});

describe('AppHeader beside the sidebar', () => {
  const renderRail = (collapsed: boolean) =>
    render(
      <MemoryRouter>
        <AppHeader rail={{ collapsed }} />
      </MemoryRouter>,
    );

  it('gives the brand cell the sidebar width and the hierarchy the page inset', () => {
    renderRail(false);
    const cell = screen.getByRole('link', { name: /go to Dashboard/ }).parentElement;
    expect(cell).toHaveClass(sidebarWidthClass(false), 'border-r');
    expect(screen.getByText('Plant').parentElement).toHaveClass(...CONTENT_INSET_CLASS.split(' '));
  });

  it('shrinks the brand cell to the rail and shows the mark only when collapsed', () => {
    renderRail(true);
    const brand = screen.getByRole('link', { name: /go to Dashboard/ });
    expect(brand.parentElement).toHaveClass(sidebarWidthClass(true));
    expect(brand).not.toHaveTextContent('Traverse Forge');
  });
});
