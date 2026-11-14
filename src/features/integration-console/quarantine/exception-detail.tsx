import { Fragment, useId, useState } from 'react';
import type { IngestionExceptionDetailView } from '@/api/v2/types/integrations';
import { Button } from '@/components/ui/button';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { useShortForms } from '@/features/ux-kit/format/use-short-forms';
import { IntegrationCard } from '../components/integration-card';
import { SourceRef } from '../components/source-ref';
import { BindSourceDialog } from '../mapping/bind-source-dialog';
import { bindTargetOf, ERROR_CODE_INFO, exceptionFacts, type BindTarget } from '../model/exception-flow';
import { ExceptionActions } from './exception-actions';
import { RESOLVE_HELP, TECHNICAL_HELP, WHAT_HAPPENED_HELP } from './exception-help';

export interface ExceptionDetailProps {
  exception: IngestionExceptionDetailView;
  connectionName: string;
  timezone: string;
}

function TechnicalDetail({ exception }: { exception: IngestionExceptionDetailView }) {
  return (
    <IntegrationCard title="Technical detail" collapsible help={TECHNICAL_HELP}>
      <details>
        <summary className="cursor-pointer text-sm">Recorded detail</summary>
        <pre className="max-h-48 overflow-auto rounded bg-muted p-2 text-xs">{JSON.stringify(exception.detail, null, 2)}</pre>
      </details>
      {exception.raw?.payloadVisible ? (
        <details data-testid="raw-payload">
          <summary className="cursor-pointer text-sm">Raw message (credential-like keys redacted)</summary>
          <pre className="max-h-64 overflow-auto rounded bg-muted p-2 text-xs">{JSON.stringify(exception.raw.payload, null, 2)}</pre>
        </details>
      ) : (
        <p className="text-sm text-muted-foreground" data-testid="raw-payload-hidden">
          The raw message is shown to integration administrators and manager approvers only.
        </p>
      )}
    </IntegrationCard>
  );
}

function WhatHappened({ exception, connectionName, timezone }: ExceptionDetailProps) {
  const { shortDateTime } = useShortForms(timezone);
  return (
    <IntegrationCard title="What happened" help={WHAT_HAPPENED_HELP}>
      <p className="text-sm">{ERROR_CODE_INFO[exception.errorCode].suggestion}</p>
      <dl className="grid gap-x-4 gap-y-1 text-sm sm:grid-cols-[auto_1fr]">
        <dt className="text-muted-foreground">Connection</dt>
        <dd>{connectionName}</dd>
        <dt className="text-muted-foreground">Source object</dt>
        <dd><SourceRef value={exception.sourceObjectId} /></dd>
        {exceptionFacts(exception).map((fact) => (
          <Fragment key={fact.label}>
            <dt className="text-muted-foreground">{fact.label}</dt>
            <dd className="break-all" data-testid="exception-fact">{fact.value}</dd>
          </Fragment>
        ))}
        <dt className="text-muted-foreground">Occurrences</dt>
        <dd>{exception.occurrences}</dd>
        <dt className="text-muted-foreground">First seen</dt>
        <dd>{shortDateTime(exception.firstSeen)}</dd>
        <dt className="text-muted-foreground">Last seen</dt>
        <dd>{shortDateTime(exception.lastSeen)}</dd>
      </dl>
    </IntegrationCard>
  );
}

function BindButton({ exception, onBind }: { exception: IngestionExceptionDetailView; onBind: (target: BindTarget | null) => void }) {
  const reasonId = useId();
  const target = bindTargetOf(exception);
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <Button variant="outline" disabled={!target} aria-describedby={target ? undefined : reasonId} onClick={() => onBind(target)} data-testid="exception-bind">
        Bind source to a unit
      </Button>
      <DisabledReason id={reasonId} reason={target ? null : 'No source path was recorded for this item.'} />
    </div>
  );
}

/**
 * One quarantined delivery (page 56 ruling 17): What happened (the usual fix first, then what was recorded), Resolve for
 * writers (bind the source, dry-run replay, replay, irrecoverable) and the technical detail, closed.
 */
export function ExceptionDetail(props: ExceptionDetailProps) {
  const { exception } = props;
  const { canWriteIntegration } = useCapabilities();
  const [bindTarget, setBindTarget] = useState<BindTarget | null>(null);
  const [bound, setBound] = useState<string | null>(null);
  const canBind = exception.errorCode === 'unknown_unit' && exception.state === 'open' && canWriteIntegration;
  return (
    <div className="space-y-4" data-testid="exception-detail" data-state={exception.state} data-code={exception.errorCode}>
      <WhatHappened {...props} />
      {canWriteIntegration && (
        <IntegrationCard title="Resolve" help={RESOLVE_HELP}>
          {canBind && <BindButton exception={exception} onBind={setBindTarget} />}
          {bound && (
            <p role="status" className="text-sm" data-testid="exception-bound">
              {bound}
            </p>
          )}
          <ExceptionActions key={exception.id} exception={exception} />
        </IntegrationCard>
      )}
      <TechnicalDetail exception={exception} />
      <BindSourceDialog connectionId={exception.connectionId} target={bindTarget} onClose={() => setBindTarget(null)} onBound={(mapping) => setBound(`Bound ${mapping.matchValue}; dry-run and replay to apply it.`)} />
    </div>
  );
}
