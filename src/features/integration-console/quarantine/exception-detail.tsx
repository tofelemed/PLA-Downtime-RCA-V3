import { Fragment } from 'react';
import type { IngestionExceptionDetailView } from '@/api/v2/types/integrations';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { useShortForms } from '@/features/ux-kit/format/use-short-forms';
import { IntegrationCard } from '../components/integration-card';
import { SourceRef } from '../components/source-ref';
import { ERROR_CODE_INFO, exceptionFacts } from '../model/exception-flow';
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

/**
 * One quarantined delivery (page 56 ruling 17): What happened (the usual fix first, then what was recorded), Resolve for
 * writers (dry-run replay, replay, irrecoverable) and the technical detail, closed. Binding a source to a unit went
 * with source mappings (P8 8.1d): a gateway names its unit by code, fixed with a unit alias on the connection.
 */
export function ExceptionDetail(props: ExceptionDetailProps) {
  const { exception } = props;
  const { canWriteIntegration } = useCapabilities();
  return (
    <div className="space-y-4" data-testid="exception-detail" data-state={exception.state} data-code={exception.errorCode}>
      <WhatHappened {...props} />
      {canWriteIntegration && (
        <IntegrationCard title="Resolve" help={RESOLVE_HELP}>
          <ExceptionActions key={exception.id} exception={exception} />
        </IntegrationCard>
      )}
      <TechnicalDetail exception={exception} />
    </div>
  );
}
