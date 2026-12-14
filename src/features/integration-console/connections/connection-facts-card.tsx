import type { ConnectionView } from '@/api/v2/types/integrations';
import { RecordFacts, type RecordFact } from '@/features/master-data/plant-equipment/record-facts';
import { Section } from '@/features/ux-kit/page-layout';
import { endpointPartsOf } from '../model/endpoint-parts';
import { PI_RETIRED_TEXT, sourceTypeLabel } from '../model/source-types';

/** The password is never shown: only whether one is stored (write-only, stored encrypted). */
const passwordWord = (connection: ConnectionView) => (connection.hasSecret ? 'Stored' : 'Not stored');

function otFacts(connection: ConnectionView): RecordFact[] {
  const parts = endpointPartsOf(connection);
  const facts: RecordFact[] = [
    { label: 'Type', value: parts.protocol },
    { label: 'Broker', value: <span className="break-all" data-testid="connection-endpoint">{parts.broker}</span> },
    { label: 'User name', value: parts.user },
    { label: 'Password', value: <span data-testid="connection-secret">{passwordWord(connection)}</span> },
    { label: 'Topic prefix', value: parts.topics, mono: true },
    { label: 'TLS', value: parts.tls },
  ];
  if (parts.clientId) facts.push({ label: 'Client id', value: parts.clientId, mono: true });
  facts.push({ label: 'Settings version', value: String(connection.configVersion) });
  return facts;
}

/** A stored row of another source: not read, so only its type (a PI Web API row: no longer supported). */
function otherFacts(connection: ConnectionView): RecordFact[] {
  if (connection.sourceType === 'pi_web_api') return [{ label: 'Type', value: <span data-testid="connection-retired">{PI_RETIRED_TEXT}</span> }];
  return [{ label: 'Type', value: sourceTypeLabel(connection.sourceType) }, { label: 'Read', value: 'No adapter is installed for this type' }];
}

/**
 * The connection's own facts as label/value rows (owner 14 Dec 2026): type, broker, user, whether a password is stored
 * (never the password), topic prefix, TLS, client id when the plant set one, settings version. A stored PI Web API row
 * reads only that it is no longer supported (P8 8.1a).
 */
export function ConnectionFactsCard({ connection }: { connection: ConnectionView }) {
  const facts: RecordFact[] = connection.sourceType === 'mqtt' ? otFacts(connection) : otherFacts(connection);
  return (
    <Section framed title="Connection" headingLevel={2} attributes={{ 'data-testid': 'connection-facts' }}>
      <RecordFacts facts={facts} oneColumn />
    </Section>
  );
}
