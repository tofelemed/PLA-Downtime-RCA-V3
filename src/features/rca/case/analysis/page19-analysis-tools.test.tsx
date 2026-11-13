import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { ReactFlowProvider, type NodeProps } from 'reactflow';
import type { RcaLogicNode } from '@/api/v2/types/rca';
import { actAs } from '@/test/acting-user';
import { NOW } from '../page19-fixtures';
import { renderWorkspace, stubWorkspace, viewportMatcher } from '../page19-render';
import { analysisAnswers, ANALYSES, NO_ANALYSES } from './page19-analysis-fixtures';
import type { EventNodeData } from './tools/event-diagram/diagram-model';
import { EventNode } from './tools/event-diagram/event-node';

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

const toolCard = () => screen.findByTestId('analysis-tool-card');

describe('page 19 phase D2: 5-Why (ruling 25)', () => {
  it('titled parts, the depth as a neutral badge, and "Ask another why" says why it is disabled', async () => {
    stubWorkspace({ answers: analysisAnswers('Analysis') });
    renderWorkspace('/rca/c1/analysis/five-why');
    const tool = await within(await toolCard()).findByTestId('five-why-tool');
    for (const part of ['Problem', 'Why steps', 'Root cause', 'Checklist']) expect(within(tool).getByRole('heading', { level: 3, name: new RegExp(`^${part}`) })).toBeInTheDocument();
    const depth = await within(tool).findByTestId('five-why-guidance');
    await waitFor(() => expect(depth).toHaveTextContent('3 of 5 guideline levels'));
    expect(depth).toHaveAttribute('data-tone', 'neutral');
    expect(within(tool).getByTestId('five-why-checklist-guide')).toHaveAttribute('data-tone', 'neutral');
    const ask = within(tool).getByRole('button', { name: 'Ask another why' });
    expect(ask).toBeDisabled();
    expect(ask).toHaveAccessibleDescription('Answer why 3 first.');
    expect(within(tool).queryByRole('button', { name: /^About / })).toBeNull();
  });

  it('a closed investigation keeps the parts as text, with no disabled reason', async () => {
    stubWorkspace({ answers: analysisAnswers() });
    renderWorkspace('/rca/c1/analysis/five-why');
    const tool = await within(await toolCard()).findByTestId('five-why-tool');
    expect(within(tool).getByRole('heading', { level: 3, name: /^Why steps/ })).toBeInTheDocument();
    expect(within(tool).queryByRole('button', { name: 'Ask another why' })).toBeNull();
    expect(screen.queryByTestId('disabled-reason')).toBeNull();
  });
});

describe('page 19 phase D2: fishbone (ruling 26)', () => {
  const fishbone = { id: 'fb', rowVersion: 1, updatedAt: '2026-10-18T14:29:00Z', effect: 'Gearbox trip', categories: [
    { id: 'cat-1', name: 'Machine (Equipment)', causes: [{ id: 'cause-1', description: 'Breather lets moist air in', isPrimary: true, likelihood: 'High' }] },
    { id: 'cat-2', name: 'Material', causes: [] },
  ] };

  it('no count pill in the category heads; "Primary" is neutral; the dialog title names the category and the example is the hint', async () => {
    stubWorkspace({ answers: analysisAnswers('Analysis', { ...NO_ANALYSES, fishbone }) });
    renderWorkspace('/rca/c1/analysis/fishbone');
    const tool = await within(await toolCard()).findByTestId('fishbone-tool');
    const [machine] = within(tool).getAllByTestId('fishbone-category');
    expect(within(machine).getByRole('heading', { level: 4 })).toHaveTextContent(/^Machine \(Equipment\)$/);
    expect(within(machine).queryByLabelText(/\d+ causes?/)).toBeNull();
    expect(within(machine).getByText('Primary')).toHaveAttribute('data-tone', 'neutral');
    fireEvent.click(within(machine).getByRole('button', { name: 'Add cause to Machine (Equipment)' }));
    const dialog = screen.getByRole('dialog', { name: 'Add cause · Machine (Equipment)' });
    expect(within(dialog).getByLabelText(/^Cause/)).toHaveAccessibleDescription(/Be specific, e\.g\. "Lubrication interval too long", not "Poor maintenance"\./);
    expect(within(dialog).queryByRole('button', { name: /^About / })).toBeNull();
    expect(within(dialog).getByRole('button', { name: 'Cancel' })).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Add cause' })).toBeInTheDocument();
  });
});

