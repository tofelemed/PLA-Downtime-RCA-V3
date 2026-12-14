import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import type { ProductionEventView } from '@/api/v2/types/events';
import { eventRowLabel, type EventColumnContext } from './event-columns';
import { AssetCell, OngoingText, StopReasonCell, StopRowActions } from './stop-list-cells';
import { ControlPlaceProvider } from '@/features/ux-kit/controls/control-place';

const stop = (coding: 'uncoded' | 'coded' | 'reviewed'): ProductionEventView =>
  ({
    id: 'e1', unitId: 'u1', startTime: '2026-10-28T15:48:00.000Z', reasonCodeId: coding === 'uncoded' ? null : 'r1',
    classification: { physicalType: 'downtime', scheduleClass: 'unknown' }, states: { physical: 'closed', coding, rca: 'none' },
  }) as ProductionEventView;

const context: EventColumnContext = {
  unitName: () => 'HDPE Extruder 1', reasonName: (id) => (id ? 'DRIVE-TRAIN · Drive train' : '—'), dateTime: () => '28 Oct 19:18', listSearch: '', prefetch: () => undefined, stopList: true,
};
const label = eventRowLabel(stop('uncoded'), context);

describe('stop-list cells (rulings 11–13)', () => {
  it('the row label says "stop" on a stop list', () => {
    expect(label).toBe('stop on HDPE Extruder 1, starting 28 Oct 19:18');
  });

  it('Not coded: warning tone, glyph and word; Code only with a handler, named by the row', () => {
    const onCode = vi.fn();
    const onRow = vi.fn();
    const { unmount } = render(<div onClick={onRow}><StopReasonCell event={stop('uncoded')} reasonName={context.reasonName} codeLabel={label} onCode={onCode} /></div>);
    const badge = screen.getByTestId('event-reason');
    expect(badge).toHaveTextContent(/^Not coded$/);
    expect(badge).toHaveAttribute('data-tone', 'warning');
    expect(badge.querySelector('svg')).not.toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Code stop on HDPE Extruder 1, starting 28 Oct 19:18' }));
    expect(onCode).toHaveBeenCalledWith(expect.objectContaining({ id: 'e1' }));
    expect(onRow).not.toHaveBeenCalled();
    unmount();
    render(<StopReasonCell event={stop('uncoded')} reasonName={context.reasonName} codeLabel={label} />);
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('Reviewed beside the reason; a coded stop shows the reason alone', () => {
    const { unmount } = render(<StopReasonCell event={stop('reviewed')} reasonName={context.reasonName} codeLabel={label} onCode={vi.fn()} />);
    expect(screen.getByTestId('event-reason')).toHaveTextContent(/^DRIVE-TRAIN · Drive train$/);
    const reviewed = screen.getByText('Reviewed').closest('[data-tone]') as HTMLElement;
    expect(reviewed).toHaveAttribute('data-tone', 'success');
    expect(reviewed.querySelector('svg')).not.toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
    unmount();
    const { container } = render(<StopReasonCell event={stop('coded')} reasonName={context.reasonName} codeLabel={label} />);
    expect(container).toHaveTextContent(/^DRIVE-TRAIN · Drive train$/);
    expect(container.querySelector('[data-tone]')).toBeNull();
  });

  it('page 29 ruling 14: a reviewed event without a reason code reads "No reason" (muted), never "—"', () => {
    render(<StopReasonCell event={{ ...stop('reviewed'), reasonCodeId: null }} reasonName={context.reasonName} codeLabel={label} />);
    const reason = screen.getByTestId('event-reason');
    expect(reason).toHaveTextContent(/^No reason$/);
    expect(reason).toHaveClass('text-muted-foreground');
    expect(screen.getByText('Reviewed')).toBeInTheDocument();
  });

  it('row actions (owner 13 Dec 2026): Code on an uncoded stop, Close stop on an ongoing one, grey row-sized buttons (24 px in a table row, owner 14 Dec 2026) that never open the row', () => {
    const onCode = vi.fn();
    const onClose = vi.fn();
    const onRow = vi.fn();
    const ongoing = { ...stop('uncoded'), isOpen: true, states: { physical: 'open', coding: 'uncoded', rca: 'none' } } as ProductionEventView;
    const { unmount } = render(<ControlPlaceProvider place="row"><div onClick={onRow}><StopRowActions event={ongoing} label={label} onCode={onCode} onClose={onClose} /></div></ControlPlaceProvider>);
    const code = screen.getByRole('button', { name: 'Code stop on HDPE Extruder 1, starting 28 Oct 19:18' });
    const close = screen.getByRole('button', { name: 'Close stop on HDPE Extruder 1, starting 28 Oct 19:18' });
    expect(close).toHaveTextContent(/^Close stop$/);
    for (const button of [code, close]) expect(button).toHaveClass('h-6', 'bg-surface-raised');
    fireEvent.click(code);
    fireEvent.click(close);
    expect(onCode).toHaveBeenCalledWith(ongoing);
    expect(onClose).toHaveBeenCalledWith(ongoing);
    expect(onRow).not.toHaveBeenCalled();
    unmount();
    const { container } = render(<StopRowActions event={stop('coded')} label={label} onCode={onCode} onClose={onClose} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('OngoingText: the elapsed seconds in words, info tone, live glyph', () => {
    const { container } = render(<OngoingText seconds={4800} />);
    expect(container).toHaveTextContent(/^Ongoing 1 h 20 min$/);
    expect(container.firstElementChild).toHaveClass('text-info');
    expect(container.querySelector('svg')).not.toBeNull();
  });

  it('AssetCell: the asset name, or a dash', () => {
    const { unmount } = render(<AssetCell name="Main drive and gearbox" />);
    expect(screen.getByTestId('event-asset')).toHaveTextContent(/^Main drive and gearbox$/);
    unmount();
    render(<AssetCell name={null} />);
    expect(screen.getByTestId('event-asset')).toHaveTextContent(/^—$/);
  });
});
