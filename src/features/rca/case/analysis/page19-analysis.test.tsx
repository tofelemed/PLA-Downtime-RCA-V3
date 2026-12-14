import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { actAs } from '@/test/acting-user';
import { CLOSED_CASE, NOW, readinessOf } from '../page19-fixtures';
import { renderWorkspace, stubWorkspace } from '../page19-render';
import { analysisAnswers, CAUSES, NO_ANALYSES } from './page19-analysis-fixtures';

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

const card = (name: string) => screen.findByRole('region', { name }, { timeout: 15000 });
const helpButtons = (region: HTMLElement) => within(region).queryAllByRole('button', { name: /^About this card: / });

/** The readiness of the closed investigation with the server's method facts (P03 §8 item 23). */
const readinessWith = (patch: Record<string, unknown>, rules: Record<string, unknown> = {}) => {
  const base = readinessOf(CLOSED_CASE);
  return [/\/rcas\/c1\/readiness$/, () => ({ ...base, ...patch, rules: { ...base.rules, ...rules } })] as [RegExp, () => unknown];
};

describe('P03 §8 item 23: the Methods card', () => {
  it('nine tiles, no "?" and no descriptions on the tiles; the state comes from the server, "In progress" for a saved method it does not count', async () => {
    stubWorkspace({ answers: [readinessWith({ methodsWithContent: ['fmea'] }), ...analysisAnswers()] });
    renderWorkspace('/rca/c1/analysis');
    const methods = await card('Methods');
    expect(helpButtons(methods)).toHaveLength(0);
    expect(within(screen.getByTestId('analysis-tools')).getAllByRole('link')).toHaveLength(9);
    expect(screen.getByTestId('tool-logic-tree')).not.toHaveTextContent('Causes by category');
    await waitFor(() => expect(within(screen.getByTestId('tool-fmea')).getByTestId('tool-status')).toHaveTextContent('Done'));
    expect(within(screen.getByTestId('tool-five-why')).getByTestId('tool-status')).toHaveTextContent('In progress');
    expect(within(screen.getByTestId('tool-barrier')).getByTestId('tool-status')).toHaveTextContent('Not started');
    expect(within(methods).queryByTestId('method-required')).toBeNull();
  });

  it('"Required" where the class needs the method, "Required (one of n)" for a group; the missing method is the card\'s one "!" before accept', async () => {
    const blocker = { code: 'METHOD_REQUIRED', field: 'methods', message: 'a 5-Why is required for this consequence class' };
    stubWorkspace({
      answers: [
        readinessWith({ status: 'Analysis', investigation: { blockers: [blocker], advice: [] }, methodsWithContent: [] }, { methodGroups: [['five_why'], ['fishbone', 'logic_tree']] }),
        ...analysisAnswers('Analysis', NO_ANALYSES),
      ],
    });
    renderWorkspace('/rca/c1/analysis');
    const methods = await card('Methods');
    await waitFor(() => expect(within(screen.getByTestId('tool-five-why')).getByTestId('method-required')).toHaveTextContent(/^Required$/));
    const group = within(screen.getByTestId('tool-fishbone')).getByTestId('method-required');
    expect(group).toHaveTextContent('Required (one of 2)');
    expect(group).toHaveAttribute('title', 'One of: Fishbone, Logic tree');
    expect(within(screen.getByTestId('tool-fmea')).queryByTestId('method-required')).toBeNull();
    expect(within(methods).getAllByTestId('warn-glyph')).toHaveLength(1);
    expect(within(methods).getByTestId('warn-glyph')).toHaveAccessibleName('A 5-Why is required for this consequence class');
  });
});