const node = (patch: Partial<RcaLogicNode> & Pick<RcaLogicNode, 'id' | 'label'>): RcaLogicNode => ({
  parentId: null, kind: 'Cause', status: null, notes: null, code: null, description: null, verified: null, ...patch,
});

const TREE: RcaLogicNode[] = [
  node({ id: 'n1', label: 'Screen pack blinds within 6 h', kind: 'Equipment', verified: true }),
  node({ id: 'n2', parentId: 'n1', label: 'Gels from a contaminated feed lot', verified: true }),
  node({ id: 'n3', parentId: 'n1', label: 'Melt temperature too low at the die', verified: false }),
];

describe('page 19 phase D2: logic tree (Ask 3, ruling 27)', () => {
  it('an unverified cause reads "Cause (not verified)" neutral; a ticked one "Confirmed root cause" success with its glyph; the counts', async () => {
    stubWorkspace({ answers: analysisAnswers('Analysis', ANALYSES, { logicTree: TREE }) });
    renderWorkspace('/rca/c1/analysis/logic-tree');
    const [, confirmed, candidate] = await screen.findAllByTestId('logic-node');
    const open = within(candidate).getByText('Cause (not verified)');
    expect(open).toHaveAttribute('data-tone', 'neutral');
    expect(candidate.querySelector('[data-tone="danger"], [class*="destructive"]')).toBeNull();
    expect(within(candidate).queryByText('Root cause')).toBeNull();
    const done = within(confirmed).getAllByText('Confirmed root cause').find((element) => element.hasAttribute('data-tone')) as HTMLElement;
    expect(done).toHaveAttribute('data-tone', 'success');
    expect(done.querySelector('svg')).not.toBeNull();
    expect(screen.getByTestId('logic-tree-counts')).toHaveTextContent('3 nodes · 2 verified · 2 cause nodes (1 confirmed) · 0 evidence items linked');
  });

  it('the node dialog says what a node is in one line under its title, with no ⓘ', async () => {
    stubWorkspace({ answers: analysisAnswers('Analysis', ANALYSES, { logicTree: TREE }) });
    renderWorkspace('/rca/c1/analysis/logic-tree');
    fireEvent.click(await screen.findByTestId('add-root-node'));
    const dialog = screen.getByRole('dialog', { name: 'Add a top-level node' });
    expect(dialog).toHaveAccessibleDescription('A node of the logic tree: a cause or a condition, by category.');
    expect(within(dialog).queryByRole('button', { name: /^About / })).toBeNull();
  });
});

describe('page 19 phase D2: fault tree (ruling 28)', () => {
  it('"Top event probability: …" as one fact line', async () => {
    stubWorkspace({ answers: analysisAnswers() });
    renderWorkspace('/rca/c1/analysis/fault-tree');
    const line = await screen.findByTestId('ft-top-probability');
    expect(line).toHaveTextContent(/^Top event probability: Not available: a basic event has no probability$/);
  });
});

describe('page 19 phase D2: FMEA (ruling 29)', () => {
  it('no "server" words; "Needs action" is a warning badge with its glyph; the tables use the shared header look', async () => {
    stubWorkspace({ answers: analysisAnswers('Analysis') });
    renderWorkspace('/rca/c1/analysis/fmea');
    const tool = await within(await toolCard()).findByTestId('fmea-tool');
    const needs = within(within(tool).getAllByTestId('fmea-score')[0]).getByText('Needs action');
    expect(needs).toHaveAttribute('data-tone', 'warning');
    expect(needs.querySelector('svg')).not.toBeNull();
    expect(within(tool).getAllByTestId('fmea-score')[0].className).not.toMatch(/destructive/);
    expect(tool.textContent).not.toMatch(/server/i);
    expect(tool.querySelector('[title*="server" i]')).toBeNull();
    for (const header of within(tool).getAllByRole('columnheader')) expect(header.className).toContain('uppercase tracking-wider');
    for (const part of ['Effects', 'Causes']) expect(within(tool).getByRole('heading', { level: 3, name: part })).toBeInTheDocument();
    expect(within(tool).queryByRole('button', { name: /^About / })).toBeNull();
  });

  it('below 640 px each row stacks as labelled fields, every fact kept', async () => {
    vi.stubGlobal('matchMedia', viewportMatcher(390));
    stubWorkspace({ answers: analysisAnswers('Analysis') });
    renderWorkspace('/rca/c1/analysis/fmea');
    const tool = await within(await toolCard()).findByTestId('fmea-tool');
    expect(within(tool).queryByRole('table')).toBeNull();
    const [cause] = within(tool).getAllByTestId('fmea-cause');
    for (const label of ['Cause 1', 'Occurrence of cause 1', 'Detection of cause 1', 'Detection control of cause 1', 'Recommended actions of cause 1 (separate with ;)']) expect(within(cause).getByLabelText(label)).toBeInTheDocument();
    expect(within(cause).getByText('Occurrence')).toBeInTheDocument();
    expect(within(cause).getByTestId('fmea-rpn')).toHaveTextContent('336');
    expect(within(cause).getByText('Needs action')).toHaveAttribute('data-tone', 'warning');
    expect(within(within(tool).getAllByTestId('fmea-effect')[0]).getByLabelText('Severity of effect 1')).toBeInTheDocument();
  });
});

