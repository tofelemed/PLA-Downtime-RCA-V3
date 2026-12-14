import type { ReactNode } from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { BandSelect } from '@/features/pla-analytics/components/band-select';
import { ObjectSearchSelect } from '../band';
import { DataTable } from '../data-table';
import { PageDatesChip } from '../global-window';
import { PageHeader, Section } from '../page-layout';
import { Button } from './button';
import { ControlPlaceProvider, type ControlPlace } from './control-place';
import { Input } from './input';

const inPlace = (place: ControlPlace | null, node: ReactNode) => render(<ControlPlaceProvider place={place}>{node}</ControlPlaceProvider>);

/** Owner 14 Dec 2026: controls are sized by where they sit — page header 32 px / 13 px, card head 28 px / 12 px, table row 24 px / 12 px. */
describe('Control sizes follow their place', () => {
  it('a button without a size takes its place: 32 px in a header, 28 px in a card head, 24 px in a row', () => {
    inPlace('header', <Button>Header</Button>);
    inPlace('card', <Button>Card</Button>);
    inPlace('row', <Button>Row</Button>);
    expect(screen.getByRole('button', { name: 'Header' })).toHaveClass('h-8', 'text-[13px]', 'max-md:h-10');
    expect(screen.getByRole('button', { name: 'Card' })).toHaveClass('h-7', 'text-xs', 'max-md:h-10');
    expect(screen.getByRole('button', { name: 'Row' })).toHaveClass('h-6', 'text-xs', 'max-md:h-10');
  });

  it('an explicit size still wins; an icon button is a square of its place', () => {
    inPlace('row', <Button size="lg">Large</Button>);
    inPlace('card', <Button size="icon" aria-label="Edit" />);
    inPlace('row', <Button size="icon" aria-label="Remove" />);
    expect(screen.getByRole('button', { name: 'Large' })).toHaveClass('h-10', 'text-sm');
    expect(screen.getByRole('button', { name: 'Edit' })).toHaveClass('h-7', 'w-7');
    expect(screen.getByRole('button', { name: 'Remove' })).toHaveClass('h-6', 'w-6');
  });

  it('outside any place, and where a dialog resets it, the kit keeps its 32 px default', () => {
    render(<Button>Plain</Button>);
    inPlace('card', <ControlPlaceProvider place={null}>
        <Button>In a dialog</Button>
      </ControlPlaceProvider>);
    expect(screen.getByRole('button', { name: 'Plain' })).toHaveClass('h-8');
    expect(screen.getByRole('button', { name: 'In a dialog' })).toHaveClass('h-8', 'text-[13px]');
  });

  it('inputs, band selects, the units search field and the dates chip follow the place too', () => {
    inPlace(
      'card',
      <>
        <Input aria-label="Search" />
        <BandSelect id="mode" label="Mode" value="a" options={['a', 'b']} labelOf={(v) => v} onChange={() => undefined} />
        <ObjectSearchSelect label="Units" allLabel="All units" options={[]} selected={[]} onChange={() => undefined} />
        <PageDatesChip onClear={() => undefined} testId="dates" />
      </>,
    );
    expect(screen.getByRole('textbox', { name: 'Search' })).toHaveClass('h-7', 'md:text-xs');
    expect(screen.getByTestId('mode')).toHaveClass('h-7', 'text-xs');
    expect(screen.getByRole('combobox', { name: 'Units' }).parentElement).toHaveClass('h-7', 'text-xs');
    expect(screen.getByTestId('dates')).toHaveClass('h-7', 'text-xs');
  });

  it('PageHeader actions are header controls, Section head actions card controls, DataTable cells row controls', () => {
    render(
      <MemoryRouter>
        <PageHeader title="Plans" actions={<Button>New plan</Button>} />
        <Section title="Versions" actions={<Button>Add version</Button>} filters={<Button>Filter</Button>}>
          <DataTable caption="Versions" columns={[{ id: 'open', header: 'Open', cell: (row: { id: string }) => <Button>Open {row.id}</Button> }]} rows={[{ id: 'v1' }]} getRowKey={(row) => row.id} />
        </Section>
      </MemoryRouter>,
    );
    expect(screen.getByRole('button', { name: 'New plan' })).toHaveClass('h-8', 'text-[13px]');
    expect(screen.getByRole('button', { name: 'Add version' })).toHaveClass('h-7', 'text-xs');
    expect(screen.getByRole('button', { name: 'Filter' })).toHaveClass('h-7', 'text-xs');
    expect(screen.getByRole('button', { name: 'Open v1' })).toHaveClass('h-6', 'text-xs');
  });
});
