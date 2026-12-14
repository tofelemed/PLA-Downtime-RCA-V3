import { Link } from 'react-router-dom';
import type { IngestionExceptionDetailView } from '@/api/v2/types/integrations';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { RecordFacts, type RecordFact } from '@/features/master-data/plant-equipment/record-facts';
import { useShortForms } from '@/features/ux-kit/format/use-short-forms';
import { Section } from '@/features/ux-kit/page-layout';
import { SourceRef } from '../components/source-ref';
import { ERROR_CODE_INFO, exceptionFacts } from '../model/exception-flow';
import { connectionPath } from '../paths';
import { ExceptionActions } from './exception-actions';

export interface ExceptionDetailProps {
  exception: IngestionExceptionDetailView;
  connectionName: string;
  timezone: string;
}

const OUTCOME: Record<'resolved' | 'irrecoverable', string> = {
  resolved: 'Stored by Try again',
  irrecoverable: 'Dismissed',
};

function TechnicalDetail({ exception }: { exception: IngestionExceptionDetailView }) {
  return (
    <Section framed collapsible defaultOpen={false} title="Technical detail" className="lg:col-span-2">
      <details>
        <summary className="cursor-pointer text-[13px]">Recorded detail</summary>
        <pre className="max-h-48 overflow-auto rounded bg-muted p-2 text-xs">{JSON.stringify(exception.detail, null, 2)}</pre>
      </details>
      {exception.raw?.payloadVisible ? (
        <details data-testid="raw-payload">
          <summary className="cursor-pointer text-[13px]">Raw message (credential-like keys redacted)</summary>
          <pre className="max-h-64 overflow-auto rounded bg-muted p-2 text-xs">{JSON.stringify(exception.raw.payload, null, 2)}</pre>
        </details>
      ) : (
        <p className="text-[13px] text-muted-foreground" data-testid="raw-payload-hidden">
          Raw message: not shown to your roles.
        </p>
      )}
    </Section>
  );
}

type FactsInput = Pick<ExceptionDetailProps, 'exception' | 'connectionName'>;

function whatHappenedFacts({ exception, connectionName }: FactsInput, shortDateTime: (iso: string | null) => string): RecordFact[] {
  const facts: RecordFact[] = [
    { label: 'Usual fix', value: ERROR_CODE_INFO[exception.errorCode].suggestion },
    { label: 'Connection', value: <Link to={connectionPath(exception.connectionId)} className="text-primary hover:underline">{connectionName}</Link> },
    { label: 'Source object', value: <SourceRef value={exception.sourceObjectId} /> },
    ...exceptionFacts(exception).map((fact) => ({ label: fact.label, value: <span className="break-all" data-testid="exception-fact">{fact.value}</span> })),
    { label: 'Occurrences', value: String(exception.occurrences) },
    { label: 'First seen', value: shortDateTime(exception.firstSeen) },
    { label: 'Last seen', value: shortDateTime(exception.lastSeen) },
  ];
  if (exception.state !== 'open') facts.push({ label: 'Outcome', value: OUTCOME[exception.state] });
  return facts;
}

function WhatHappened({ wide, ...props }: ExceptionDetailProps & { wide: boolean }) {
  const { shortDateTime } = useShortForms(props.timezone);
  return (
    <Section framed title="What happened" className={wide ? 'lg:col-span-2' : undefined}>
      <RecordFacts facts={whatHappenedFacts(props, shortDateTime)} oneColumn testId="exception-what" />
    </Section>
  );
}

/**
 * One rejected message (owner 14 Dec 2026), in a bento grid: What happened (the usual fix first, then what was recorded)
 * beside Resolve for writers of an open message (dry run, Try again, Dismiss), the technical detail closed across the
 * row. Binding a source to a unit went with source mappings (P8 8.1d): a message names its unit by code.
 */
export function ExceptionDetail(props: ExceptionDetailProps) {
  const { exception } = props;
  const { canWriteIntegration } = useCapabilities();
  const resolvable = canWriteIntegration && exception.state === 'open';
  return (
    <div className="grid items-start gap-4 lg:grid-cols-2" data-testid="exception-detail" data-state={exception.state} data-code={exception.errorCode}>
      <WhatHappened {...props} wide={!resolvable} />
      {resolvable && <ExceptionActions key={exception.id} exception={exception} />}
      <TechnicalDetail exception={exception} />
    </div>
  );
}
