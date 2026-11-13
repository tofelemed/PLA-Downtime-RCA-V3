import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { evidencePackageHelp } from '../model/new-case-help';
import { LINKS_HELP } from '../case/links/links-help';
import { EvidenceView } from './evidence-view';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));

const BASIS = 'Approved plan lines of the latest approved revision of each period, valued in the contribution margin view';

const PACKAGE = {
  kind: 'event',
  builtAt: '2026-10-18T14:20:00Z',
  revisions: [{}, {}],
  causeCodes: { reasonCode: null, impactCode: null, failureMode: null },
  recurrence: { windowDays: 90, sameAsset: 0, sameReason: 0 },
  trendWindow: null,
  approvedImpact: { lines: 1, quantities: [{ kind: 'availability', uom: 't', quantity: '28' }], basis: BASIS },
};

const allText = (content: CardHelpContent) =>
  content.sections.map((section) => [String(section.text ?? ''), ...(section.terms ?? []).map((term) => String(term.text))].join(' ')).join(' ');

/** Each fact once (UI review 20.x / 19.x): the package keeps its figures; the value-basis rule is said in the help. */
describe('evidence package', () => {
  it('shows the approved impact and its line count, without the long value-basis sentence', () => {
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <EvidenceView evidence={PACKAGE} />
      </QueryClientProvider>,
    );
    const box = screen.getByTestId('evidence-package');
    expect(box).toHaveTextContent('1 approved line.');
    expect(box.textContent).not.toContain(BASIS);
  });

  it('both helps that describe the package say how its value is based', () => {
    expect(allText(evidencePackageHelp())).toContain('valuation rule in force when the periods were approved');
    expect(allText(LINKS_HELP)).toContain('valuation rule in force when the periods were approved');
  });
});
