import { useTestConnection } from '@/api/v2/queries/integration-connections';
import type { ConnectionView } from '@/api/v2/types/integrations';
import { Button } from '@/components/ui/button';
import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { useShortForms } from '@/features/ux-kit/format/use-short-forms';
import { DIAGNOSTIC_STATUS_LABELS, labelOf } from '@/features/ux-kit/labels';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon, type StatusTone } from '@/features/ux-kit/status-tone';
import { ConsoleRefusal } from '../components/console-refusal';
import { IntegrationCard } from '../components/integration-card';
import { ToneBadge } from '../components/tone-badge';
import type { SessionTest } from '../hooks/use-console-session';
import { capabilityList, connectionHealth, diagnosticRows, HEALTH_LABEL, type DiagnosticRow } from '../model/diagnostics';

export interface DiagnosticsPanelProps {
  connection: ConnectionView;
  last: SessionTest | null;
  timezone: string;
  onTested: (result: SessionTest['result']) => void;
}

const DIAGNOSTICS_HELP: CardHelpContent = {
  eyebrow: 'Connection',
  sections: [
    {
      heading: 'What it shows',
      text: 'DNS, TLS, authentication, version, authorization and read, each as the source answered. A reachable source does not mean accounting works: map, run a limited job and clear the quarantine first.',
    },
  ],
};

/** Passed success, Failed danger, Skipped and Not applicable neutral, Not run unknown (page 56 ruling 10). */
const STEP_TONES: Readonly<Record<DiagnosticRow['status'], StatusTone>> = { ok: 'success', failed: 'danger', skipped: 'neutral', not_applicable: 'neutral', not_run: 'neutral' };

function StepBadge({ status }: { status: DiagnosticRow['status'] }) {
  const tone = STEP_TONES[status];
  return (
    <StatusBadge tone={tone} icon={toneIcon(tone)}>
      {status === 'not_run' ? 'Not run' : labelOf(DIAGNOSTIC_STATUS_LABELS, status)}
    </StatusBadge>
  );
}

/**
 * Staged connection test (PI01; page 56 C25): DNS, TLS, authentication, version, authorization and read, each with its
 * result badge and detail; then the detected capabilities. Running it needs a writer role.
 */
export function DiagnosticsPanel({ connection, last, timezone, onTested }: DiagnosticsPanelProps) {
  const test = useTestConnection();
  const { shortDateTime } = useShortForms(timezone);
  const health = connectionHealth(last?.result ?? null);
  const run = async () => {
    const result = await test.submit(connection.id).catch(() => null);
    if (result) onTested(result);
  };
  const badge = (
    <ToneBadge tone={health === 'connected' ? 'ok' : health === 'not_tested' ? 'idle' : 'error'} testId="connection-health">
      {HEALTH_LABEL[health]}
    </ToneBadge>
  );
  const action = (
    <Button onClick={() => void run()} disabled={test.isPending} data-testid="run-diagnostics">
      {test.isPending ? 'Testing…' : 'Run diagnostics'}
    </Button>
  );
  const capabilities = capabilityList(last?.result.capabilities);
  return (
    <div data-testid="diagnostics-panel" data-health={health}>
      <IntegrationCard title="Diagnostics" titleAside={badge} actions={action} help={DIAGNOSTICS_HELP}>
        <ConsoleRefusal error={test.error} />
        {last && <p className="text-sm text-muted-foreground">Tested {shortDateTime(last.at)}</p>}
        <ol className="divide-y text-sm">
          {diagnosticRows(last?.result ?? null).map((row) => (
            <li key={row.key} className="flex flex-wrap items-start gap-x-3 gap-y-1 py-2" data-testid="diagnostic-step" data-step={row.key} data-status={row.status}>
              <span className="w-48 shrink-0 font-medium">{row.label}</span>
              <StepBadge status={row.status} />
              {row.detail && <span className="min-w-0 break-words text-muted-foreground">{row.detail}</span>}
            </li>
          ))}
        </ol>
        {last && <p className="text-sm">{last.result.message}</p>}
        {capabilities.length > 0 && (
          <p className="text-xs text-muted-foreground" data-testid="detected-capabilities">
            Detected: {capabilities.join(', ')}
          </p>
        )}
      </IntegrationCard>
    </div>
  );
}
