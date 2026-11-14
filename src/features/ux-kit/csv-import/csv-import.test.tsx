import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { V2ApiError } from '@/api/v2/errors';
import { CsvImportForm, csvTemplateText, importBlockedReason, type CsvImporter } from '.';

vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));

const COLUMNS = ['code', 'name'];
const ROWS = 'code,name\nPU,Pumps';
const SAVED = { title: 'Codes imported', message: '1 row: 1 new', listPath: '/list', listLabel: 'Codes' };

function importer(overrides: Partial<CsvImporter> = {}): CsvImporter {
  return {
    check: vi.fn(async () => ({ status: 'Check: 1 row', problems: [], ready: true })),
    submit: vi.fn(async () => SAVED),
    problemsOf: (error) => (error instanceof V2ApiError ? [{ line: 2, message: 'name is required' }] : []),
    pending: false,
    ...overrides,
  };
}

const show = (value: CsvImporter) =>
  render(
    <MemoryRouter initialEntries={['/list/import']}>
      <CsvImportForm id="codes" columns={COLUMNS} columnHelp="code and name" templateName="codes.csv" importer={value} listPath="/list" />
    </MemoryRouter>,
  );

const box = () => screen.getByLabelText('Or paste the rows') as HTMLTextAreaElement;
const importButton = () => screen.getByRole('button', { name: 'Import' });

