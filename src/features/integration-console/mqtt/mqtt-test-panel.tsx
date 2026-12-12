import { useTestConnection } from '@/api/v2/queries/integration-connections';
import type { ConnectionView } from '@/api/v2/types/integrations';
import { Button } from '@/features/ux-kit/controls/button';
import { useShortForms } from '@/features/ux-kit/format/use-short-forms';
import { ConsoleRefusal } from '../components/console-refusal';
import { IntegrationCard } from '../components/integration-card';
import { ToneBadge } from '../components/tone-badge';
import type { SessionTest } from '../hooks/use-console-session';
import { mqttDiagnosticRows } from './model/mqtt-diagnostics';
import { CONNECTION_TEST_HELP } from './model/subscription-help';

export interface MqttTestPanelProps {
  connection: ConnectionView;
  last: SessionTest | null;
  timezone: string;
  onTested: (result: SessionTest['result']) => void;
}

const TONE_CLASS = { ok: 'text-success', error: 'text-danger', neutral: '' } as const;

/**
 * The card "Connection test" (page 56 C20): a connect-only test with a throwaway client id (nothing subscribed or stored;
 * the running subscription is not disturbed), its result badge beside the title, then the broker's answer as reported.
 */
export function MqttTestPanel({ connection, last, timezone, onTested }: MqttTestPanelProps) {
  const test = useTestConnection();
  const { shortDateTime } = useShortForms(timezone);
  const run = async () => {
    const result = await test.submit(connection.id).catch(() => null);
    if (result) onTested(result);
  };
  const health = last ? (last.result.connected ? 'connected' : 'failed') : 'not_tested';
  const badge = (
    <ToneBadge tone={health === 'connected' ? 'ok' : health === 'failed' ? 'error' : 'idle'} testId="connection-health">
      {health === 'connected' ? 'Broker answered' : health === 'failed' ? 'Test failed' : 'Not tested'}
    </ToneBadge>
  );
  const action = (
    <Button onClick={() => void run()} disabled={test.isPending} data-testid="run-diagnostics">
      {test.isPending ? 'Testing…' : 'Test connection'}
    </Button>
  );
  return (
    <div data-testid="mqtt-test" data-health={health}>
      <IntegrationCard title="Connection test" titleAside={badge} actions={action} help={CONNECTION_TEST_HELP}>
        <ConsoleRefusal error={test.error} />
        {last && <p className="text-sm text-muted-foreground">Tested {shortDateTime(last.at)}</p>}
        {last && <p className="text-sm" data-testid="mqtt-test-message">{last.result.message}</p>}
        {last && (
          <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs sm:grid-cols-3">
            {mqttDiagnosticRows(last.result).map((row) => (
              <div key={row.key} data-testid="diagnostic-step" data-step={row.key}>
                <dt className="text-muted-foreground">{row.label}</dt>
                <dd className={`break-all ${TONE_CLASS[row.tone]}`}>{row.value}</dd>
              </div>
            ))}
          </dl>
        )}
      </IntegrationCard>
    </div>
  );
}
