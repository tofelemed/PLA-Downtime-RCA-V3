import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PlantSelector } from './plant-selector';
import { PlantTree } from './plant-tree';

const directory = vi.hoisted(() => ({
  units: [] as Array<{ id: string; code: string; name: string }>,
  presence: new Map<string, boolean>(),
  loaded: null as null | { organizations: unknown[]; tenants: unknown[] },
  selection: null as unknown,
}));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ session: null }) }));
vi.mock('@/contexts/PlantSelectionContext', () => ({
  usePlantSelection: () => ({ selection: directory.selection, setSelection: vi.fn(), loading: directory.loaded === null }),
}));
vi.mock('./use-plant-directory', () => ({
  usePlantDirectory: () => (directory.loaded ? { isLoading: false, error: null, retry: vi.fn(), ...directory.loaded } : { isLoading: true, organizations: [], tenants: [] }),
  usePlantUnits: () => ({ isLoading: false, isError: false, data: directory.units }),
  useUnitAssetPresence: () => directory.presence,
  useUnitAssets: () => ({ isLoading: false, isError: false, data: [] }),
}));

describe('plant selector loading state', () => {
  it('exposes its loading message through a named status role', () => {
    render(<PlantSelector />);
    expect(screen.getByRole('status', { name: 'Loading plants' })).toBeVisible();
  });
});

describe('plant selector crumbs (UI review 0.2)', () => {
  it('the organisation shrinks long before the plant, so the plant name is the last to be cut', () => {
    const organization = { id: 'org-1', code: 'M', name: 'Marun Petrochemical' };
    const tenant = { id: 'plant-a', code: 'H', name: 'HDPE plant', organizationId: 'org-1' };
    directory.loaded = { organizations: [organization], tenants: [tenant] };
    directory.selection = { organization, tenant };
    render(<PlantSelector />);
    const plant = screen.getByTestId('plant-current-label');
    const orgCrumb = screen.getByText('Marun Petrochemical').parentElement as HTMLElement;
    expect(plant).toHaveTextContent('HDPE plant');
    expect(orgCrumb).toHaveClass('shrink-[10]');
    expect(plant.parentElement).not.toHaveClass('shrink-[10]');
    // the plant keeps room for the start of its name ("HDPE…") whenever the switcher has that room (UI review 0.2, 390 px)
    expect(plant.parentElement).toHaveClass('min-w-[min(3.5rem,calc(100%-1.25rem))]');
    expect(plant.parentElement).not.toHaveClass('min-w-0');
    directory.loaded = null;
    directory.selection = null;
  });

  it('a crowded header truncates the plant name inside the switcher, never over the brand mark (UI review 33.5, 390 px with the time-zone warning)', () => {
    const tenant = { id: 'plant-a', code: 'H', name: 'HDPE', organizationId: 'org-1' };
    directory.loaded = { organizations: [], tenants: [tenant] };
    directory.selection = { tenant };
    render(<PlantSelector />);
    const trigger = screen.getByRole('button', { name: 'Plant: HDPE. Change plant' });
    // content starts at the left edge and is clipped by the switcher (its own focus ring is a shadow, so it stays visible)
    expect(trigger).toHaveClass('w-full', 'justify-start', 'overflow-hidden');
    expect(trigger).not.toHaveClass('justify-center');
    // the floor never exceeds the switcher less its chevron and gap (1.25rem), so the name gives way instead of spilling out
    const name = screen.getByTestId('plant-current-label');
    expect(name.parentElement).toHaveClass('shrink', 'min-w-[min(3.5rem,calc(100%-1.25rem))]');
    expect(name).toHaveClass('truncate');
    directory.loaded = null;
    directory.selection = null;
  });
});

describe('plant tree chevrons', () => {
  const organization = { id: 'org-1', code: 'O', name: 'Org' };
  const tenant = { id: 'plant-a', code: 'A', name: 'Plant A', organizationId: 'org-1' };
  const renderTree = () =>
    render(<PlantTree organizations={[organization]} tenants={[tenant]} selection={{ organization, tenant }} onSelect={vi.fn()} />);

  beforeEach(() => {
    directory.units = [];
    directory.presence = new Map();
  });

  it('unit without assets has no expand button', () => {
    directory.units = [{ id: 'u1', code: 'K1', name: 'Kiln 1' }, { id: 'u2', code: 'K2', name: 'Kiln 2' }];
    directory.presence = new Map([['u1', false], ['u2', true]]);
    renderTree();
    expect(screen.queryByRole('button', { name: /expand kiln 1/i })).toBeNull();
    expect(screen.getByRole('button', { name: /expand kiln 2/i })).toBeVisible();
  });

  it('unit stays expandable until its presence arrives', () => {
    directory.units = [{ id: 'u1', code: 'K1', name: 'Kiln 1' }];
    renderTree();
    expect(screen.getByRole('button', { name: /expand kiln 1/i })).toBeVisible();
  });

  it('plant whose unit list is empty loses its chevron', () => {
    renderTree();
    expect(screen.queryByRole('button', { name: /(expand|collapse) plant a/i })).toBeNull();
  });
});
