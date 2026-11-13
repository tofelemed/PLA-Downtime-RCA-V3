import type { DeltaFigureView, TotalsDeltaView } from '@/api/v2/types/restatement';
import { RESTATEMENT_FIGURE_LABELS } from './restatement-labels';

/** No value in either revision and no change: the row would read "—" three times. */
export const isBlankFigure = (figure: DeltaFigureView): boolean => figure.old === null && figure.new === null && figure.delta === null;

const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

/**
 * The figures left out of the restatement table because neither revision has them, named once in table order
 * ("No figure in either revision: gross production, rejected."); null when every figure has a value.
 */
export function blankFiguresText(groups: readonly TotalsDeltaView[]): string | null {
  const keys = groups.flatMap((group) => Object.entries(group.figures).filter(([, figure]) => isBlankFigure(figure)).map(([key]) => key));
  const names = [...new Set(keys)].map((key) => lowerFirst(RESTATEMENT_FIGURE_LABELS[key] ?? key));
  return names.length === 0 ? null : `No figure in either revision: ${names.join(', ')}.`;
}
