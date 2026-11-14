import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { HandoverEventView } from '@/api/v2/types/ops-reports';

vi.mock('@/features/auth/use-capabilities', () => ({ useCapabilities: () => ({ canWriteEvents: false }) }));

const { HandoverEventsTable } = await import('./handover-events-table');
const { ShiftNotesCard } = await import('./shift-notes-card');

const base: HandoverEventView = {
  id: 'e1',
  unitId: 'u1',
  unitName: 'Reactor line 1',
  physicalType: 'downtime',
  open: false,
  codingState: 'uncoded',
  verified: false,
  start: '2027-03-01T03:30:00.000Z',
  end: '2027-03-01T04:30:00.000Z',
  seconds: '3600',
  reason: null,
  asset: null,
  fromProduct: null,
  toProduct: null,
  description: null,
};

describe('Shift handover (R2)', () => {
  it('names the grades of a transition and marks an ongoing, uncoded stop (page 40 rulings 11, 12)', () => {
    const events: HandoverEventView[] = [
      { ...base, id: 'e1', open: true, end: null, seconds: null },
      { ...base, id: 'e2', physicalType: 'grade_transition', codingState: 'coded', fromProduct: 'HD5218', toProduct: 'EX3', verified: true },
    ];
    render(<MemoryRouter><HandoverEventsTable events={events} timeZone="Asia/Tehran" /></MemoryRouter>);
    expect(screen.getAllByTestId('handover-event')[0]).toHaveTextContent('07:00 – ongoing');
    expect(screen.getByText('Ongoing')).toBeInTheDocument();
    expect(screen.getByText('HD5218 → EX3')).toBeInTheDocument();
    expect(screen.getAllByText('Not coded').map((node) => node.closest('[data-tone]')?.getAttribute('data-tone'))).toContain('warning');
    expect(screen.getByText('Verified').closest('[data-tone]')).toHaveAttribute('data-tone', 'success');
    expect(screen.getAllByText('No asset recorded').length).toBeGreaterThan(0);
    expect(screen.queryByText('No reason yet')).toBeNull();
  });

  it('lists the notes and offers no form to a role that records no events', () => {
    const notes = [{ id: 'n1', unitId: 'u1', localDate: '2027-03-01', shiftName: 'A', body: 'Screen pack changed', createdAt: '2027-03-01T04:00:00.000Z', createdBy: 'x', authorName: 'Omid' }];
    const instances = [{ unitId: 'u1', unitName: 'Reactor line 1', crewName: 'Crew 1', from: '', to: '', excluded: false }];
    render(<MemoryRouter><ShiftNotesCard localDate="2027-03-01" shiftName="A" instances={instances} notes={notes} timeZone="Asia/Tehran" /></MemoryRouter>);
    expect(screen.getByTestId('shift-note')).toHaveTextContent('Screen pack changed');
    expect(screen.getByTestId('shift-note')).toHaveTextContent('Omid');
    expect(screen.queryByTestId('shift-note-form')).toBeNull();
  });
});
