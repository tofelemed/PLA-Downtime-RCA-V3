import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import type { RcaLinkView, RcaOutcomeView } from '@/api/v2/types/rca';
import { actAs } from '@/test/acting-user';
import { CLOSED_OUTCOME, EVENT_LINK, LOSS_LINE_LINK, NOW } from '../page19-fixtures';
import { renderWorkspace, stubWorkspace, viewportMatcher, type Answer } from '../page19-render';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Tehran', source: 'tenant', loading: false }) }));

/** Page 19 phase F records: a period loss line (no cause stop), an occurrence of three stops and a work order. */
const PERIOD_LINE: RcaLinkView = {
  ...LOSS_LINE_LINK, id: 'l3', targetId: 'line-2', reason: null, linkedAt: '2026-10-18T10:07:00Z',
  evidence: { kind: 'loss_line', line: { id: 'line-2', kind: 'performance', quantity: '4.5', uom: 't', causeEventId: null, segmentStart: '2026-10-17T05:30:00Z', segmentEnd: '2026-10-17T08:30:00Z' } },
};
const OCCURRENCE: RcaLinkView = {
  ...EVENT_LINK, id: 'l4', linkType: 'occurrence', targetId: 'occ-1', reason: 'Repeat screen changes', linkedAt: '2026-10-18T10:08:00Z',
  evidence: { kind: 'occurrence', eventIds: ['s1', 's2', 's3'] },
};
const WORK_ORDER: RcaLinkView = { ...EVENT_LINK, id: 'l5', linkType: 'work_order', targetId: 'WO-EXT1-20261017-01', reason: null, linkedAt: '2026-10-18T10:09:00Z', evidence: null };

const WITH_OUTCOME: RcaOutcomeView = {
  ...CLOSED_OUTCOME,
  claimedAvoided: [{ currency: 'USD', amount: '4200', actions: 1 }],
  realized: [
    { actionId: 'a1', title: 'Preventive: revise gearbox contamination detection', metric: 'recurrences', expected: '0.01', observed: '0', difference: '0.01', verdict: 'insufficient_evidence' },
    { actionId: 'a2', title: 'Corrective: replace the oil cooler', metric: 'downtime_seconds', expected: '7200', observed: '3300', difference: '3900', verdict: 'effective' },
  ],
};

const WORLD: readonly [RegExp, Answer][] = [
  [/\/rcas\/c1\/links$/, () => [EVENT_LINK, LOSS_LINE_LINK, PERIOD_LINE, OCCURRENCE, WORK_ORDER]],
  [/\/rcas\/c1\/outcome$/, () => WITH_OUTCOME],
];

const linksCard = () => screen.findByTestId('links-card', {}, { timeout: 15000 });
const rowOf = (text: string) => within(screen.getByTestId('links-tab')).getByText(text).closest('tr') as HTMLElement;
const outcome = () => screen.findByTestId('outcome-panel');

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

const POLICY_LINK: RcaLinkView = { ...EVENT_LINK, id: 'l6', targetId: 'e6', source: 'trigger', reason: 'policy:pol-1@2:duration:3600', evidence: { kind: 'event', event: { id: 'e6', physicalType: 'downtime', start: '2026-10-17T06:30:00Z' } } };

