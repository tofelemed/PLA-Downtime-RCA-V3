import { useCodeList } from '@/api/v2/queries/codes-admin';
import { Button } from '@/features/ux-kit/controls/button';
import { ReasonCodePicker } from '@/features/ux-kit/reason-code-picker/reason-code-picker';
import { ActionIcon } from '@/lib/icons';
import { tripReasonText } from './trip-reason-text';

export interface TripReasonsEditorProps {
  /** the trip reason codes, one per row ('' = a row not chosen yet) */
  codes: readonly string[];
  onChange: (codes: string[]) => void;
  disabled?: boolean;
}

/**
 * Trip reasons picked from the reason-code tree (page 51 Ask 51.7): one shared picker per row with Remove, and "Add a
 * trip reason". The stored value stays the code; a stored code the library does not know reads "CODE · Not in the code
 * library" and stays until removed.
 */
export function TripReasonsEditor({ codes, onChange, disabled }: TripReasonsEditorProps) {
  const library = useCodeList('reason-codes', { includeRetired: true });
  const set = (index: number, code: string) => onChange(codes.map((current, i) => (i === index ? code : current)));
  const remove = (index: number) => onChange(codes.filter((_, i) => i !== index));
  return (
    <div className="space-y-2 sm:col-span-2" data-testid="trip-reasons-editor">
      <p className="text-sm font-medium">Trip reasons</p>
      <p className="text-sm text-muted-foreground">A process trip is always an availability event, never a micro-stop.</p>
      {codes.map((code, index) => {
        const known = library.items.find((entry) => entry.code === code);
        return (
          <div key={index} className="flex flex-wrap items-end gap-2" data-testid="trip-reason-row">
            {code && !known && !library.isLoading ? (
              <span className="min-h-10 flex-1 content-center text-sm">{tripReasonText(code, library.items)}</span>
            ) : (
              <div className="min-w-0 flex-1">
                <ReasonCodePicker
                  id={`trip-reason-${index}`}
                  label={`Trip reason ${index + 1}`}
                  codes={library.items}
                  value={known?.id ?? ''}
                  onChange={(id) => set(index, library.items.find((entry) => entry.id === id)?.code ?? '')}
                  emptyLabel="Choose a reason"
                  disabled={disabled}
                />
              </div>
            )}
            <Button type="button" variant="outline" onClick={() => remove(index)} disabled={disabled} aria-label={`Remove trip reason ${index + 1}`}>
              Remove
            </Button>
          </div>
        );
      })}
      <Button type="button" variant="outline" onClick={() => onChange([...codes, ''])} disabled={disabled}>
        <ActionIcon.add aria-hidden="true" />
        Add a trip reason
      </Button>
    </div>
  );
}
