import { SliceStream } from '../domain/plans/plan.types';

/** The fields of a plan slice that decide whether two approved slices of one scenario and unit may coexist. */
export interface OverlapSlice {
  productId: string;
  stream: SliceStream;
  activeFrom: Date;
  activeTo: Date;
}

/**
 * P02 (5.2): two slices of one scenario and unit conflict when their `[from, to)` windows overlap and either
 * one of them is `sequential` (a single-stream unit makes one product at a time) or both plan the same product
 * (PLAN04). Concurrent streams of different products may overlap. The stream kind is fixed when the slices
 * are assigned, so this rule follows whatever enables concurrent products there (the capacity model).
 */
export function slicesConflict(a: OverlapSlice, b: OverlapSlice): boolean {
  const overlaps =
    a.activeFrom.getTime() < b.activeTo.getTime() &&
    b.activeFrom.getTime() < a.activeTo.getTime();
  if (!overlaps) return false;
  if (a.productId === b.productId) return true;
  return a.stream === 'sequential' || b.stream === 'sequential';
}
