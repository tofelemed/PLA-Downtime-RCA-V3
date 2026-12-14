import { useTestConnection } from '@/api/v2/queries/integration-connections';
import type { ConnectionView } from '@/api/v2/types/integrations';
import { Button } from '@/features/ux-kit/controls/button';
import { useShortForms } from '@/features/ux-kit/format/use-short-forms';
import { Section } from '@/features/ux-kit/page-layout';
import { cn } from '@/lib/utils';
import { ConsoleRefusal } from '../components/console-refusal';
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

const BADGE = {
  connected: { tone: 'ok', text: 'Broker answered' },
  failed: { tone: 'error', text: 'Test failed' },
  not_tested: { tone: 'idle', text: 'Not tested' },
} as const;

/** When it ran, what the broker said, then each reported step, as label/value rows. */
function TestResult({ last, timezone }: { last: SessionTest; timezone: string }) {
  const { shortDateTime } = useShortForms(timezone);
  const rows = [
    { key: 'at', label: 'Tested', value: shortDateTime(last.at), tone: 'neutral' as const },
    { key: 'message', label: 'Broker answer', value: last.result.message, tone: 'neutral' as const },
    ...mqttDiagnosticRows(last.result),
  ];
  return (
    <dl className="grid gap-x-8 gap-y-2 text-[13px] md:grid-cols-2 xl:grid-cols-3">
      {rows.map((row) => (
        <div key={row.key} className="grid min-w-0 grid-cols-[9rem_minmax(0,1fr)] gap-3" data-testid={row.key === 'message' ? 'mqtt-test-message' : 'diagnostic-step'} data-step={row.key}>
          <dt className="text-muted-foreground">{row.label}</dt>
          <dd className={cn('min-w-0 break-all', TONE_CLASS[row.tone])}>{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * The card "Connection test" (owner 14 Dec 2026): its result badge beside the title, the "?" with the one rule (a
 * connect-only test that does not disturb the running subscription) and "Test connection" at the right end of the head,
 * then the broker's answer as label/value rows.
 */
export function MqttTestPanel({ connection, last, timezone, onTested }: MqttTestPanelProps) {
  const test = useTestConnection();
  const run = async () => {
    const result = await test.submit(connection.id).catch(() => null);
    if (result) onTested(result);
  };
  const health = last ? (last.result.connected ? 'connected' : 'failed') : 'not_tested';
  const badge = (
    <ToneBadge tone={BADGE[health].tone} testId="connection-health">
      {BADGE[health].text}
    </ToneBadge>
  );
  const action = (
    <Button size="sm" variant="secondary" onClick={() => void run()} disabled={test.isPending} data-testid="run-diagnostics">
      {test.isPending ? 'Testing…' : 'Test connection'}
    </Button>
  );
  return (
    <div data-testid="mqtt-test" data-health={health}>
      <Section framed title="Connection test" titleAside={badge} help={CONNECTION_TEST_HELP} actions={action}>
        <ConsoleRefusal error={test.error} />
        {last && <TestResult last={last} timezone={timezone} />}
      </Section>
    </div>
  );
}
