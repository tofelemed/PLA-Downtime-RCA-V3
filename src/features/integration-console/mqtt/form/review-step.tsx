import { RecordFacts, type RecordFact } from '@/features/master-data/plant-equipment/record-facts';
import { gatewayTopicsOf, type GatewayConnectionForm } from '../model/gateway-form';
import { isSecureBrokerUrl } from '../model/mqtt-validation';

const TLS_WORDS = { system: 'System trust store', caPem: 'CA certificate (PEM)', caRef: 'CA certificate by reference', insecure: 'Verification disabled' } as const;

/** What happens to the password, never the password itself: it is write-only and stored encrypted. */
function passwordWord(form: GatewayConnectionForm, hasSecret: boolean, editing: boolean): string {
  if (form.secret) return editing && hasSecret ? 'Replaced' : 'Will be stored';
  return hasSecret ? 'Stored, kept' : 'None';
}

export interface ReviewStepProps {
  form: GatewayConnectionForm;
  hasSecret: boolean;
  editing: boolean;
}

/** The connection as it will be saved, as label/value rows; the password only as stored / replaced / none. */
export function ReviewStep({ form, hasSecret, editing }: ReviewStepProps) {
  const prefix = form.topicPrefix.trim();
  const facts: RecordFact[] = [
    { label: 'Name', value: form.displayName.trim() },
    { label: 'Broker URL', value: form.brokerUrl.trim() },
    { label: 'User name', value: form.username },
    { label: 'Password', value: <span data-testid="review-password">{passwordWord(form, hasSecret, editing)}</span> },
    { label: 'Topic prefix', value: prefix, mono: true },
    { label: 'Subscribes', value: prefix ? gatewayTopicsOf(prefix).join(', ') : '', mono: true },
    { label: 'TLS', value: isSecureBrokerUrl(form.brokerUrl) ? TLS_WORDS[form.tlsMode] : 'None (mqtt://)' },
    { label: 'Client id', value: form.clientId.trim() || 'Derived', mono: Boolean(form.clientId.trim()) },
    { label: 'Session expiry (s)', value: form.sessionExpirySeconds },
    { label: 'Keep-alive (s)', value: form.keepaliveSeconds },
    { label: 'Connect timeout (s)', value: form.connectTimeoutSeconds },
    { label: 'Reconnect backoff (s)', value: `${form.reconnectMinSeconds} to ${form.reconnectMaxSeconds}` },
  ];
  return <RecordFacts facts={facts} testId="connection-review" />;
}
