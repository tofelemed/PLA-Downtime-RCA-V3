import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { actAs } from '@/test/acting-user';
import { NOW } from '../page19-fixtures';
import { renderWorkspace, stubWorkspace } from '../page19-render';
import { analysisAnswers, NO_ANALYSES } from './page19-analysis-fixtures';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Tehran', source: 'tenant', loading: false }) }));

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(NOW));
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  actAs('SuperAdmin');
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const card = (name: string) => screen.findByRole('region', { name });
const helpButtons = (region: HTMLElement) => within(region).getAllByRole('button', { name: /^About this card: / });

/** Opens the card's one help and returns its dialog. */
async function openHelp(region: HTMLElement) {
  fireEvent.click(helpButtons(region)[0]);
  return screen.findByRole('dialog');
}

describe('page 19 phase D1: Analysis methods (ruling 23)', () => {
  it('one help, the flat "Definition" link, nine tiles with their statuses, the logic-tree words', async () => {
    stubWorkspace({ answers: analysisAnswers() });
    renderWorkspace('/rca/c1/analysis');
    const methods = await card('Analysis methods');
    expect(helpButtons(methods)).toHaveLength(1);
    expect(within(methods).getByRole('link', { name: 'Definition' })).toHaveAttribute('href', '/rca/c1/definition');
    expect(screen.queryByRole('link', { name: 'Case definition' })).toBeNull();
    expect(within(screen.getByTestId('analysis-tools')).getAllByRole('link')).toHaveLength(9);
    expect(screen.getByTestId('tool-logic-tree')).toHaveTextContent('Causes by category, with their evidence; a person confirms each one.');
    await waitFor(() => expect(within(screen.getByTestId('tool-five-why')).getByTestId('tool-status')).toHaveTextContent('Saved'));
    expect(within(screen.getByTestId('tool-barrier')).getByTestId('tool-status')).toHaveTextContent('Not started');
    const help = await openHelp(methods);
    expect(within(help).getByRole('heading', { name: 'About analysis methods' })).toBeInTheDocument();
    expect(help).toHaveTextContent('write the agreed root-cause narrative in the definition');
    expect(help).toHaveTextContent('never block a save');
    expect(help).not.toHaveTextContent(/case definition/i);
  });
});

describe('page 19 phase D1: Causes (ruling 31, Ask 3, Ask 5)', () => {
  it('a framed card with one help; evidence names open their items; "No supporting evidence linked"; Retired is neutral', async () => {
    stubWorkspace({ answers: analysisAnswers() });
    renderWorkspace('/rca/c1/analysis');
    const causes = await card('Causes');
    expect(causes).toHaveAttribute('id', 'causes');
    expect(helpButtons(causes)).toHaveLength(1);
    const root = await screen.findByTestId('causes-root');
    expect(within(root).getByRole('link', { name: 'Lubricant sample analysis LAB-OIL-EXT1-20261017' })).toHaveAttribute('href', '/rca/c1/evidence/ev-1');
    expect(within(root).getByRole('link', { name: 'Gearbox trip record' })).toHaveAttribute('href', '/rca/c1/evidence/ev-2');
    expect(within(screen.getByTestId('causes-contributing')).getByText('No supporting evidence linked')).toHaveClass('text-muted-foreground');
    const retired = within(screen.getByTestId('causes-direct')).getByTestId('cause-code-retired');
    expect(retired).toHaveTextContent('Retired');
    expect(retired).toHaveAttribute('data-tone', 'neutral');
    const help = await openHelp(causes);
    expect(within(help).getByRole('heading', { name: 'About causes' })).toBeInTheDocument();
    for (const part of ['What it shows', 'Locked', 'Cause codes', 'Two root-cause places', 'Not verified']) expect(within(help).getByRole('heading', { name: part })).toBeInTheDocument();
  });

  it('in Closure review a neutral "Locked" badge says why on hover and focus; no add, edit or delete', async () => {
    stubWorkspace({ answers: analysisAnswers('Closure Review') });
    renderWorkspace('/rca/c1/analysis');
    await screen.findByTestId('causes-root');
    const locked = screen.getByTestId('causes-locked');
    expect(locked).toHaveTextContent('Locked');
    expect(locked).toHaveAttribute('data-tone', 'neutral');
    expect(locked).toHaveAttribute('tabindex', '0');
    expect(locked).toHaveAttribute('title', expect.stringMatching(/locked once closure is requested/));
    expect(locked).toHaveAccessibleDescription(/Causes are locked once closure is requested; they can be changed again if the closure is sent back\./);
    expect(locked.querySelector('svg')).not.toBeNull();
    expect(screen.queryByTestId('add-cause')).toBeNull();
    expect(screen.queryByTestId('edit-cause')).toBeNull();
    expect(screen.queryByTestId('delete-cause')).toBeNull();
  });

  it('an open investigation has no Locked badge and offers "Add cause" to a writer', async () => {
    stubWorkspace({ answers: analysisAnswers('Analysis') });
    renderWorkspace('/rca/c1/analysis');
    await screen.findByTestId('causes-root');
    expect(screen.queryByTestId('causes-locked')).toBeNull();
    expect(screen.getByTestId('add-cause')).toBeInTheDocument();
  });
});

