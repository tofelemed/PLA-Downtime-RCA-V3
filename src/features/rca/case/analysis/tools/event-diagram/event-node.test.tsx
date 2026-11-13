import { render, screen } from '@testing-library/react';
import { ReactFlowProvider, type NodeProps } from 'reactflow';
import { describe, expect, it, vi } from 'vitest';
import type { EventNodeData } from './diagram-model';
import { EventNode } from './event-node';

vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Tehran', source: 'tenant', loading: false }) }));

const props = (severity: string): NodeProps<EventNodeData> =>
  ({ id: 'n1', type: 'rcaEvent', selected: false, zIndex: 0, isConnectable: false, xPos: 0, yPos: 0, dragging: false, data: { label: 'Gearbox trip', type: 'Failure', timestamp: null, description: null, asset: null, severity } }) as unknown as NodeProps<EventNodeData>;

/** R-1 (page 19 Ask 2 A): severity is a classification, one neutral badge for every level, never the alarm red. */
describe('event diagram node severity', () => {
  it.each(['Critical', 'High', 'Low'])('%s is a neutral badge with its word', (severity) => {
    render(
      <ReactFlowProvider>
        <EventNode {...props(severity)} />
      </ReactFlowProvider>,
    );
    const badge = screen.getByTestId('event-severity');
    expect(badge).toHaveTextContent(severity);
    expect(badge).toHaveAttribute('data-tone', 'neutral');
    expect(badge.className).not.toMatch(/destructive|danger/);
  });
});
