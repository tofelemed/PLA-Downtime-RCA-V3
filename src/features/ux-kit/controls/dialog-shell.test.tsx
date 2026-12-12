import { describe, expect, it, vi } from 'vitest';
import { useState } from 'react';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Button } from './button';
import { DialogShell } from './dialog-shell';

function Harness({ onOpenChange }: { onOpenChange?: (open: boolean) => void }) {
  const [open, setOpen] = useState(false);
  const change = (next: boolean) => {
    setOpen(next);
    onOpenChange?.(next);
  };
  return (
    <>
      <Button onClick={() => change(true)}>Propose</Button>
      <DialogShell
        open={open}
        onOpenChange={change}
        size="md"
        title="Propose adjustment"
        subtitle="HDPE Extruder 1 · 11 Dec, Day shift"
        testId="shell"
        footer={
          <>
            <Button variant="secondary" onClick={() => change(false)}>Cancel</Button>
            <Button>Submit for approval</Button>
          </>
        }
      >
        <label>
          New actual (t)
          <input />
        </label>
      </DialogShell>
    </>
  );
}

/** P01 D6: one dialog shell — band head with title and object, scrolling body, right-aligned foot. */
describe('DialogShell', () => {
  it('shows the title, the object, the body and the foot', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole('button', { name: 'Propose' }));
    const dialog = screen.getByRole('dialog', { name: 'Propose adjustment' });
    expect(dialog).toHaveAccessibleDescription('HDPE Extruder 1 · 11 Dec, Day shift');
    expect(within(dialog).getByLabelText('New actual (t)')).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Submit for approval' })).toBeInTheDocument();
    expect(dialog).toHaveClass('max-w-[720px]', 'w-[calc(100vw-16px)]', 'max-h-[calc(100vh-64px)]');
  });

  it('has one close button, in the head', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole('button', { name: 'Propose' }));
    const closes = within(screen.getByRole('dialog')).getAllByRole('button', { name: 'Close' });
    expect(closes).toHaveLength(1);
    expect(closes[0]).toHaveClass('h-8', 'w-8');
  });

  it('focuses the first field on open', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole('button', { name: 'Propose' }));
    await waitFor(() => expect(screen.getByLabelText('New actual (t)')).toHaveFocus());
  });

  it('closes on Esc', async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    render(<Harness onOpenChange={onOpenChange} />);
    await user.click(screen.getByRole('button', { name: 'Propose' }));
    await user.keyboard('{Escape}');
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('returns focus to its trigger when it closes', async () => {
    const user = userEvent.setup();
    render(
      <DialogShell trigger={<Button>Open</Button>} title="Details">
        Body
      </DialogShell>,
    );
    await user.click(screen.getByRole('button', { name: 'Open' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(screen.getByRole('button', { name: 'Open' })).toHaveFocus());
  });

  it('is 480 px by default and 880 px when large, with no description when there is no object', () => {
    const view = render(<DialogShell open title="Retire?">Body</DialogShell>);
    expect(screen.getByRole('dialog')).toHaveClass('max-w-[480px]');
    expect(screen.getByRole('dialog')).not.toHaveAttribute('aria-describedby');
    view.unmount();
    render(<DialogShell open size="lg" title="Compare">Body</DialogShell>);
    expect(screen.getByRole('dialog')).toHaveClass('max-w-[880px]');
  });
});
