import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import type { EventRevisionView } from '@/api/v2/types/events';

vi.mock('@/features/ux-kit/labels/use-user-names', () => ({
  useUserNames: () => ({ nameOf: () => 'Leila Moradi', isLoading: false }),
}));
vi.mock('../hooks/use-fact-resolvers', () => ({
  useFactResolvers: () => ({
    unitName: () => 'Extruder 1',
    assetName: () => 'Gearbox',
    reasonName: () => 'SPEED-LOSS',
    impactName: () => 'Impact',
    userName: () => 'Leila Moradi',
    dateTime: () => '18 Oct 10:00',
    duration: () => '30 min',
  }),
}));

const { SourceEffectiveTable } = await import('./source-effective-table');

const revision = (number: number, facts: Record<string, unknown>): EventRevisionView => ({
  id: `r${number}`, revision: number, kind: 'user', changeReason: null, actorId: 'u1', actorKind: 'user', sourceRevision: null,
  createdAt: '2026-10-18T10:00:00.000Z', effectiveFacts: facts, sourceFacts: null,
});

function rowOf(label: string): HTMLElement {
  const cell = screen.getAllByRole('cell').find((node) => node.textContent?.startsWith(label));
  const row = cell?.closest('tr');
  if (!row) throw new Error(`row ${label} missing`);
  return row;
}

const narrowScreen = (narrow: boolean) =>
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === '(min-width: 640px)' ? !narrow : true, media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));

describe('Values below 640 px (fix round 30.2)', () => {
  const sourced = (): EventRevisionView[] => [
    { ...revision(1, { assetId: 'a2', description: 'Trip' }), sourceFacts: { assetId: 'a2', description: 'Trip' } },
    revision(2, { assetId: 'a2', description: 'Gearbox trip on the main drive' }),
  ];
  afterEach(() => vi.unstubAllGlobals());

  it('stacks the badges under the field name and gives the three columns fixed shares', () => {
    narrowScreen(true);
    render(<SourceEffectiveTable revisions={sourced()} overriddenFields={['description']} />);
    expect(screen.getAllByRole('columnheader').map((th) => th.style.width)).toEqual(['40%', '30%', '30%']);
    expect(screen.getByRole('columnheader', { name: 'From the source' })).toHaveClass('whitespace-normal');
    const field = within(rowOf('Description')).getByTestId('value-field');
    expect(field).toHaveClass('flex-col');
    expect(within(field).getByTestId('override-badge')).toHaveClass('whitespace-normal');
    expect(within(field).getByTestId('differs-badge')).toBeInTheDocument();
  });

  it('from 640 px: the badges stay beside the name, no fixed shares', () => {
    narrowScreen(false);
    render(<SourceEffectiveTable revisions={sourced()} overriddenFields={['description']} />);
    expect(screen.getAllByRole('columnheader').map((th) => th.style.width)).toEqual(['', '', '']);
    expect(within(rowOf('Description')).getByTestId('value-field')).not.toHaveClass('flex-col');
  });
});

describe('event Values tab reads the current event (O1)', () => {
  it('shows the coding state of the event row, not the facts frozen in the latest revision', () => {
    const revisions = [revision(1, { codingState: 'uncoded', status: 'Open' }), revision(4, { codingState: 'coded', status: 'Coded' })];
    render(<SourceEffectiveTable revisions={revisions} overriddenFields={[]} current={{ codingState: 'uncoded', status: 'Open' }} />);
    expect(within(rowOf('Coding state')).getByText('Not coded')).toBeInTheDocument();
    expect(within(rowOf('Status')).getByText('Open')).toBeInTheDocument();
    expect(screen.queryByText('Coded')).toBeNull();
    // page 30 ruling 26: the note moved into the view's help
    expect(screen.queryByTestId('source-effective-note')).toBeNull();
  });
});
