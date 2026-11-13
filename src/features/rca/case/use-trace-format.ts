import { useMemo } from 'react';
import { formatQuantity } from '@/features/ux-kit/format/units';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import type { TraceFormat } from '../model/case-trace';
import { useRcaFormat } from '../use-rca-format';

/**
 * The plant's formatters for the investigation trace texts (`model/case-trace.ts`): quantities with their unit in the
 * plant's digits, short plant dates and spans ("17 Oct 08:00–09:00"). The strip and the Links tab use it.
 */
export function useTraceFormat(): TraceFormat {
  const { shortDateTime, shortSpan } = useRcaFormat();
  const { digits, number } = useNumberFormat();
  return useMemo(
    () => ({ quantity: (value, uom) => formatQuantity(value, uom, undefined, digits), shortDateTime, shortSpan, number: (value) => number(value) }),
    [digits, number, shortDateTime, shortSpan],
  );
}
