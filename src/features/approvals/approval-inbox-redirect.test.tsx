import { render } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { LocationProbe } from '@/features/rca/pages/page18-location-probe';
import { ApprovalInboxPage } from './approval-inbox-page';

const where = { current: '' };

function openAt(entry: string) {
  render(
    <MemoryRouter initialEntries={[entry]}>
      <Routes>
        <Route path="/approvals" element={<ApprovalInboxPage />} />
        <Route path="/my-queue" element={<p>My work</p>} />
      </Routes>
      <LocationProbe onChange={(address) => (where.current = address)} />
    </MemoryRouter>,
  );
}

describe('/approvals redirects to My work › To approve (owner 13 Dec 2026)', () => {
  it('the bare address opens the tab', () => {
    openAt('/approvals');
    expect(where.current).toBe('/my-queue?tab=approve');
  });

  it('keeps its query (the workflow and the rest), never a tab of its own', () => {
    openAt('/approvals?kind=stop-merge&decidable=0');
    expect(where.current).toBe('/my-queue?tab=approve&kind=stop-merge&decidable=0');
    openAt('/approvals?tab=periods&kind=rate');
    expect(where.current).toBe('/my-queue?tab=approve&kind=rate');
  });
});
