import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { PageBand } from './page-band';
import { PageFootStrip } from './page-foot-strip';

/** Owner page pattern (11 Nov 2026): a band card at the top with the page's controls and its exits at the far end; a foot strip with the selected item once and the forward link. */
describe('page band and foot strip', () => {
  it('the band is one named card: controls first, the far-end slot last', () => {
    render(
      <PageBand label="Analytics scope" testId="band" end={<button type="button">Export</button>}>
        <span>Units</span>
      </PageBand>,
    );
    const band = screen.getByRole('group', { name: 'Analytics scope' });
    expect(band).toHaveClass('rounded-lg', 'border', 'bg-card');
    const end = screen.getByRole('button', { name: 'Export' });
    expect(screen.getByText('Units').compareDocumentPosition(end) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(end.parentElement).toHaveClass('ms-auto');
  });

  it('the foot strip states the item once and links forward as "Next: X →"', () => {
    render(
      <MemoryRouter>
        <PageFootStrip summary="12 Oct – 11 Nov 2026" next={{ to: '/pla-analytics/statement?units=u1', label: 'Accounting statement' }} />
      </MemoryRouter>,
    );
    expect(screen.getByText('12 Oct – 11 Nov 2026')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Next: Accounting statement →' })).toHaveAttribute('href', '/pla-analytics/statement?units=u1');
  });

  it('the foot strip without a next page shows the summary only', () => {
    render(
      <MemoryRouter>
        <PageFootStrip summary="12 Oct – 11 Nov 2026" />
      </MemoryRouter>,
    );
    expect(screen.queryByRole('link')).toBeNull();
  });
});
