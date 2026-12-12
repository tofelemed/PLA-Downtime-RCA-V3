import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { actAs } from '@/test/acting-user';
import { jsonResponse, stubV2Fetch } from '@/test/v2-fetch';
import { MQTT_CONNECTION } from './mqtt-test-fixtures';
import { MqttConnectionPanel } from './mqtt-connection-panel';
import { MqttSamplePreview } from './mqtt-sample-preview';
vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/features/ux-kit/date-inputs', async (original) => ({ ...(await original<Record<string, unknown>>()), DateTimeInput: ({ label, value, onChange }: { label: string; value: string | null; onChange: (value: string) => void }) => <label>{label}<input value={value ?? ''} onChange={(e) => onChange(e.target.value)} /></label> }));
const show = (element: React.ReactNode, path = '/') => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}><MemoryRouter initialEntries={[path]}>{element}</MemoryRouter></QueryClientProvider>);
afterEach(() => { vi.unstubAllGlobals(); actAs('SuperAdmin'); });
describe('MQTT setup navigation and sample validation', () => {
  it('has no Signals tab (owner 12 Dec 2026): an old ?tab=signals opens Subscription, and nothing is written on render', async () => {
    const calls = stubV2Fetch(() => undefined); actAs('SuperAdmin');
    show(<MqttConnectionPanel connection={MQTT_CONNECTION} timezone="Asia/Dubai" />, '/connectivity/connections/c1?tab=signals');
    expect(await screen.findByRole('link', { name: 'Setup readiness' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Signals' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'New signal' })).toBeNull();
    expect(calls.some((call) => call.method !== 'GET')).toBe(false);
  });
  it('sends the entered packet to a read-only validation endpoint and names how its message type is read', async () => {
    const calls = stubV2Fetch(() => jsonResponse(200, { ok: true, kind: 'measurement_batch', messageType: 'measurement', bindingStatus: 'measurement_batch', gateway: { eventId: 'MRN-HDPE-EXT1-MEAS-1', revision: '1', contentHash: 'x' }, values: {} }));
    show(<MqttSamplePreview connectionId="c1" timezone="Asia/Dubai" />);
    const validate = screen.getByRole('button', { name: 'Validate sample (no writes)' });
    expect(validate).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Topic'), { target: { value: 'source/topic' } });
    fireEvent.change(screen.getByLabelText('Message JSON'), { target: { value: '{"signal":"EXT1-Total"}' } });
    fireEvent.change(screen.getByLabelText('Sample receive time'), { target: { value: '2026-10-17T02:01:00Z' } });
    fireEvent.click(validate);
    await waitFor(() => expect(screen.getByText('Decoded Measurement batch: Read as a measurement batch')).toBeInTheDocument());
    expect(calls).toHaveLength(1);
    expect(calls[0].url.pathname).toBe('/api/v2/connections/c1/mqtt-preview');
    expect(calls[0].body).toEqual({ topic: 'source/topic', payload: '{"signal":"EXT1-Total"}', receivedAt: '2026-10-17T02:01:00Z', retained: false });
    // cleanup 25 Oct 2026, page 56: the "does not prove live delivery" caution is behind the card's help
    expect(screen.queryByText(/does not prove live delivery/)).toBeNull();
    expect(screen.getByRole('button', { name: 'About this card: Validate a sample message' })).toBeInTheDocument();
  });
  it('shows the message type and what the gateway decoder identified, with no quarantine warning for a PLA declaration', async () => {
    stubV2Fetch(() => jsonResponse(200, { ok: true, kind: 'interval_event', messageType: 'pla_declared', bindingStatus: 'pla_declaration', gateway: { eventId: 'MRN-HDPE-EXT1-PLA-20261103-SHIFT-DAY', revision: '1', contentHash: 'abc' }, values: {} }));
    show(<MqttSamplePreview connectionId="c1" timezone="Asia/Tehran" />);
    fireEvent.change(screen.getByLabelText('Topic'), { target: { value: 'proact/marun/hdpe/pla' } });
    fireEvent.change(screen.getByLabelText('Message JSON'), { target: { value: '{}' } });
    fireEvent.click(screen.getByRole('button', { name: 'Validate sample (no writes)' }));
    expect(await screen.findByText('Decoded PLA declaration: Read as a PLA declaration')).toBeInTheDocument();
    expect(screen.getByTestId('sample-gateway-facts')).toHaveTextContent('Event id MRN-HDPE-EXT1-PLA-20261103-SHIFT-DAY, revision 1');
    expect(screen.queryByText(/quarantined/)).toBeNull();
  });
  it('reads a measurement batch in words', async () => {
    stubV2Fetch(() => jsonResponse(200, { ok: true, kind: 'measurement_batch', messageType: 'measurement', bindingStatus: 'measurement_batch', gateway: { eventId: 'MRN-HDPE-DRY1-M-1', revision: null, contentHash: 'x' }, values: {} }));
    show(<MqttSamplePreview connectionId="c1" timezone="Asia/Tehran" />);
    fireEvent.change(screen.getByLabelText('Topic'), { target: { value: 'proact/marun/hdpe/measurement/DRY1' } });
    fireEvent.change(screen.getByLabelText('Message JSON'), { target: { value: '{}' } });
    fireEvent.click(screen.getByRole('button', { name: 'Validate sample (no writes)' }));
    expect(await screen.findByText('Decoded Measurement batch: Read as a measurement batch')).toBeInTheDocument();
  });
});
