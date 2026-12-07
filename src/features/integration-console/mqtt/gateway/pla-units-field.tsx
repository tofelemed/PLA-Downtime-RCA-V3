import { useUnits } from '@/api/v2/queries/units';
import { flattenPages } from '@/api/v2/queries/use-v2-list';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';

export interface PlaUnitsFieldProps {
  value: readonly string[];
  error?: string;
  onChange: (units: string[]) => void;
}

/**
 * The units that declare PLA, by unit code (the code the gateway sends after its aliases). A stored code the plant no
 * longer has stays listed, so it can be removed.
 */
export function PlaUnitsField({ value, error, onChange }: PlaUnitsFieldProps) {
  const units = useUnits();
  const plantCodes = flattenPages(units.data?.pages).map((unit) => unit.code);
  const codes = [...new Set([...plantCodes, ...value])];
  const toggle = (code: string, checked: boolean) => onChange(checked ? [...value, code] : value.filter((entry) => entry !== code));
  return (
    <fieldset className="space-y-2" aria-describedby={error ? 'gateway-pla-units-error' : 'gateway-pla-units-hint'} data-testid="gateway-pla-units">
      <legend className="text-sm font-medium">Units that declare PLA</legend>
      <DataState state={dataStateOf(units)} error={units.error} onRetry={() => void units.refetch()}>
        <div className="grid gap-2 sm:grid-cols-3">
          {codes.map((code) => (
            <div key={code} className="flex items-center gap-2">
              <Checkbox id={`gateway-pla-${code}`} checked={value.includes(code)} onCheckedChange={(checked) => toggle(code, checked === true)} />
              <Label htmlFor={`gateway-pla-${code}`} className="font-mono text-sm">
                {code}
              </Label>
            </div>
          ))}
        </div>
      </DataState>
      {error ? (
        <p id="gateway-pla-units-error" className="text-sm text-destructive" data-testid="field-error-gateway-pla-units">
          {error}
        </p>
      ) : (
        <p id="gateway-pla-units-hint" className="text-xs text-muted-foreground">
          A missing or unconfirmed PLA declaration of these units raises a feed alert.
        </p>
      )}
    </fieldset>
  );
}
