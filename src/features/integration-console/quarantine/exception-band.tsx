import { Link } from 'react-router-dom';
import type { IngestionExceptionDetailView } from '@/api/v2/types/integrations';
import { PageBand } from '@/features/ux-kit/band';
import { BandFacts, BandReadOnlyField } from '@/features/ux-kit/band/band-read-only-field';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';
import { FLAT_EXIT } from '../components/band-links';
import { problemLabelOf } from '../model/exception-flow';
import { ExceptionStateBadge } from './quarantine-cells';

export interface ExceptionBandProps {
  exception: IngestionExceptionDetailView | undefined;
  connectionName: string;
  /** the quarantine list as left */
  back: string;
}

/**
 * The quarantined item's band (page 56 ruling 17): the problem once in a read-only field, the connection and source
 * object as facts, the state; "Quarantine ↗" at its far end. It has no control to fold, so its facts wrap (ruling 20).
 */
export function ExceptionBand({ exception, connectionName, back }: ExceptionBandProps) {
  const end = (
    <Link to={back} className={FLAT_EXIT} data-testid="exception-back">
      Quarantine
      <ExitGlyph />
    </Link>
  );
  return (
    <PageBand label="Quarantined item" end={end} testId="exception-band">
      {exception && <BandReadOnlyField label="Problem">{problemLabelOf(exception)}</BandReadOnlyField>}
      {exception && (
        <BandFacts testId="exception-facts">
          <span className="break-all">{`${connectionName} · ${exception.sourceObjectId}`}</span>
        </BandFacts>
      )}
      {exception && <ExceptionStateBadge state={exception.state} testId="exception-state" />}
    </PageBand>
  );
}