describe('P03 §8 item 20: the Linked records card (D8, D13)', () => {
  it('Record · Linked · By · Reason, one value per cell; no "?"', async () => {
    stubWorkspace({ answers: WORLD });
    renderWorkspace('/rca/c1/links');
    const card = await linksCard();
    expect(within(card).getByRole('heading', { level: 2, name: 'Linked records' })).toBeInTheDocument();
    expect(within(card).queryByRole('button', { name: /^About this card: / })).toBeNull();
    await waitFor(() => expect(within(screen.getByTestId('links-tab')).getAllByRole('row').length).toBeGreaterThan(1));
    expect(within(screen.getByTestId('links-tab')).getAllByRole('columnheader').map((th) => th.textContent)).toEqual(['Record', 'Linked', 'By', 'Reason']);
    const line = rowOf('Availability loss · 28 t · 17 Oct 08:00–09:00');
    expect(within(line).getAllByRole('cell')[1]).toHaveTextContent(/^18 Oct 13:36$/);
    expect(within(line).getAllByRole('cell')[2]).toHaveTextContent(/^A person$/);
    expect(rowOf('Occurrence · 3 stops')).toHaveTextContent('Repeat screen changes');
    expect(within(rowOf('Work order WO-EXT1-20261017-01')).getAllByRole('cell')[3]).toHaveTextContent(/^—$/);
  });

  it('D13: a policy reason reads in words, a trigger link is "RCA trigger"', async () => {
    stubWorkspace({ answers: [[/\/rcas\/c1\/links$/, () => [POLICY_LINK]], ...WORLD] });
    renderWorkspace('/rca/c1/links');
    await linksCard();
    await waitFor(() => expect(within(screen.getByTestId('links-tab')).getAllByRole('row')).toHaveLength(2));
    const cells = within(within(screen.getByTestId('links-tab')).getAllByRole('row')[1]).getAllByRole('cell');
    expect(cells[2]).toHaveTextContent(/^RCA trigger$/);
    expect(cells[3]).toHaveTextContent(/· policy v2$/);
    expect(cells[3].textContent).not.toContain('policy:');
  });

  it('the Type filter in the head narrows the rows', async () => {
    stubWorkspace({ answers: WORLD });
    renderWorkspace('/rca/c1/links');
    const card = await linksCard();
    await waitFor(() => expect(within(screen.getByTestId('links-tab')).getAllByRole('row')).toHaveLength(6));
    fireEvent.change(within(card).getByLabelText('Record type'), { target: { value: 'work_order' } });
    await waitFor(() => expect(within(screen.getByTestId('links-tab')).getAllByRole('row')).toHaveLength(2));
  });

  it('a row opens its evidence package in a dialog with the drill to the stop', async () => {
    stubWorkspace({ answers: WORLD });
    renderWorkspace('/rca/c1/links');
    await linksCard();
    await waitFor(() => expect(within(screen.getByTestId('links-tab')).getAllByRole('row').length).toBeGreaterThan(1));
    fireEvent.click(rowOf('Occurrence · 3 stops'));
    const dialog = await screen.findByRole('dialog', { name: 'Evidence package' });
    expect(within(dialog).getByRole('link', { name: 'Open the first stop' })).toHaveAttribute('href', '/events/s1');
  });

  it('a period loss line has no cause stop to open', async () => {
    stubWorkspace({ answers: WORLD });
    renderWorkspace('/rca/c1/links');
    await linksCard();
    await waitFor(() => expect(within(screen.getByTestId('links-tab')).getAllByRole('row').length).toBeGreaterThan(1));
    fireEvent.click(rowOf('Performance loss · 4.5 t · 17 Oct 09:00–12:00'));
    const dialog = await screen.findByRole('dialog', { name: 'Evidence package' });
    expect(within(dialog).queryByRole('link', { name: /^Open the/ })).toBeNull();
    expect(dialog).toHaveTextContent('No cause stop: a period line');
  });

  it('closed: "Link a record…" is closed and says why on hover', async () => {
    stubWorkspace({ answers: WORLD });
    renderWorkspace('/rca/c1/links');
    const card = await linksCard();
    const link = within(card).getByTestId('link-record');
    expect(link).toBeDisabled();
    expect(link).toHaveAccessibleDescription('Reopen the investigation to link a record.');
  });

  it('a writer on an open investigation links a record in a dialog: record type, finder, advanced reference', async () => {
    stubWorkspace();
    renderWorkspace('/rca/c2/links');
    const card = await linksCard();
    expect(screen.queryByTestId('add-link')).toBeNull();
    fireEvent.click(within(card).getByTestId('link-record'));
    const dialog = await screen.findByRole('dialog', { name: 'Link a record' });
    expect(within(dialog).getByTestId('add-link')).toBeInTheDocument();
    expect(within(dialog).getByLabelText('Record type')).toBeInTheDocument();
    expect(within(dialog).getByText('Advanced: link by reference')).toBeInTheDocument();
  });

  it('below 640 px the event picker stacks: start · unit, kind, description, then Link', async () => {
    vi.stubGlobal('matchMedia', viewportMatcher(390));
    const event = { id: 'e7', unitId: 'u-ext1', startTime: '2026-10-24T04:30:00Z', description: 'Cutter vibration trip', classification: { physicalType: 'downtime' } };
    stubWorkspace({ answers: [[/\/production-events$/, () => ({ items: [event], nextCursor: null, asOf: NOW, scope: { tenantId: 'tenant-a' } })]] });
    renderWorkspace('/rca/c2/links');
    fireEvent.click(within(await linksCard()).getByTestId('link-record'));
    const picker = await screen.findByTestId('event-link-picker');
    const link = await within(picker).findByRole('button', { name: 'Link event from 24 Oct 08:00' });
    expect(within(picker).getAllByRole('columnheader')).toHaveLength(1);
    const row = link.closest('tr') as HTMLElement;
    expect(row).toHaveTextContent('24 Oct 08:00 · HDPE Extruder 1');
    expect(row).toHaveTextContent('Cutter vibration trip');
  });

  it('a reader gets no "Link a record…"', async () => {
    actAs('production_accountant');
    stubWorkspace();
    renderWorkspace('/rca/c2/links');
    await linksCard();
    expect(screen.queryByTestId('link-record')).toBeNull();
  });
});