describe('page 19 phase D2: event diagram and timeline (R-1, ruling 30)', () => {
  const props = (severity: string): NodeProps<EventNodeData> =>
    ({ id: 'n1', type: 'rcaEvent', selected: false, zIndex: 0, isConnectable: false, xPos: 0, yPos: 0, dragging: false, data: { label: 'Gearbox trip', type: 'Failure', timestamp: '2026-10-17T04:28:00Z', description: null, asset: null, severity } }) as unknown as NodeProps<EventNodeData>;

  it.each(['Critical', 'High', 'Medium', 'Low'])('a %s event: one neutral severity badge, never destructive; the time short', (severity) => {
    render(
      <ReactFlowProvider>
        <EventNode {...props(severity)} />
      </ReactFlowProvider>,
    );
    const badge = screen.getByTestId('event-severity');
    expect(badge).toHaveAttribute('data-tone', 'neutral');
    expect(badge.className).not.toMatch(/destructive|danger/);
    expect(screen.getByText(/Failure · 17 Oct 07:58/)).toBeInTheDocument();
  });

  it('the timeline reads short dates and neutral classification badges', async () => {
    const eventDiagram = { nodes: [{ id: 'e1', label: 'Extruder trip', type: 'Failure', timestamp: '2026-10-17T04:30:00Z', description: null, asset: null, severity: 'Critical', position: { x: 0, y: 0 } }], edges: [] };
    stubWorkspace({ answers: analysisAnswers('Analysis', ANALYSES, { eventDiagram }) });
    renderWorkspace('/rca/c1/analysis/timeline');
    const [entry] = await screen.findAllByTestId('timeline-entry');
    expect(entry).toHaveTextContent('17 Oct 08:00 · Extruder trip');
    expect(entry.textContent).not.toMatch(/\d{4}-\d{2}-\d{2}/);
    expect(within(entry).getByText('Critical')).toHaveAttribute('data-tone', 'neutral');
    expect(within(entry).getByText('Failure')).toHaveAttribute('data-tone', 'neutral');
  });

  it('the event and connection dialogs say what they are for in a line under the title, with no ⓘ', async () => {
    const eventDiagram = { nodes: [
      { id: 'e1', label: 'Alarm', type: 'Alarm', timestamp: null, description: null, asset: null, severity: 'High', position: { x: 0, y: 0 } },
      { id: 'e2', label: 'Trip', type: 'Failure', timestamp: null, description: null, asset: null, severity: 'Critical', position: { x: 0, y: 140 } },
    ], edges: [] };
    stubWorkspace({ answers: analysisAnswers('Analysis', ANALYSES, { eventDiagram }) });
    renderWorkspace('/rca/c1/analysis/event-diagram');
    fireEvent.click(await screen.findByTestId('add-event'));
    const event = screen.getByRole('dialog', { name: 'Add event' });
    expect(event).toHaveAccessibleDescription('An event before or during the failure (alarm, action, inspection …).');
    expect(within(event).queryByRole('button', { name: /^About / })).toBeNull();
    fireEvent.click(within(event).getByRole('button', { name: 'Cancel' }));
    fireEvent.click(screen.getByTestId('add-connection'));
    const connection = screen.getByRole('dialog', { name: 'Add connection' });
    expect(connection).toHaveAccessibleDescription(/^Connect a cause to the event it led to/);
    expect(within(connection).queryByRole('button', { name: /^About / })).toBeNull();
  });
});
