import { Suspense } from 'react';
import { useIngestionJobs } from '@/api/v2/queries/ingestion-jobs';
import type { ConnectionView } from '@/api/v2/types/integrations';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { DataState } from '@/features/ux-kit/data-state';
import { DiscoveryPanel } from '../discovery/discovery-panel';
import { useConnectionStages } from '../hooks/use-connection-stages';
import { useConsoleSession } from '../hooks/use-console-session';
import { useSourceScope } from '../hooks/use-source-scope';
import { useUrlParam } from '../hooks/use-url-param';
import { JobsPanel } from '../jobs/jobs-panel';
import { isSourceSupported } from '../model/source-types';
import { LazyMqttConnectionPanel } from '../mqtt/mqtt-lazy';
import { SignalsPanel } from '../signals/signals-panel';
import { ConnectionFootStrip, ConnectionTabRow } from './connection-tab-row';
import { connectionTabs, PI_TAB_DEFS } from './connection-tabs';
import { DiagnosticsPanel } from './diagnostics-panel';
import { StageTracker } from './stage-tracker';

export interface ConnectionDetailProps {
  connection: ConnectionView;
  timezone: string;
}

type PiTab = 'stages' | 'diagnostics' | 'discovery' | 'jobs' | 'signals';

/**
 * One connection end to end (UX06) under its band: stages, staged diagnostics, discovery and mapping, jobs with replay,
 * signals; the tabs are links in the shared tab look with the foot strip (page 56 ruling 7). MQTT connections get the
 * subscription panel instead. Diagnostics and discovery are writer commands, so only writers see those tabs.
 */
export function ConnectionDetail({ connection, timezone }: ConnectionDetailProps) {
  if (connection.sourceType === 'mqtt') {
    return (
      <div data-testid="connection-detail" data-connection-id={connection.id} data-source-type="mqtt">
        <Suspense fallback={<DataState state="loading" />}>
          <LazyMqttConnectionPanel connection={connection} timezone={timezone} />
        </Suspense>
      </div>
    );
  }
  if (!isSourceSupported(connection.sourceType)) {
    return (
      <p className="text-sm text-muted-foreground" data-testid="connection-detail" data-connection-id={connection.id}>
        No adapter for this source type is installed yet; it cannot be tested or run from here.
      </p>
    );
  }
  return <PiConnectionDetail connection={connection} timezone={timezone} />;
}

function PiConnectionDetail({ connection, timezone }: ConnectionDetailProps) {
  const { canWriteIntegration } = useCapabilities();
  const session = useConsoleSession();
  const tabs = connectionTabs(connection.id, PI_TAB_DEFS, canWriteIntegration);
  const [tab] = useUrlParam<PiTab>('tab', tabs.map((link) => link.key as PiTab), 'stages');
  const [scope, setScope] = useSourceScope();
  const jobs = useIngestionJobs(connection.id);
  const stages = useConnectionStages(connection, jobs.items, session);
  return (
    <div className="space-y-4" data-testid="connection-detail" data-connection-id={connection.id}>
      <ConnectionTabRow tabs={tabs} current={tab} />
      {tab === 'stages' && <StageTracker stages={stages} timezone={timezone} />}
      {tab === 'diagnostics' && <DiagnosticsPanel connection={connection} last={session.testOf(connection.id)} timezone={timezone} onTested={(result) => session.recordTest(connection.id, result)} />}
      {/* kept mounted: the sample survives a look at the jobs (the scope itself is in the URL) */}
      {canWriteIntegration && (
        <div hidden={tab !== 'discovery'}>
          <DiscoveryPanel connectionId={connection.id} scope={scope} timezone={timezone} onScope={setScope} onSampled={() => session.recordSample(connection.id)} />
        </div>
      )}
      {tab === 'jobs' && <JobsPanel connectionId={connection.id} scope={scope} timezone={timezone} jobs={jobs} onScope={setScope} />}
      {tab === 'signals' && <SignalsPanel connectionId={connection.id} timezone={timezone} />}
      <ConnectionFootStrip tabs={tabs} current={tab} />
    </div>
  );
}