describe('P03 §8 item 24: the Causes card (D10, D12, D13)', () => {
  it('a table, one value per cell, root causes first; cause-code names without codes; Retired is neutral; evidence by title', async () => {
    stubWorkspace({ answers: analysisAnswers() });
    renderWorkspace('/rca/c1/analysis');
    const causes = await card('Causes');
    expect(causes).toHaveAttribute('id', 'causes');
    expect(helpButtons(causes)).toHaveLength(0);
    await within(causes).findByText(CAUSES[0].statement);
    expect(within(causes).getAllByRole('columnheader').map((th) => th.textContent)).toEqual(['Kind', 'Cause', 'Cause code', 'Evidence', 'Logic-tree nodes']);
    const rows = within(causes).getAllByRole('row').slice(1);
    expect(rows.map((row) => within(row).getAllByRole('cell')[0].textContent)).toEqual(['Root cause', 'Direct cause', 'Contributing cause']);
    expect(rows[0]).toHaveTextContent('Inspection plan did not detect progressive contamination');
    expect(causes).not.toHaveTextContent('ME-INSPECTION-GAP');
    expect(within(rows[0]).getByTestId('cause-evidence-links')).toHaveTextContent('Lubricant sample analysis LAB-OIL-EXT1-20261017, Gearbox trip record');
    const retired = within(rows[1]).getByTestId('cause-code-retired');
    expect(retired).toHaveTextContent('Retired');
    expect(retired).toHaveAttribute('data-tone', 'neutral');
  });

  it('D12: a cause the server flags as unsupported reads "Not supported by evidence" (neutral)', async () => {
    const flagged = CAUSES.map((cause) => ({ ...cause, supportedByEvidence: cause.id !== 'k1' }));
    stubWorkspace({ answers: [[/\/rcas\/c1\/causes$/, () => flagged], ...analysisAnswers()] });
    renderWorkspace('/rca/c1/analysis');
    const causes = await card('Causes');
    const label = await within(causes).findByTestId('cause-unsupported');
    expect(label).toHaveTextContent('Not supported by evidence');
    expect(label).toHaveAttribute('data-tone', 'neutral');
    expect(within(causes).getAllByTestId('cause-unsupported')).toHaveLength(1);
  });

  it('in Closure review a neutral "Locked" badge says why on hover and focus; no add and rows do not open', async () => {
    stubWorkspace({ answers: analysisAnswers('Closure Review') });
    renderWorkspace('/rca/c1/analysis');
    const causes = await card('Causes');
    await within(causes).findByText(CAUSES[0].statement);
    const locked = screen.getByTestId('causes-locked');
    expect(locked).toHaveTextContent('Locked');
    expect(locked).toHaveAttribute('data-tone', 'neutral');
    expect(locked).toHaveAttribute('tabindex', '0');
    expect(locked).toHaveAccessibleDescription(/Causes are locked once closure is requested; they can be changed again if the closure is rejected\./);
    expect(screen.queryByTestId('add-cause')).toBeNull();
    expect(within(causes).queryByRole('button', { name: /^Edit cause / })).toBeNull();
  });

  it('an open investigation offers "Add cause" (a dialog) and opens a cause in the edit dialog by its row', async () => {
    stubWorkspace({ answers: analysisAnswers('Analysis') });
    renderWorkspace('/rca/c1/analysis');
    const causes = await card('Causes');
    await within(causes).findByText(CAUSES[0].statement);
    expect(screen.queryByTestId('causes-locked')).toBeNull();
    fireEvent.click(screen.getByTestId('add-cause'));
    expect(await screen.findByRole('dialog', { name: 'Add cause' })).toBeInTheDocument();
    expect(screen.getByTestId('save-cause')).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    fireEvent.click(within(causes).getByText(CAUSES[2].statement));
    const edit = await screen.findByRole('dialog', { name: 'Edit cause' });
    expect(within(edit).getByLabelText(/^Statement/)).toHaveValue(CAUSES[2].statement);
    expect(within(edit).getByTestId('delete-cause')).toBeInTheDocument();
  });
});

