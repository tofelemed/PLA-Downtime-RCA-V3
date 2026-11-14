import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { PageBand } from '@/features/ux-kit/band';
import { BandFacts, BandReadOnlyField } from '@/features/ux-kit/band/band-read-only-field';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';
import { FLAT_EXIT } from './band-links';

export interface ObjectReadBandProps {
  /** the band's and the read-only field's name ("Connection") */
  label: string;
  /** the object, once ("Marun OT feeds (UI e2e)") */
  object: ReactNode;
  /** muted facts beside it ("MQTT") */
  facts?: ReactNode;
  exit: { to: string; label: string; state?: unknown };
  testId?: string;
}

/**
 * The read-only band of an editor page (page 56 ruling 20): the object it changes and its exit at the far end. It has no
 * control to fold, so below 640 px its facts wrap instead (UI review 35.7).
 */
export function ObjectReadBand({ label, object, facts, exit, testId }: ObjectReadBandProps) {
  const end = (
    <Link to={exit.to} state={exit.state} className={FLAT_EXIT}>
      {exit.label}
      <ExitGlyph />
    </Link>
  );
  return (
    <PageBand label={label} end={end} testId={testId}>
      <BandReadOnlyField label={label}>{object}</BandReadOnlyField>
      {facts && <BandFacts>{facts}</BandFacts>}
    </PageBand>
  );
}
