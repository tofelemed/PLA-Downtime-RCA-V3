import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/features/ux-kit/controls/button';
import { useDictionaryClasses, useFailureDictionaryPage, useRetireDictionaryEntry } from '@/api/v2/queries/failure-dictionary';
import type { FailureDictionaryEntryView } from '@/api/v2/types/failure-dictionary';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { usePlantDates } from '@/features/codes-admin/hooks/use-plant-dates';
import { AddDialog, useAddDialog } from '@/features/ux-kit/add-dialog';
import { ConfirmDialog } from '@/features/ux-kit/confirm-dialog';
import { DataTable } from '@/features/ux-kit/data-table';
import { Section } from '@/features/ux-kit/page-layout';
import { useSaveFeedback } from '@/features/ux-kit/save-result';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { ActionIcon } from '@/lib/icons';
import { MasterDataLayout } from '../components/master-data-layout';
import { useMasterDataWriter } from '../hooks/use-master-data-writer';
import { DictionaryBand } from './dictionary-band';
import { dictionaryColumns } from './dictionary-columns';
import { DictionaryEntryForm } from './dictionary-entry-form';
import { dictionaryHelp } from './dictionary-help';
import { useDictionaryFilters } from './use-dictionary-filters';
import { codeNameLabel } from '@/features/ux-kit/format/code-name';

/**
 * "Retire <code>?": a retired entry is no longer offered on new stops; recorded stops keep it. Success → toast;
 * a refusal → the red alert inside the still-open dialog (DECISIONS 2026-10-22 "Save feedback").
 */
function RetireEntryDialog({ entry, onClose }: { entry: FailureDictionaryEntryView | null; onClose: () => void }) {
  const retire = useRetireDictionaryEntry();
  const feedback = useSaveFeedback();
  const close = () => {
    feedback.clearFailure();
    onClose();
  };
  return (
    <ConfirmDialog
      open={entry !== null}
      onOpenChange={(open) => !open && close()}
      title={entry ? `Retire ${codeNameLabel(entry)}?` : 'Retire entry?'}
      description="It is no longer offered when describing a stop's failure. Stops that already use it keep it."
      confirmLabel="Retire entry"
      destructive
      onConfirm={() => (entry ? feedback.run(() => retire.submit(entry.id), `${entry.code} retired`) : undefined)}
    >
      {feedback.alert}
    </ConfirmDialog>
  );
}

/** The card head's actions (page 50 ruling 7): "Import CSV" opens the import sub-page, "Add entry" (primary) a dialog. */
function CardActions({ onAdd }: { onAdd: () => void }) {
  return (
    <>
      <Button asChild variant="outline" data-testid="dictionary-import-open">
        <Link to="/master-data/failure-dictionary/import"><ActionIcon.import aria-hidden="true" />Import CSV</Link>
      </Button>
      <Button onClick={onAdd} data-testid="dictionary-entry-new"><ActionIcon.add aria-hidden="true" />Add entry</Button>
    </>
  );
}

/**
 * `/master-data/failure-dictionary`: the plant's ISO 14224-aligned failure dictionary (SME D11) — equipment
 * classes, their maintainable items and failure modes, and the mechanism, cause and detection lists. Event
 * failure fields pick from it; without entries they stay free text. Page 50: master-data writers write it (manager
 * approvers included, Ask 50.1), reliability engineers read it; the band, then one framed card with its help.
 */
export function FailureDictionaryPage() {
  const filterState = useDictionaryFilters();
  const { filters } = filterState;
  const entries = useFailureDictionaryPage(filters);
  const classes = useDictionaryClasses();
  const filtered = Boolean(filters.q || filters.kind || filters.equipmentClass);
  const canWrite = useMasterDataWriter();
  const { canValidateFailures, canWriteCodes } = useCapabilities();
  const dates = usePlantDates();
  const wide = useMediaQuery('(min-width: 640px)', true);
  const [retiring, setRetiring] = useState<FailureDictionaryEntryView | null>(null);
  const adding = useAddDialog();
  return (
    <MasterDataLayout title="Failure dictionary" eyebrow="Configuration" alsoAllowed={canValidateFailures || canWriteCodes}>
      <DictionaryBand state={filterState} classes={classes} />
      <Section framed title="Entries in force" help={dictionaryHelp()} actions={canWrite ? <CardActions onAdd={adding.open} /> : undefined} attributes={{ 'data-testid': 'dictionary-card' }}>
        <DataTable
          caption="Failure dictionary entries"
          columns={dictionaryColumns({ canWrite, onRetire: setRetiring, shortDate: dates.shortDate }, wide)}
          rows={entries.rows}
          getRowKey={(e) => e.id}
          pager={entries.pager}
          status={entries.status}
          empty={
            filtered
              ? { title: 'No matching entries', text: 'No entry in force matches the search and filters.' }
              : { title: 'No dictionary yet', text: 'No entries yet. Failure fields stay free text until the plant imports its codes.' }
          }
        />
      </Section>
      <RetireEntryDialog entry={retiring} onClose={() => setRetiring(null)} />
      <AddDialog open={adding.isOpen} onOpenChange={adding.setOpen} title="Add dictionary entry" wide testId="dictionary-entry-dialog">
        <DictionaryEntryForm classes={classes} onAdded={adding.close} onCancel={adding.close} />
      </AddDialog>
    </MasterDataLayout>
  );
}
