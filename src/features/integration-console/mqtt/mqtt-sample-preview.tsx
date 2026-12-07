import { useState } from 'react';
import { v2Request } from '@/api/v2/client';
import { useV2Command } from '@/api/v2/queries/use-v2-command';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { DateTimeInput } from '@/features/ux-kit/date-inputs';
import { labelOf, SIGNAL_TYPE_LABELS } from '@/features/ux-kit/labels';
import { ConsoleRefusal } from '../components/console-refusal';
import { IntegrationCard } from '../components/integration-card';
import { bindingStatusLabel, messageTypeLabel } from './model/gateway-labels';
import { SAMPLE_HELP } from './model/setup-help';

/** What the gateway decoder identified (`gateway` of the preview response). */
interface GatewayFacts { eventId: string | null; revision: string | null; contentHash: string | null }

/** The preview route has no response schema in the OpenAPI document, so its answer is typed here. */
interface SampleResult {
  ok: boolean;
  code?: string;
  detail?: string;
  kind?: string;
  observedAt?: string;
  sourceKey?: string | null;
  /** the contract 1.0 message type, null for a legacy profile kind */
  messageType?: string | null;
  gateway?: GatewayFacts | null;
  bindingStatus?: string;
  binding?: { signalId: string; name: string; unitId: string; semanticType: string; canonicalUom: string | null } | null;
  quality?: unknown;
  values?: unknown;
}
interface Packet { topic: string; payload: string; receivedAt: string; retained: boolean }

export interface MqttSamplePreviewProps {
  connectionId: string;
  timezone: string;
}

function resultLine(data: SampleResult): string {
  if (!data.ok) return `${data.code}: ${data.detail}`;
  const how = data.messageType ? messageTypeLabel(data.messageType) : (data.kind ?? '').replace(/_/g, ' ');
  return `Decoded ${how}: ${bindingStatusLabel(data.bindingStatus)}`;
}

function GatewayFactsLine({ facts }: { facts: GatewayFacts }) {
  return (
    <p className="break-all" data-testid="sample-gateway-facts">
      {facts.eventId ? <>Event id <code>{facts.eventId}</code>, revision {facts.revision ?? 'none'}</> : 'No event id (gateway status)'}
    </p>
  );
}

function SampleResultView({ data }: { data: SampleResult }) {
  return <div className="space-y-1 text-sm" aria-live="polite" data-testid="sample-result">
    <p>{resultLine(data)}</p>
    {data.gateway && <GatewayFactsLine facts={data.gateway} />}
    {data.sourceKey && <p className="break-all">Source key: {data.sourceKey}</p>}
    {data.binding && <p>Signal: {data.binding.name} ({labelOf(SIGNAL_TYPE_LABELS, data.binding.semanticType)}, {data.binding.canonicalUom ?? 'no quantity unit'})</p>}
    {data.ok && <pre className="max-h-72 overflow-auto whitespace-pre-wrap rounded bg-muted p-2 text-xs">{JSON.stringify({ observedAt: data.observedAt, quality: data.quality, values: data.values }, null, 2)}</pre>}
  </div>;
}

/** Sample validation (page 56): the message is decoded by the saved gateway profile; nothing is written. */
export function MqttSamplePreview({ connectionId, timezone }: MqttSamplePreviewProps) {
  const [topic, setTopic] = useState('');
  const [payload, setPayload] = useState('');
  // defaults to now (a sample is checked as if it arrived now); the user may pick another time
  const [receivedAt, setReceivedAt] = useState<string | null>(() => new Date().toISOString());
  const [retained, setRetained] = useState(false);
  const preview = useV2Command<Packet, SampleResult>({
    run: async ({ input }) => (await v2Request<SampleResult>({ method: 'POST', path: `/connections/${connectionId}/mqtt-preview`, body: input })).data,
    changes: () => null,
  });
  return <IntegrationCard title="Validate a sample message" help={SAMPLE_HELP}>
    <label className="block space-y-1 text-sm">Topic<Input maxLength={1000} value={topic} onChange={(e) => setTopic(e.target.value)} /></label>
    <label className="block space-y-1 text-sm">Message JSON<Textarea maxLength={65536} rows={8} value={payload} onChange={(e) => setPayload(e.target.value)} /></label>
    <DateTimeInput label="Sample receive time" timeZone={timezone} value={receivedAt} onChange={setReceivedAt} />
    <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={retained} onChange={(e) => setRetained(e.target.checked)} />Retained message</label>
    <Button disabled={!topic.trim() || !payload.trim() || !receivedAt || preview.isPending} onClick={() => { if (receivedAt) void preview.submit({ topic, payload, receivedAt, retained }).catch(() => null); }}>Validate sample (no writes)</Button>
    <ConsoleRefusal error={preview.error} />
    {preview.data && <SampleResultView data={preview.data} />}
  </IntegrationCard>;
}
