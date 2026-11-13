import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { V2ApiError } from '@/api/v2/errors';
import { workOrderImportSummary, workOrderRowOf, WORK_ORDER_CSV_COLUMNS, WORK_ORDER_CSV_EXAMPLE } from '../work-orders/work-order-import-model';
import { RowsImportPanel } from './rows-import-panel';

const ROWS = 'workOrderId,operationId,kind,startedAt,assetCode\nWO-1,0010,repair,2026-10-29T10:35:00Z,EXT2-GP';

const panel = (submit: () => Promise<{ total: number; created: number; updated: number; linked: number }>, pending = false) =>
  render(
    <MemoryRouter>
      <RowsImportPanel
        id="work-orders"
        columns={WORK_ORDER_CSV_COLUMNS}
        example={WORK_ORDER_CSV_EXAMPLE}
        mapRow={workOrderRowOf}
        submit={submit}
        summary={workOrderImportSummary}
        pending={pending}
      />
    </MemoryRouter>,
  );

describe('RowsImportPanel (page 26 rulings 17, 18)', () => {
  it('an empty box: Check and Import are disabled and described by "Paste the rows first."', () => {
    panel(async () => ({ total: 0, created: 0, updated: 0, linked: 0 }));
    for (const name of ['Check', 'Import']) {
      const button = screen.getByRole('button', { name });
      expect(button).toBeDisabled();
      expect(button).toHaveAccessibleDescription('Paste the rows first.');
      expect(button).toHaveAttribute('title', 'Paste the rows first.');
    }
    fireEvent.change(screen.getByRole('textbox'), { target: { value: '   ' } });
    expect(screen.getByText('Paste the rows first.')).toBeInTheDocument();
    fireEvent.change(screen.getByRole('textbox'), { target: { value: ROWS } });
    expect(screen.queryByText('Paste the rows first.')).toBeNull();
    expect(screen.getByRole('button', { name: 'Import' })).not.toHaveAttribute('aria-describedby');
  });

  it('while an import runs, Import reads "Importing…" and both stay disabled without the empty-box reason', () => {
    panel(async () => ({ total: 0, created: 0, updated: 0, linked: 0 }), true);
    fireEvent.change(screen.getByRole('textbox'), { target: { value: ROWS } });
    expect(screen.getByRole('button', { name: 'Importing…' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Check' })).toBeDisabled();
    expect(screen.queryByText('Paste the rows first.')).toBeNull();
  });

  it('a refusal is titled without "server" and lists the row problems; the rows stay', async () => {
    const refusal = new V2ApiError(422, { code: 'WORK_ORDER_IMPORT_INVALID', message: 'Some rows are not valid', correlationId: null, retryable: false, details: { errors: [{ line: 2, message: 'the stop belongs to another asset' }] } });
    panel(() => Promise.reject(refusal));
    fireEvent.change(screen.getByRole('textbox'), { target: { value: ROWS } });
    fireEvent.click(screen.getByRole('button', { name: 'Import' }));
    const alert = await screen.findByRole('alert');
    expect(within(alert).getByText('The import was refused; nothing was stored')).toBeInTheDocument();
    expect(screen.getByText('Row 2: the stop belongs to another asset')).toBeInTheDocument();
    expect(screen.getByRole('textbox')).toHaveValue(ROWS);
    expect(screen.queryByText(/server/i)).toBeNull();
  });
});
