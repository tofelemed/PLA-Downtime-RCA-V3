import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/features/ux-kit/controls/button';
import { useDictionaryClasses, useFailureDictionaryPage, useRetireDictionaryEntry } from '@/api/v2/queries/failure-dictionary';
import type { FailureDictionaryEntryView } from '@/api/v2/types/failure-dictionary';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { CodesLayout } from '@/features/codes-admin/components/codes-layout';
import { AddDialog, useAddDialog } from '@/features/ux-kit/add-dialog';
import { ConfirmDialog } from '@/features/ux-kit/confirm-dialog';
import { DataTable } from '@/features/ux-kit/data-table';
import { Section } from '@/features/ux-kit/page-layout';
import { useSaveFeedback } from '@/features/ux-kit/save-result';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { ActionIcon } from '@/lib/icons';
import { useMasterDataWriter } from '../hooks/use-master-data-writer';
import { dictionaryColumns } from './dictionary-columns';
import { DictionaryEntryForm } from './dictionary-entry-form';
import { DictionaryFilters } from './dictionary-filters';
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

/** At the right end of the entries card head (owner 14 Dec 2026, small): "New entry" (grey) opens the dialog, "Import" (primary) the import page. */
function CardActions({ onAdd }: { onAdd: () => void }) {
  return (
    <>
      <Button variant="secondary" size="sm" onClick={onAdd} data-testid="dictionary-entry-new"><ActionIcon.add aria-hidden="true" />New entry</Button>
      <Button asChild size="sm" data-testid="dictionary-import-open">
        <Link to="/master-data/failure-dictionary/import"><ActionIcon.import aria-hidden="true" />Import</Link>
      </Button>
    </>
  );
}

/**
 * `/master-data/failure-dictionary`: the plant's ISO 14224-aligned failure dictionary (SME D11) — equipment
 * classes, their maintainable items and failure modes, and the mechanism, cause and detection lists. Event
 * failure fields pick from it; without entries they stay free text. Master-data writers write it (manager approvers
 * included, Ask 50.1), reliability engineers read it. Owner 14 Dec 2026: the third tab of Codes & failures; the card
 * head holds the filters on the left and "New entry" and "Import" at the right end.
 */
export function FailureDictionaryPage() {
  const filterState = useDictionaryFilters();
  const { filters } = filterState;
  const entries = useFailureDictionaryPage(filters);
  const classes = useDictionaryClasses();
  const filtered = Boolean(filters.q || filters.kind || filters.equipmentClass);
  const canWrite = useMasterDataWriter();
  const { canValidateFailures, canWriteCodes } = useCapabilities();
  const wide = useMediaQuery('(min-width: 640px)', true);
  const [retiring, setRetiring] = useState<FailureDictionaryEntryView | null>(null);
  const adding = useAddDialog();
  return (
    <CodesLayout alsoAllowed={canValidateFailures || canWriteCodes}>
      <Section
        framed
        title="Entries in force"
        titleAside={<DictionaryFilters state={filterState} classes={classes} />}
        actions={canWrite ? <CardActions onAdd={adding.open} /> : undefined}
        attributes={{ 'data-testid': 'dictionary-card' }}>
        <DataTable
          caption="Failure dictionary entries"
          columns={dictionaryColumns({ canWrite, onRetire: setRetiring }, wide)}
          rows={entries.rows}
          getRowKey={(e) => e.id}
          pager={entries.pager}
          status={entries.status}
          empty={
            filtered
              ? { title: 'No matching entries', text: 'No entry in force matches the search and filters.' }
              : { title: 'No dictionary yet', text: 'Failure fields stay free text until the plant imports its codes.' }
          }
        />
      </Section>
      <RetireEntryDialog entry={retiring} onClose={() => setRetiring(null)} />
      <AddDialog open={adding.isOpen} onOpenChange={adding.setOpen} title="New dictionary entry" wide testId="dictionary-entry-dialog">
        <DictionaryEntryForm classes={classes} onAdded={adding.close} onCancel={adding.close} />
      </AddDialog>
    </CodesLayout>
  );
}
