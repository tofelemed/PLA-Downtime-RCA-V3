import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { SlaBadges, type SlaFlags } from './sla-badges';

const every: SlaFlags = { overdue: true, onHold: true, escalationLevel: 2, escalatedTo: 'manager_approver', rejections: 3, rejectionEscalated: true };

describe('SlaBadges', () => {
  it('without options: Overdue, Waiting for data, Escalated to <role> and Rejected n×', () => {
    render(<SlaBadges sla={every} />);
    expect(screen.getByTestId('sla-overdue')).toHaveTextContent('Overdue');
    expect(screen.getByTestId('sla-waiting')).toHaveTextContent('Waiting for data');
    expect(screen.getByTestId('sla-escalated')).toHaveTextContent('Escalated to Manager (approver)');
    expect(screen.getByTestId('sla-rejections')).toHaveTextContent('Rejected 3×');
  });

  it('omitEscalation (page 36 ruling 7) leaves the escalation out and keeps the rest', () => {
    render(<SlaBadges sla={every} omitEscalation />);
    expect(screen.queryByTestId('sla-escalated')).toBeNull();
    expect(screen.getByTestId('sla-overdue')).toBeInTheDocument();
    expect(screen.getByTestId('sla-waiting')).toBeInTheDocument();
    expect(screen.getByTestId('sla-rejections')).toBeInTheDocument();
  });

  it('renders nothing when the only badge left is omitted', () => {
    const { container } = render(<SlaBadges sla={{ ...every, overdue: false, onHold: false, rejectionEscalated: false }} omitEscalation />);
    expect(container).toBeEmptyDOMElement();
  });
});
