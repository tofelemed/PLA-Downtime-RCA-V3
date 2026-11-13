import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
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

  it('hidden renders nothing; allowed a plain button', () => {
    const { container } = render(<ApproveButton access="hidden">Approve</ApproveButton>);
    expect(container).toBeEmptyDOMElement();
    render(<ApproveButton access="allowed">Approve</ApproveButton>);
    expect(screen.getByRole('button', { name: 'Approve' })).toBeEnabled();
  });
});