describe('shared CSV import (SETUP_UX_FIXES Phase 4)', () => {
  afterEach(() => vi.restoreAllMocks());

  it('pages 47 and 50: two framed cards; the format sentence sits in the Expected columns help with the caller’s parts', async () => {
    render(
      <MemoryRouter>
        <CsvImportForm id="codes" columns={COLUMNS} columnHelp="code and name" templateName="codes.csv" importer={importer()} listPath="/list" help={{ eyebrow: 'Import failure dictionary', sections: [{ heading: 'Versions', text: 'Changed entries get a new version.' }] }} />
      </MemoryRouter>,
    );
    const columns = screen.getByRole('region', { name: 'Expected columns' });
    const rows = screen.getByRole('region', { name: 'Rows to import' });
    for (const card of [columns, rows]) expect(card).toHaveClass('rounded-lg', 'border', 'bg-card');
    expect(columns.compareDocumentPosition(rows) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(within(columns).queryByText(/their order does not matter/)).toBeNull();
    expect(within(columns).getByText('code,name')).toBeInTheDocument();
    expect(within(columns).getByText('code and name')).toBeInTheDocument();
    expect(within(columns).getByTestId('codes-template')).toBeInTheDocument();
    expect(within(rows).queryAllByRole('button', { name: /^About this card/ })).toHaveLength(0);
    fireEvent.click(within(columns).getByRole('button', { name: 'About this card: Expected columns' }));
    const help = await screen.findByRole('dialog', { name: 'About expected columns' });
    expect(help).toHaveTextContent('The first line of the file names the columns exactly as the card shows them; their order does not matter.');
    expect(help).toHaveTextContent('Changed entries get a new version.');
    expect(help).toHaveTextContent('Import failure dictionary');
  });

  it('without the caller’s help the card still has its one help button with the format sentence', async () => {
    show(importer());
    fireEvent.click(screen.getByRole('button', { name: 'About this card: Expected columns' }));
    expect(await screen.findByRole('dialog', { name: 'About expected columns' })).toHaveTextContent('their order does not matter');
  });

  it('while empty, Check and Import are disabled and both say why beside them, once; the file input and Cancel stay', () => {
    show(importer());
    const check = screen.getByRole('button', { name: 'Check' });
    expect(check).toBeDisabled();
    expect(importButton()).toBeDisabled();
    expect(screen.getAllByTestId('disabled-reason')).toHaveLength(1);
    expect(check).toHaveAccessibleDescription('Choose a file or paste the rows first.');
    expect(importButton()).toHaveAccessibleDescription('Choose a file or paste the rows first.');
    expect(screen.getByLabelText('CSV file')).toHaveAttribute('type', 'file');
    expect(screen.getByRole('link', { name: 'Cancel' })).toHaveAttribute('href', '/list');
    fireEvent.change(box(), { target: { value: ROWS } });
    expect(check).toBeEnabled();
    expect(check).not.toHaveAccessibleDescription();
    expect(screen.queryByTestId('disabled-reason')).toBeNull();
  });

  it('builds the template from the header row only and explains a disabled Import', () => {
    expect(csvTemplateText(['code', 'name', 'a,b'])).toBe('code,name,"a,b"\r\n');
    expect(importBlockedReason('', null, false)).toBe('Choose a file or paste the rows first.');
    expect(importBlockedReason(ROWS, ROWS, false)).toMatch(/were imported/);
    expect(importBlockedReason(ROWS, null, false)).toBeNull();
  });

  it('Check shows the dry run status without storing; the template button downloads a CSV', async () => {
    const value = importer();
    const createUrl = vi.fn(() => 'blob:t');
    URL.createObjectURL = createUrl;
    URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    show(value);
    fireEvent.click(screen.getByTestId('codes-template'));
    expect(createUrl).toHaveBeenCalled();
    fireEvent.change(box(), { target: { value: ROWS } });
    fireEvent.click(screen.getByRole('button', { name: 'Check' }));
    expect((await screen.findByRole('status')).textContent).toBe('Check: 1 row');
    expect(value.submit).not.toHaveBeenCalled();
  });

  it('Import ends in the result dialog and stays disabled until the rows change', async () => {
    const value = importer();
    show(value);
    fireEvent.change(box(), { target: { value: ROWS } });
    fireEvent.click(importButton());
    const dialog = await screen.findByTestId('save-result-dialog');
    expect(within(dialog).getByText('Codes imported')).toBeTruthy();
    expect(within(dialog).getByRole('link', { name: 'Back to Codes' }).getAttribute('href')).toBe('/list');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }));
    expect(importButton()).toBeDisabled();
    expect(box().value).toBe(ROWS);
    fireEvent.change(box(), { target: { value: `${ROWS}\nVA,Valves` } });
    expect(importButton()).not.toBeDisabled();
  });

  it('a refusal is the red alert with the row problems, the rows kept', async () => {
    const value = importer({ submit: vi.fn(async () => { throw new V2ApiError(422, { code: 'IMPORT_INVALID', message: 'invalid', correlationId: 'c', retryable: false }); }) });
    show(value);
    fireEvent.change(box(), { target: { value: ROWS } });
    fireEvent.click(importButton());
    expect(await screen.findByTestId('save-failure-alert')).toBeTruthy();
    expect(screen.getByRole('list', { name: 'Row problems' }).textContent).toContain('Row 2: name is required');
    expect(box().value).toBe(ROWS);
    expect(screen.queryByTestId('save-result-dialog')).toBeNull();
  });

  it('lists the row problems under the alert and blocks Import until the rows change', async () => {
    const value = importer({ check: vi.fn(async () => { throw new V2ApiError(422, { code: 'IMPORT_INVALID', message: 'invalid', correlationId: 'c', retryable: false }); }) });
    show(value);
    fireEvent.change(box(), { target: { value: ROWS } });
    fireEvent.click(screen.getByRole('button', { name: 'Check' }));
    const alert = await screen.findByTestId('save-failure-alert');
    const problems = screen.getByRole('list', { name: 'Row problems' });
    expect(alert.compareDocumentPosition(problems) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(problems.compareDocumentPosition(importButton()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(importButton()).toBeDisabled();
    fireEvent.change(box(), { target: { value: `${ROWS}\nVA,Valves` } });
    expect(importButton()).not.toBeDisabled();
  });

  it('a local precheck that is not ready stops Import before anything is sent', async () => {
    const value = importer({ precheck: () => ({ status: 'Fix the rows below first.', problems: [{ line: 1, message: 'code is required' }], ready: false }) });
    show(value);
    fireEvent.change(box(), { target: { value: ROWS } });
    fireEvent.click(importButton());
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe('Fix the rows below first.'));
    expect(screen.getByRole('list', { name: 'Row problems' }).textContent).toContain('Row 1: code is required');
    expect(value.submit).not.toHaveBeenCalled();
  });
});