describe('P03 D16: the tool sub page', () => {
  it('"<investigation> › 5-Why" with the investigation as the parent link; the save state beside the title, said once', async () => {
    stubWorkspace({ answers: analysisAnswers() });
    renderWorkspace('/rca/c1/analysis/five-why');
    await screen.findByTestId('analysis-tool-card');
    const head = screen.getByTestId('sub-page-head');
    expect(within(head).getByRole('heading', { level: 1, name: '5-Why' })).toBeInTheDocument();
    expect(within(head).getByTestId('page-parent')).toHaveAttribute('href', '/rca/c1/analysis');
    expect(within(head).getByTestId('page-parent')).toHaveTextContent(CLOSED_CASE.title);
    // one frame for every sub page (D16): one h1, the investigation's label row kept, no tab row
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('region', { name: 'Investigation state' })).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Investigation sections' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'All methods' })).toBeNull();
    const state = await within(head).findByTestId('save-state');
    expect(state).toHaveTextContent('Saved');
    expect(state).toHaveAttribute('data-tone', 'success');
    expect(head).toHaveTextContent('Last saved 18 Oct 17:59');
    expect(screen.getAllByText(/Last saved/)).toHaveLength(1);
    expect(screen.getAllByTestId('save-state')).toHaveLength(1);
  });

  it('an open investigation: typing turns the head badge to "Unsaved changes"; Save is in the head', async () => {
    stubWorkspace({ answers: analysisAnswers('Analysis') });
    renderWorkspace('/rca/c1/analysis/five-why');
    const tool = await screen.findByTestId('analysis-tool-card');
    fireEvent.change(await within(tool).findByLabelText('Problem statement'), { target: { value: 'Extruder stopped for an hour' } });
    const head = screen.getByTestId('sub-page-head');
    await waitFor(() => expect(within(head).getByTestId('save-state')).toHaveTextContent('Unsaved changes'));
    expect(within(head).getByTestId('save-state')).toHaveAttribute('data-tone', 'info');
    expect(screen.getAllByTestId('save-state')).toHaveLength(1);
    expect(within(head).getByTestId('save-tool')).toHaveTextContent('Save 5-Why');
    expect(within(tool).queryByTestId('save-tool')).toBeNull();
  });

  it('a tool nobody saved shows no save state in the head', async () => {
    stubWorkspace({ answers: analysisAnswers('Analysis', NO_ANALYSES) });
    renderWorkspace('/rca/c1/analysis/barrier');
    const tool = await screen.findByTestId('analysis-tool-card');
    await within(tool).findByTestId('barrier-tool');
    expect(screen.queryByTestId('save-state')).toBeNull();
  });
});

describe('P03 §6: a method keeps a "?" only for a formula or a hard rule', () => {
  it.each(['logic-tree', 'event-diagram', 'timeline', 'fishbone', 'barrier', 'change'])('%s: no "?"', async (slug) => {
    stubWorkspace({ answers: analysisAnswers() });
    renderWorkspace(`/rca/c1/analysis/${slug}`);
    await screen.findByTestId('analysis-tool-card');
    expect(helpButtons(screen.getByTestId('sub-page-head'))).toHaveLength(0);
  });

  it("FMEA: the scoring rules of the saved record", async () => {
    stubWorkspace({ answers: analysisAnswers() });
    renderWorkspace('/rca/c1/analysis/fmea');
    await screen.findByTestId('analysis-tool-card');
    fireEvent.click(helpButtons(screen.getByTestId('sub-page-head'))[0]);
    const help = await screen.findByRole('dialog');
    expect(within(help).getByRole('heading', { name: 'Rules of the FMEA' })).toBeInTheDocument();
    await waitFor(() => expect(help).toHaveTextContent('Scored with the RCA policy rules when saved: RPN (worst severity × occurrence × detection); needs action from RPN 100 or severity 9.'));
  });

  it('5-Why: the depth guideline and the refused phrases come from the RCA policy', async () => {
    stubWorkspace({ answers: [readinessWith({}, { fiveWhyGuidelineLevels: 5, fiveWhyUnsupportedRootCauses: ['operator error', 'human error'] }), ...analysisAnswers()] });
    renderWorkspace('/rca/c1/analysis/five-why');
    await screen.findByTestId('analysis-tool-card');
    fireEvent.click(helpButtons(screen.getByTestId('sub-page-head'))[0]);
    const help = await screen.findByRole('dialog');
    await waitFor(() => expect(help).toHaveTextContent("5 levels is the RCA policy's guideline, not a gate."));
    expect(help).toHaveTextContent('A bare "operator error" or "human error" is not accepted as the root cause.');
  });

  it('fault tree: the basis of the probability and that minimal cut sets are not computed', async () => {
    stubWorkspace({ answers: analysisAnswers() });
    renderWorkspace('/rca/c1/analysis/fault-tree');
    await screen.findByTestId('analysis-tool-card');
    fireEvent.click(helpButtons(screen.getByTestId('sub-page-head'))[0]);
    const help = await screen.findByRole('dialog');
    expect(help).toHaveTextContent('Computed from the saved tree with independent basic events');
    expect(help).toHaveTextContent('minimal cut sets are not computed.');
  });
});
