import { useId } from 'react';
import type { SourceStatusMappingView } from '@/api/v2/types/status-mappings';
import { Button } from '@/components/ui/button';
import { MappingVersionCard } from './mapping-version-card';
import { sourceTitleOf } from './source-title';

export interface SourcePartProps {
  sourceSystem: string;
  /** newest first, as the server sends them */
  versions: SourceStatusMappingView[];
  timezone: string;
  /** writers: a new version starting from the newest one */
  onNewVersion: (() => void) | null;
}

/**
 * One source as a titled part of the card (page 57 rulings 3, 6): its title, "New version" at its right for writers,
 * then its versions newest first, divided by rules, with no frames of their own.
 */
export function SourcePart({ sourceSystem, versions, timezone, onNewVersion }: SourcePartProps) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className="space-y-3 border-t pt-4 first:border-t-0 first:pt-0" data-testid="mapping-source-group" data-source={sourceSystem}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id={headingId} className="text-sm font-semibold">
          {sourceTitleOf(sourceSystem)}
        </h3>
        {onNewVersion && (
          <Button variant="outline" onClick={onNewVersion} data-testid={`mapping-new-version-${sourceSystem}`}>
            New version
          </Button>
        )}
      </div>
      <div className="space-y-3">
        {versions.map((version) => (
          <MappingVersionCard key={version.id} version={version} timezone={timezone} />
        ))}
      </div>
    </section>
  );
}
