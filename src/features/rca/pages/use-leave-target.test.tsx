import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { UnsavedChangesDialogHost } from '@/features/ux-kit/unsaved-changes-dialog-host';
import { LocationProbe } from './page18-location-probe';
import { useLeaveTarget } from './use-leave-target';

const where = { current: '' };

function Harness({ dirty }: { dirty: boolean }) {
  const leave = useLeaveTarget('/rca', dirty);
  return (
    <button type="button" onClick={() => void leave()}>
      Cancel
    </button>
  );
}

function renderAt(entries: string[], dirty = false) {
  return render(
    <MemoryRouter initialEntries={entries} initialIndex={entries.length - 1}>
      <LocationProbe onChange={(address) => (where.current = address)} />
      <UnsavedChangesDialogHost />
      <Routes>
        <Route path="/rca/new" element={<Harness dirty={dirty} />} />
        <Route path="*" element={<p>Another page</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('page 20: Cancel returns to the opener (ruling 3)', () => {
  it('goes back one step when the page was opened from inside the app', async () => {
    renderAt(['/downtime/causes', '/rca/new']);
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(await screen.findByText('Another page')).toBeInTheDocument();
    expect(where.current).toBe('/downtime/causes');
  });

  it('goes to the fallback when the page was opened directly', async () => {
    renderAt(['/rca/new']);
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(await screen.findByText('Another page')).toBeInTheDocument();
    expect(where.current).toBe('/rca');
  });

  it('asks the unsaved-changes guard first; staying keeps the page', async () => {
    renderAt(['/downtime/causes', '/rca/new'], true);
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Stay on this page' }));
    expect(where.current).toBe('/rca/new');
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Leave and discard' }));
    expect(await screen.findByText('Another page')).toBeInTheDocument();
    expect(where.current).toBe('/downtime/causes');
  });
});
