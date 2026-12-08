import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { ApproveButton } from './approve-button';

describe('ApproveButton (page 38 ruling 12: opt-in visible reason)', () => {
  it('with reasonId, the author’s button is disabled and described by the caller’s reason', () => {
    render(<><ApproveButton access="own" reasonId="why">Approve</ApproveButton><p id="why">You authored this.</p></>);
    const button = screen.getByRole('button', { name: 'Approve' });
    expect(button).toBeDisabled();
    expect(button).toHaveAccessibleDescription('You authored this.');
    expect(screen.queryByTestId('sod-disabled')).toBeNull();
  });

  it('without it, the tooltip as before', () => {
    render(<ApproveButton access="own">Approve</ApproveButton>);
    expect(screen.getByTestId('sod-disabled')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Approve' })).toBeDisabled();
  });

  it('opt-in confirm (pages 48, 51, 53, 55): the button opens a confirmation, and only its confirm button approves', async () => {
    const onConfirm = vi.fn(async () => undefined);
    render(
      <ApproveButton access="allowed" confirm={{ title: 'Approve rate version 3?', description: 'New plans and calculations from its start use this version.', confirmLabel: 'Approve rate version', onConfirm, body: <p>Inside</p> }}>
        Approve…
      </ApproveButton>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Approve…' }));
    const dialog = screen.getByRole('alertdialog', { name: 'Approve rate version 3?' });
    expect(dialog).toHaveTextContent('New plans and calculations from its start use this version.');
    expect(within(dialog).getByText('Inside')).toBeInTheDocument();
    expect(onConfirm).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Approve rate version' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('with confirm, a click handler on the button never approves: only the confirm button does (finance V7)', async () => {
    const onClick = vi.fn();
    const onConfirm = vi.fn(async () => undefined);
    render(<ApproveButton access="allowed" onClick={onClick} confirm={{ title: 'Approve?', confirmLabel: 'Approve version', onConfirm }}>Approve…</ApproveButton>);
    fireEvent.click(screen.getByRole('button', { name: 'Approve…' }));
    expect(screen.getByRole('alertdialog', { name: 'Approve?' })).toBeInTheDocument();
    expect(onClick).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Approve version' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('a refused approval keeps the confirmation open (the refusal shows inside)', async () => {
    const onConfirm = vi.fn(async () => {
      throw new Error('overlap');
    });
    render(<ApproveButton access="allowed" confirm={{ title: 'Approve?', confirmLabel: 'Approve version', onConfirm }}>Approve…</ApproveButton>);
    fireEvent.click(screen.getByRole('button', { name: 'Approve…' }));
    fireEvent.click(screen.getByRole('button', { name: 'Approve version' }));
    await waitFor(() => expect(onConfirm).toHaveBeenCalled());
    expect(screen.getByRole('alertdialog', { name: 'Approve?' })).toBeInTheDocument();
  });

  it('with confirm, the author still gets the disabled button and no dialog; a hidden role nothing', () => {
    const confirm = { title: 'Approve?', confirmLabel: 'Approve version', onConfirm: vi.fn() };
    const { container, rerender } = render(<><ApproveButton access="own" reasonId="why" confirm={confirm}>Approve…</ApproveButton><p id="why">You authored this.</p></>);
    const button = screen.getByRole('button', { name: 'Approve…' });
    expect(button).toBeDisabled();
    fireEvent.click(button);
    expect(screen.queryByRole('alertdialog')).toBeNull();
    rerender(<ApproveButton access="hidden" confirm={confirm}>Approve…</ApproveButton>);
    expect(container).toBeEmptyDOMElement();
  });

  it('hidden renders nothing; allowed a plain button', () => {
    const { container } = render(<ApproveButton access="hidden">Approve</ApproveButton>);
    expect(container).toBeEmptyDOMElement();
    render(<ApproveButton access="allowed">Approve</ApproveButton>);
    expect(screen.getByRole('button', { name: 'Approve' })).toBeEnabled();
  });
});