describe('page 19 phase D1: the tool frame (ruling 24)', () => {
  it('"‹ All methods" above the card, one help, the save state in the head with the short date, said once', async () => {
    stubWorkspace({ answers: analysisAnswers() });
    renderWorkspace('/rca/c1/analysis/five-why');
    const tool = await screen.findByTestId('analysis-tool-card');
    const back = screen.getByRole('link', { name: 'All methods' });
    expect(back).toHaveAttribute('href', '/rca/c1/analysis');
    expect(tool.contains(back)).toBe(false);
    expect(back.compareDocumentPosition(tool) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(helpButtons(tool)).toHaveLength(1);
    const head = within(tool).getByTestId('section-head');
    const state = await within(head).findByTestId('save-state');
    expect(state).toHaveTextContent('Saved');
    expect(state).toHaveAttribute('data-tone', 'success');
    expect(head).toHaveTextContent('Last saved 18 Oct 17:59');
    expect(screen.getAllByText(/Last saved/)).toHaveLength(1);
    expect(screen.getAllByTestId('save-state')).toHaveLength(1);
  });

  it('an open investigation: typing turns the head badge to "Unsaved changes"; the foot keeps the save button only', async () => {
    stubWorkspace({ answers: analysisAnswers('Analysis') });
    renderWorkspace('/rca/c1/analysis/five-why');
    const tool = await screen.findByTestId('analysis-tool-card');
    fireEvent.change(await within(tool).findByLabelText('Problem statement'), { target: { value: 'Extruder stopped for an hour' } });
    const head = within(tool).getByTestId('section-head');
    await waitFor(() => expect(within(head).getByTestId('save-state')).toHaveTextContent('Unsaved changes'));
    expect(within(head).getByTestId('save-state')).toHaveAttribute('data-tone', 'info');
    expect(screen.getAllByTestId('save-state')).toHaveLength(1);
    expect(within(tool).getByTestId('save-tool')).toHaveTextContent('Save 5-Why');
  });

  it('a tool nobody saved shows no save state in the head', async () => {
    stubWorkspace({ answers: analysisAnswers('Analysis', NO_ANALYSES) });
    renderWorkspace('/rca/c1/analysis/barrier');
    const tool = await screen.findByTestId('analysis-tool-card');
    await within(tool).findByTestId('barrier-tool');
    expect(screen.queryByTestId('save-state')).toBeNull();
  });
});

const TOOL_HELP: Array<[string, string, string, string[]]> = [
  ['logic-tree', 'Logic tree', 'About logic tree', ['Confirmed root cause']],
  ['event-diagram', 'Event diagram', 'About event diagram', ['Severity']],
  ['timeline', 'Event timeline', 'About event timeline', ['Entries']],
  ['five-why', '5-Why', 'About 5-Why', ['Depth', 'Refused root causes', 'Checklist']],
  ['fishbone', 'Fishbone', 'About fishbone', ['Candidates']],
  ['fmea', 'FMEA', 'About FMEA', ['Ratings', 'Scoring']],
  ['fault-tree', 'Fault tree', 'About fault tree', ['Probability', 'Not computed']],
  ['barrier', 'Barrier analysis', 'About barrier analysis', ['Barriers']],
  ['change', 'Change analysis', 'About change analysis', ['Changes']],
];

describe('page 19 phase D1: one help per method (tool-help)', () => {
  it.each(TOOL_HELP)('%s: one help titled in lower case with its parts', async (slug, name, title, parts) => {
    stubWorkspace({ answers: analysisAnswers() });
    renderWorkspace(`/rca/c1/analysis/${slug}`);
    const tool = await screen.findByTestId('analysis-tool-card');
    expect(within(tool).getByRole('heading', { level: 2, name })).toBeInTheDocument();
    expect(helpButtons(tool)).toHaveLength(1);
    const help = await openHelp(tool);
    expect(within(help).getByRole('heading', { name: title })).toBeInTheDocument();
    for (const part of ['What it shows', ...parts]) expect(within(help).getByRole('heading', { name: part })).toBeInTheDocument();
    expect(help).not.toHaveTextContent(/server/i);
  });

  it("FMEA: the scoring part names the saved record's rules in words", async () => {
    stubWorkspace({ answers: analysisAnswers() });
    renderWorkspace('/rca/c1/analysis/fmea');
    const help = await openHelp(await screen.findByTestId('analysis-tool-card'));
    await waitFor(() => expect(help).toHaveTextContent('Scored with the RCA policy rules when saved: RPN (worst severity × occurrence × detection); needs action from RPN 100 or severity 9.'));
  });

  it('5-Why: the depth guideline and the refused phrases come from the RCA policy', async () => {
    const readiness = { rules: { fiveWhyGuidelineLevels: 5, fiveWhyUnsupportedRootCauses: ['operator error', 'human error'], consequenceClass: 'significant' } };
    stubWorkspace({ answers: [[/\/rcas\/c1\/readiness$/, () => ({ rcaId: 'c1', status: 'Closed', next: [], investigation: { blockers: [], advice: [] }, closure: { blockers: [], effectiveness: null }, approver: { canApprove: false, reason: null }, linkedRecurrences: 0, ...readiness })], ...analysisAnswers()] });
    renderWorkspace('/rca/c1/analysis/five-why');
    const help = await openHelp(await screen.findByTestId('analysis-tool-card'));
    await waitFor(() => expect(help).toHaveTextContent("The RCA policy's guideline is 5 levels"));
    expect(help).toHaveTextContent('A bare "operator error" or "human error" is not accepted as the root cause.');
  });

  it('fault tree: the basis of the probability and that minimal cut sets are not computed', async () => {
    stubWorkspace({ answers: analysisAnswers() });
    renderWorkspace('/rca/c1/analysis/fault-tree');
    const help = await openHelp(await screen.findByTestId('analysis-tool-card'));
    expect(help).toHaveTextContent('computed from the saved tree, with independent basic events');
    expect(help).toHaveTextContent('Minimal cut sets are not computed.');
  });
});