describe('page 19 phase F: the Outcome card (ruling 41, F3b)', () => {
  it('three columns with dividers, no inner boxes; currency once; the basis sentence only in the help', async () => {
    stubWorkspace({ answers: WORLD });
    renderWorkspace('/rca/c1/links');
    const panel = await outcome();
    const columns = Array.from(panel.children);
    expect(columns).toHaveLength(3);
    for (const column of columns) {
      expect(column.tagName).toBe('SECTION');
      expect(column.className).not.toMatch(/\b(border|rounded-md)\b/);
    }
    expect(panel.className).toMatch(/divide-x/);
    expect(panel).toHaveTextContent('4,200 USD');
    expect(panel.textContent).not.toContain('USD:');
    expect(panel.textContent?.match(/4,200 USD/g)).toHaveLength(2);
    expect(columns[0].textContent?.match(/4,200 USD/g)).toHaveLength(1);
    expect(panel).toHaveTextContent('Value basis: Contribution margin');
    expect(panel).toHaveTextContent('1 approved line.');
    expect(panel.textContent).not.toContain('Approved plan lines of approved periods');
  });

  it('the help: the server note, the data basis with its sentence, money, the realized words and their scaling', async () => {
    stubWorkspace({ answers: WORLD });
    renderWorkspace('/rca/c1/links');
    await outcome();
    const card = screen.getByTestId('outcome-card');
    expect(within(card).getAllByRole('button', { name: /^About this card: / })).toHaveLength(1);
    fireEvent.click(within(card).getByRole('button', { name: 'About this card: Outcome' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('heading', { name: 'About the outcome' })).toBeInTheDocument();
    expect(within(dialog).getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual(['What it shows', 'Data basis', 'Realized difference', 'Money']);
    const help = within(dialog).getByTestId('card-help-body');
    expect(help).toHaveTextContent(CLOSED_OUTCOME.note);
    expect(help).toHaveTextContent('1 approved line. Approved plan lines of approved periods.');
    expect(help).toHaveTextContent(/the same figure as “Approved loss” in the strip/);
    expect(help).toHaveTextContent('scaled to the verification window by run hours, the same run hours as the effectiveness verdict');
    expect(help).toHaveTextContent('when nothing ran in the window, nothing was expected');
    expect(help).toHaveTextContent('Calendar days are used instead when the baseline has no run hours or the window’s run time is not known (no state data)');
    expect(help).toHaveTextContent('When state data covers only part of the window, the figure is less certain; the verdict says so.');
  });

  it('the realized difference reads in words, with expected and observed and the verdict badge', async () => {
    stubWorkspace({ answers: WORLD });
    renderWorkspace('/rca/c1/links');
    await outcome();
    const realized = screen.getByTestId('outcome-realized');
    const [recurrence, downtime] = within(realized).getAllByRole('listitem');
    expect(recurrence).toHaveTextContent('Preventive: revise gearbox contamination detection: 0.01 fewer recurrences than expected (expected 0.01, observed 0)');
    expect(recurrence.textContent).not.toMatch(/-\s?0/);
    expect(within(recurrence).getByText('Not enough evidence yet').closest('[data-tone]')).toHaveAttribute('data-tone', 'warning');
    expect(downtime).toHaveTextContent('Corrective: replace the oil cooler: 1 h 05 min less downtime than expected (expected 2 h, observed 55 min)');
    expect(within(downtime).getByText('Effective').closest('[data-tone]')).toHaveAttribute('data-tone', 'success');
  });

  it('an operator sees two columns: no claimed avoided loss, no money', async () => {
    actAs('operator');
    stubWorkspace({ answers: WORLD });
    renderWorkspace('/rca/c1/links');
    const panel = await outcome();
    expect(panel.children).toHaveLength(2);
    expect(panel.className).toMatch(/md:grid-cols-2/);
    expect(screen.queryByTestId('outcome-claimed')).toBeNull();
    expect(panel.textContent).not.toContain('USD');
  });

  it('#outcome: the card carries the anchor and the page scrolls to it once the links are in', async () => {
    const scrolled: Element[] = [];
    const original = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = function scroll(this: Element) {
      scrolled.push(this);
    };
    try {
      stubWorkspace({ answers: WORLD });
      renderWorkspace('/rca/c1/links#outcome');
      await outcome();
      const card = screen.getByTestId('outcome-card');
      expect(card).toHaveAttribute('id', 'outcome');
      await waitFor(() => expect(scrolled).toContain(card));
    } finally {
      Element.prototype.scrollIntoView = original;
    }
  });
});
