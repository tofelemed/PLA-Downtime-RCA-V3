import { useState } from 'react';
import { Button } from '@/components/ui/button';
import type { FxRateView } from '@/api/v2/types/valuation';
import { usePlantDates } from '@/features/codes-admin/hooks/use-plant-dates';
import { useSaveResult } from '@/features/ux-kit/save-result';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { ActionIcon } from '@/lib/icons';
import { FormDialog } from '@/features/plans-profiles-calendars/components/form-dialog';
import { fxDraftResult } from '../model/finance-save-results';
import { FxRateForm } from './fx-rate-form';

/** One description line under the title (page 52 C10, page 55 ruling 14); the rest is in the Exchange rates help. */
const FX_INFO = 'A finance approver other than you approves the draft before valuation uses it.';

/** "Add exchange rate draft": the form in a dialog; a saved draft closes it and opens the result dialog. */
export function AddFxRate() {
  const { timezone } = usePlantDates();
  const { digits } = useNumberFormat();
  const [open, setOpen] = useState(false);
  const result = useSaveResult();
  const saved = (rate: FxRateView) => {
    setOpen(false);
    result.open(fxDraftResult(rate, digits));
  };
  return (
    <>
      <Button size="sm" className="whitespace-nowrap" onClick={() => setOpen(true)} data-testid="fx-new">
        <ActionIcon.add aria-hidden="true" />
        Add exchange rate draft
      </Button>
      <FormDialog open={open} onOpenChange={setOpen} title="New exchange rate draft" info={FX_INFO}>
        {open && <FxRateForm timezone={timezone} onCancel={() => setOpen(false)} onSaved={saved} />}
      </FormDialog>
      {result.element}
    </>
  );
}
